'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

export type PixelGrid = { rows: number; cols: number }

const GRID_PRESETS: Record<string, PixelGrid> = {
  '6x4': { rows: 4, cols: 6 },
  '8x5': { rows: 5, cols: 8 },
  '8x8': { rows: 8, cols: 8 },
  '12x7': { rows: 7, cols: 12 },
}

export type PixelGridKey = keyof typeof GRID_PRESETS

export interface PixelImageProps {
  /** 暗色主题封面（与卡片原 imgSrc 一致） */
  src: string
  /** 亮色主题封面，缺省时两张主题共用 src */
  srcLight?: string
  alt?: string
  grid?: PixelGridKey | PixelGrid
  /** 单块从出现到清晰的时长 ms */
  duration?: number
  /** 从中心铺满整张图的总时长 ms */
  stagger?: number
  /** 铺满之后再开始还原颜色的间隔 ms */
  colorDelay?: number
  /** 图片填充方式，与整图 object-fit 保持一致 */
  fit?: 'cover' | 'contain'
  className?: string
}

/** 与 index 绑定的确定性伪随机，让错峰铺开时带点不规则 */
function seeded(index: number) {
  const x = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * PixelImage — 像素块显影的封面。
 *
 * 全部画在一张 canvas 上，而不是几十个带 filter 的 DOM 层：
 * 1. 不会出现几十个元素同时被提升为合成层的卡顿；
 * 2. 每帧只重画"正在变化的那几块"，静止的块不再动；
 * 3. 灰阶 + 模糊底片预渲染一次，动画期间只做 drawImage；
 * 4. 图片 decode 完才开始，收尾与整图交叉淡出。
 */
export function PixelImage({
  src,
  srcLight,
  alt = '',
  grid = '8x5',
  duration = 620,
  stagger = 440,
  colorDelay = 220,
  fit = 'cover',
  className,
}: PixelImageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [armed, setArmed] = useState(false)
  const [started, setStarted] = useState(false)
  const [settled, setSettled] = useState(false)
  const [failed, setFailed] = useState(false)

  const { rows, cols } = useMemo(() => {
    const g = typeof grid === 'string' ? GRID_PRESETS[grid] : grid
    return {
      rows: Math.min(16, Math.max(1, g?.rows ?? 5)),
      cols: Math.min(16, Math.max(1, g?.cols ?? 8)),
    }
  }, [grid])

  const tiles = useMemo(() => {
    const total = rows * cols
    const cx = (cols - 1) / 2
    const cy = (rows - 1) / 2
    const maxDist = Math.hypot(cx, cy) || 1
    return Array.from({ length: total }, (_, index) => {
      const row = Math.floor(index / cols)
      const col = index % cols
      const dist = Math.hypot(col - cx, row - cy) / maxDist
      const order = 0.7 * dist + 0.3 * seeded(index)
      return { row, col, delay: Math.round(order * stagger) }
    })
  }, [rows, cols, stagger])

  useEffect(() => {
    setArmed(true)
  }, [])

  useEffect(() => {
    if (!armed) return
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setSettled(true)
      return
    }

    let stopped = false
    let raf = 0
    let startAt = 0
    let ctx: CanvasRenderingContext2D | null = null
    let ready = false
    let inView = false
    let started = false

    const isDark = document.documentElement.classList.contains('dark')
    const img = new Image()
    img.decoding = 'async'
    img.src = (isDark ? src : srcLight) ?? src

    // 灰阶 + 模糊底片：只准备一次，动画期间不再算 filter
    const ghost = document.createElement('canvas')
    let ghostCtx: CanvasRenderingContext2D | null = null

    let width = 0
    let height = 0
    let dpr = 1
    let lastP: number[] = []
    let lastC: number[] = []

    const geometry = () => {
      const iw = img.naturalWidth || 1
      const ih = img.naturalHeight || 1
      const scale =
        fit === 'contain' ? Math.min(width / iw, height / ih) : Math.max(width / iw, height / ih)
      const dw = iw * scale
      const dh = ih * scale
      return { dx: (width - dw) / 2, dy: (height - dh) / 2, dw, dh }
    }

    const prepare = () => {
      const rect = host.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)

      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx = canvas.getContext('2d')
      if (!ctx) return false
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      ghost.width = canvas.width
      ghost.height = canvas.height
      ghostCtx = ghost.getContext('2d')
      if (ghostCtx) {
        ghostCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
        try {
          ghostCtx.filter = 'grayscale(1) blur(6px) brightness(0.94)'
        } catch {
          /* 不支持 ctx.filter 就退回纯灰阶 */
        }
        const geo = geometry()
        ghostCtx.drawImage(img, geo.dx, geo.dy, geo.dw, geo.dh)
        try {
          ghostCtx.filter = 'none'
        } catch {
          /* ignore */
        }
      }

      lastP = new Array(tiles.length).fill(-1)
      lastC = new Array(tiles.length).fill(-1)
      return true
    }

    const paintTile = (index: number, p: number, c: number) => {
      if (!ctx) return
      const tile = tiles[index]
      const cw = width / cols
      const ch = height / rows
      const x = Math.floor(tile.col * cw)
      const y = Math.floor(tile.row * ch)
      const w = Math.ceil(cw) + 1
      const h = Math.ceil(ch) + 1

      ctx.clearRect(x, y, w, h)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, w, h)
      ctx.clip()

      const geo = geometry()
      const pe = easeOut(p)
      if (ghostCtx) {
        ctx.globalAlpha = pe
        ctx.drawImage(ghost, 0, 0, width, height)
      }
      // 颜色在灰阶之上慢慢长出来
      ctx.globalAlpha = pe * easeOut(c)
      ctx.drawImage(img, geo.dx, geo.dy, geo.dw, geo.dh)
      ctx.restore()
      ctx.globalAlpha = 1
    }

    const totalTime = stagger + colorDelay + duration * 0.9

    const frame = (now: number) => {
      if (stopped) return
      if (!startAt) startAt = now
      const t = now - startAt

      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i]
        const p = clamp((t - tile.delay) / duration)
        const c = clamp((t - tile.delay - colorDelay) / (duration * 0.9))
        if (p === lastP[i] && c === lastC[i]) continue
        paintTile(i, p, c)
        lastP[i] = p
        lastC[i] = c
      }

      if (t < totalTime + 60) {
        raf = requestAnimationFrame(frame)
      } else {
        setSettled(true)
      }
    }

    const start = () => {
      if (stopped || started) return
      if (!inView || !ready) return
      if (!img.naturalWidth) {
        setFailed(true)
        return
      }
      if (!prepare()) {
        setSettled(true)
        return
      }
      started = true
      setStarted(true)
      raf = requestAnimationFrame(frame)
    }

    const whenReady = () => {
      if (stopped) return
      if (typeof img.decode === 'function') {
        img.decode().then(
          () => {
            ready = true
            start()
          },
          () => {
            ready = true
            start()
          }
        )
      } else {
        ready = true
        start()
      }
    }

    const onError = () => {
      if (!stopped) setFailed(true)
    }

    if (img.complete && img.naturalWidth) {
      whenReady()
    } else {
      img.addEventListener('load', whenReady, { once: true })
      img.addEventListener('error', onError, { once: true })
    }

    // 图片在挂载时就开始下载 + decode（提前加载），
    // 真正开始画要等卡片接近视口，避免首屏外的卡片白跑动画。
    let io: IntersectionObserver | null = null
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return
          inView = true
          io?.disconnect()
          io = null
          start()
        },
        { threshold: 0.12, rootMargin: '220px 0px' }
      )
      io.observe(host)
    } else {
      inView = true
    }

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      io?.disconnect()
    }
  }, [armed, src, srcLight, rows, cols, duration, stagger, colorDelay, fit, tiles])

  if (failed) {
    // 兜底：动画起不来就直出整图
    return (
      <div className={['pixel-media', className].filter(Boolean).join(' ')} data-settled="true">
        {srcLight ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pixel-base cover-dark" src={src} alt={alt} loading="eager" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pixel-base cover-light" src={srcLight} alt={alt} loading="eager" />
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pixel-base" src={src} alt={alt} loading="eager" />
        )}
      </div>
    )
  }

  return (
    <div
      ref={hostRef}
      className={['pixel-media', className].filter(Boolean).join(' ')}
      data-armed={armed}
      data-started={started}
      data-settled={settled}
    >
      {srcLight ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="pixel-base cover-dark"
            src={src}
            alt={alt}
            width={1200}
            height={675}
            loading="eager"
            fetchPriority="low"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="pixel-base cover-light"
            src={srcLight}
            alt={alt}
            width={1200}
            height={675}
            loading="eager"
            fetchPriority="low"
          />
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="pixel-base" src={src} alt={alt} loading="eager" fetchPriority="low" />
      )}
      {fit === 'contain' ? (
        <>
          <div
            className="pixel-blur cover-dark"
            style={{ backgroundImage: `url("${src}")` }}
            aria-hidden="true"
          />
          <div
            className="pixel-blur cover-light"
            style={{ backgroundImage: `url("${srcLight ?? src}")` }}
            aria-hidden="true"
          />
        </>
      ) : null}
      <canvas ref={canvasRef} className="pixel-canvas" aria-hidden="true" />
    </div>
  )
}
