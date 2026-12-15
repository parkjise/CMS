import type { PublicSection, PublicSite } from './publicSite.types'
import { getString } from './sectionSettings'
import { hasWeeklyHours, isHidden, openingHoursSpecification } from './siteHours'

// 업종(template_type) → schema.org 타입 매핑 (T-074)
const TEMPLATE_TO_SCHEMA: Record<string, string> = {
  HOSPITAL: 'MedicalBusiness',
  PENSION: 'LodgingBusiness',
  RESTAURANT: 'Restaurant',
  STARTUP: 'Organization',
  GENERAL: 'LocalBusiness',
}

function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
}

function buildSameAs(site: PublicSite): string[] {
  const sns = site.sns_settings
  const links = [
    sns?.kakao_url,
    sns?.instagram_url,
    sns?.facebook_url,
    sns?.youtube_url,
    sns?.blog_url,
    sns?.naver_url,
    // GEO 공식 프로필 주소 (T-221)
    ...(site.seo_settings?.geo?.profile_urls ?? []),
  ].filter((u): u is string => Boolean(u))
  return [...new Set(links)]
}

function getMapSection(site: PublicSite) {
  return site.sections.find((s) => s.section_type === 'MAP' && s.is_active)
}

/**
 * 고객이 직접 넣은 섹션 값만 (T-322) — 템플릿 샘플 주소 · 좌표가 검색엔진에
 * 이 사업체 정보로 나가지 않게, 샘플 그대로인 칸은 빈 값으로 본다.
 */
function ownString(section: PublicSection, key: string): string {
  const setting = section.settings.find((s) => s.field_key === key)
  return setting?.is_sample ? '' : getString(section.settings, key)
}

function buildAddress(site: PublicSite): Record<string, string> | undefined {
  // 관리자 공통 설정의 주소가 먼저 (T-036-A), 없으면 '오시는 길' 섹션
  const common = site.site_settings
  if (common?.address) {
    return {
      '@type': 'PostalAddress',
      streetAddress: common.address_detail ? `${common.address} ${common.address_detail}` : common.address,
      ...(common.postal_code ? { postalCode: common.postal_code } : {}),
      addressCountry: 'KR',
    }
  }
  // 관리자가 주소를 숨겼으면 섹션 주소로 대신 채우지 않는다 (T-222)
  if (isHidden(common, 'address')) return undefined
  const mapSection = getMapSection(site)
  if (!mapSection) return undefined
  const street = ownString(mapSection, 'address')
  if (!street) return undefined
  const detail = ownString(mapSection, 'address_detail')
  return {
    '@type': 'PostalAddress',
    streetAddress: detail ? `${street} ${detail}` : street,
    addressCountry: 'KR',
  }
}

function buildGeo(site: PublicSite): Record<string, unknown> | undefined {
  // 주소를 숨겼으면 좌표도 넣지 않는다 (T-222)
  if (isHidden(site.site_settings, 'address')) return undefined
  const mapSection = getMapSection(site)
  if (!mapSection) return undefined
  const lat = Number(ownString(mapSection, 'latitude'))
  const lng = Number(ownString(mapSection, 'longitude'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return undefined
  }
  return {
    '@type': 'GeoCoordinates',
    latitude: lat,
    longitude: lng,
  }
}

/**
 * SEO 대표 키워드(T-040-A, 배열)를 schema.org `keywords`(쉼표 구분 문자열)로 변환.
 * 비어 있으면 주입하지 않는다.
 */
function buildKeywords(site: PublicSite): string | undefined {
  const raw: unknown = site.seo_settings?.keywords
  if (!raw) return undefined
  const list = Array.isArray(raw) ? raw : String(raw).split(',')
  const cleaned = list
    .map((k) => String(k).trim())
    .filter(Boolean)
  return cleaned.length > 0 ? cleaned.join(', ') : undefined
}

/**
 * JSON-LD 객체를 `<script type="application/ld+json">`에 안전하게 주입하기 위한
 * 직렬화. 테넌트가 편집 가능한 값(상호명·메타 설명·주소 등)이 포함되므로
 * `</script>` 탈출 및 XSS를 막기 위해 `<`, `>`, `&`와 줄 구분자를 이스케이프한다.
 * (JSON 문자열 값 내부에서만 치환되므로 JSON 유효성은 유지된다.)
 */
export function serializeJsonLd(jsonLd: Record<string, unknown>): string {
  return JSON.stringify(jsonLd)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function buildLocalBusinessJsonLd(site: PublicSite): Record<string, unknown> {
  const schemaType = TEMPLATE_TO_SCHEMA[site.tenant.template_type] ?? 'LocalBusiness'
  const url = `${getSiteUrl()}/${site.tenant.slug}`
  const sameAs = buildSameAs(site)
  const address = buildAddress(site)
  const geo = buildGeo(site)
  const keywords = buildKeywords(site)

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: site.tenant.name,
    url,
  }

  // GEO 기업 소개가 먼저 (T-221), 없으면 검색 설명
  const description = site.seo_settings?.geo?.description || site.seo_settings?.meta_description
  if (description) {
    jsonLd.description = description
  }
  if (site.seo_settings?.og_image_url) {
    jsonLd.image = site.seo_settings.og_image_url
  }
  if (address) {
    jsonLd.address = address
  }
  // 대표 전화 · 이메일 (T-036-A) — 공개로 둔 값만 온다 (T-222)
  const info = site.site_settings
  if (info?.phone) {
    jsonLd.telephone = info.phone
  }
  if (info?.fax) {
    jsonLd.faxNumber = info.fax
  }
  if (info?.email) {
    jsonLd.email = info.email
  }
  if (info?.company_name) {
    jsonLd.legalName = info.company_name
  }
  // 요일별 운영시간만 넣는다 — 예전 자유 글자는 schema.org 형식과 맞지 않아 검색 경고가 된다
  if (hasWeeklyHours(info?.weekly_hours)) {
    const spec = openingHoursSpecification(info.weekly_hours)
    if (spec.length > 0) jsonLd.openingHoursSpecification = spec
  }
  if (geo) {
    jsonLd.geo = geo
  }
  if (keywords) {
    jsonLd.keywords = keywords
  }
  const topics = site.seo_settings?.geo?.topics ?? []
  if (topics.length > 0) {
    jsonLd.knowsAbout = topics
  }
  if (sameAs.length > 0) {
    jsonLd.sameAs = sameAs
  }

  return jsonLd
}

export interface FaqEntry {
  question: string
  answer: string
}

/** FAQ 게시판 화면의 질문 · 답변 (T-221, 사이트 관리 AEO) — 화면에 보이는 것만 넘긴다 */
export function buildFaqJsonLd(entries: FaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  }
}
