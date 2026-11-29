import type { Project } from '@/data/projectsData'

type Props = {
  project: Project
  index: number
  featured?: boolean
  wide?: boolean
}

export default function ProjectCard({ project, index, featured = false, wide = false }: Props) {
  const no = String(index + 1).padStart(2, '0')

  return (
    <article
      className={[
        'proj-card',
        featured || wide ? 'proj-card--wide' : '',
        wide ? 'proj-card--wide--tail' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={project.imgSrc ? 'proj-media proj-media--img' : 'proj-media'}>
        {project.imgSrc ? (
          project.imgSrcLight ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="cover-dark"
                src={project.imgSrc}
                alt={project.imgAlt ?? ''}
                width={1200}
                height={675}
                loading="lazy"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="cover-light"
                src={project.imgSrcLight}
                alt={project.imgAlt ?? ''}
                width={1200}
                height={675}
                loading="lazy"
              />
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.imgSrc} alt={project.imgAlt ?? ''} loading="lazy" />
          )
        ) : (
          <div className="proj-cover" aria-hidden="true">
            <span className="proj-cover-ghost">{no}</span>
            <span className="proj-cover-rule" />
            {(project.coverMeta || project.stack?.length) && (
              <span className="proj-cover-meta">
                {project.coverMeta ?? project.stack?.slice(0, 3).join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="proj-body">
        <div className="proj-meta">
          <span aria-hidden="true">{no}</span>
          {project.year && <span>{project.year}</span>}
          {(project.demoHref || project.badge) && (
            <span className="proj-badge font-mono text-[10px] tracking-wider">
              {/* 角标只写入口类型（DEMO / 口令），不替服务健康背书 */}
              {project.badge ?? (project.demoHref ? 'DEMO' : null)}
            </span>
          )}
        </div>

        <h2 className="proj-title">{project.title}</h2>

        {project.highlight && <p className="proj-highlight">{project.highlight}</p>}

        <p className="proj-desc">{project.description}</p>

        {project.stack && project.stack.length > 0 && (
          <ul className="proj-stack" aria-label="技术栈">
            {project.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}

        <div className="proj-actions">
          {project.demoHref && (
            <a
              className="proj-link proj-link--primary"
              href={project.demoHref}
              aria-label={`${project.title}：${project.demoLabel ?? '在线体验'}`}
            >
              {project.demoLabel ?? '在线体验'} <span aria-hidden="true">↗</span>
            </a>
          )}
          {project.href && (
            <a className="proj-link" href={project.href} aria-label={`${project.title}：源码仓库`}>
              源码 <span aria-hidden="true">↗</span>
            </a>
          )}
          {project.npmHref && (
            <a className="proj-link" href={project.npmHref} aria-label={`${project.title}：npm 包`}>
              npm <span aria-hidden="true">↗</span>
            </a>
          )}
          {project.caseHref && (
            <a
              className="proj-link"
              href={project.caseHref}
              aria-label={`${project.title}：交付复盘`}
            >
              {project.caseLabel ?? '复盘'} <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
