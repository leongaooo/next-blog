// 临时探针：从 Vercel 侧测源站 80 / 443 的可达性。定位完即删。
import { NextResponse } from 'next/server'
import http from 'node:http'
import https from 'node:https'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function probe(mod: typeof http | typeof https, url: string, timeoutMs = 4000) {
  return new Promise<string>((resolve) => {
    const req = mod.request(
      url,
      { method: 'GET', timeout: timeoutMs, rejectUnauthorized: false },
      (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve(`${res.statusCode} ${body.trim().slice(0, 20)}`))
      }
    )
    req.on('timeout', () => {
      req.destroy()
      resolve('timeout')
    })
    req.on('error', (e: NodeJS.ErrnoException) => resolve(`err:${e.code ?? e.message}`))
    req.end()
  })
}

export async function GET() {
  const rounds: Record<string, string>[] = []
  for (let i = 0; i < 3; i++) {
    const [p80, p443] = await Promise.all([
      probe(http, 'http://154.8.178.202/'),
      probe(https, 'https://154.8.178.202/probe'),
    ])
    rounds.push({ http80: p80, https443: p443 })
  }
  return NextResponse.json({ region: process.env.VERCEL_REGION ?? 'unknown', rounds })
}
