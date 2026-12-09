'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getJson, getString } from '@/lib/sectionSettings'
import { policyHref } from '@/lib/sitePolicy'
import { publicApi } from '@/lib/api'
import { executeRecaptcha } from '@/lib/recaptcha'
import { memberAuthHeader } from '@/lib/memberStore'
import type { PublicSnsSettings } from '@/lib/publicSite.types'
import type { CodeSectionProps } from '../../../shared/contracts'
import { digitsOnly, formatPhone } from '../../../shared/board/formValidation'
import { TemplateText } from '../../../shared/TemplateText'
import { ArrowIcon } from '../ArrowIcon'
import { businessHours } from '../sections/Location'
import { IMG, telHref } from './parts'

type Mode = 'reservation' | 'inquiry'

interface ServiceTime {
  label: string
  value: string
}

interface Props extends CodeSectionProps {
  /** 사이트 공통 정보 (resolveSiteInfo) — 전화 · 운영 시간은 사업체 정보가 먼저 */
  business?: Record<string, string>
  sns?: PublicSnsSettings | null
}

/** 방문 목적 — 백엔드 음식점 문의 칸 occasion 선택지와 같게 (services/inquiry_fields.py, T-301) */
const OCCASIONS = [
  { value: 'MEAL', label: '식사' },
  { value: 'ANNIVERSARY', label: '기념일 · 생일' },
  { value: 'BUSINESS', label: '비즈니스 모임' },
  { value: 'FAMILY', label: '가족 모임' },
]

const PHONE_RE = /^01[016789]\d{7,8}$/

const todayInSeoul = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())

/** '11:30' → '오전 11:30' · '18:30' → '오후 6:30' (목업 시간 선택지 표기) */
export const timeLabel = (time: string) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return time
  const h = Number(match[1])
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${h < 12 ? '오전' : '오후'} ${hour}:${match[2]}`
}

/**
 * 예약 · 문의 — 목업 components/sub/reservation-content.html 의 폼 + 오른쪽 안내 (T-304, BOARD board=reservation)
 * - 예약 신청: POST /api/public/inquiries (inquiry_type=RESERVATION, 날짜 · 시간 · detail.guests · detail.occasion)
 *   로그인한 방문자면 회원 예약(식사, DINING)으로 연결된다 (T-301)
 * - 일반 문의: inquiry_type=GENERAL (제목 · 내용)
 * - 메인 예약 띠에서 고른 날짜 · 시간 · 인원(?date=&time=&guests=)을 미리 채운다
 * 설정 키: form_title · notice · inquiry_notice · times[] · min_guests · max_guests · hours_notice · submit_note ·
 *          phone_eyebrow · phone_title · phone_desc · hours_eyebrow · service_times [{ label, value }] · closed_note ·
 *          change_title · change_desc · social_it · social_desc
 */
export function ReserveBoard({ business = {}, sns, ...props }: Props) {
  const { section, editable, tenantSlug } = props
  const s = (key: string) => getString(section.settings, key)
  const times = getJson<string[]>(section.settings, 'times', [])
  const minGuests = Math.max(1, Number(s('min_guests')) || 1)
  const maxGuests = Math.max(minGuests, Math.min(50, Number(s('max_guests')) || 6))
  const guestOptions = Array.from({ length: maxGuests - minGuests + 1 }, (_, i) => minGuests + i)
  const phone = business.phone || s('phone')
  const rows = businessHours(business)
  const serviceTimes: ServiceTime[] = rows.length
    ? rows.map((row) => ({ label: row.days, value: row.time }))
    : getJson<ServiceTime[]>(section.settings, 'service_times', [])
  const closed = business.hours_note || s('closed_note')

  const [mode, setMode] = useState<Mode>('reservation')
  const [minDate, setMinDate] = useState<string>()
  const [status, setStatus] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const isReservation = mode === 'reservation'

  // 메인 예약 띠(GET ?date=&time=&guests=)에서 넘어온 값을 미리 채운다
  useEffect(() => {
    setMinDate(todayInSeoul())
    const form = formRef.current
    if (!form) return
    const params = new URLSearchParams(window.location.search)
    const fill = (name: string, value: string | null) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null
      if (!el || !value) return
      if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === value)) return
      el.value = value
    }
    fill('date', params.get('date'))
    fill('time', params.get('time'))
    fill('guests', params.get('guests'))
  }, [])

  const fail = (form: HTMLFormElement, name: string, message: string) => {
    setSuccess(false)
    setStatus(message)
    ;(form.elements.namedItem(name) as HTMLElement | null)?.focus()
    return false
  }

  const validate = (form: HTMLFormElement, data: FormData) => {
    const value = (name: string) => String(data.get(name) ?? '').trim()
    if (!value('name')) return fail(form, 'name', '성함을 입력해 주세요.')
    if (!PHONE_RE.test(digitsOnly(value('phone')))) return fail(form, 'phone', '휴대폰 번호를 정확히 입력해 주세요.')
    if (isReservation) {
      if (!value('date')) return fail(form, 'date', '희망 날짜를 선택해 주세요.')
      if (minDate && value('date') < minDate) return fail(form, 'date', '오늘 이후 날짜를 선택해 주세요.')
      if (!value('time')) return fail(form, 'time', '희망 시간을 선택해 주세요.')
      if (!value('guests')) return fail(form, 'guests', '방문 인원을 선택해 주세요.')
    } else {
      if (!value('subject')) return fail(form, 'subject', '문의 제목을 입력해 주세요.')
      if (value('message').length < 10) return fail(form, 'message', '문의 내용을 10자 이상 입력해 주세요.')
    }
    if (!data.get('agree')) return fail(form, 'agree', '개인정보 수집 · 이용에 동의해 주세요.')
    return true
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    if (!validate(form, data)) return
    const value = (name: string) => String(data.get(name) ?? '').trim()
    const guests = Number(value('guests'))
    const occasion = value('occasion')
    // 예약은 요청사항이 비어도 된다 — 접수 내용은 10자 이상이어야 해서 예약 내용을 적어 보낸다
    const message =
      value('message').length >= 10
        ? value('message')
        : [`${value('date')} ${value('time')} ${guests}명 예약 신청`, value('message')].filter(Boolean).join(' — ')
    setSubmitting(true)
    try {
      const recaptchaToken = await executeRecaptcha(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY, isReservation ? 'reservation' : 'inquiry')
      await publicApi.post(
        '/inquiries',
        isReservation
          ? {
              inquiry_type: 'RESERVATION',
              name: value('name'),
              phone: formatPhone(value('phone')),
              subject: `${value('date')} ${value('time')} ${guests}명`,
              message,
              reserved_date: value('date'),
              reserved_time: value('time'),
              detail: { guests, ...(occasion ? { occasion } : {}) },
              recaptcha_token: recaptchaToken ?? undefined,
              privacy_agree: true,
            }
          : {
              inquiry_type: 'GENERAL',
              name: value('name'),
              phone: formatPhone(value('phone')),
              subject: value('subject'),
              message: value('message'),
              recaptcha_token: recaptchaToken ?? undefined,
              privacy_agree: true,
            },
        // 로그인한 방문자면 내 문의 · 내 예약에 연결 (T-111 · T-115)
        { params: { tenant_slug: tenantSlug }, headers: await memberAuthHeader(tenantSlug) },
      )
      setSuccess(true)
      setStatus(
        isReservation
          ? '예약 신청이 접수되었습니다. 확인 후 연락드리겠습니다. 신청만으로 예약이 확정되지는 않습니다.'
          : '문의가 접수되었습니다. 확인 후 연락드리겠습니다.',
      )
      form.reset()
    } catch {
      setSuccess(false)
      setStatus('접수 중 오류가 발생했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setSubmitting(false)
    }
  }

  const tab = (value: Mode, label: string, icon: string) => (
    <button
      type="button"
      className={`oliva-res-type-tab${mode === value ? ' is-active' : ''}`}
      role="tab"
      aria-selected={mode === value}
      onClick={() => {
        setMode(value)
        setStatus('')
      }}
    >
      <span>{label}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
      <img src={`${IMG}/${icon}`} alt="" className="oliva-res-type-tab__icon" aria-hidden="true" />
    </button>
  )

  const titleId = `oliva-res-form-title-${section.id}`
  const chevron = (
    // eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG)
    <img src={`${IMG}/icon-chevron-down.svg`} alt="" className="oliva-select-arrow" aria-hidden="true" />
  )

  return (
    <section className="oliva-res-main-sec" aria-labelledby={titleId}>
      <div className="oliva-res-main-sec__inner">
        <div className="oliva-res-form-card">
          <div className="oliva-res-form-card__header">
            <h2 className="oliva-res-form-card__title" id={titleId}>
              {s('form_title') || '어떤 이야기를 남겨주실 건가요?'}
            </h2>
            <span className="oliva-res-form-card__req-hint">* 필수 항목</span>
          </div>

          <div className="oliva-res-type-tabs" role="tablist" aria-label="요청 유형 선택">
            {tab('reservation', '예약 신청', 'icon-check.svg')}
            {tab('inquiry', '일반 문의', 'icon-message.svg')}
          </div>

          <p className="oliva-res-form-card__notice">{isReservation ? s('notice') : s('inquiry_notice') || s('notice')}</p>

          <form className="oliva-res-form" ref={formRef} noValidate onSubmit={onSubmit}>
            <div className="oliva-res-row">
              <div className="oliva-form-group">
                <label htmlFor="oliva-guest-name" className="oliva-form-label">
                  성함 *
                </label>
                <input type="text" id="oliva-guest-name" name="name" className="oliva-form-input" placeholder="예약자 성함" autoComplete="name" maxLength={100} />
              </div>
              <div className="oliva-form-group">
                <label htmlFor="oliva-guest-phone" className="oliva-form-label">
                  연락처 *
                </label>
                <input
                  type="tel"
                  id="oliva-guest-phone"
                  name="phone"
                  className="oliva-form-input"
                  placeholder="연락 가능한 휴대전화 번호"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={13}
                  onInput={(e) => {
                    e.currentTarget.value = digitsOnly(e.currentTarget.value)
                  }}
                />
              </div>
            </div>

            {isReservation && (
              <div className="oliva-res-schedule-group">
                <div className="oliva-res-schedule-header">
                  <span className="oliva-form-subheading">희망 방문 정보</span>
                  <span className="oliva-res-schedule-hint">예약 신청 시 작성</span>
                </div>
                <div className="oliva-res-row">
                  <div className="oliva-form-group">
                    <label htmlFor="oliva-visit-date" className="oliva-form-label">
                      희망 날짜 *
                    </label>
                    <div className="oliva-input-wrap">
                      <input type="date" id="oliva-visit-date" name="date" className="oliva-form-input oliva-form-input--date" min={minDate} />
                      {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                      <img src={`${IMG}/icon-calendar.svg`} alt="" className="oliva-input-icon" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="oliva-form-group">
                    <label htmlFor="oliva-visit-time" className="oliva-form-label">
                      희망 시간 *
                    </label>
                    <div className="oliva-input-wrap">
                      <select id="oliva-visit-time" name="time" className="oliva-form-select" defaultValue="">
                        <option value="" disabled>
                          시간을 선택해 주세요
                        </option>
                        {times.map((t) => (
                          <option key={t} value={t}>
                            {timeLabel(t)}
                          </option>
                        ))}
                      </select>
                      {chevron}
                    </div>
                  </div>
                </div>
                <div className="oliva-res-row">
                  <div className="oliva-form-group">
                    <label htmlFor="oliva-party-size" className="oliva-form-label">
                      방문 인원 *
                    </label>
                    <div className="oliva-input-wrap">
                      <select id="oliva-party-size" name="guests" className="oliva-form-select" defaultValue="">
                        <option value="" disabled>
                          {`${minGuests}–${maxGuests}인 선택`}
                        </option>
                        {guestOptions.map((n) => (
                          <option key={n} value={n}>
                            {n}명
                          </option>
                        ))}
                      </select>
                      {chevron}
                    </div>
                  </div>
                  <div className="oliva-form-group">
                    <label htmlFor="oliva-occasion" className="oliva-form-label">
                      방문 목적
                    </label>
                    <div className="oliva-input-wrap">
                      <select id="oliva-occasion" name="occasion" className="oliva-form-select" defaultValue="">
                        <option value="">선택 안 함</option>
                        {OCCASIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      {chevron}
                    </div>
                  </div>
                </div>
                {s('hours_notice') && <p className="oliva-res-hours-notice">{s('hours_notice')}</p>}
              </div>
            )}

            <div className="oliva-sub-divider" />

            {!isReservation && (
              <div className="oliva-form-group oliva-form-group--subject is-visible">
                <label htmlFor="oliva-subject" className="oliva-form-label">
                  문의 제목 *
                </label>
                <input type="text" id="oliva-subject" name="subject" className="oliva-form-input" placeholder="궁금한 내용을 간단히 적어주세요" maxLength={200} />
              </div>
            )}

            <div className="oliva-form-group">
              <label htmlFor="oliva-message" className="oliva-form-label">
                {isReservation ? '요청사항' : '문의 내용 *'}
              </label>
              <div className="oliva-textarea-wrap">
                <textarea
                  id="oliva-message"
                  name="message"
                  className="oliva-form-textarea"
                  rows={4}
                  maxLength={1000}
                  placeholder={
                    isReservation
                      ? '방문에 관해 궁금한 점이나 요청사항을 남겨주세요.\n음식 알레르기 · 어린이 동반 안내는 전화로도 알려주세요.'
                      : '궁금하신 점을 10자 이상 남겨주세요.'
                  }
                />
                <p className="oliva-textarea-hint">불필요한 개인정보는 입력하지 말아주세요.</p>
              </div>
            </div>

            <div className="oliva-consent-box">
              <label className="oliva-consent-label">
                <input type="checkbox" name="agree" className="oliva-checkbox" />
                <span className="oliva-consent-text">개인정보 수집 · 이용 동의 (필수)</span>
              </label>
              <div className="oliva-consent-details">
                <p>수집 항목: 성함 · 연락처 · 방문 정보 · 문의 내용</p>
                <p>
                  <a href={policyHref(tenantSlug, 'privacy')} target="_blank" rel="noreferrer">
                    개인정보처리방침 보기 ↗
                  </a>
                </p>
              </div>
            </div>

            <p className={`oliva-res-form__status${success ? ' is-success' : ''}`} role="status" aria-live="polite">
              {status}
            </p>

            <div className="oliva-form-submit-row">
              <div className="oliva-form-submit-row__text">
                {s('submit_note') && <p className="oliva-form-submit-row__notice">{s('submit_note')}</p>}
              </div>
              <button type="submit" className="oliva-btn oliva-btn--primary oliva-form-submit-btn" disabled={submitting}>
                <span>{submitting ? '보내는 중…' : isReservation ? '예약 신청 내용 보내기' : '문의 내용 보내기'}</span>
                <ArrowIcon />
              </button>
            </div>
          </form>
        </div>

        <aside className="oliva-res-sidebar" aria-label="예약 및 문의 안내">
          {phone && (
            <>
              <div className="oliva-res-sidebar__block">
                <TemplateText section={section} editable={editable} field="phone_eyebrow" as="p" className="oliva-eyebrow" maxLength={60} />
                <TemplateText section={section} editable={editable} field="phone_title" as="h3" className="oliva-res-sidebar__title" maxLength={40} />
                <a href={telHref(phone)} className="oliva-res-sidebar__phone">
                  {phone}
                </a>
                <TemplateText section={section} editable={editable} field="phone_desc" as="p" className="oliva-res-sidebar__desc" multiline maxLength={200} />
              </div>
              <div className="oliva-sub-divider" />
            </>
          )}
          {(serviceTimes.length > 0 || closed) && (
            <>
              <div className="oliva-res-sidebar__block">
                <TemplateText section={section} editable={editable} field="hours_eyebrow" as="p" className="oliva-eyebrow" maxLength={60} />
                {serviceTimes.length > 0 && (
                  <dl className="oliva-sidebar-hours">
                    {serviceTimes.map((t, i) => (
                      <div className="oliva-sidebar-hour" key={`${t.label}-${i}`}>
                        <dt>{t.label}</dt>
                        <dd>{t.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {closed && <p className="oliva-sidebar-closed">{closed}</p>}
              </div>
              <div className="oliva-sub-divider" />
            </>
          )}
          <div className="oliva-res-sidebar__block">
            <TemplateText section={section} editable={editable} field="change_title" as="h3" className="oliva-res-sidebar__subtitle" maxLength={40} />
            <TemplateText section={section} editable={editable} field="change_desc" as="p" className="oliva-res-sidebar__desc" multiline maxLength={200} />
            {phone && (
              <a href={telHref(phone)} className="oliva-res-sidebar__link">
                전화로 예약 변경 · 취소 문의 ↗
              </a>
            )}
          </div>
          {sns?.instagram_url && (
            <div className="oliva-sidebar-social-card">
              <TemplateText section={section} editable={editable} field="social_it" as="span" className="oliva-sidebar-social-card__it" lang="en" maxLength={40} />
              <a href={sns.instagram_url} target="_blank" rel="noopener noreferrer" className="oliva-sidebar-social-card__insta">
                Instagram ↗
              </a>
              <TemplateText section={section} editable={editable} field="social_desc" as="p" className="oliva-sidebar-social-card__desc" multiline maxLength={200} />
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
