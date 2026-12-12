import { NextResponse, type NextRequest } from 'next/server'

/**
 * 项目子域入口。
 *
 * 服务跑在国内自建服务器、域名又备案不了，所以子域一律 CNAME 到本站（Vercel），
 * 由这里按 host 转给对应的项目：
 * - codedigger：动态服务（本地模型 + SSE），转给 /codedigger 的同源反代
 * - aigraph   ：单文件静态站，站内就有同一份构建，直接吐 /ai-graph/index.html（带连字符的旧写法也兼容）
 */
const SUBDOMAIN_ROUTES: Record<string, string> = {
  'codedigger.leongao.me': '/codedigger',
  'aigraph.leongao.me': '/ai-graph/index.html',
  'ai-graph.leongao.me': '/ai-graph/index.html',
}

export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').split(':')[0]
  const target = SUBDOMAIN_ROUTES[host]
  if (!target) return NextResponse.next()

  const url = req.nextUrl.clone()

  // 判定卡是纯静态页（跑在 public 里，不碰源站）。
  // 海外到国内源站的链路会整段断掉，内容页不该跟着一起死；
  // 目录请求在这里补成 index.html，静态文件不必依赖函数反代。
  if (host === 'codedigger.leongao.me') {
    if (url.pathname === '/cards' || url.pathname === '/cards/') {
      url.pathname = '/codedigger/cards/index.html'
      return NextResponse.rewrite(url)
    }
    if (url.pathname.startsWith('/cards/')) {
      url.pathname = `/codedigger${url.pathname}`
      return NextResponse.rewrite(url)
    }
    // 实战记录页同理：三篇文章的索引，纯静态，不依赖源站
    if (url.pathname === '/writing' || url.pathname === '/writing/') {
      url.pathname = '/codedigger/writing/index.html'
      return NextResponse.rewrite(url)
    }
    if (url.pathname.startsWith('/writing/')) {
      url.pathname = `/codedigger${url.pathname}`
      return NextResponse.rewrite(url)
    }
  }

  // 子域下也可能带着原来的路径前缀（旧链接），别再加一次
  if (
    target === '/codedigger' &&
    (url.pathname === '/codedigger' || url.pathname.startsWith('/codedigger/'))
  ) {
    return NextResponse.next()
  }

  // public 不做目录索引，根路径得显式补上 index.html，
  // 这样首页是静态的，只有 /api/* 才走反代。
  if (host === 'codedigger.leongao.me' && (url.pathname === '/' || url.pathname === '')) {
    url.pathname = '/codedigger/index.html'
    return NextResponse.rewrite(url)
  }

  // 动态服务要保留子路径（/api/map、/style.css 都在根下），
  // 单文件静态站则任何路径都吐同一份 HTML（hash 路由由前端处理）
  url.pathname = target.endsWith('.html') ? target : `${target}${url.pathname}`
  return NextResponse.rewrite(url)
}

export const config = {
  matcher: '/:path*',
}
