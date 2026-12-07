'use client'

import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { GlyphMatrix } from '@/components/ui/glyph-matrix'

/**
 * 全站页面顶部的字形底纹层。
 *
 * 定位在文档顶端、约一屏高，随页面滚走，只铺在每个路由的首屏；
 * 不做 fixed，避免长文阅读时整页都有移动的底纹。
 */
export default function GlyphBackdrop() {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const color = !mounted ? '#6b7280' : resolvedTheme === 'dark' ? '#5be1c9' : '#0f6b5e'

  return (
    <div className="page-atmosphere" aria-hidden="true">
      <GlyphMatrix
        className="page-atmosphere-canvas"
        glyphs="01·•+*/<>=:."
        cellSize={24}
        mutationRate={0.018}
        interval={150}
        fadeBottom={0.3}
        color={color}
        spotlightRadius={200}
        spotlightStrength={2.6}
      />
      <div className="page-atmosphere-veil" />
    </div>
  )
}
