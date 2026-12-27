import type { FloatingLayout } from '@cms/types'
import { getString } from '@/lib/sectionSettings'
import type { PublicSection } from '@/lib/publicSite.types'

/**
 * 블록 · 헤더 · 푸터 모양 (T-387, 스튜디오 기획 13장).
 *
 * 템플릿마다 `templates/{key}/looks.ts` 에 모양 목록과 설명표를 둔다 — 서버
 * `app/data/templates/{code}.looks.json` 과 같아야 한다 (__tests__/looks.test.ts 가 비교).
 * 블록은 `section.style.look`, 헤더 · 푸터는 공개 `floating_layout.chrome` 에 이름만 저장된다.
 * 목록에 없는 이름(예전 값 · 다른 템플릿)은 기본 모양으로 그린다.
 */
export type LookMood = 'luxe' | 'warm' | 'clean'
export type LookPhoto = 'many' | 'medium' | 'few'

export interface LookTags {
  mood?: LookMood
  photo?: LookPhoto
  industries?: string[]
}

export interface LookOption {
  key: string
  label?: string
  tags?: LookTags
  /** 이 모양을 고를 때 빈 칸에 넣는 템플릿 예시 값 (서버가 넣는다) */
  fill?: Record<string, unknown>
}

export interface LookGroup {
  default: string
  looks: LookOption[]
}

export interface TemplateLooks {
  /** 종류 = 섹션 종류, 코드형 블록은 `CONTENT_BLOCK:{layout}` */
  blocks: Record<string, LookGroup>
  header?: LookGroup
  footer?: LookGroup
}

export const lookKind = (sectionType: string, layout?: string | null): string =>
  sectionType === 'CONTENT_BLOCK' ? `CONTENT_BLOCK:${layout ?? ''}` : sectionType

const pick = (group: LookGroup | undefined, key: unknown): string => {
  if (!group) return ''
  return typeof key === 'string' && group.looks.some((l) => l.key === key) ? key : group.default
}

/** 블록의 지금 모양 이름 — 고를 모양이 없는 블록은 '' */
export function blockLook(looks: TemplateLooks, section: PublicSection): string {
  const group = looks.blocks[lookKind(section.section_type, getString(section.settings, 'layout'))]
  return pick(group, section.style?.look)
}

/** 헤더 · 푸터의 지금 모양 이름 */
export function chromeLook(
  looks: TemplateLooks,
  part: 'header' | 'footer',
  layout: FloatingLayout | null | undefined
): string {
  return pick(looks[part], layout?.chrome?.[part])
}

/** BEM 모양 수식 클래스 — 기본 모양이면 '' (지금 마크업 · 스타일 그대로) */
export function lookClass(base: string, look: string, group: LookGroup | undefined): string {
  return look && group && look !== group.default ? ` ${base}--look-${look}` : ''
}
