import type { SectionType, TemplateManifest } from '@cms/types'
import type {
  PublicSection,
  PublicSettingItem,
  PublicSite,
} from '@/lib/publicSite.types'
import type { ResolvedSection, SampleContent, SampleSection } from './contracts'
import { hoursRows } from '@/lib/siteHours'

const SAMPLE_ID_PREFIX = 'sample:'

export function isSampleSectionId(id: string): boolean {
  return id.startsWith(SAMPLE_ID_PREFIX)
}

function toSettingItems(settings: SampleSection['settings']): PublicSettingItem[] {
  return Object.entries(settings).map(([key, value]) => ({
    field_key: key,
    field_value: typeof value === 'string' ? value : JSON.stringify(value),
    value_type: typeof value === 'string' ? 'STRING' : 'JSON',
  }))
}

/**
 * 직접 만든 페이지 (T-239) — 매니페스트 자리가 없으니 테넌트 섹션을 순서대로.
 * 이 템플릿이 그릴 수 있는 종류 · 켜진 섹션만, 샘플은 없다
 */
function customPageSections(
  manifest: TemplateManifest,
  tenantSections: PublicSection[],
  pageKey: string,
): ResolvedSection[] {
  return tenantSections
    .filter(
      (s) =>
        (s.page_key ?? 'home') === pageKey &&
        s.is_active &&
        manifest.sections.includes(s.section_type as SectionType),
    )
    .sort((a, b) => a.display_order - b.display_order)
    .map((section) => ({ section, editable: true, sampleKeys: [] }))
}

/**
 * 연결 섹션 (T-262 · T-263) — 코드형 기본 페이지에도 더할 수 있는 섹션.
 * 매니페스트 자리(default_sections)가 없으니 관리자 순서(display_order)대로 자리 사이에 끼운다.
 */
export const LINKED_SECTION_TYPES: readonly SectionType[] = ['BOARD_LATEST', 'CONTENT_LIST']

/**
 * 페이지에 그릴 섹션 목록을 만든다 (기획서 11.8 · 11.9 · 11.12).
 *
 * - 기본 페이지도 사업체 섹션을 관리자 순서(display_order)대로 그린다 (T-308) — 템플릿
 *   블록을 더하고 · 지우고 · 순서를 바꾼 그대로. 숨긴(is_active=false) 섹션은 빼고
 * - 그 페이지에 템플릿 섹션이 하나도 없을 때만(미리보기 · 적용 전) 샘플로 —
 *   매니페스트 자리 순서, 연결 섹션은 그 뒤
 * - 예전처럼 비어 있는 칸을 샘플로 채우지 않는다 — 기존 사업체는 배포 때 서버 정리
 *   스크립트(fill_code_sections)가 칸을 채워 두었다
 */
export function resolvePageSections(
  manifest: TemplateManifest,
  sample: SampleContent,
  tenantSections: PublicSection[],
  pageKey: string,
): ResolvedSection[] {
  const page = manifest.pages.find((p) => p.key === pageKey)
  if (!page) return customPageSections(manifest, tenantSections, pageKey)
  const ownOnPage = tenantSections.some(
    (s) =>
      (s.page_key ?? 'home') === pageKey &&
      !LINKED_SECTION_TYPES.includes(s.section_type as SectionType) &&
      manifest.sections.includes(s.section_type as SectionType),
  )
  if (ownOnPage) return customPageSections(manifest, tenantSections, pageKey)
  return samplePageSections(manifest, sample, tenantSections, pageKey)
}

/**
 * 템플릿 섹션이 없는 기본 페이지 — 샘플을 매니페스트 자리 순서로 (편집 불가),
 * 연결 섹션은 관리자 순서대로 그 사이 · 뒤에.
 */
function samplePageSections(
  manifest: TemplateManifest,
  sample: SampleContent,
  tenantSections: PublicSection[],
  pageKey: string,
): ResolvedSection[] {
  const page = manifest.pages.find((p) => p.key === pageKey)
  if (!page) return []
  const samples = sample.pages[pageKey] ?? []
  const seen = new Map<string, number>()
  const result: ResolvedSection[] = []
  page.default_sections.forEach((type, index) => {
    const nth = seen.get(type) ?? 0
    seen.set(type, nth + 1)
    if (!manifest.sections.includes(type)) return
    const sampleSection = samples.filter((s) => s.section_type === type)[nth]
    if (!sampleSection) return
    const settings = toSettingItems(sampleSection.settings)
    result.push({
      section: {
        id: `${SAMPLE_ID_PREFIX}${pageKey}:${type}:${nth}`,
        section_type: type,
        label: sampleSection.label ?? type,
        display_order: index,
        is_active: true,
        settings,
      },
      editable: false,
      sampleKeys: settings.map((item) => item.field_key),
    })
  })
  const linked = tenantSections
    .filter(
      (s) =>
        (s.page_key ?? 'home') === pageKey &&
        s.is_active &&
        LINKED_SECTION_TYPES.includes(s.section_type as SectionType) &&
        manifest.sections.includes(s.section_type as SectionType),
    )
    .sort((a, b) => a.display_order - b.display_order)
    .map((section) => ({ section, editable: true, sampleKeys: [] }))
  return [...result, ...linked]
}

/**
 * 사업체 정보 칸 — 실제 홈페이지에는 샘플 값을 쓰지 않는다 (가짜 전화 · 사업자번호 노출 방지).
 * 관리자 공통 설정(T-036-A)에 입력한 값만, 비어 있으면 "" 로 두어 화면이 숨긴다.
 */
const BUSINESS_KEYS = [
  'company_name',
  'phone',
  'cs_phone',
  'fax',
  'email',
  'postal_code',
  'address',
  'hours_weekday',
  'hours_saturday',
  'hours_note',
  'hours_temp_note',
  'parking',
  'ceo',
  'business_number',
  'mail_order_number',
  'business_type',
  'business_item',
  'privacy_officer',
  'privacy_email',
  'copyright',
] as const

/** 주소로 지도 길찾기 링크를 만든다 (주소가 없으면 링크 없음) */
export function mapLinks(address: string): Record<'naver_map_url' | 'kakao_map_url' | 'tmap_url', string> {
  if (!address) return { naver_map_url: '', kakao_map_url: '', tmap_url: '' }
  const q = encodeURIComponent(address)
  return {
    naver_map_url: `https://map.naver.com/p/search/${q}`,
    kakao_map_url: `https://map.kakao.com/?q=${q}`,
    // 티맵은 웹 검색 주소가 없다 — 링크 숨김
    tmap_url: '',
  }
}

/**
 * 사이트 공통 정보 — 템플릿 기본값(디자인 · 약관 링크 등) 위에 테넌트 정보를 덮어쓴다.
 * 사업체 정보 · 카카오 링크는 샘플 대신 실제 값만 (T-036-A).
 */
export function resolveSiteInfo(
  sample: SampleContent,
  site: PublicSite,
): Record<string, string> {
  const info: Record<string, string> = { ...sample.site, brand_name: site.tenant.name }
  const settings = site.site_settings
  for (const key of BUSINESS_KEYS) info[key] = settings?.[key] ?? ''
  // 요일별 운영시간(T-222)이 있으면 그 표, 없으면 예전 평일 · 토요일 글자 — siteHoursRows 로 읽는다
  info.hours_rows = settings ? JSON.stringify(hoursRows(settings)) : ''
  // 숨긴 공개 항목 — 섹션 값으로 대신 채우지 않게
  info.hidden_fields = (settings?.hidden_fields ?? []).join(',')
  if (info.address && settings?.address_detail) {
    info.address = `${info.address} ${settings.address_detail}`
  }
  Object.assign(info, mapLinks(info.address))
  // 로고를 올리지 않았으면 템플릿 기본 로고(글자 없는 표식)
  if (settings?.logo_url) info.logo_url = settings.logo_url
  info.kakao_url = site.sns_settings?.kakao_url ?? ''
  const youtube = site.sns_settings?.youtube_url
  if (youtube) info.youtube_url = youtube
  return info
}
