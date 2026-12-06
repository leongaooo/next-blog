import { NextResponse, type NextRequest } from 'next/server'

/**
 * 子域入口：codedigger.leongao.me/* 一律交给 /codedigger 反代处理。
 *
 * 码探服务跑在国内自建服务器上，域名未备案不能直连 80/443，
 * 所以子域只做 CNAME 到本站在 Vercel 的入口，由这里转一道。
 */
const SUBDOMAIN = 'codedigger.leongao.me'

export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').split(':')[0]
  if (host !== SUBDOMAIN) return NextResponse.next()

  const url = req.nextUrl.clone()
  // 子域下也可能带 /codedigger 前缀（旧链接），别再加一次
  if (url.pathname === '/codedigger' || url.pathname.startsWith('/codedigger/')) {
    return NextResponse.next()
  }

  const rest = url.pathname === '/' ? '/' : url.pathname
  url.pathname = `/codedigger${rest}`
  return NextResponse.rewrite(url)
}

export const config = {
  matcher: '/:path*',
}
