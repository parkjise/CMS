import type { CodeSectionProps } from '../../../shared/contracts'
import { siteHidden } from '../../../shared/siteHoursRows'
import { mapLinks } from '../../../shared/resolveSections'
import { ArrowIcon } from '../ArrowIcon'
import { businessHours } from '../sections/Location'
import { IMG, blockParts, telHref } from './parts'

/**
 * 오시는 길 · 예약 페이지 블록 — 목업 components/sub/location-content.html · reservation-content.html (T-304, CONTENT_BLOCK)
 */

interface ServiceTime {
  label: string
  value: string
}

interface MapDetailProps extends CodeSectionProps {
  /** 사이트 공통 정보 (resolveSiteInfo) — 사업체 정보는 실제 값만, 없으면 '' */
  business?: Record<string, string>
}

/**
 * 01 위치 안내 (layout: map-detail) — 지도 카드 + 주소 · 전화 · 영업시간 · 휴무
 * 설정 키: eyebrow · title · title_it · map_tag · landmark · map_button_label ·
 *          address · phone · service_times [{ label, value }] · last_order · closed_note (사업체 정보가 비었을 때만)
 * 주소 · 전화 · 영업시간 · 휴무는 관리자 공통 설정(사업체 정보)이 먼저 (메인 오시는 길과 같음).
 * 지도 카드는 목업의 '지도 연결 영역' 대신 주소로 지도 서비스를 여는 버튼.
 */
export function MapDetail({ business = {}, ...props }: MapDetailProps) {
  const { s, list, text, id } = blockParts(props, 'oliva-loc-map-sec')
  const fallback = (group: 'address' | 'phone', key: string) => (siteHidden(business, group) ? '' : s(key))
  const address = business.address || fallback('address', 'address')
  const phone = business.phone || fallback('phone', 'phone')
  const rows = businessHours(business)
  const times: ServiceTime[] = rows.length
    ? rows.map((row) => ({ label: row.days, value: row.time }))
    : list<ServiceTime>('service_times')
  const closed = business.hours_note || s('closed_note')
  const links = mapLinks(address)
  const brand = business.brand_name || s('brand')

  return (
    <section data-section-root={props.section.id} className="oliva-loc-map-sec" aria-labelledby={id}>
      <div className="oliva-loc-map-sec__inner">
        <div className="oliva-loc-map-sec__header">
          <div className="oliva-loc-map-sec__titles">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-loc-map-sec__title', { id, maxLength: 60 })}
          </div>
          {text('title_it', 'p', 'oliva-loc-map-sec__it-title', { lang: 'it', maxLength: 40 })}
        </div>

        <div className="oliva-loc-map-sec__grid">
          <div className="oliva-map-card">
            <div className="oliva-map-card__viewport">
              <div className="oliva-map-card__top">
                {text('map_tag', 'span', 'oliva-map-card__tag', { maxLength: 30 })}
              </div>
              <div className="oliva-map-card__center">
                {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                <img src={`${IMG}/icon-map-pin.svg`} alt="" className="oliva-map-card__pin-icon" aria-hidden="true" />
                {brand && <h3 className="oliva-map-card__brand">{brand}</h3>}
                {address && <p className="oliva-map-card__address">{address}</p>}
              </div>
              {links.kakao_map_url && (
                <div className="oliva-map-card__bottom">
                  <span>카카오맵 · 티맵에서도 찾을 수 있어요</span>
                  <a href={links.kakao_map_url} target="_blank" rel="noopener noreferrer" className="oliva-map-card__link">
                    카카오맵으로 보기 ↗
                  </a>
                </div>
              )}
            </div>
            <div className="oliva-map-card__actions">
              {links.naver_map_url && (
                <a href={links.naver_map_url} target="_blank" rel="noopener noreferrer" className="oliva-btn oliva-btn--light oliva-map-card__btn">
                  <span>{s('map_button_label') || '네이버 지도로 길 찾기'}</span>
                  <ArrowIcon />
                </a>
              )}
              {text('landmark', 'p', 'oliva-map-card__landmark', { maxLength: 60 })}
            </div>
          </div>

          <div className="oliva-loc-details">
            {address && (
              <div className="oliva-loc-detail">
                <span className="oliva-loc-detail__label">ADDRESS · 주소</span>
                <p className="oliva-loc-detail__value">{address}</p>
              </div>
            )}
            {phone && (
              <div className="oliva-loc-detail">
                <span className="oliva-loc-detail__label">CONTACT · 전화</span>
                <p className="oliva-loc-detail__value">
                  <a href={telHref(phone)}>{phone}</a>
                </p>
              </div>
            )}
            {times.length > 0 && (
              <div className="oliva-loc-detail">
                <span className="oliva-loc-detail__label">OPENING HOURS · 영업시간</span>
                <div className="oliva-loc-detail__hours">
                  {times.map((t, i) => (
                    <p key={`${t.label}-${i}`}>
                      {t.label} {t.value}
                    </p>
                  ))}
                </div>
                {!rows.length && text('last_order', 'p', 'oliva-loc-detail__sub', { maxLength: 60 })}
              </div>
            )}
            {closed && (
              <div className="oliva-loc-detail">
                <span className="oliva-loc-detail__label">DAY OFF · 정기 휴무</span>
                <p className="oliva-loc-detail__value">{closed}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

interface Route {
  icon?: string
  title: string
  description?: string
  note?: string
}

const ROUTE_ICONS: Record<string, string> = { walk: 'icon-walk.svg', bus: 'icon-bus.svg', car: 'icon-car.svg' }
const ROUTE_ORDER = ['walk', 'bus', 'car']

/**
 * 02 찾아오는 방법 (layout: transit-guide)
 * 설정 키: eyebrow · title(화면 낭독용) · routes [{ icon: walk | bus | car, title, description, note }]
 */
export function TransitGuide(props: CodeSectionProps) {
  const { s, list, text, item, id } = blockParts(props, 'oliva-transit-sec')
  const routes = list<Route>('routes')
  return (
    <section data-section-root={props.section.id} className="oliva-transit-sec" aria-labelledby={id}>
      <div className="oliva-transit-sec__inner">
        {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
        <h2 className="sr-only" id={id}>
          {s('title') || '교통과 주차 안내'}
        </h2>
        <div className="oliva-transit-grid">
          {routes.map((route, i) => {
            const icon = ROUTE_ICONS[route.icon ?? ''] ?? ROUTE_ICONS[ROUTE_ORDER[i % 3]]
            return (
              <div className="oliva-transit-card" key={`${route.title}-${i}`}>
                <div className="oliva-transit-card__icon-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
                  <img src={`${IMG}/${icon}`} alt="" className="oliva-transit-card__icon" aria-hidden="true" />
                </div>
                {item('routes', i, 'title', 'h3', 'oliva-transit-card__title', `${i + 1}번 방법 제목`, { maxLength: 40 })}
                {item('routes', i, 'description', 'p', 'oliva-transit-card__desc', `${i + 1}번 방법 설명`, { maxLength: 200 })}
                {route.note && (
                  <>
                    <div className="oliva-transit-card__divider" />
                    {item('routes', i, 'note', 'p', 'oliva-transit-card__note', `${i + 1}번 방법 참고`, { maxLength: 60 })}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

interface Check {
  title: string
  description?: string
}

/**
 * 03 방문 전 안내 (layout: visit-checklist)
 * 설정 키: eyebrow · title · checks [{ title, description }]
 */
export function VisitChecklist(props: CodeSectionProps) {
  const { list, text, item, id } = blockParts(props, 'oliva-visit-checklist')
  const checks = list<Check>('checks')
  return (
    <section data-section-root={props.section.id} className="oliva-visit-checklist" aria-labelledby={id}>
      <div className="oliva-visit-checklist__inner">
        <div className="oliva-visit-checklist__heading">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-visit-checklist__title', { multiline: true, id, maxLength: 60 })}
        </div>
        <div className="oliva-visit-checklist__list">
          {checks.map((c, i) => (
            <div className="oliva-check-item" key={`${c.title}-${i}`}>
              {item('checks', i, 'title', 'h3', 'oliva-check-item__title', `${i + 1}번 안내 제목`, { maxLength: 40 })}
              {item('checks', i, 'description', 'p', 'oliva-check-item__desc', `${i + 1}번 안내 설명`, { maxLength: 200 })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

interface Step {
  name_it?: string
  title: string
  description?: string
}

/**
 * 예약 과정 (layout: booking-steps) — 번호는 순서대로 01 · 02 · 03
 * 설정 키: eyebrow · title · tag · steps [{ name_it, title, description }]
 */
export function BookingSteps(props: CodeSectionProps) {
  const { list, text, item, id } = blockParts(props, 'oliva-res-timeline')
  const steps = list<Step>('steps')
  return (
    <section data-section-root={props.section.id} className="oliva-res-timeline" aria-labelledby={id}>
      <div className="oliva-res-timeline__inner">
        <div className="oliva-res-timeline__header">
          <div className="oliva-res-timeline__heading">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-res-timeline__title', { id, maxLength: 60 })}
          </div>
          {text('tag', 'span', 'oliva-res-timeline__tag', { maxLength: 40 })}
        </div>
        <div className="oliva-timeline-steps">
          {steps.map((step, i) => (
            <div className="oliva-step-card" key={`${step.title}-${i}`}>
              <div className="oliva-step-card__top">
                <span className="oliva-step-card__num">{String(i + 1).padStart(2, '0')}</span>
                {item('steps', i, 'name_it', 'span', 'oliva-step-card__it', `${i + 1}단계 원어`, { lang: 'it', maxLength: 30 })}
              </div>
              {item('steps', i, 'title', 'h3', 'oliva-step-card__title', `${i + 1}단계 제목`, { maxLength: 40 })}
              {item('steps', i, 'description', 'p', 'oliva-step-card__desc', `${i + 1}단계 설명`, { maxLength: 200 })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

interface Faq {
  question: string
  answer?: string
}

interface VisitFaqProps extends CodeSectionProps {
  hrefFor: (pageKey: string) => string
}

/**
 * 방문 전 안내 문답 (layout: visit-faq)
 * 설정 키: eyebrow · title · link_label · link_page(페이지 주소, 기본 location) · faqs [{ question, answer }]
 */
export function VisitFaq({ hrefFor, ...props }: VisitFaqProps) {
  const { s, list, text, item, id } = blockParts(props, 'oliva-res-faq')
  const faqs = list<Faq>('faqs')
  return (
    <section data-section-root={props.section.id} className="oliva-res-faq" aria-labelledby={id}>
      <div className="oliva-res-faq__inner">
        <div className="oliva-res-faq__intro">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-res-faq__title', { multiline: true, id, maxLength: 60 })}
          {s('link_label') && (
            <a href={hrefFor(s('link_page') || 'location')} className="oliva-res-faq__link">
              {s('link_label')}
            </a>
          )}
        </div>
        <div className="oliva-res-faq__list">
          {faqs.map((f, i) => (
            <div className="oliva-faq-item" key={`${f.question}-${i}`}>
              {item('faqs', i, 'question', 'h3', 'oliva-faq-item__q', `${i + 1}번 질문`, { maxLength: 60 })}
              {item('faqs', i, 'answer', 'p', 'oliva-faq-item__a', `${i + 1}번 답변`, { maxLength: 300 })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

interface ReservationCtaProps extends CodeSectionProps {
  reservationHref: string
  hrefFor: (pageKey: string) => string
  phone?: string
}

/**
 * 예약 안내 띠 (layout: reservation-cta) — 목업 components/sub/reservation-cta.html, 서브 페이지 끝마다
 * 설정 키: eyebrow · title · description · button_label · link_label · link_page(기본 menu) ·
 *          guide_title · guide_text · tel_label · tel_note
 * 전화 링크는 사업체 전화번호가 있을 때만
 */
export function ReservationCta({ reservationHref, hrefFor, phone, ...props }: ReservationCtaProps) {
  const { s, text, id } = blockParts(props, 'oliva-sub-cta')
  return (
    <section data-section-root={props.section.id} className="oliva-sub-cta" aria-labelledby={id}>
      <div className="oliva-sub-cta__inner">
        <div className="oliva-sub-cta__main">
          <div className="oliva-sub-cta__content">
            {text('eyebrow', 'p', 'oliva-eyebrow', { lang: 'it', maxLength: 60 })}
            {text('title', 'h2', 'oliva-sub-cta__title', { multiline: true, id, maxLength: 60 })}
            {text('description', 'p', 'oliva-sub-cta__desc', { maxLength: 120 })}
          </div>
          <div className="oliva-sub-cta__actions">
            <a href={reservationHref} className="oliva-btn oliva-btn--primary oliva-sub-cta__btn">
              <span>{s('button_label') || '테이블 예약'}</span>
              <ArrowIcon />
            </a>
            {s('link_label') && (
              <a href={hrefFor(s('link_page') || 'menu')} className="oliva-sub-cta__link">
                {s('link_label')}
              </a>
            )}
          </div>
        </div>
        <div className="oliva-sub-cta__divider" aria-hidden="true" />
        <div className="oliva-sub-cta__guidance">
          <div className="oliva-sub-cta__guide-item">
            {text('guide_title', 'h3', 'oliva-sub-cta__guide-title', { maxLength: 40 })}
            {text('guide_text', 'p', 'oliva-sub-cta__guide-text', { multiline: true, maxLength: 200 })}
          </div>
          {(phone || s('tel_note')) && (
            <div className="oliva-sub-cta__guide-item oliva-sub-cta__guide-item--tel">
              {phone && (
                <a href={telHref(phone)} className="oliva-sub-cta__tel-link">
                  {s('tel_label') || '전화로 예약하기'} {phone} ↗
                </a>
              )}
              {text('tel_note', 'p', 'oliva-sub-cta__guide-text', { maxLength: 120 })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
