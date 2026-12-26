/**
 * 「跑在哪」：同一套能力落在哪些终端上，外加一行核心技术栈。
 * 只在关于页用，别处要复用再抽到 components/ui。
 */
const platforms = ['Web', 'Windows', 'Android', 'iOS', 'TUI']

export default function PlatformStrip() {
  return (
    <div className="platform-strip">
      <ul className="platform-chips">
        {platforms.map((platform) => (
          <li key={platform} className="platform-chip">
            {platform}
          </li>
        ))}
      </ul>
      <p className="platform-note">
        核心：TypeScript · Go · Rust · Python ｜ 3D 与可视化：Three.js · WebGL · Cesium · ECharts
      </p>
    </div>
  )
}
