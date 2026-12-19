'use client'

import { useId } from 'react'
import { useInquirySubmit } from '../../../shared/inquiry/submitInquiry'

interface Props {
  tenantSlug: string
  /** 문의 유형 선택지 */
  types: string[]
  privacyText: string
  submitLabel: string
}

/**
 * 기업 문의 폼 — 목업 corp-inquiry (T-314e). 방문자 문의 API(POST /public/inquiries)로 보낸다.
 * 회사명 · 직급 · 문의 유형은 문의 칸이 따로 없어 본문 앞에 붙인다. 목업의 파일 첨부는 공개 업로드가 없어 넣지 않는다.
 * 검사 · 제출은 공통 문의 폼 블록과 같이 쓴다 (shared/inquiry, T-358)
 */
export function CorpInquiryForm({ tenantSlug, types, privacyText, submitLabel }: Props) {
  const { status, submitting, submit } = useInquirySubmit(tenantSlug, 'corp_inquiry_submit')
  const id = useId()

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
