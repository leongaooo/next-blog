import projectsData from '@/data/projectsData'

/**
 * 首屏右栏的「最近交付」：四条真条目，一条竖线跑光。
 * 链接从 projectsData 里取，标题对不上就退回作品页，不手写 URL。
 */
const PICKS: { title: string; note: string; meta: string }[] = [
  { title: 'obscura-ocr', note: '自托管 OCR 工作台', meta: '已上线' },
  { title: 'cesium-kit', note: 'Cesium 组件库', meta: '67★' },
  { title: 'ai-graph', note: '把图编译成 SVG', meta: '35★' },
  { title: '码探 CodeDigger', note: '只读代码库 Agent', meta: 'DEMO' },
]

export default function DeliveryRail() {
  const items = PICKS.map((pick) => {
    const project = projectsData.find((p) => p.title === pick.title)
    return { ...pick, href: project?.href ?? '/projects' }
  })

  return (
    <div className="rail">
      <p className="rail-kicker">LATEST DELIVERY</p>
      <ol className="rail-list">
        {items.map((item) => {
          const external = item.href.startsWith('http')
          return (
            <li key={item.title} className="rail-item">
              <a
                className="rail-link"
                href={item.href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                <span className="rail-title">{item.title}</span>
                <span className="rail-meta">{item.meta}</span>
                <span className="rail-note">{item.note}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
