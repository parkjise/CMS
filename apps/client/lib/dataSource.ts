import type { PublicSection } from '@/lib/publicSite.types'
import { boardPageKey } from '@/lib/publicPosts'
import { pageHref } from '@/templates/shared/contracts'

/**
 * 데이터 연결 (T-282, PM-05) — 연결한 위젯은 서버가 칸 값을 연결 결과로 바꿔 보낸다.
 * 홈페이지는 그대로 그리되, 연결한 칸은 인라인 편집 표시를 달지 않고(고쳐도 연결 값이 보이므로)
 * 결과가 없으면 빈 결과 문구를, 게시판 글 주소(`post:{게시판}:{글}`)는 사이트 주소로 바꾼다.
 */

const POST_LINK = /^post:([a-z0-9-]+):([0-9a-f-]{36})$/

const dataSourceOf = (section: PublicSection) => section.data_source ?? null

export const isConnected = (section: PublicSection): boolean =>
  dataSourceOf(section)?.mode === 'content'

/** 연결했는데 결과가 없을 때 보여 줄 문구 */
export const connectedEmptyText = (section: PublicSection): string | null =>
  isConnected(section) ? dataSourceOf(section)?.empty_text || null : null

/** 출력 방식 (T-296, 원본 PM-05) — 연결한 카드 그리드만, 모르는 값 · 직접 입력은 카드형 */
export type CardDisplay = 'CARD' | 'LIST' | 'GALLERY'
const DISPLAYS: readonly CardDisplay[] = ['CARD', 'LIST', 'GALLERY']

export const cardDisplayOf = (section: PublicSection): CardDisplay => {
  const display = isConnected(section) ? dataSourceOf(section)?.display : undefined
  return DISPLAYS.find((d) => d === display) ?? 'CARD'
}

export const isPostLink = (value: unknown): value is string =>
  typeof value === 'string' && POST_LINK.test(value)

/** `post:{게시판}:{글}` → 그 사이트의 글 주소 */
export function postLinkHref(value: string, tenantSlug: string, noSlug: boolean): string | null {
  const match = POST_LINK.exec(value)
  if (!match) return null
  return pageHref(tenantSlug, boardPageKey(match[1]), undefined, { id: match[2], noSlug })
}

/** 카드 · 목록 JSON 칸 안의 글 주소를 사이트 주소로 바꾼 섹션 */
export function withPostLinks(
  section: PublicSection,
  settingKey: string,
  linkKey: string,
  tenantSlug: string,
  noSlug: boolean
): PublicSection {
  return {
    ...section,
    settings: section.settings.map((s) => {
      if (s.field_key !== settingKey || !s.field_value) return s
      try {
        const rows = JSON.parse(s.field_value) as Record<string, unknown>[]
        if (!Array.isArray(rows)) return s
        const next = rows.map((row) =>
          row && isPostLink(row[linkKey])
            ? { ...row, [linkKey]: postLinkHref(row[linkKey] as string, tenantSlug, noSlug) ?? '' }
            : row
        )
        return { ...s, field_value: JSON.stringify(next) }
      } catch {
        return s
      }
    }),
  }
}

export const hasPostLinks = (section: PublicSection, settingKey: string): boolean =>
  section.settings.some(
    (s) => s.field_key === settingKey && Boolean(s.field_value?.includes('"post:'))
  )
