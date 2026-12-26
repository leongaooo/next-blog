import projectsData, { FEATURED_PROJECTS } from '@/data/projectsData'
import siteMetadata from '@/data/siteMetadata'
import Link from '@/components/Link'
import ProjectCard from '@/components/projects/ProjectCard'
import HeroAtlas from '@/components/home/HeroAtlas'
import WeChatCopy from '@/components/WeChatCopy'
import { genPageMetadata } from 'app/seo'
import LionMarkTrad from '@/components/layout/LionMarkTrad'
import { Suspense } from 'react'

export const metadata = genPageMetadata({
  title: '作品与服务交付',
  canonicalPath: '/projects',
  image: '/static/images/projects/ai-graph.png',
})

export default function Projects() {
  const featured = projectsData.filter((p) => FEATURED_PROJECTS.includes(p.title))
  const rest = projectsData.filter((p) => !FEATURED_PROJECTS.includes(p.title))
  // 双数列排满两列；奇数时最后一张落单，才改用整行卡片，避免半边留白
  const hasOdd = rest.length % 2 === 1
  const grid = hasOdd ? rest.slice(0, -1) : rest
  const tail = hasOdd ? rest[rest.length - 1] : undefined
  // 这两个数字都按「卡片上真实挂着什么链接」算，不从技术栈推断
  const demoCount = projectsData.filter((p) => p.demoHref).length
  const repoCount = projectsData.filter((p) => p.href).length

  return (
    <div className="proj-page">
      <section className="proj-hero">
        <div className="proj-seal" aria-hidden="true">
          <LionMarkTrad size={248} animate />
        </div>
        <p className="proj-kicker">EVIDENCE WALL · 2021 — 2026</p>
        <h1 className="proj-h1">作品与服务交付</h1>
        <p className="proj-lede">
          有的是养家的活，有的是半夜想起来非做不可的。做废的也留着——哪一步没过，我写在卡片里。
        </p>
        <ul className="proj-stats">
          <li>
            <strong>{projectsData.length}</strong>
            <span>个项目</span>
          </li>
          <li>
            <strong>{demoCount}</strong>
            <span>个演示入口</span>
          </li>
          <li>
            <strong>{repoCount}</strong>
            <span>个开源仓库</span>
          </li>
          <li>
            <strong>2021</strong>
            <span>起持续交付</span>
          </li>
        </ul>
      </section>

      <section className="proj-atlas" aria-label="Global Atlas 交互演示">
        <div className="proj-atlas-copy">
          <p className="proj-kicker">LIVE DEMO · WEBGL</p>
          <p className="proj-atlas-note">
            点阵地球，12 个枢纽、16
            条航线；能拖、能缩、能点城市看坐标。海岸线、点阵和航线全在本地数据里，不拉外部瓦片。
          </p>
          <p className="proj-atlas-note proj-atlas-note--dim">
            WebGL2 不可用时自动退回 Canvas 2D 静态球面，页面不会空。
          </p>
        </div>
        <div className="proj-atlas-stage">
          <Suspense fallback={<div className="hero2-poster atlas-poster" />}>
            <HeroAtlas />
          </Suspense>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="proj-featured" aria-label="主推项目">
          {featured.map((p, i) => (
            <ProjectCard key={p.title} project={p} index={i} featured />
          ))}
        </section>
      )}

      <section className="proj-grid" aria-label="其他项目">
        {grid.map((p, i) => (
          <ProjectCard key={p.title} project={p} index={i + featured.length} />
        ))}
      </section>

      {tail && (
        <section className="proj-tail" aria-label="最近项目">
          <ProjectCard project={tail} index={featured.length + rest.length - 1} wide />
        </section>
      )}

      <section className="proj-foot" id="access">
        <div className="proj-foot-text">
          <p className="proj-kicker">需要看现场</p>
          <p>
            演示都跑在我自己运维的云主机上：口令单次有效一小时，不开放公开注册。加微信说明要试哪个项目，我把入口和口令发你（一小时有效）；也可以
            <Link href={`mailto:${siteMetadata.email}`}>发邮件</Link>
            ，或约一次 20 分钟的代码走查。
          </p>
        </div>
        <WeChatCopy />
      </section>
    </div>
  )
}
