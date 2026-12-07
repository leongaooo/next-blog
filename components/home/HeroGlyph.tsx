'use client'

import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { GlyphMatrix } from '@/components/ui/glyph-matrix'

/**
 * hero 面板内的字形层：从面板顶边往下渗，到正文区之前化开。
 * 与整页氛围层同源，但单独一层，浓度更高一点，让首屏本身有质感。
 */
export default function HeroGlyph() {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const color = !mounted ? '#6b7280' : resolvedTheme === 'dark' ? '#5be1c9' : '#0f6b5e'

  return (
    <GlyphMatrix
      className="hero-glyph-canvas"
      glyphs="01·•+*/<>=:."
      cellSize={26}
      mutationRate={0.03}
      interval={130}
      fadeBottom={0.55}
      color={color}
      spotlightRadius={160}
      spotlightStrength={1.6}
    />
  )
}
