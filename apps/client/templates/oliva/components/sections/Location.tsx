import { getJson, getString } from '@/lib/sectionSettings'
import type { PublicSnsSettings } from '@/lib/publicSite.types'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { RichLine } from '../../../shared/RichLine'
import type { HoursRow } from '@/lib/siteHours'
import { siteHidden } from '../../../shared/siteHoursRows'
import { mapLinks } from '../../../shared/resolveSections'
import { TemplateImage } from '../../../shared/TemplateImage'
import { blockLook, lookClass } from '../../../shared/looks'
import { ArrowIcon } from '../ArrowIcon'
import { olivaLooks } from '../../looks'

const IMG = '/templates/oliva/1.0.0'
const LOOKS = olivaLooks.blocks.MAP

interface Props extends CodeSectionProps {
  /** 사이트 공통 정보 (resolveSiteInfo) — 사업체 정보는 실제 값만, 없으면 '' */
  business?: Record<string, string>
  sns?: PublicSnsSettings | null
}

interface ServiceTime {
  label: string
  value: string
}

/** 사업체가 입력한 운영 시간 표 (공통 설정 hours_rows) — 없으면 [] */
export const businessHours = (info: Record<string, string>): HoursRow[] => {
  try {
    const rows = JSON.parse(info.hours_rows || '[]') as HoursRow[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

/**
 * 오시는 길 — 목업 sections/location.html (T-303, MAP)
 * 설정 키: eyebrow · title · address · directions · parking · hours_eyebrow ·
 *          service_times [{ label, value }] · closed_note · phone · map_button_label
 * 주소 · 전화 · 주차 · 운영 시간은 관리자 공통 설정(사업체 정보)이 먼저, 비었으면 섹션 값 (dyna 와 같음, T-125-F)
 * SNS 아이콘은 관리자 SNS 설정에 주소가 있는 것만
 * 모양 (T-387a): columns 3단 정보(기본) · map 정보 왼쪽 · 지도 사진 오른쪽 · cover 넓은 사진 위 정보 카드.
 * 지도 자리는 사진 칸(map_image_url — 외관 · 약도 사진), 진짜 지도는 지도 서비스 키가 필요해 이번엔 없다
 */
export function Location({ business = {}, sns, ...props }: Props) {
  const { section, editable } = props
  const s = (key: string) => getString(section.settings, key)
  const fallback = (group: 'address' | 'phone', key: string) => (siteHidden(business, group) ? '' : s(key))
  const address = business.address || fallback('address', 'address')
  const phone = business.phone || fallback('phone', 'phone')
  const parking = business.parking || s('parking')
  // 사업체가 입력한 운영 시간(공통 설정 hours_rows)이 있으면 그 표, 없으면 섹션의 점심 · 저녁 시간
  // (샘플 미리보기의 평일 · 토요일 글자 대신 목업의 Lunch · Dinner 표를 보여 준다)
  const hoursRows = businessHours(business)
  const times: ServiceTime[] = hoursRows.length
    ? hoursRows.map((row) => ({ label: row.days, value: row.time }))
    : getJson<ServiceTime[]>(section.settings, 'service_times', [])
  const closed = business.hours_note || s('closed_note')
  // 보이는 주소로 지도 검색 (사업체 주소가 없으면 섹션 샘플 주소)
  const mapUrl = mapLinks(address).naver_map_url
  const titleId = `oliva-location-title-${section.id}`
  const look = blockLook(olivaLooks, section)
  const links = [
    { key: 'kakao', url: sns?.kakao_url, label: '카카오톡', icon: 'icon-kakaotalk.svg' },
    { key: 'instagram', url: sns?.instagram_url, label: '인스타그램', icon: 'icon-instagram.svg' },
    { key: 'facebook', url: sns?.facebook_url, label: '페이스북', icon: 'icon-facebook.svg' },
    { key: 'youtube', url: sns?.youtube_url, label: '유튜브', icon: 'icon-youtube.svg' },
  ].filter((l) => l.url)

  return (
    <section
      data-section-root={section.id}
      className={`oliva-location${lookClass('oliva-location', look, LOOKS)}`}
      id="location"
      aria-labelledby={titleId}
    >
      {look !== LOOKS.default && (
        <div className="oliva-location__media" data-style-media>
          <TemplateImage
            section={section}
            editable={editable}
            field="map_image_url"
            className="oliva-location__img"
            sizes={look === 'cover' ? '100vw' : '(min-width: 821px) 50vw, 100vw'}
            maxWidth={1600}
            alt=""
            loading="lazy"
            placeholder
          />
        </div>
      )}
      <div className="oliva-location__inner">
        <div className="oliva-location__info">
          <div className="oliva-location__col oliva-location__col--address">
            <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow oliva-eyebrow--light" lang="it" maxLength={40} />
            <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-location__title" multiline maxLength={60} />
            {address && (
              <address className="oliva-location__address">
                {address}
                {s('directions') && (
                  <>
                    <br />
                    <RichLine text={s('directions')} />
                  </>
                )}
              </address>
            )}
            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="oliva-btn oliva-btn--light oliva-location__map-btn">
                <span>{s('map_button_label') || '지도로 길 찾기'}</span>
                <ArrowIcon />
              </a>
            )}
            {parking && <p className="oliva-location__notice">{parking}</p>}
          </div>

          <div className="oliva-location__col oliva-location__col--hours">
            <div className="oliva-location__hours-group">
              <TemplateText section={section} editable={editable} field="hours_eyebrow" as="p" className="oliva-eyebrow oliva-eyebrow--light" lang="it" maxLength={40} />
              {times.length > 0 && (
                <dl className="oliva-service-times">
                  {times.map((t, i) => (
                    <div className="oliva-service-time" key={`${t.label}-${i}`}>
                      <dt className="oliva-service-time__label">{t.label}</dt>
                      <dd className="oliva-service-time__value">{t.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {closed && <p className="oliva-service-times__closed">{closed}</p>}
            </div>
            {(phone || sns?.instagram_url) && (
              <>
                <div className="oliva-location__contact-divider" />
                <div className="oliva-location__contact-group">
                  {phone && (
                    <a className="oliva-location__phone" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
                      {phone}
                    </a>
                  )}
                  {sns?.instagram_url && (
                    <a href={sns.instagram_url} target="_blank" rel="noopener noreferrer" className="oliva-location__instagram">
                      Instagram ↗
                    </a>
                  )}
                </div>
              </>
            )}
          </div>

          {links.length > 0 && (
            <div className="oliva-location__col oliva-location__col--sns">
              <div className="oliva-sns" role="group" aria-label="소셜 미디어 채널">
                {links.map((l) => (
                  <a key={l.key} href={l.url ?? '#'} target="_blank" rel="noopener noreferrer" className="oliva-sns__link" aria-label={l.label}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- SNS 아이콘(SVG) */}
                    <img src={`${IMG}/${l.icon}`} alt="" className="oliva-sns__icon" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
