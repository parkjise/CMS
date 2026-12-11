import type { PublicSection } from '@/lib/publicSite.types'

/**
 * 사이트 페이지 링크 (T-314e) — 링크 칸(`*_url`)에 `page:{페이지 키}` 로 저장한 값을
 * 그 사이트의 실제 주소로 바꾼다. 사업체 주소(/slug/키) · 고객 도메인(/키) · 미리보기 주소를
 * 템플릿의 hrefFor 가 맞춰 주므로, 샘플 · 고객이 주소 형식을 몰라도 된다.
 * 없는(숨긴 · 지운) 페이지면 '#' — 깨진 주소로 보내지 않는다.
 */
const PAGE_LINK = /^page:([a-z0-9][a-z0-9/-]{0,99})$/

export const isPageLink = (value: unknown): value is string => typeof value === 'string' && PAGE_LINK.test(value)

const resolve = (value: string, hrefFor: (key: string) => string | null): string => {
  const key = PAGE_LINK.exec(value)?.[1]
  return key ? (hrefFor(key) ?? '#') : value
}

/** JSON 안의 *_url 값 (목록 · 묶음 안까지) */
const walk = (data: unknown, hrefFor: (key: string) => string | null): unknown => {
  if (Array.isArray(data)) return data.map((item) => walk(item, hrefFor))
  if (data && typeof data === 'object') {
    return Object.fromEntries(
      Object.entries(data).map(([key, val]) => [
        key,
        key.endsWith('_url') && isPageLink(val) ? resolve(val, hrefFor) : walk(val, hrefFor),
      ]),
    )
  }
  return data
}

/** 섹션 칸의 page: 링크를 사이트 주소로 바꾼 섹션 — 바꿀 것이 없으면 같은 섹션 그대로 */
export function withPageLinks(section: PublicSection, hrefFor: (key: string) => string | null): PublicSection {
  if (!section.settings.some((s) => s.field_value?.includes('page:'))) return section
  return {
    ...section,
    settings: section.settings.map((s) => {
      if (!s.field_value?.includes('page:')) return s
      if (s.field_key.endsWith('_url') && isPageLink(s.field_value)) {
        return { ...s, field_value: resolve(s.field_value, hrefFor) }
      }
      if (s.value_type !== 'JSON') return s
      try {
        return { ...s, field_value: JSON.stringify(walk(JSON.parse(s.field_value), hrefFor)) }
      } catch {
        return s
      }
    }),
  }
}
