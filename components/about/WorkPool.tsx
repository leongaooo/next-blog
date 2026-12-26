import Link from '@/components/Link'
import type { CSSProperties } from 'react'

/**
 * 关于页的「作品池」：一圈圆片代表手上的项目，整体一个链接进作品页。
 *
 * 纯 CSS 动画（不做 JS 钩子），小圆片沿轨道慢慢转，字母反向自转保持正着，
 * 停手悬停即暂停；不支持的浏览器里就是一张静态的节点图，照样能点。
 */
const NODES = [
  { code: 'CD', name: '码探 CodeDigger', orbit: 'outer', angle: 0 },
  { code: 'AG', name: 'ai-graph', orbit: 'outer', angle: 72 },
  { code: 'CK', name: 'cesium-kit', orbit: 'outer', angle: 144 },
  { code: 'OC', name: 'obscura-ocr', orbit: 'outer', angle: 216 },
  { code: 'TF', name: '循迹 tapflow', orbit: 'outer', angle: 288 },
  { code: 'IM', name: 'intent-memory', orbit: 'inner', angle: 0 },
  { code: 'PM', name: 'proxy-manager', orbit: 'inner', angle: 120 },
  { code: 'ST', name: 'SvgToThreeModel', orbit: 'inner', angle: 240 },
] as const

const ORBITS = [
  { key: 'outer', radius: '42cqw' },
  { key: 'inner', radius: '26cqw' },
] as const

export default function WorkPool() {
  return (
    <Link
      href="/projects"
      className="pool"
      aria-label="作品池：8 个项目，进入作品目录"
      title="进入作品池"
    >
      <span className="pool-ring pool-ring--outer" aria-hidden="true" />
      <span className="pool-ring pool-ring--inner" aria-hidden="true" />
      <span className="pool-pulse" aria-hidden="true" />
      <span className="pool-core">
        <b>{NODES.length}</b>
        <i>个项目</i>
      </span>
      {ORBITS.map((orbit) => (
        <span key={orbit.key} className={`pool-orbit pool-orbit--${orbit.key}`} aria-hidden="true">
          {NODES.filter((node) => node.orbit === orbit.key).map((node) => (
            <span
              key={node.code}
              className="pool-node"
              title={node.name}
              style={
                {
                  '--a': `${node.angle}deg`,
                  '--r': orbit.radius,
                } as CSSProperties
              }
            >
              <em>{node.code}</em>
            </span>
          ))}
        </span>
      ))}
    </Link>
  )
}
