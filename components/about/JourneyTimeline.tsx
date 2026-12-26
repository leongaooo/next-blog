'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import journeyData from '@/data/journeyData'

/**
 * 关于页的「成长路程」：一条从过去拉到现在的竖线。
 *
 * 动效分三层，默认态就是可读的终态：
 * 1) 竖线高度跟着滚动进度长，长到哪一站，哪一站的节点中心才亮，同时放一圈光；
 * 2) 每一站进场后正文分四拍落下（年份行 → 标题 → 说明 → 标签），年份水印从右侧滑入；
 * 3) 滚动时年份水印带一点反向视差，已点亮的那段线里跑一道光。
 * 只有能观测、能跑 rAF 的浏览器才挂 .journey--anim；没有 JS 或预览器不回调时，
 * 全部节点、满格竖线照样显示，不靠动画撑可读性。
 */
export default function JourneyTimeline() {
  const rootRef = useRef<HTMLOListElement | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const items = Array.from(root.querySelectorAll<HTMLElement>('.journey-item'))
    const nodes = items.map((item) => item.querySelector<HTMLElement>('.journey-node'))
    const rail = root.querySelector<HTMLElement>('.journey-rail')
    const reveal = (el: Element) => el.classList.add('is-in')

    // 节点在轨道里的布局位置：用 offsetTop 算，不跟进场位移走，滚动中也不会抖
    const nodeCenter = (index: number) => {
      const node = nodes[index]
      if (!node) return 0
      return items[index].offsetTop + node.offsetTop + node.offsetHeight / 2
    }

    // 轨道从第一站的节点中心拉到最后一站的节点中心，两头都不多出一截
    const syncRail = () => {
      if (!rail) return
      const lastIndex = items.length - 1
      rail.style.top = `${nodeCenter(0)}px`
      rail.style.bottom = `${root.offsetHeight - nodeCenter(lastIndex)}px`
    }

    // 视口里的条目直接显示：首帧不是空白，也兜住 IntersectionObserver 不回调的浏览器
    const revealVisible = () => {
      const vh = window.innerHeight || 800
      items.forEach((item) => {
        if (item.getBoundingClientRect().top < vh * 0.95) reveal(item)
      })
    }

    syncRail()
    if (document.fonts?.ready) document.fonts.ready.then(syncRail).catch(() => {})
    revealVisible()

    // 关了动效的人不该再看一遍「逐站亮起来」：直接给终态，线满、节点全亮、正文全在
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (reducedMotion) {
      items.forEach((item) => {
        reveal(item)
        item.classList.add('is-passed')
      })
      root.style.setProperty('--journey-progress', '1')
    }

    let observer: IntersectionObserver | null = null
    if (!reducedMotion && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return
            reveal(entry.target)
            observer?.unobserve(entry.target)
          })
        },
        { rootMargin: '0px 0px -12% 0px', threshold: 0.15 }
      )
      items.forEach((item) => {
        if (!item.classList.contains('is-in')) observer?.observe(item)
      })
      root.classList.add('journey--anim')
    }

    let frame = 0
    const update = () => {
      frame = 0
      const vh = window.innerHeight || 800
      const railRect = rail?.getBoundingClientRect()
      if (!railRect) return

      // 线的前端钉在视口 62% 的位置：读到哪一段，线就长到哪一站，
      // 轨道末端（NOW）越过这条线时正好长满
      const progress = Math.min(
        1,
        Math.max(0, (vh * 0.62 - railRect.top) / Math.max(railRect.height, 1))
      )
      root.style.setProperty('--journey-progress', progress.toFixed(4))

      const tip = (rail?.offsetHeight ?? 0) * progress
      items.forEach((item, index) => {
        item.classList.toggle('is-passed', nodeCenter(index) <= tip + 2)
        // 年份水印跟着滚动做一点反向位移，别让整块像贴死的图片
        const rect = item.getBoundingClientRect()
        const offset = Math.max(-1, Math.min(1, (rect.top + rect.height / 2 - vh / 2) / vh))
        item.style.setProperty('--journey-shift', `${(offset * -18).toFixed(1)}px`)
      })
    }
    const onScroll = () => {
      if (reducedMotion) return
      revealVisible()
      if (frame) return
      frame = window.requestAnimationFrame(update)
    }
    const onResize = () => {
      syncRail()
      if (reducedMotion) {
        root.style.setProperty('--journey-progress', '1')
        return
      }
      onScroll()
    }

    if (reducedMotion) root.style.setProperty('--journey-progress', '1')
    else update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)

    // 预览器兜底：rAF 不回调就直接给静态终态（线满、节点全亮）
    let rafAlive = false
    window.requestAnimationFrame(() => {
      rafAlive = true
    })
    const failsafe = window.setTimeout(() => {
      if (rafAlive) return
      items.forEach((item) => {
        reveal(item)
        item.classList.add('is-passed')
      })
      root.style.setProperty('--journey-progress', '1')
    }, 1500)

    return () => {
      window.clearTimeout(failsafe)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (frame) window.cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [])

  return (
    <ol className="journey" ref={rootRef}>
      <span className="journey-rail" aria-hidden="true">
        <span className="journey-fill" />
      </span>
      {journeyData.map((stop) => (
        <li
          key={stop.year + stop.title}
          className={['journey-item', stop.now ? 'journey-item--now' : ''].join(' ').trim()}
        >
          <span className="journey-node" aria-hidden="true" />
          <span className="journey-ghost" aria-hidden="true">
            {stop.year}
          </span>
          <div className="journey-card">
            <div className="journey-meta">
              <span className="journey-year">{stop.now ? 'NOW' : stop.year}</span>
              <span className="journey-phase">{stop.phase}</span>
            </div>
            <h3 className="journey-title">{stop.title}</h3>
            <p className="journey-body">{stop.body}</p>
            {stop.facts?.length ? (
              <ul className="journey-facts">
                {stop.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            ) : null}
            {stop.link ? (
              <Link href={stop.link.href} className="journey-link">
                {stop.link.label}
                <span aria-hidden="true">↗</span>
              </Link>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  )
}
