'use client'

import { useEffect, useMemo, useState } from 'react'

type Step = 'start' | 'code' | 'issued'

function fmtLeft(seconds: number) {
  const s = Math.max(0, seconds)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`
}

export default function ClaimForm() {
  const [step, setStep] = useState<Step>('start')
  const [code, setCode] = useState('')
  const [pass, setPass] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const left = useMemo(() => fmtLeft(expiresAt - now), [expiresAt, now])
  const expired = expiresAt > 0 && expiresAt - now <= 0

  async function sendCode() {
    if (busy || wait > 0) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/claim/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!data.ok) {
        setError(data.error || '发送失败。')
      } else {
        setStep('code')
        setWait(45)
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
        body: JSON.stringify({ code }),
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

        {step === 'start' && (
          <>
            <h1 className="claim-title">领一个口令</h1>
            <p className="claim-sub">
              点一下，验证码发到本人邮箱 <span className="claim-mono">616***@qq.com</span>
              ，填回来就出口令。
            </p>
            <button className="claim-btn" onClick={sendCode} disabled={busy || wait > 0}>
              {busy ? '发送中…' : wait > 0 ? `请稍等 ${wait}s` : '获取验证码'}
            </button>
          </>
        )}

        {step === 'code' && (
          <>
            <h1 className="claim-title">输入验证码</h1>
            <p className="claim-sub">6 位码已发出，10 分钟内有效，只能用一次。</p>
            <label className="claim-label" htmlFor="claim-code">
              验证码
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
              onClick={sendCode}
              disabled={busy || wait > 0}
            >
              {wait > 0 ? `重新发送（${wait}s）` : '重新发送验证码'}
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
                setStep('start')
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
