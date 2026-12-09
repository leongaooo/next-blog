'use client'

import { useEffect, useMemo, useState } from 'react'

type Step = 'email' | 'code' | 'issued'

function fmtLeft(seconds: number) {
  const s = Math.max(0, seconds)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`
}

export default function ClaimPage() {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [pass, setPass] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])

  const left = useMemo(() => fmtLeft(expiresAt - now), [expiresAt, now])
  const expired = expiresAt > 0 && expiresAt - now <= 0

  async function sendCode() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/claim/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!data.ok) {
        setError(data.error || '发送失败。')
      } else {
        setStep('code')
      }
    } catch {
      setError('网络不行，稍后再试。')
    } finally {
      setBusy(false)
    }
  }

  async function verify() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/claim/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      })
      const data = await res.json()
      if (!data.ok) {
        setError(data.error || '验证失败。')
      } else {
        setPass(data.code)
        setExpiresAt(data.expires_at)
        setStep('issued')
      }
    } catch {
      setError('网络不行，稍后再试。')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pass)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setError('复制失败，手动选一下。')
    }
  }

  return (
    <main className="claim-shell">
      <div className="claim-card">
        <p className="claim-eyebrow">leongao.me · 口令</p>

        {step === 'email' && (
          <>
            <h1 className="claim-title">认领一个口令</h1>
            <p className="claim-sub">先用本人邮箱收一条验证码，通过后才会生成 8 位口令。</p>
            <label className="claim-label" htmlFor="claim-email">
              邮箱
            </label>
            <input
              id="claim-email"
              className="claim-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="只有白名单里的邮箱能收到验证码"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendCode()}
            />
            <button className="claim-btn" onClick={sendCode} disabled={busy}>
              {busy ? '发送中…' : '发送验证码'}
            </button>
          </>
        )}

        {step === 'code' && (
          <>
            <h1 className="claim-title">输入验证码</h1>
            <p className="claim-sub">
              已发往 <span className="claim-mono">{email}</span>，10 分钟内有效，只能用一次。
            </p>
            <label className="claim-label" htmlFor="claim-code">
              6 位验证码
            </label>
            <input
              id="claim-code"
              className="claim-input claim-input-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && verify()}
            />
            <button className="claim-btn" onClick={verify} disabled={busy}>
              {busy ? '验证中…' : '验证并领取口令'}
            </button>
            <button
              className="claim-btn claim-btn-ghost"
              onClick={() => {
                setStep('email')
                setCode('')
                setError('')
              }}
            >
              换个邮箱
            </button>
          </>
        )}

        {step === 'issued' && (
          <>
            <h1 className="claim-title">口令已生成</h1>
            <p className="claim-sub">发给对方即可，一小时内有效，过期自动失效。</p>
            <div className="claim-pass">{pass}</div>
            <p className="claim-left">{expired ? '已过期，重新领一个。' : `剩余 ${left}`}</p>
            <button className="claim-btn" onClick={copy}>
              {copied ? '已复制' : '复制口令'}
            </button>
            <button
              className="claim-btn claim-btn-ghost"
              onClick={() => {
                setStep('email')
                setCode('')
                setPass('')
                setExpiresAt(0)
                setError('')
              }}
            >
              再领一个
            </button>
          </>
        )}

        {error && <p className="claim-error">{error}</p>}
        <p className="claim-note">同一邮箱 45 秒内只能发一次；同一 IP 10 分钟内最多 3 次。</p>
      </div>
    </main>
  )
}
