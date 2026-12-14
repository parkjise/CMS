'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { publicApi } from '@/lib/api'
import { executeRecaptcha } from '@/lib/recaptcha'
import { useLumaEditing } from '../EditSwitch'

const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/

interface ReservationFormProps {
  editable: boolean
  tenantSlug: string
  topics: string[]
  consent: ReactNode
  privacyHref?: string
  submitLabel: ReactNode
}

/**
 * 온라인 예약 신청 — 목업 sub/dental-reservation.html 의 폼 (T-318d)
 * 예약 문의로 접수한다 (POST /api/public/inquiries, inquiry_type=RESERVATION · reserved_date).
 * 편집 모드에서는 보내지 않는다.
 */
export function ReservationForm({ editable, tenantSlug, topics, consent, privacyHref, submitLabel }: ReservationFormProps) {
  const editing = useLumaEditing(editable)
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (editing) return
    const form = e.currentTarget
    const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement>(':invalid')
    if (invalid) {
      setStatus(invalid.type === 'checkbox' ? '개인정보 수집 및 이용에 동의해 주세요.' : '필수 항목을 입력해 주세요.')
      invalid.focus()
      return
    }
    const data = new FormData(form)
    const value = (key: string) => String(data.get(key) ?? '').trim()
    const phone = value('phone')
    if (!PHONE_RE.test(phone)) {
      setStatus('올바른 휴대폰 번호를 입력해 주세요. (예: 010-1234-5678)')
      form.querySelector<HTMLInputElement>('[name="phone"]')?.focus()
      return
    }
    const topic = value('topic')
    const date = value('date')
    const note = value('message')
    setSubmitting(true)
    try {
      const recaptchaToken = await executeRecaptcha(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY, 'reservation')
      await publicApi.post(
        '/inquiries',
        {
          inquiry_type: 'RESERVATION',
          name: value('name'),
          phone,
          subject: `${topic} · ${date}`,
          message: `[온라인 예약] 진료 항목: ${topic}, 희망일: ${date}${note ? `\n${note}` : ''}`,
          reserved_date: date,
          recaptcha_token: recaptchaToken ?? undefined,
          privacy_agree: true,
        },
        { params: { tenant_slug: tenantSlug } },
      )
      setStatus('예약 신청이 접수되었습니다. 병원에서 가능 여부를 확인한 뒤 연락드리겠습니다.')
      form.reset()
    } catch {
      setStatus('접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label="온라인 예약 신청">
      <label>
        이름 <span>*</span>
        <input name="name" autoComplete="name" required maxLength={30} placeholder="이름을 입력해 주세요" />
      </label>
      <label>
        연락처 <span>*</span>
        <input name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="010-0000-0000" />
      </label>
      <div className="luma-sub-form-grid">
        <label>
          진료 항목 <span>*</span>
          <select name="topic" required defaultValue="">
            <option value="">선택해 주세요</option>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          희망일 <span>*</span>
          <input type="date" name="date" required />
        </label>
      </div>
      <label>
        문의 내용
        <textarea name="message" rows={3} maxLength={500} placeholder="진료와 관련하여 궁금한 점을 남겨주세요." />
      </label>
      <label className="luma-sub-consent">
        <input type="checkbox" required /> {consent}
        {privacyHref && (
          <a href={privacyHref} target="_blank" rel="noopener noreferrer">
            자세히 보기 ↗
          </a>
        )}
      </label>
      <button className="luma-sub-solid-button" type="submit" disabled={submitting}>
        {submitLabel} <span aria-hidden="true">↗</span>
      </button>
      <p id="reservation-status" role="status">
        {status}
      </p>
    </form>
  )
}
