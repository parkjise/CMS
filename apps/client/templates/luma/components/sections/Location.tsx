import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { mapLinks } from '../../../shared/resolveSections'
import { siteHidden, siteHoursRows } from '../../../shared/siteHoursRows'
import { HoursList, type HoursItem } from '../HoursList'
import { blockLook, lookClass } from '../../../shared/looks'
import { lumaLooks } from '../../looks'

const LOOKS = lumaLooks.blocks.MAP

interface Props extends CodeSectionProps {
  /** 사이트 공통 정보 (resolveSiteInfo) — 사업체 정보는 실제 값만, 없으면 '' */
  business?: Record<string, string>
}

/**
 * 오시는 길 — 목업 sections/location.html (T-318a, MAP)
 * 설정 키: eyebrow · title · description · address · directions · phone · parking · map_embed_url ·
 *          hours_table [{ label, time, days(0 일 ~ 6 토), badges }] · notes(줄마다 한 항목)
 * 주소 · 대표전화 · 주차 · 운영 시간은 관리자 공통 설정(사업체 정보)이 먼저 — 비어 있으면 섹션 값.
 * 목업의 카카오맵(키 필요) 대신 지도 퍼가기 주소(map_embed_url) — 비어 있으면 자리 표시.
 */
export function Location({ business = {}, ...props }: Props) {
  const { section } = props
  const { s, text, id } = blockParts(props, 'luma-location')
  const look = blockLook(lumaLooks, section)
  const fallback = (group: 'address' | 'phone', key: string) => (siteHidden(business, group) ? '' : s(key))
  const address = business.address || fallback('address', 'address')
  const phone = business.phone || fallback('phone', 'phone')
  const parking = business.parking || s('parking')
  // 주소를 숨겼으면 지도도 그리지 않는다 (T-222)
  const mapUrl = siteHidden(business, 'address') ? '' : getString(section.settings, 'map_embed_url')
  const links = mapLinks(address)
  const businessRows = siteHoursRows(business)
  const rows: HoursItem[] = businessRows.length
    ? businessRows.map((r) => ({ label: r.days, time: r.time }))
    : getJson<HoursItem[]>(section.settings, 'hours_table', [])
  const notes = [business.hours_note, business.hours_temp_note, ...(businessRows.length ? [] : s('notes').split('\n'))]
    .map((n) => (n ?? '').trim())
    .filter(Boolean)
  const mapLink = [
    { key: 'naver', url: links.naver_map_url, label: '네이버 지도', color: '#03C75A' },
    { key: 'kakao', url: links.kakao_map_url, label: '카카오맵', color: '#FEE500' },
  ].filter((l) => l.url)

  return (
    <section data-section-root={section.id} className={`luma-location${lookClass('luma-location', look, LOOKS)}`} id="location" aria-labelledby={id}>
      <div className="luma-container luma-location__inner">
        <div className="luma-location__mapwrap">
          <div className="luma-location__map" role={mapUrl ? undefined : 'img'} aria-label={mapUrl ? undefined : '위치 지도 (지도 영역)'}>
            {mapUrl && <iframe src={mapUrl} title={`${business.brand_name || s('title')} 위치 지도`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
          </div>
        </div>

        <div className="luma-location__info">
          {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('title', 'h2', 'luma-title', { maxLength: 40, id })}
          {text('description', 'p', 'luma-location__desc', { multiline: true, maxLength: 200 })}

          {address && (
            <p className="luma-location__addr">
              {address}
              {s('directions') && <span>({s('directions')})</span>}
            </p>
          )}

          {mapLink.length > 0 && (
            <ul className="luma-location__links">
              {mapLink.map((l) => (
                <li key={l.key}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer">
                    <span className={`luma-map-ico luma-map-ico--${l.key}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                        <rect width="24" height="24" rx="5" fill={l.color} />
                        {l.key === 'naver' ? (
                          <path d="M14.6 13.2L9.4 6H7v12h3.4v-7.2l5.2 7.2H18V6h-3.4v7.2z" fill="#ffffff" />
                        ) : (
                          <path d="M12 5.5c-4.4 0-8 2.8-8 6.3 0 2.2 1.5 4.2 3.7 5.3l-.9 3.4a.4.4 0 0 0 .6.4l4.1-2.7c.2 0 .4 0 .5 0 4.4 0 8-2.8 8-6.4s-3.6-6.3-8-6.3z" fill="#181600" />
                        )}
                      </svg>
                    </span>
                    <span>{l.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {phone && (
            <dl className="luma-location__row luma-location__row--tel">
              <dt>대표전화</dt>
              <dd>
                <a href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>{phone}</a>
              </dd>
            </dl>
          )}

          {(rows.length > 0 || notes.length > 0) && (
            <dl className="luma-location__row">
              <dt>진료 시간</dt>
              <dd>
                {rows.length > 0 && <HoursList rows={rows} />}
                {notes.length > 0 && (
                  <ul className="luma-location__notes">
                    {notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </dd>
            </dl>
          )}

          {parking && (
            <dl className="luma-location__row">
              <dt>주차 안내</dt>
              <dd>{parking}</dd>
            </dl>
          )}
        </div>
      </div>
    </section>
  )
}
