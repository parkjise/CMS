import type { DraftSection } from '@/hooks/usePageDraft'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 블록 · 헤더 · 푸터 모양 (T-388, 스튜디오 기획 13장) — 서버 GET /sections/looks ·
 * 홈페이지 templates/shared/looks.ts 와 같은 이름.
 */
export interface LookTags {
  mood?: 'luxe' | 'warm' | 'clean' | null
  photo?: 'many' | 'medium' | 'few' | null
  industries?: string[]
}

export interface LookOption {
  key: string
  label: string
  tags: LookTags
}

export interface LookGroup {
  default: string
  looks: LookOption[]
}

export interface TemplateLooks {
  code: string | null
  /** 종류 = 섹션 종류, 코드형 블록은 `CONTENT_BLOCK:{layout}` */
  blocks: Record<string, LookGroup>
  header: LookGroup | null
  footer: LookGroup | null
}

export const MOOD_LABEL: Record<string, string> = { luxe: '고급', warm: '따뜻함', clean: '깔끔함' }
export const PHOTO_LABEL: Record<string, string> = {
  many: '사진 많이',
  medium: '사진 보통',
  few: '사진 적게',
}
const INDUSTRY_LABEL: Record<string, string> = {
  all: '모든 업종',
  restaurant: '식당',
  cafe: '카페',
  stay: '숙박',
  hospital: '병원',
  corporate: '기업',
}

/** 설명표 한 줄 — 분위기 · 사진 비중 · 어울리는 업종 */
export function tagText(tags: LookTags): string {
  const industries = (tags.industries ?? []).map((i) => INDUSTRY_LABEL[i] ?? i)
  return [
    tags.mood && MOOD_LABEL[tags.mood],
    tags.photo && PHOTO_LABEL[tags.photo],
    industries.join(' · '),
  ]
    .filter(Boolean)
    .join(' / ')
}

/** 블록의 모양 종류 이름 */
export function lookKindOf(section: Pick<DraftSection, 'section_type' | 'settings'>): string {
  if (section.section_type !== 'CONTENT_BLOCK') return section.section_type
  const layout = section.settings.find((s) => s.field_key === 'layout')?.field_value ?? ''
  return `CONTENT_BLOCK:${layout}`
}

/** 블록의 지금 모양 — 저장된 이름이 목록에 없으면 기본 */
export function currentLook(group: LookGroup, style: SectionStyle | null | undefined): string {
  const look = style?.look
  return typeof look === 'string' && group.looks.some((l) => l.key === look) ? look : group.default
}

/**
 * 모양을 바꾼 디자인 — 옮긴 거리는 지운다 (칸 자리가 달라져서, 기획 13.2).
 * 기본 모양이면 look 을 뺀다. 서버도 같은 일을 한다 (`PUT /sections/{id}/look`)
 */
export function styleWithLook(style: SectionStyle, group: LookGroup, look: string): SectionStyle {
  const { move: _move, look: _look, ...rest } = style
  return look === group.default ? rest : { ...rest, look }
}

/**
 * 블록 대표 목록(설정 순서로 첫 목록)의 항목 수 (T-388 보일 개수) — 목록 칸이 없으면 null.
 * 카드 · 격자로 그리는 목록이 보통 맨 앞이다 (올리바 대표 메뉴: 대표 요리 → 추가 메뉴)
 */
export function listItemCount(section: Pick<DraftSection, 'settings'>): number | null {
  for (const s of section.settings) {
    const raw: unknown = s.field_value
    let list: unknown = raw
    if (typeof raw === 'string' && raw.trimStart().startsWith('[')) {
      try {
        list = JSON.parse(raw)
      } catch {
        list = null
      }
    }
    if (Array.isArray(list) && list.length > 0) return list.length
  }
  return null
}

/** 모양 카드에 마우스를 멈춘 뒤 캔버스를 다시 그릴 때까지 (T-388b) */
export const LOOK_PREVIEW_DELAY_MS = 400

/** 캔버스 주소에 미리 볼 모양 — 홈페이지 미리보기가 이번 그림에만 덮는다 (T-388b) */
export function withLookParam(
  src: string,
  preview: { target: string; look: string; more?: { target: string; look: string }[] },
): string {
  const url = new URL(src)
  // 여러 개는 쉼표로 (T-393a AI 제안 미리 보기)
  const all = [preview, ...(preview.more ?? [])].map((p) => `${p.target}:${p.look}`)
  url.searchParams.set('look', all.join(','))
  return url.toString()
}
