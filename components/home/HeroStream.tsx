'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from '@/components/Link'

type StreamLine = {
  kind: 'cmd' | 'out' | 'done'
  text: string
  meta?: string
}

const LINES: StreamLine[] = [
  { kind: 'cmd', text: 'svg2three --input floorplan.svg' },
  { kind: 'out', text: 'parse   paths=2431', meta: '41ms' },
  { kind: 'out', text: 'extrude depth=42  walls=118', meta: '182ms' },
  { kind: 'done', text: 'ready  → 60fps，拖拽能转' },
]

const TOTAL_CHARS = LINES.reduce((sum, line) => sum + line.text.length, 0)

export default function HeroStream() {
  const [typed, setTyped] = useState(TOTAL_CHARS)
  const reduced = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  useEffect(() => {
    if (reduced) return
    setTyped(0)
    const step = window.matchMedia('(max-width: 767px)').matches ? 3 : 2
    const timer = window.setInterval(() => {
      setTyped((prev) => {
        if (prev >= TOTAL_CHARS) {
          window.clearInterval(timer)
          return prev
        }
        return Math.min(TOTAL_CHARS, prev + step)
      })
    }, 38)
    return () => window.clearInterval(timer)
  }, [reduced])

  let cursor = 0

  return (
    <div className="relative">
      <p className="font-mono text-xs tracking-[0.22em] text-[var(--home-accent)] uppercase">
        AI Native · Design Engineer
      </p>

      <h1 className="mt-4 text-[1.7rem] leading-[1.16] font-extrabold tracking-tight text-[var(--home-strong)] sm:text-5xl sm:leading-[1.08] md:text-[clamp(2.7rem,4.1vw,3.9rem)]">
        把设计意图，
        <br />
        <span>
          直接变成
          <br className="hidden xl:inline" />
          <span className="hero-flow">能跑的东西</span>。
        </span>
      </h1>

      <span className="hero-rule" aria-hidden="true" />

      <div className="bg-ink-950/80 mt-7 overflow-hidden rounded-xl border border-white/10 shadow-[0_0_0_1px_rgba(91,225,201,0.06)]">
        <div className="flex items-center gap-2 border-b border-white/8 px-4 py-2">
          <span className="bg-accent-500/70 h-2 w-2 rounded-full" />
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="h-2 w-2 rounded-full bg-white/10" />
          <span className="text-mist-300 ml-2 font-mono text-xs">delivery.log</span>
        </div>
        <div className="px-4 py-3 font-mono text-[12.5px] leading-6">
          {LINES.map((line, index) => {
            const start = cursor
            cursor += line.text.length
            const shown = Math.max(0, Math.min(line.text.length, typed - start))
            if (shown <= 0 && line.kind === 'cmd' && index > 0) return null
            const visible = line.text.slice(0, shown)
            const complete = shown >= line.text.length
            return (
              <div key={index} className="flex items-baseline gap-2">
                {line.kind === 'cmd' ? (
                  <span className="text-accent-500">$</span>
                ) : (
                  <span className="text-mist-300">›</span>
                )}
                <span
                  className={
                    line.kind === 'done'
                      ? 'text-accent-400'
                      : line.kind === 'cmd'
                        ? 'text-mist-200'
                        : 'text-mist-300'
                  }
                >
                  {visible}
                  {!complete && <span className="stream-caret ml-0.5" aria-hidden="true" />}
                </span>
                {complete && line.meta && (
                  <span className="text-mist-300 ml-auto font-mono text-xs tabular-nums">
                    {line.meta}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link
          href="/projects"
          className="hero-cta rounded-full bg-[var(--cta-bg)] px-6 py-2.5 text-sm font-semibold text-[var(--cta-fg)] transition-transform hover:-translate-y-0.5"
        >
          进入作品墙 →
        </Link>
        <Link
          href="/projects#access"
          className="hero-cta rounded-full border border-[var(--home-border)] px-6 py-2.5 text-sm font-medium text-[var(--home-text)] transition-colors hover:border-[var(--home-accent)] hover:text-[var(--home-accent)]"
        >
          申请演示入口
        </Link>
      </div>
    </div>
  )
}
