/**
 * 把 @layer 摊平。
 *
 * Tailwind v4 的产物整份包在 `@layer theme / base / components / utilities` 里。
 * 层叠层（Cascade Layers）要 Chromium 99+ / Safari 15.4+ 才认，再老的手机
 * 自带浏览器会把整块 layer 直接丢掉——表现就是"样式没加载出来、布局塌了"。
 *
 * 摊平后规则按原文件顺序落地，而 Tailwind 的层序本身就是 theme → base →
 * components → utilities，所以先后顺序没变，只是不再依赖 @layer 这个语法。
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

/** 从 openIndex（指向 '{'）开始，找到配对的 '}' 下标 */
function matchBrace(css, openIndex) {
  let depth = 0
  for (let i = openIndex; i < css.length; i += 1) {
    const ch = css[i]
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

export function flattenLayers(css) {
  // 1) 去掉 @layer a, b, c; 这种只声明顺序、没有内容块的语句
  let output = css.replace(/@layer\s+[^{;]+;/g, '')

  // 2) 把 @layer name { ... } 的内容原地展开（可能嵌套多层，循环到没有为止）
  for (let guard = 0; guard < 10; guard += 1) {
    const start = output.search(/@layer\s+[^{;]+\{/)
    if (start === -1) break
    const openIndex = output.indexOf('{', start)
    const closeIndex = matchBrace(output, openIndex)
    if (closeIndex === -1) break
    const inner = output.slice(openIndex + 1, closeIndex)
    output = output.slice(0, start) + inner + output.slice(closeIndex + 1)
  }

  return output
}

async function flattenBuildCss(dir = '.next/static/css') {
  let files = []
  try {
    files = await readdir(dir)
  } catch {
    return 0
  }

  let touched = 0
  for (const file of files) {
    if (!file.endsWith('.css')) continue
    const full = path.join(dir, file)
    const before = await readFile(full, 'utf8')
    if (!before.includes('@layer')) continue
    const after = flattenLayers(before)
    if (after !== before) {
      await writeFile(full, after)
      touched += 1
    }
  }
  return touched
}

export default flattenBuildCss

if (process.argv[1]?.endsWith('flatten-layers.mjs')) {
  flattenBuildCss().then((n) => console.log(`flatten-layers: ${n} 个 CSS 文件已摊平`))
}
