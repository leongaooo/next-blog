import TOCInline from 'pliny/ui/TOCInline'
import type { MDXComponents } from 'mdx/types'
import type { ReactNode } from 'react'
import Image from './Image'
import CustomLink from './Link'
import TableWrapper from './TableWrapper'
import CodeBlock from './CodeBlock'

export const components: MDXComponents = {
  Image,
  TOCInline,
  a: CustomLink,
  pre: CodeBlock,
  table: TableWrapper,
  ProjectList,
  Project,
}

/** 关于页的项目清单：一行一个条目，名字可点、右侧写类型、下面一句说明。 */
export function ProjectList({ children }: { children: ReactNode }) {
  return <ul className="about-projects">{children}</ul>
}

export function Project({
  name,
  href,
  meta,
  children,
}: {
  name: string
  href?: string
  meta?: string
  children: ReactNode
}) {
  return (
    <li className="about-project">
      <div className="about-project-head">
        {href ? (
          <CustomLink href={href} className="about-project-name">
            {name}
          </CustomLink>
        ) : (
          <span className="about-project-name">{name}</span>
        )}
        {meta ? <span className="about-project-meta">{meta}</span> : null}
      </div>
      <div className="about-project-desc">{children}</div>
    </li>
  )
}
