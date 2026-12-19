'use client'

import { useId } from 'react'
import type { CodeSectionProps } from '../contracts'
import { blockParts } from '../blockParts'
import { useInquirySubmit } from '../inquiry/submitInquiry'
import { Heading } from './CommonParts'

/** 문의 폼 — 다이나 기업 문의 폼과 같은 칸 · 같은 검사 · 같은 제출 경로 (shared/inquiry) */
export const CommonForm = (props: CodeSectionProps) => {
  const { list, s } = blockParts(props, 'common-form')
  const { status, submitting, submit } = useInquirySubmit(props.tenantSlug, 'common_inquiry_submit')
  const id = useId()
  const f = (name: string) => `${id}-${name}`
  const types = list<string>('types').filter((t) => typeof t === 'string' && t)
  const required = (
    <span className="cb-form__required" aria-hidden="true">
      *
    </span>
  )
  return (
    <>
      <Heading {...props} />
      {props.editable ? (
        <p className="cb-form__note">
          문의 폼은 방문자 화면에서 보입니다 — 접수된 문의는 관리자 [문의 관리]에서 확인해요.
        </p>
      ) : (
        <form className="cb-form" noValidate onSubmit={submit}>
          {types.length > 0 && (
            <div className="cb-form__group">
              <label className="cb-form__label" htmlFor={f('type')}>
                문의 유형 {required}
              </label>
              <select
                id={f('type')}
                name="type"
                className="cb-form__control"
                required
                defaultValue=""
              >
                <option value="">선택해 주세요</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="cb-form__row">
            <div className="cb-form__group">
              <label className="cb-form__label" htmlFor={f('name')}>
                이름 {required}
              </label>
              <input
                id={f('name')}
                name="name"
                className="cb-form__control"
                maxLength={100}
                autoComplete="name"
                required
              />
            </div>
            <div className="cb-form__group">
              <label className="cb-form__label" htmlFor={f('company')}>
                회사명 (선택)
              </label>
              <input
                id={f('company')}
                name="company"
                className="cb-form__control"
                maxLength={100}
                autoComplete="organization"
              />
            </div>
          </div>
          <div className="cb-form__row">
            <div className="cb-form__group">
              <label className="cb-form__label" htmlFor={f('email')}>
                이메일 {required}
              </label>
              <input
                id={f('email')}
                name="email"
                type="email"
                className="cb-form__control"
                autoComplete="email"
                required
              />
            </div>
            <div className="cb-form__group">
              <label className="cb-form__label" htmlFor={f('phone')}>
                휴대폰 번호 {required}
              </label>
              <input
                id={f('phone')}
                name="phone"
                type="tel"
                className="cb-form__control"
                placeholder="010-0000-0000"
                autoComplete="tel"
                required
              />
            </div>
          </div>
          <div className="cb-form__group">
            <label className="cb-form__label" htmlFor={f('subject')}>
              문의 제목 {required}
            </label>
            <input
              id={f('subject')}
              name="subject"
              className="cb-form__control"
              maxLength={200}
              required
            />
          </div>
          <div className="cb-form__group">
            <label className="cb-form__label" htmlFor={f('message')}>
              문의 내용 {required}
            </label>
            <textarea
              id={f('message')}
              name="message"
              className="cb-form__control cb-form__textarea"
              maxLength={900}
              required
            />
          </div>
          <div className="cb-form__agree">
            {s('privacy_text') && (
              <p className="cb-form__privacy cb-pre-line">{s('privacy_text')}</p>
            )}
            <label className="cb-form__check">
              <input type="checkbox" name="agree" required />
              <span>개인정보 수집 및 이용에 동의합니다. (필수)</span>
            </label>
          </div>
          <button
            type="submit"
            className="cb-button cb-button--primary cb-form__submit"
            disabled={submitting}
          >
            {submitting ? '보내는 중…' : s('submit_label') || '문의 보내기'}
          </button>
          <p
            className={`cb-form__status${status?.ok ? ' is-ok' : ''}`}
            role="status"
            aria-live="polite"
          >
            {status?.text}
          </p>
        </form>
      )}
    </>
  )
}
