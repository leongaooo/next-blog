import { NextResponse } from 'next/server'

const upstream = () => (process.env.GATE_URL || '').replace(/\/$/, '')

export async function POST(request: Request) {
  const base = upstream()
  if (!base) {
    return NextResponse.json(
      { ok: false, error: '入口还没接通：部署环境里缺 GATE_URL。' },
      { status: 503 }
    )
  }

  let body: { email?: string; code?: string } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: '请求格式不对。' }, { status: 400 })
  }

  const form = new URLSearchParams({
    email: String(body.email || ''),
    code: String(body.code || '').trim(),
    fmt: 'json',
  })
  const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || ''

  try {
    const res = await fetch(`${base}/claim/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
      },
      body: form.toString(),
      cache: 'no-store',
    })
    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ ok: false, error: '服务暂时连不上，稍后再试。' }, { status: 502 })
  }
}
