'use client'

import { useEffect, useState } from 'react'
import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { ArrowIcon } from '../ArrowIcon'

const IMG = '/templates/restaurant-oliva/1.0.0'
const DEFAULT_MAX_GUESTS = 6

interface ReservationBarProps extends CodeSectionProps {
  /** 예약 페이지 — 고른 날짜 · 시간 · 인원을 주소에 담아 넘긴다 (date · time · guests) */
  reservationHref: string
  phone?: string
}

/** 오늘 날짜 (브라우저 기준, YYYY-MM-DD) */
const today = (): string => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * 테이블 예약 — 목업 sections/reservation.html (T-303, RESERVATION)
 * 설정 키: eyebrow · title · subtitle · times[] · max_guests · button_label · notice · cancel_note · tagline
 * 날짜 · 시간 · 인원을 고르고 [예약 가능 시간 확인] → 예약 페이지로 (접수는 예약 페이지의 공용 예약 폼)
 */
export function ReservationBar({ section, editable, reservationHref, phone }: ReservationBarProps) {
  const times = getJson<string[]>(section.settings, 'times', [])
  const maxGuests = Math.max(1, Number(getString(section.settings, 'max_guests')) || DEFAULT_MAX_GUESTS)
  // 날짜 최소값은 브라우저 시각으로 — 서버 화면과 어긋나지 않게 그린 뒤 정한다
  const [minDate, setMinDate] = useState<string>()
  useEffect(() => setMinDate(today()), [])
  const titleId = `oliva-reservation-title-${section.id}`
  const id = (name: string) => `oliva-res-${name}-${section.id}`
  const [base, search = ''] = reservationHref.split('?')
  const hidden = [...new URLSearchParams(search).entries()]

  return (
    <section data-section-root={section.id} className="oliva-reservation" id="reservation" aria-labelledby={titleId}>
      <div className="oliva-reservation__inner">
        <div className="oliva-reservation__header">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
          <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-reservation__title" maxLength={60} />
          <TemplateText section={section} editable={editable} field="subtitle" as="p" className="oliva-reservation__sub" maxLength={100} />
        </div>

        <form className="oliva-reservation__form" action={base} method="get">
          {hidden.map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <div className="oliva-reservation__fields">
            <div className="oliva-reservation__field">
              <label className="oliva-reservation__field-label" htmlFor={id('date')}>
                방문 날짜
              </label>
              <div className="oliva-reservation__field-select">
                {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                <img src={`${IMG}/icon-calendar.svg`} alt="" className="oliva-reservation__field-icon" aria-hidden="true" />
                <input id={id('date')} name="date" type="date" min={minDate} className="oliva-reservation__field-input" required />
              </div>
            </div>
            <div className="oliva-reservation__field">
              <label className="oliva-reservation__field-label" htmlFor={id('time')}>
                방문 시간
              </label>
              <div className="oliva-reservation__field-select">
                {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                <img src={`${IMG}/icon-clock.svg`} alt="" className="oliva-reservation__field-icon" aria-hidden="true" />
                <select id={id('time')} name="time" className="oliva-reservation__field-input" defaultValue="">
                  <option value="">시간 선택</option>
                  {times.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="oliva-reservation__field">
              <label className="oliva-reservation__field-label" htmlFor={id('guests')}>
                방문 인원
              </label>
              <div className="oliva-reservation__field-select">
                {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                <img src={`${IMG}/icon-users.svg`} alt="" className="oliva-reservation__field-icon" aria-hidden="true" />
                <select id={id('guests')} name="guests" className="oliva-reservation__field-input" defaultValue="2">
                  {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}명
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="oliva-btn oliva-btn--primary oliva-reservation__submit">
              <TemplateText section={section} editable={editable} field="button_label" as="span" maxLength={20} />
              <ArrowIcon />
            </button>
          </div>

          <TemplateText section={section} editable={editable} field="notice" as="p" className="oliva-reservation__notice" multiline maxLength={200} />
          <div className="oliva-reservation__divider" />
          <div className="oliva-reservation__help">
            <TemplateText section={section} editable={editable} field="cancel_note" as="p" className="oliva-reservation__help-cancel" maxLength={100} />
            {phone && (
              <a href={`tel:${phone.replace(/[^0-9+]/g, '')}`} className="oliva-reservation__help-tel">
                전화로 예약하기 &nbsp;{phone} &nbsp;↗
              </a>
            )}
          </div>
        </form>

        <TemplateText section={section} editable={editable} field="tagline" as="p" className="oliva-reservation__tagline" lang="it" maxLength={40} />
      </div>
    </section>
  )
}
