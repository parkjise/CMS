'use client'

import { createContext, useContext, useState, type FormEvent } from 'react'
import { publicApi } from '@/lib/api'
import { executeRecaptcha } from '@/lib/recaptcha'
import { PREVIEW_BLOCKED, isPreviewBlocked } from '@/lib/previewGuard'

/**
 * 기업 문의 폼 제출 (T-358) — 다이나 `CorpInquiryForm` 과 공통 블록 `common-form` 이 같이 쓴다.
 * 같은 칸 이름(type · company · name · email · phone · subject · message · agree),
 * 같은 검사, 같은 제출 경로(POST /public/inquiries) · reCAPTCHA · 개인정보 동의 기록.
 */

const PHONE_RE = /^01[016789]-?\d{3,4}-?\d{4}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const INQUIRY_OK = '문의가 접수되었습니다. 담당자가 확인 후 연락드리겠습니다.'
export const INQUIRY_FAIL = '접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
export const INQUIRY_DRY_RUN = '검수 화면이라 실제로 보내지 않았어요.'

/** 검수 화면(T-358)처럼 실제로 보내면 안 되는 곳 — true 면 검사까지만 하고 보내지 않는다 */
export const InquiryDryRunContext = createContext(false)

export interface InquiryStatus {
  ok: boolean
  text: string
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** 폼 검사 — 문제가 있으면 안내 글과 초점을 줄 칸, 없으면 null */
export function checkInquiry(form: HTMLFormElement): { text: string; field: Field | null } | null {
  const invalid = form.querySelector<Field>(':invalid')
  if (invalid) {
    return {
      text:
        invalid.type === 'checkbox'
          ? '개인정보 수집 및 이용에 동의해 주세요.'
          : '필수 항목을 입력해 주세요.',
      field: invalid,
    }
  }
  const data = new FormData(form)
  const get = (key: string) => String(data.get(key) ?? '').trim()
  const at = (name: string) => form.querySelector<Field>(`[name="${name}"]`)
  if (!PHONE_RE.test(get('phone'))) {
    return { text: '올바른 휴대폰 번호를 입력해 주세요. (예: 010-1234-5678)', field: at('phone') }
  }
  if (!EMAIL_RE.test(get('email'))) {
    return { text: '올바른 이메일 주소를 입력해 주세요.', field: at('email') }
  }
  if (get('message').length < 10) {
    return { text: '문의 내용을 10자 이상 입력해 주세요.', field: at('message') }
  }
  return null
}

/** 보낼 내용 — 회사명 · 문의 유형은 문의 칸이 따로 없어 본문 앞에 붙인다 */
export function inquiryPayload(form: HTMLFormElement) {
  const data = new FormData(form)
  const get = (key: string) => String(data.get(key) ?? '').trim()
  const header = [get('type') && `[${get('type')}]`, get('company') && `회사명: ${get('company')}`]
    .filter(Boolean)
    .join(' ')
  const body = get('message')
  return {
    inquiry_type: 'GENERAL',
    name: get('name'),
    phone: get('phone'),
    email: get('email'),
    subject: get('subject'),
    message: (header ? `${header}\n\n${body}` : body).slice(0, 1000),
    // 필수 개인정보 동의 체크박스 — 동의 기록 (T-224)
    privacy_agree: true,
  }
}

/** 제출 상태 · 처리 — 폼 모양은 쓰는 쪽(템플릿 · 공통 블록)이 그린다 */
export function useInquirySubmit(tenantSlug: string, action: string) {
  const dryRun = useContext(InquiryDryRunContext)
  const [status, setStatus] = useState<InquiryStatus | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const problem = checkInquiry(form)
    if (problem) {
      setStatus({ ok: false, text: problem.text })
      problem.field?.focus()
      return
    }
    if (dryRun) {
      setStatus({ ok: true, text: INQUIRY_DRY_RUN })
      return
    }
    setSubmitting(true)
    try {
      const recaptchaToken = await executeRecaptcha(
        process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
        action
      )
      await publicApi.post(
        '/inquiries',
        { ...inquiryPayload(form), recaptcha_token: recaptchaToken ?? undefined },
        { params: { tenant_slug: tenantSlug } }
      )
      setStatus({ ok: true, text: INQUIRY_OK })
      form.reset()
    } catch (error) {
      setStatus({ ok: false, text: isPreviewBlocked(error) ? PREVIEW_BLOCKED : INQUIRY_FAIL })
    } finally {
      setSubmitting(false)
    }
  }

  return { status, submitting, submit }
}
