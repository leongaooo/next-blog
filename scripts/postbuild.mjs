import rss from './rss.mjs'
import flattenBuildCss from './flatten-layers.mjs'

async function postbuild() {
  await rss()
  const n = await flattenBuildCss()
  console.log(`flatten-layers: ${n} 个 CSS 文件已摊平 @layer`)
}

postbuild()
