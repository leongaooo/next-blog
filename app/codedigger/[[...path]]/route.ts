/**
 * 码探 CodeDigger 同源反代。
 *
 * 服务跑在自建服务器（本地模型 + SSE），这里把 /codedigger/* 透传到它，
 * 让人在 leongao.me 域名下直接使用，不必跳到裸 IP。
 * 用 route handler 而不是 next.config 的 rewrite：需要保留尾斜杠、透传 cookie，
 * 并且让 SSE 流式响应原样往外吐，不被缓冲。
 */
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// 本地小模型偶尔要几秒才吐完，给足函数时长，别把 SSE 拦腰截断
export const maxDuration = 60

const ORIGIN = 'http://154.8.178.202'
const PREFIX = '/codedigger'

const PASS_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'cookie',
  'user-agent',
  'x-requested-with',
]

// 这些由 fetch/代理层自己处理，透传反而会破坏流式与压缩
const SKIP_RESPONSE_HEADERS = [
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
]

type Ctx = { params: Promise<{ path?: string[] }> }

async function forward(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  const url = new URL(req.url)

  // 统一带尾斜杠：页面内的资源是相对路径，少了斜杠会解析到上一层
  if (url.pathname === PREFIX) {
    return NextResponse.redirect(new URL(`${PREFIX}/${url.search}`, req.url), 308)
  }

  const target = `${ORIGIN}${PREFIX}/${(path ?? []).join('/')}${url.search}`

  const headers = new Headers()
  for (const key of PASS_REQUEST_HEADERS) {
    const value = req.headers.get(key)
    if (value) headers.set(key, value)
  }

  const init: RequestInit = { method: req.method, headers, redirect: 'manual' }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = await req.arrayBuffer()
  }

  const upstream = await fetch(target, init)

  const outHeaders = new Headers()
  upstream.headers.forEach((value, key) => {
    if (key.startsWith('access-control-')) return
    if (SKIP_RESPONSE_HEADERS.includes(key)) return
    if (key === 'set-cookie') return
    outHeaders.append(key, value)
  })

  // 上游以为自己在根路径，cookie 写成 Path=/。
  // 走 www 的子路径时收窄到 /codedigger，避免 sid 被整站带上；
  // 走子域时浏览器看到的就是根路径，必须保持 Path=/，否则浏览器根本不会回传它。
  const host = (req.headers.get('host') ?? '').split(':')[0]
  const cookiePath = host === 'codedigger.leongao.me' ? '/' : '/codedigger'
  for (const cookie of upstream.headers.getSetCookie?.() ?? []) {
    outHeaders.append('set-cookie', cookie.replace(/;\s*Path=\//i, `; Path=${cookiePath}`))
  }

  return new Response(upstream.body, { status: upstream.status, headers: outHeaders })
}

export { forward as GET, forward as POST, forward as HEAD }
