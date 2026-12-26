import { Suspense } from 'react'
import Link from '@/components/Link'
import HeroStream from '@/components/home/HeroStream'
import HeroAtlas from '@/components/home/HeroAtlas'
import DeliveryRail from '@/components/home/DeliveryRail'
import HeroGlyph from '@/components/home/HeroGlyph'
import EntryGrid from '@/components/home/EntryGrid'
import FeaturedProjects from '@/components/home/FeaturedProjects'
import PostsRail from '@/components/home/PostsRail'
import ContactStrip from '@/components/home/ContactStrip'
import projectsData from '@/data/projectsData'

const MAX_DISPLAY = 3

export default function Home({ posts }) {
  return (
    <div className="text-[var(--home-text)]">
      <section className="home-hero-panel relative mt-6 overflow-hidden rounded-2xl border border-[var(--home-border)] px-4 pt-10 pb-12 sm:px-6 md:px-10 md:pt-14">
        <HeroGlyph />
        <div
          className="hero-grid pointer-events-none absolute inset-0 opacity-25"
          aria-hidden="true"
        />
        <div className="hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        {/* 地球从右栏挪到整块面板背后：放大、压淡，只当底子 */}
        <div className="hero-atlas-bg" aria-hidden="true">
          <Suspense fallback={null}>
            <HeroAtlas variant="backdrop" />
          </Suspense>
        </div>
        <div className="hero-veil" aria-hidden="true" />
        <div className="hero2-layout relative grid grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:gap-14">
          <div className="hero2-copy max-w-[560px] min-w-0">
            <HeroStream />
          </div>
          <div className="hero2-view min-w-0 md:order-last">
            <DeliveryRail />
          </div>
        </div>

        <div className="lanes relative mt-10">
          {[
            {
              n: '01',
              title: 'AI 产品 · Agent',
              note: '模型接成能交付的产品，不是演示。',
            },
            {
              n: '02',
              title: '前端工程 · Design Engineer',
              note: '设计稿到能跑的界面，中间不丢。',
            },
            {
              n: '03',
              title: '3D · 数据可视化',
              note: 'Three.js、Cesium、大屏，都能上手。',
            },
          ].map((lane) => (
            <div key={lane.n} className="lane">
              <span className="lane-index">{lane.n}</span>
              <p className="lane-title">{lane.title}</p>
              <p className="lane-note">{lane.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4">
        <EntryGrid
          entries={[
            {
              href: '/projects',
              label: '作品',
              count: `${projectsData.length} 个项目`,
              detail: '3D 建模工具、OCR 工作台、Cesium 组件库 —— 能点开的优先。',
            },
            {
              href: '/about',
              label: '关于',
              count: '经历与做法',
              detail: '前端出身，OA、设备、3D、AI 都自己趟过一遍，现在还在趟。',
            },
            {
              href: '/blog',
              label: '文章',
              count: `${posts.length} 篇`,
              detail: '多是踩完坑回来写的：选了什么，又放弃了什么。',
            },
          ]}
        />
      </section>

      <section className="mt-16">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--home-strong)]">
            精选作品
          </h2>
          <Link
            href="/projects"
            className="section-head-link tap-inline text-xs font-medium text-[var(--home-subtle)] hover:text-[var(--home-accent)]"
          >
            全部作品 →
          </Link>
        </div>
        <FeaturedProjects />
      </section>

      <section className="mt-16">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--home-strong)]">
            最新写作
          </h2>
          <Link
            href="/blog"
            className="section-head-link tap-inline text-xs font-medium text-[var(--home-subtle)] hover:text-[var(--home-accent)]"
          >
            全部文章 →
          </Link>
        </div>
        <PostsRail posts={posts.slice(0, MAX_DISPLAY)} />
      </section>

      <section className="mt-16">
        <ContactStrip />
      </section>
    </div>
  )
}
