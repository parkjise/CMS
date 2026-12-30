'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { publicApi } from '@/lib/api'
import { executeRecaptcha } from '@/lib/recaptcha'
import { CONSULT_OPEN_EVENT as ELEMENT_CONSULT_OPEN } from '@/lib/elementLinks'
import { CONSULT_OPEN_EVENT } from './ConsultOpenLink'
import { hiddenOn, floatingAttrs, type QuickMenuPlacement } from '@/lib/floatingLayout'

export interface QuickLink {
  key: 'naver' | 'kakao' | 'instagram' | 'youtube' | 'blog' | 'location'
  href: string
  label: string
  external?: boolean
}

interface Props {
  tenantSlug: string
  links: QuickLink[]
  /** 간편예약의 상담 분야 */
  topics: string[]
  privacyHref?: string
  /** 스튜디오에서 저장한 자리 · 페이지마다 숨기기 (T-380a) */
  placement?: QuickMenuPlacement
}

const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/

const ICONS: Record<QuickLink['key'] | 'call' | 'reserve' | 'link', ReactNode> = {
  // 고른 퀵메뉴 버튼 (T-380b)
  call: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
  reserve: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
  naver: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M16.273 12.845 7.376 0H0v24h7.727V11.155L16.624 24H24V0h-7.727v12.845z" />
    </svg>
  ),
  kakao: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M12 3c-5.523 0-10 3.582-10 8 0 2.827 1.83 5.309 4.622 6.702l-1.173 4.31a.5.5 0 0 0 .762.535l5.05-3.342c.243.023.49.035.739.035 5.523 0 10-3.582 10-8s-4.477-8-10-8z" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  ),
  blog: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M5 4h8.2c3 0 4.8 1.5 4.8 3.9 0 1.6-.9 2.8-2.3 3.3 1.8.4 2.9 1.8 2.9 3.7 0 2.7-2 4.1-5.2 4.1H5V4zm3.4 2.7v3h3.6c1.2 0 1.9-.5 1.9-1.5s-.7-1.5-1.9-1.5H8.4zm0 5.5v3.4h4.1c1.3 0 2.1-.6 2.1-1.7s-.8-1.7-2.1-1.7H8.4z" />
    </svg>
  ),
  location: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
}

const Check = () => (
  <span className="luma-consult-box" aria-hidden="true">
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5l3.5 3.5L13 4" />
    </svg>
  </span>
)

/**
 * 플로팅 퀵메뉴 · TOP · 간편예약 창 — 목업 components/quick-menu.html · main.js initQuickMenu (T-318a)
 * - 바깥 링크는 SNS 설정 값이 있는 것만 (목업의 라인 · 위챗은 설정 칸이 없어 뺀다)
 * - 간편예약 접수: 문의 API (AD-04 로 들어감, dyna QuickMenu 와 같은 경로)
 * - 예약 안내 · 휴대폰 하단 바의 '상담'도 이 창을 연다 (CONSULT_OPEN_EVENT)
 */
export function QuickMenu({ tenantSlug, links, topics, privacyHref, placement }: Props) {
  const [open, setOpen] = useState(false)
  const [showTop, setShowTop] = useState(false)
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    const onOpen = (e: Event) => {
      e.preventDefault()
      openerRef.current = document.activeElement as HTMLElement | null
      setStatus('')
      setOpen(true)
    }
    window.addEventListener(CONSULT_OPEN_EVENT, onOpen)
    // 스튜디오에서 '간편상담 열기' 링크를 단 글 · 사진 · 버튼 (T-417)
    window.addEventListener(ELEMENT_CONSULT_OPEN, onOpen)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener(CONSULT_OPEN_EVENT, onOpen)
      window.removeEventListener(ELEMENT_CONSULT_OPEN, onOpen)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector('input')?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => {
    setOpen(false)
    openerRef.current?.focus?.()
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement>(':invalid')
    if (invalid) {
      setStatus(invalid.type === 'checkbox' ? '필수 동의 항목에 체크해주세요.' : '필수 항목을 입력해주세요.')
      invalid.focus()
      return
    }
    const data = new FormData(form)
    const phone = String(data.get('phone') ?? '').trim()
    if (!PHONE_RE.test(phone)) {
      setStatus('올바른 휴대폰 번호를 입력해주세요. (예: 010-1234-5678)')
      form.querySelector<HTMLInputElement>('[name="phone"]')?.focus()
      return
    }
    setSubmitting(true)
    try {
      const recaptchaToken = await executeRecaptcha(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY, 'quick_consult_submit')
      await publicApi.post(
        '/inquiries',
        {
          inquiry_type: 'GENERAL',
          name: String(data.get('name') ?? '').trim(),
          phone,
          message: `[간편예약] 상담 분야: ${String(data.get('topic'))} (상담 연락 수신 동의)`,
          recaptcha_token: recaptchaToken ?? undefined,
          // 필수 개인정보 동의 체크박스 — 동의 기록 (T-224)
          privacy_agree: true,
        },
        { params: { tenant_slug: tenantSlug } },
      )
      setStatus('예약 신청이 접수되었습니다. 확인 후 연락드리겠습니다.')
      form.reset()
    } catch {
      setStatus('접수 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setSubmitting(false)
    }
  }

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  if (hiddenOn(placement?.item, placement?.pageKey)) return null
  // 고른 버튼 (T-380b) — 없으면 원래 구성 (간편예약 · SNS · 오시는길 · TOP), 고른 순서대로
  const custom = placement?.buttons ?? null
  const showTopButton = custom ? custom.some((b) => b.key === 'top') : true
  type Row =
    | { kind: 'consult'; key: string; label: string }
    | { kind: 'link'; key: string; icon: keyof typeof ICONS; href: string; label: string; external?: boolean }
  const rows: Row[] = custom
    ? custom.flatMap((b, i): Row[] => {
        if (b.key === 'consult') return [{ kind: 'consult', key: `consult-${i}`, label: b.label }]
        if (b.key === 'top' || !b.href) return []
        return [{ kind: 'link', key: `${b.key}-${i}`, icon: b.key as keyof typeof ICONS, href: b.href, label: b.label, external: b.external }]
      })
    : [
        { kind: 'consult', key: 'consult', label: '간편예약' },
        ...links.map((link): Row => ({ kind: 'link', key: link.key, icon: link.key, href: link.href, label: link.label, external: link.external })),
      ]

  return (
    <>
      <aside
        className={`luma-float-quick${custom && placement?.direction === 'horizontal' ? ' luma-float-quick--row' : ''}`}
        aria-label="빠른 메뉴 및 상단 이동"
        data-floating=""
        data-floating-key="quick_menu"
        {...floatingAttrs(placement?.item)}
      >
        <div className="luma-float-quick__box">
          <ul className="luma-float-quick__list">
            {rows.map((row) =>
              row.kind === 'consult' ? (
            <li className="luma-float-quick__item" key={row.key}>
              <button
                type="button"
                className="luma-float-quick__btn luma-float-quick__btn--primary"
                aria-label="간편 진료예약 신청 열기"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={(e) => {
                  openerRef.current = e.currentTarget
                  setStatus('')
                  setOpen((v) => !v)
                }}
              >
                <div className="luma-float-quick__ico">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                    <path d="M12 14v4" />
                    <path d="M10 16h4" />
                  </svg>
                </div>
                <span>{row.label}</span>
              </button>
            </li>
              ) : (
              <li className="luma-float-quick__item" key={row.key}>
                <a
                  href={row.href}
                  className="luma-float-quick__btn"
                  aria-label={row.external ? `${row.label} (새창)` : row.label}
                  {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  <div className={`luma-float-quick__ico luma-float-quick__ico--${row.icon === 'instagram' ? 'insta' : row.icon}`}>{ICONS[row.icon]}</div>
                  <span>{row.label}</span>
                </a>
              </li>
              )
            )}
          </ul>
        </div>
        {showTopButton && (
        <button
          type="button"
          className={`luma-float-quick__top${showTop ? ' is-visible' : ''}`}
          aria-label="페이지 맨 위로 이동"
          onClick={toTop}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 15l-6-6-6 6" />
          </svg>
          <span>TOP</span>
        </button>
        )}
      </aside>

      <div className={`luma-consult-backdrop${open ? ' is-open' : ''}`} aria-hidden="true" onClick={close} />
      <section
        className={`luma-consult-panel${open ? ' is-open' : ''}`}
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="luma-consult-title"
        aria-hidden={!open}
        inert={!open}
      >
        <button className="luma-consult-panel__close" type="button" aria-label="간편예약 닫기" onClick={close}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <div className="luma-consult-panel__head">
          <span className="luma-consult-panel__badge">FAST APPOINTMENT</span>
          <h2 className="luma-consult-panel__title" id="luma-consult-title">
            간편 예약 · 상담
          </h2>
          <p className="luma-consult-panel__desc">
            희망하시는 진료 항목과 일정을 남겨주시면
            <br />
            확인 후 빠르게 연락드립니다.
          </p>
        </div>
        <form className="luma-consult-panel__form" noValidate onSubmit={onSubmit}>
          <div className="luma-consult-field">
            <input className="luma-consult-input" type="text" id="luma-consult-name" name="name" autoComplete="name" placeholder=" " required />
            <label className="luma-consult-label" htmlFor="luma-consult-name">
              성함을 입력해주세요<span aria-hidden="true">*</span>
            </label>
          </div>
          <div className="luma-consult-field">
            <input className="luma-consult-input" type="tel" id="luma-consult-phone" name="phone" inputMode="tel" autoComplete="tel" placeholder=" " required />
            <label className="luma-consult-label" htmlFor="luma-consult-phone">
              연락처를 입력해주세요 (- 제외)<span aria-hidden="true">*</span>
            </label>
          </div>
          <div className="luma-consult-field luma-consult-field--select">
            <label className="sr-only" htmlFor="luma-consult-topic">
              진료 상담 분야
            </label>
            <select className="luma-consult-input" id="luma-consult-topic" name="topic" required defaultValue="">
              <option value="">진료 상담 분야를 선택해주세요</option>
              {topics.map((t) => (
                <option value={t} key={t}>
                  {t}
                </option>
              ))}
            </select>
            <svg className="luma-consult-arrow" viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1 1l4 4 4-4" />
            </svg>
          </div>
          <div className="luma-consult-agree">
            <input className="luma-consult-check sr-only" type="checkbox" id="luma-consult-agree-call" name="agreeCall" required />
            <label className="luma-consult-check-label" htmlFor="luma-consult-agree-call">
              <Check />
              <span>상담 연락 수신 동의 (필수)</span>
            </label>
          </div>
          <div className="luma-consult-agree">
            <input className="luma-consult-check sr-only" type="checkbox" id="luma-consult-agree-privacy" name="agreePrivacy" required />
            <label className="luma-consult-check-label" htmlFor="luma-consult-agree-privacy">
              <Check />
              <span>개인정보 수집 및 이용 동의 (필수)</span>
            </label>
            {privacyHref && (
              <a className="luma-consult-more" href={privacyHref} target="_blank" rel="noopener noreferrer">
                자세히보기
              </a>
            )}
          </div>
          <p className="luma-consult-status" role="status" aria-live="polite">
            {status}
          </p>
          <button className="luma-consult-submit" type="submit" disabled={submitting}>
            <span>{submitting ? '접수 중…' : '간편예약 신청하기'}</span>
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 10h12M11 5l5 5-5 5" />
            </svg>
          </button>
        </form>
      </section>
    </>
  )
}
