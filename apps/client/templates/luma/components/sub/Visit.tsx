import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { mapLinks } from '../../../shared/resolveSections'
import { siteHidden, siteHoursRows } from '../../../shared/siteHoursRows'

interface HoursRow {
  label?: string
  tag?: string
  time?: string
}

interface Props extends CodeSectionProps {
  business?: Record<string, string>
}

/**
 * 진료시간 · 오시는 길 — 목업 sub/dental-visit.html 첫 묶음 (T-318b, CONTENT_BLOCK visit-info)
 * 설정 키: hours_eyebrow · hours_title · hours_table [{ label, tag, time }] · notes(줄마다) ·
 *          card_eyebrow · card_title · address · directions · parking_title · parking · card_note
 * 주소 · 운영 시간 · 주차는 사업체 정보가 먼저 (메인 오시는 길과 같음).
 */
export function VisitInfo({ business = {}, ...props }: Props) {
  const { section } = props
  const { s, text, id } = blockParts(props, 'luma-visit-info')
  const businessRows = siteHoursRows(business)
  const rows: HoursRow[] = businessRows.length
    ? businessRows.map((r) => ({ label: r.days, time: r.time }))
    : getJson<HoursRow[]>(section.settings, 'hours_table', [])
  const notes = [business.hours_note, business.hours_temp_note, ...(businessRows.length ? [] : s('notes').split('\n'))]
    .map((n) => (n ?? '').trim())
    .filter(Boolean)
  const address = business.address || (siteHidden(business, 'address') ? '' : s('address'))
  const directions = s('directions')
  const parking = business.parking || s('parking')
  const links = mapLinks(address)
  const mapLink = [
    { key: 'naver', url: links.naver_map_url, label: '네이버 지도' },
    { key: 'kakao', url: links.kakao_map_url, label: '카카오맵' },
  ].filter((l) => l.url)
  return (
    <section data-section-root={section.id} className="luma-container luma-sub-section" aria-labelledby={id}>
      <div className="luma-sub-visit-grid">
        <div>
          {text('hours_eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('hours_title', 'h2', 'luma-title', { maxLength: 40, id })}
          {rows.length > 0 && (
            <dl className="luma-sub-hours">
              {rows.map((row, i) => (
                <div key={i}>
                  <dt>
                    {row.label}
                    {row.tag && <small>{row.tag}</small>}
                  </dt>
                  <dd>{row.time}</dd>
                </div>
              ))}
            </dl>
          )}
          {notes.length > 0 && (
            <p className="luma-sub-notice">
              {notes.map((n, i) => (
                <span key={i}>
                  {i > 0 && <br />}
                  {n}
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="luma-sub-visit-card">
          {text('card_eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('card_title', 'h2', undefined, { maxLength: 40 })}
          {address && <p className="luma-sub-address">{address}</p>}
          {directions && <p>{directions}</p>}
          {mapLink.length > 0 && (
            <div className="luma-sub-map-links">
              {mapLink.map((l) => (
                <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          )}
          {parking && (
            <>
              <hr />
              {text('parking_title', 'h3', undefined, { maxLength: 30 })}
              <p className="u-pre-line">{parking}</p>
            </>
          )}
          {text('card_note', 'p', 'luma-sub-notice', { maxLength: 160 })}
        </div>
      </div>
    </section>
  )
}

/**
 * 지도 — 목업 .dental-visit-map (T-318b, CONTENT_BLOCK visit-map)
 * 설정 키: eyebrow · title · description · map_embed_url · note
 * 주소를 숨겼으면 지도도 그리지 않는다 (T-222).
 */
export function VisitMap({ business = {}, ...props }: Props) {
  const { section } = props
  const { text, id } = blockParts(props, 'luma-visit-map')
  const mapUrl = siteHidden(business, 'address') ? '' : getString(section.settings, 'map_embed_url')
  return (
    <section data-section-root={section.id} className="luma-container luma-visit-map" aria-labelledby={id}>
      <div className="luma-visit-map__head">
        <div>
          {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('title', 'h2', undefined, { maxLength: 40, id })}
        </div>
        {text('description', 'p', undefined, { maxLength: 120 })}
      </div>
      {mapUrl ? (
        <iframe className="luma-visit-map__frame" title={`${business.brand_name || '병원'} 위치 지도`} src={mapUrl} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <div className="luma-visit-map__frame" role="img" aria-label="위치 지도 (지도 영역)" />
      )}
      {text('note', 'p', 'luma-sub-notice', { maxLength: 160 })}
    </section>
  )
}
