'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from '@/components/Link'

type Tone = 'kw' | 'id' | 'num' | 'com' | 'hit' | 'dim'
type Seg = { t: string; tone?: Tone }
type CodeLine = { segs: Seg[] }

// 首屏那块终端：不写构建日志，直接摆一段真在跑的 GLSL —— 四行画完一个球
const CODE: CodeLine[] = [
  {
    segs: [
      { t: 'uniform ', tone: 'kw' },
      { t: 'float', tone: 'kw' },
      { t: ' uTime', tone: 'id' },
      { t: '; ' },
      { t: 'uniform ', tone: 'kw' },
      { t: 'vec2', tone: 'kw' },
      { t: ' uRes', tone: 'id' },
      { t: ';' },
    ],
  },
  {
    segs: [
      { t: 'vec2', tone: 'kw' },
      { t: ' p', tone: 'id' },
      { t: ' = (gl_FragCoord.xy * ' },
      { t: '2.0', tone: 'num' },
      { t: ' - uRes) / uRes.y;' },
    ],
  },
  {
    segs: [
      { t: 'float', tone: 'kw' },
      { t: ' d', tone: 'id' },
      { t: ' = length(p) - ' },
      { t: '2.3', tone: 'num' },
      { t: ';' },
      { t: '   // SDF：一个球', tone: 'com' },
    ],
  },
  {
    segs: [
      { t: 'out = ' },
      { t: 'mix', tone: 'hit' },
      { t: '(teal, ink, ' },
      { t: 'smoothstep', tone: 'hit' },
      { t: '(' },
      { t: '0.02', tone: 'num' },
      { t: ', ' },
      { t: '0.0', tone: 'num' },
      { t: ', d));' },
    ],
  },
  {
    segs: [{ t: '// 5,332 dots · 1 draw call · 60fps · 0 deps', tone: 'com' }],
  },
]

const TONE: Record<Tone, string> = {
  kw: 'text-[#5be1c9]',
  id: 'text-[#e9f4f1]',
  num: 'text-[#e8b573]',
  com: 'text-[#7e918e] italic',
  hit: 'text-[#8ff2df]',
  dim: 'text-[#b9c7c4]',
}

const TOTAL_CHARS = CODE.reduce(
  (sum, line) => sum + line.segs.reduce((acc, seg) => acc + seg.t.length, 0),
  0
)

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
          <span className="text-mist-300 ml-2 font-mono text-xs">hero.frag</span>
          <span className="text-mist-300/60 ml-auto font-mono text-[10px] tracking-[0.16em] uppercase">
            glsl · 300 es
          </span>
        </div>
        <div className="hero-code px-4 py-3 font-mono">
          {CODE.map((line, index) => {
            const start = cursor
            const len = line.segs.reduce((acc, seg) => acc + seg.t.length, 0)
            cursor += len
            const shown = Math.max(0, Math.min(len, typed - start))
            if (shown <= 0) return null
            let used = 0
            const done = shown >= len
            return (
              <div key={index} className="flex items-baseline gap-3">
                <span className="text-mist-300/35 w-4 shrink-0 text-right text-[11px] tabular-nums select-none">
                  {index + 1}
                </span>
                <span className="min-w-0 whitespace-pre">
                  {line.segs.map((seg, i) => {
                    const local = Math.max(0, Math.min(seg.t.length, shown - used))
                    used += seg.t.length
                    if (local <= 0) return null
                    return (
                      <span key={i} className={seg.tone ? TONE[seg.tone] : 'text-[#c3d0cd]'}>
                        {seg.t.slice(0, local)}
                      </span>
                    )
                  })}
                  {!done && <span className="stream-caret ml-0.5" aria-hidden="true" />}
                </span>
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
