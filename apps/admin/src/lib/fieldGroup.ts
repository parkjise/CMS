import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 자동 간격 묶음 (T-408b, 스튜디오 기획 16.3) — 서버 `schemas/section_style.py` FieldGroup ·
 * 홈페이지 `lib/fieldGroup.ts` 와 같은 모양. `style.groups = [{ id, dir, gap, fields }]`.
 * 홈페이지가 그린 뒤 재서 fields 순서대로 칸 사이를 gap 으로 맞춘다 (맨 앞 칸은 제자리).
 * 칸 하나는 묶음 하나에만 — 새로 묶으면 겹치는 예전 묶음은 풀린다.
 */
export interface FieldGroup {
  id: string
  dir: 'v' | 'h'
  gap: number
  fields: string[]
}

/** 서버와 같은 한도 */
export const GROUP_MAX = 20
export const GROUP_FIELDS_MAX = 20
export const GROUP_GAP_MAX = 400

export const groupsOf = (style: SectionStyle | undefined): FieldGroup[] => style?.groups ?? []

/** 그 칸이 든 묶음 */
export const groupOf = (style: SectionStyle | undefined, field: string | null): FieldGroup | null =>
  (field && groupsOf(style).find((g) => g.fields.includes(field))) || null

/** 고른 칸들이 모두 같은 묶음이면 그 묶음 */
export function sharedGroup(style: SectionStyle | undefined, fields: string[]): FieldGroup | null {
  const g = groupOf(style, fields[0] ?? null)
  return g && fields.every((f) => g.fields.includes(f)) ? g : null
}

const withGroups = (style: SectionStyle | undefined, groups: FieldGroup[]): SectionStyle => {
  const next: SectionStyle = { ...style }
  if (groups.length) next.groups = groups
  else delete next.groups
  return next
}

/** 새 이름 — 같은 섹션 안에서만 겹치지 않으면 된다 */
export function newGroupId(style: SectionStyle | undefined, now = Date.now()): string {
  const used = new Set(groupsOf(style).map((g) => g.id))
  let id = `g${now.toString(36)}`.slice(0, 24)
  for (let i = 1; used.has(id); i += 1) id = `g${now.toString(36)}${i}`.slice(0, 24)
  return id
}

/**
 * 고른 칸들을 묶는다 — fields 는 놓을 순서(위 · 왼쪽부터). 겹치는 묶음은 풀고, 한도를 넘으면 null
 */
export function makeGroup(
  style: SectionStyle | undefined,
  fields: string[],
  dir: 'v' | 'h',
  gap: number,
  id = newGroupId(style)
): SectionStyle | null {
  const unique = [...new Set(fields)]
  if (unique.length < 2 || unique.length > GROUP_FIELDS_MAX) return null
  const rest = groupsOf(style).filter((g) => !g.fields.some((f) => unique.includes(f)))
  if (rest.length >= GROUP_MAX) return null
  const clean = Math.max(0, Math.min(GROUP_GAP_MAX, Math.round(gap)))
  return withGroups(style, [...rest, { id, dir, gap: clean, fields: unique }])
}

/** 묶음 방향 · 간격 바꾸기 */
export function setGroup(
  style: SectionStyle | undefined,
  id: string,
  patch: Partial<Pick<FieldGroup, 'dir' | 'gap'>>
): SectionStyle {
  return withGroups(
    style,
    groupsOf(style).map((g) =>
      g.id === id
        ? {
            ...g,
            ...patch,
            gap: Math.max(0, Math.min(GROUP_GAP_MAX, Math.round(patch.gap ?? g.gap))),
          }
        : g
    )
  )
}

/** 묶음 풀기 */
export const removeGroup = (style: SectionStyle | undefined, id: string): SectionStyle =>
  withGroups(
    style,
    groupsOf(style).filter((g) => g.id !== id)
  )
