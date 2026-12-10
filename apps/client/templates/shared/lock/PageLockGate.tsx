'use client'

/**
 * 잠긴 페이지 잠금 화면 (T-306, Phase 27 PM-02) — 테마형 · 코드형 템플릿 공용.
 * 비밀번호를 맞히거나 회원으로 로그인돼 있으면 토큰을 세션 쿠키에 두고 화면을 다시 부른다
 * (서버가 그 토큰으로 섹션을 받아 그린다 — lib/pageAccess).
 */
import './page-lock.css'

import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { memberLoginHref } from '@/components/board/useMemberBoard'
import { browserApiBase } from '@/lib/apiBase'
import { memberAuthHeader, useIsMember, useMemberStore } from '@/lib/memberStore'
import { type PageLock, memberTokenCookie, pageTokenCookie } from '@/lib/pageAccess'
import { sitePath } from '@/lib/siteHost'

interface PageLockGateProps {
  tenantSlug: string
  pageKey: string
  title: string
  lock: PageLock
  /** 방문자 회원 기능 — 꺼져 있으면 회원만 페이지는 아무도 못 본다 */
  memberEnabled: boolean
}

/** 세션 쿠키 — 브라우저를 닫으면 사라진다 */
const setSessionCookie = (name: string, value: string) => {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${secure}`
}

const MSG_WRONG = '비밀번호가 맞지 않아요.'
const MSG_TOO_MANY = '여러 번 틀렸어요. 1분 뒤 다시 입력해 주세요.'
const MSG_FAILED = '확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.'

export function PageLockGate({
  tenantSlug,
  pageKey,
  title,
  lock,
  memberEnabled,
}: PageLockGateProps) {
  return (
    <section className="page-lock" aria-labelledby="page-lock-title">
      <div className="page-lock__card">
        <span className="page-lock__icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="28"
            height="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <rect x="4" y="10.5" width="16" height="10" rx="2" />
            <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        <h2 id="page-lock-title" className="page-lock__title">
          {title}
        </h2>
        {lock.level === 'PASSWORD' ? (
          <PasswordForm tenantSlug={tenantSlug} pageKey={pageKey} />
        ) : (
          <MembersOnly tenantSlug={tenantSlug} lock={lock} memberEnabled={memberEnabled} />
        )}
      </div>
    </section>
  )
}

function PasswordForm({ tenantSlug, pageKey }: { tenantSlug: string; pageKey: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!password) {
      setError('비밀번호를 입력해 주세요.')
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      const res = await fetch(
        `${browserApiBase()}/public/site/${encodeURIComponent(tenantSlug)}/pages/unlock`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ page_key: pageKey, password }),
        }
      )
      if (!res.ok) {
        setError(res.status === 401 ? MSG_WRONG : res.status === 429 ? MSG_TOO_MANY : MSG_FAILED)
        setBusy(false)
        return
      }
      const body = (await res.json()) as { data: { token: string } }
      setSessionCookie(pageTokenCookie(tenantSlug, pageKey), body.data.token)
      router.refresh()
    } catch {
      setError(MSG_FAILED)
      setBusy(false)
    }
  }

  return (
    <form className="page-lock__form" onSubmit={(e) => void submit(e)} noValidate>
      <p className="page-lock__text">비밀번호를 입력해야 볼 수 있는 페이지예요.</p>
      <label className="page-lock__label" htmlFor="page-lock-password">
        페이지 비밀번호
      </label>
      <input
        id="page-lock-password"
        className="page-lock__input"
        type="password"
        autoComplete="off"
        maxLength={100}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'page-lock-error' : undefined}
      />
      {error && (
        <p id="page-lock-error" className="page-lock__error" role="alert">
          {error}
        </p>
      )}
      <button className="page-lock__button" type="submit" disabled={busy}>
        {busy ? '확인 중…' : '확인'}
      </button>
    </form>
  )
}

function MembersOnly({
  tenantSlug,
  lock,
  memberEnabled,
}: {
  tenantSlug: string
  lock: PageLock
  memberEnabled: boolean
}) {
  const router = useRouter()
  const isMember = useIsMember(tenantSlug)
  const ready = useMemberStore((s) => s.slug === tenantSlug && s.status === 'ready')
  const [checking, setChecking] = useState(memberEnabled && lock.status === 'login')
  const [loginHref, setLoginHref] = useState(() => sitePath(tenantSlug, '/member/login'))
  const tried = useRef(false)

  useEffect(() => setLoginHref(memberLoginHref(tenantSlug)), [tenantSlug])

  useEffect(() => {
    if (!memberEnabled || lock.status !== 'login') return
    if (!ready) return
    if (!isMember || tried.current) {
      setChecking(false)
      return
    }
    tried.current = true
    void memberAuthHeader(tenantSlug).then((headers) => {
      const token = headers.Authorization?.replace(/^Bearer /, '')
      // 같은 토큰으로 이미 거절당했으면 다시 부르지 않는다
      if (!token || token === lock.sentMemberToken) {
        setChecking(false)
        return
      }
      setSessionCookie(memberTokenCookie(tenantSlug), token)
      router.refresh()
    })
  }, [memberEnabled, ready, isMember, tenantSlug, lock, router])

  if (!memberEnabled || lock.status === 'forbidden') {
    return <p className="page-lock__text">이 페이지를 볼 수 있는 권한이 없어요.</p>
  }
  if (checking) {
    return (
      <p className="page-lock__text" role="status">
        로그인 상태를 확인하고 있어요…
      </p>
    )
  }
  return (
    <>
      <p className="page-lock__text">회원만 볼 수 있는 페이지예요. 로그인해 주세요.</p>
      <a className="page-lock__button" href={loginHref}>
        로그인
      </a>
    </>
  )
}
