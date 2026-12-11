'use client'

import { useId, useState, type FormEvent } from 'react'
import { publicApi } from '@/lib/api'
import { executeRecaptcha } from '@/lib/recaptcha'

const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface Props {
  tenantSlug: string
  /** 문의 유형 선택지 */
  types: string[]
  privacyText: string
  submitLabel: string
}

/**
 * 기업 문의 폼 — 목업 corp-inquiry (T-314e). 방문자 문의 API(POST /public/inquiries)로 보낸다.
 * 회사명 · 직급 · 문의 유형은 문의 칸이 따로 없어 본문 앞에 붙인다. 목업의 파일 첨부는 공개 업로드가 없어 넣지 않는다
 */
export function CorpInquiryForm({ tenantSlug, types, privacyText, submitLabel }: Props) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const id = useId()

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(':invalid')
    if (invalid) {
      setStatus({ ok: false, text: invalid.type === 'checkbox' ? '개인정보 수집 및 이용에 동의해 주세요.' : '필수 항목을 입력해 주세요.' })
      invalid.focus()
      return
    }
    const data = new FormData(form)
    const get = (key: string) => String(data.get(key) ?? '').trim()
    if (!PHONE_RE.test(get('phone'))) {
      setStatus({ ok: false, text: '올바른 휴대폰 번호를 입력해 주세요. (예: 010-1234-5678)' })
      form.querySelector<HTMLInputElement>('[name="phone"]')?.focus()
      return
    }
    if (!EMAIL_RE.test(get('email'))) {
      setStatus({ ok: false, text: '올바른 이메일 주소를 입력해 주세요.' })
      form.querySelector<HTMLInputElement>('[name="email"]')?.focus()
      return
    }
    const body = get('message')
    if (body.length < 10) {
      setStatus({ ok: false, text: '문의 내용을 10자 이상 입력해 주세요.' })
      form.querySelector<HTMLTextAreaElement>('[name="message"]')?.focus()
      return
    }
    const header = [get('type') && `[${get('type')}]`, `회사명: ${get('company')}`].filter(Boolean).join(' ')
    setSubmitting(true)
    try {
      const recaptchaToken = await executeRecaptcha(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY, 'corp_inquiry_submit')
      await publicApi.post(
        '/inquiries',
        {
          inquiry_type: 'GENERAL',
          name: get('name'),
          phone: get('phone'),
          email: get('email'),
          subject: get('subject'),
          message: `${header}\n\n${body}`.slice(0, 1000),
          recaptcha_token: recaptchaToken ?? undefined,
          // 필수 개인정보 동의 체크박스 — 동의 기록 (T-224)
          privacy_agree: true,
        },
        { params: { tenant_slug: tenantSlug } },
      )
      setStatus({ ok: true, text: '문의가 접수되었습니다. 담당자가 확인 후 연락드리겠습니다.' })
      form.reset()
    } catch {
      setStatus({ ok: false, text: '접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' })
    } finally {
      setSubmitting(false)
    }
  }

  const f = (name: string) => `${id}-${name}`
  const required = <span className="required" aria-hidden="true">*</span>

  return (
    <form className="corp-form corp-inquiry__group" noValidate onSubmit={submit}>
      {types.length > 0 && (
        <div className="corp-form__group">
          <label className="corp-form__label" htmlFor={f('type')}>
            문의 유형 {required}
          </label>
          <select id={f('type')} name="type" className="corp-form__select" required defaultValue="">
            <option value="">선택해 주세요</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="corp-form__row">
        <div className="corp-form__group">
          <label className="corp-form__label" htmlFor={f('company')}>
            회사명 {required}
          </label>
          <input id={f('company')} name="company" className="corp-form__input" maxLength={100} placeholder="예: (주)글로벌테크" required />
        </div>
        <div className="corp-form__group">
          <label className="corp-form__label" htmlFor={f('name')}>
            담당자명 / 직급 {required}
          </label>
          <input id={f('name')} name="name" className="corp-form__input" maxLength={100} placeholder="예: 홍길동 팀장" required />
        </div>
      </div>
      <div className="corp-form__row">
        <div className="corp-form__group">
          <label className="corp-form__label" htmlFor={f('email')}>
            업무용 이메일 {required}
          </label>
          <input id={f('email')} name="email" type="email" className="corp-form__input" placeholder="example@company.com" required />
        </div>
        <div className="corp-form__group">
          <label className="corp-form__label" htmlFor={f('phone')}>
            휴대폰 번호 {required}
          </label>
          <input id={f('phone')} name="phone" type="tel" className="corp-form__input" placeholder="010-0000-0000" required />
        </div>
      </div>
      <div className="corp-form__group">
        <label className="corp-form__label" htmlFor={f('subject')}>
          문의 제목 {required}
        </label>
        <input id={f('subject')} name="subject" className="corp-form__input" maxLength={200} placeholder="문의 요약 제목을 입력해 주세요" required />
      </div>
      <div className="corp-form__group">
        <label className="corp-form__label" htmlFor={f('message')}>
          상세 문의 내용 {required}
        </label>
        <textarea
          id={f('message')}
          name="message"
          className="corp-form__textarea"
          maxLength={900}
          placeholder="부품 사양, 예상 소요 수량, 목표 일정 등을 자유롭게 적어 주세요."
          required
        />
      </div>
      <div className="corp-form__agree">
        <p className="corp-inquiry__text">개인정보 수집 및 이용 동의</p>
        <p className="corp-inquiry__text--2 u-pre-line">{privacyText}</p>
        <label className="corp-form__agree-checkbox">
          <input type="checkbox" name="agree" required />
          <span>개인정보 수집 및 이용에 동의합니다. (필수)</span>
        </label>
      </div>
      <button type="submit" className="corp-form__submit" disabled={submitting}>
        <i className="ri-send-plane-fill" aria-hidden="true" /> {submitting ? '보내는 중…' : submitLabel}
      </button>
      <p className={`corp-form__status${status?.ok ? ' corp-form__status--ok' : ''}`} role="status" aria-live="polite">
        {status?.text}
      </p>
    </form>
  )
}
