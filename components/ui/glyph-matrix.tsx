'use client'

import { useEffect, useRef } from 'react'

export interface GlyphMatrixProps {
  /** 可选字符集 */
  glyphs?: string
  /** 单元格尺寸，同时作为字号基准 */
  cellSize?: number
  /** 每个 tick 变异的单元格比例（0-1） */
  mutationRate?: number
  /** tick 间隔 ms */
  interval?: number
  /** 向下淡出强度，0 表示不淡出 */
  fadeBottom?: number
  /** 字形颜色，任意 CSS 颜色 */
  color?: string
  className?: string
  /** 指针聚光半径（px），0 关闭 */
  spotlightRadius?: number
  /** 聚光亮度倍数 */
  spotlightStrength?: number
}

type Rgba = { r: number; g: number; b: number; a: number }

/**
 * GlyphMatrix — 一张会呼吸的字形网格。
 *
 * 相比原版做了三件事：
 * 1. 只在需要时重绘（tick / 指针移动），离屏与切后台自动停帧；
 * 2. 指针经过时局部提亮，作为这块底纹唯一的"生命形态"；
 * 3. 尊重 prefers-reduced-motion，静态渲染一帧。
 */
export function GlyphMatrix({
  glyphs = '01·•+*/\\<>=',
  cellSize = 18,
  mutationRate = 0.03,
  interval = 100,
  fadeBottom = 0.55,
  color = '#6B7280',
  className,
  spotlightRadius = 0,
  spotlightStrength = 2.2,
}: GlyphMatrixProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rgbaRef = useRef<Rgba>({ r: 107, g: 114, b: 128, a: 1 })

  // 解析任意 CSS 颜色到 RGBA，主题切换时下一帧即生效，不重启动画
  useEffect(() => {
    const probe = document.createElement('canvas')
    probe.width = 1
    probe.height = 1
    const ctx = probe.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#6B7280'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    rgbaRef.current = { r, g, b, a: a / 255 }
  }, [color])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let cols = 0
    let rows = 0
    let cells: string[] = []
    let alphas = new Float32Array(0)
    let raf = 0
    let lastTick = 0
    let lastPointerDraw = 0
    let stopped = false
    let inView = true
    let needsDraw = true

    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      canvas.width = Math.max(1, Math.floor(w * dpr))
      canvas.height = Math.max(1, Math.floor(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      cols = Math.max(1, Math.ceil(w / cellSize))
      rows = Math.max(1, Math.ceil(h / cellSize))
      const total = cols * rows

      cells = new Array(total)
      alphas = new Float32Array(total)
      for (let i = 0; i < total; i++) {
        cells[i] = glyphs[Math.floor(Math.random() * glyphs.length)]
        alphas[i] = 0.04 + Math.random() * 0.3
      }
      needsDraw = true
    }

    const draw = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      ctx.clearRect(0, 0, w, h)
      ctx.font = `${Math.max(8, cellSize - 3)}px ui-monospace, SFMono-Regular, Menlo, monospace`
      ctx.textBaseline = 'top'

      const { r, g, b, a: colorAlpha } = rgbaRef.current
      const radiusSq = spotlightRadius * spotlightRadius
      const useSpotlight = spotlightRadius > 0 && pointer.active

      for (let y = 0; y < rows; y++) {
        const fade = fadeBottom > 0 ? 1 - (y / rows) * fadeBottom : 1
        const cy = y * cellSize + cellSize / 2
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x
          let alpha = alphas[i] * fade * colorAlpha

          if (useSpotlight) {
            const dx = x * cellSize + cellSize / 2 - pointer.x
            const dy = cy - pointer.y
            const d2 = dx * dx + dy * dy
            if (d2 < radiusSq) {
              const t = 1 - d2 / radiusSq
              alpha *= 1 + t * t * spotlightStrength
            }
          }

          if (alpha < 0.004) continue
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha > 1 ? 1 : alpha})`
          ctx.fillText(cells[i], x * cellSize, y * cellSize)
        }
      }
    }

    const tick = (t: number) => {
      if (stopped) return
      if (inView) {
        let dirty = false

        if (t - lastTick >= interval) {
          lastTick = t
          const total = cols * rows
          const mutations = Math.max(1, Math.floor(total * mutationRate))
          for (let n = 0; n < mutations; n++) {
            const i = Math.floor(Math.random() * total)
            cells[i] = glyphs[Math.floor(Math.random() * glyphs.length)]
            alphas[i] = 0.04 + Math.random() * 0.42
          }
          dirty = true
        }

        if (pointer.active && t - lastPointerDraw >= 32) {
          const dx = pointer.tx - pointer.x
          const dy = pointer.ty - pointer.y
          if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
            pointer.x += dx * 0.2
            pointer.y += dy * 0.2
            lastPointerDraw = t
            dirty = true
          }
        }

        if (dirty || needsDraw) {
          needsDraw = false
          draw()
        }
      }
      raf = requestAnimationFrame(tick)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height
      if (inside) {
        if (!pointer.active) {
          pointer.x = x
          pointer.y = y
        }
        pointer.tx = x
        pointer.ty = y
        pointer.active = true
      } else if (pointer.active) {
        pointer.active = false
        needsDraw = true
      }
    }

    resize()
    draw()

    if (!reduced) {
      raf = requestAnimationFrame(tick)
      window.addEventListener('pointermove', onPointerMove, { passive: true })
    }

    const ro = new ResizeObserver(() => {
      resize()
      draw()
    })
    ro.observe(canvas)

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true
        if (inView) needsDraw = true
      },
      { threshold: 0 }
    )
    io.observe(canvas)

    const onVisibility = () => {
      inView = document.visibilityState === 'visible'
      if (inView) needsDraw = true
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointerMove)
    }
  }, [glyphs, cellSize, mutationRate, interval, fadeBottom, spotlightRadius, spotlightStrength])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: '100%', height: '100%', display: 'block' }}
      aria-hidden="true"
    />
  )
}
