/**
 * 码探 CodeDigger 同源反代。
 *
 * 服务跑在自建服务器（本地模型 + SSE），这里把 /codedigger/* 透传到它，
 * 让人在 leongao.me 域名下直接使用，不必跳到裸 IP。
 * 用 route handler 而不是 next.config 的 rewrite：需要保留尾斜杠、透传 cookie，
 * 并且让 SSE 流式响应原样往外吐，不被缓冲。
 *
 * 2026-12-12：海外到广州的国际链路在晚高峰会间歇性握手失败（ConnectTimeout），
 * 一次失败就往前端吐空 500，用户只看到"添加失败"。这里补三件事：
 * 单次 8 秒超时、连接失败最多重试 3 次、彻底失败时返回可读 JSON。
 */
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// 本地小模型偶尔要几秒才吐完，给足函数时长，别把 SSE 拦腰截断
export const maxDuration = 60

const ORIGIN = 'http://154.8.178.202'
const PREFIX = '/codedigger'
const ATTEMPT_TIMEOUT_MS = 8000
const MAX_RETRIES = 3

const PASS_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'cookie',
  'user-agent',
  'x-requested-with',
  'x-forwarded-for',
  'x-real-ip',
  'x-sid',
]

// 这些由 fetch/代理层自己处理，透传反而会破坏流式与压缩
const SKIP_RESPONSE_HEADERS = [
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
]

type Ctx = { params: Promise<{ path?: string[] }> }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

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
    // 先读成 ArrayBuffer，重试时才能重放同一个 body
    init.body = await req.arrayBuffer()
  }

  let upstream: Response | undefined
  let lastError = ''

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      upstream = await fetch(target, { ...init, signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS) })
      break
    } catch (err) {
      const cause = (err as { cause?: { code?: string; message?: string } })?.cause
      lastError = cause?.code ?? cause?.message ?? (err as Error).message ?? 'unknown'
      if (attempt < MAX_RETRIES) await sleep(300 * (attempt + 1))
    }
  }

  // 连不上时明确告诉用户，而不是吐一个空 body 的 500
  if (!upstream) {
    return NextResponse.json(
      { error: `源站暂时连不上（${lastError}），稍等十秒再点一次` },
      { status: 502, headers: { 'cache-control': 'no-store' } }
    )
  }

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
