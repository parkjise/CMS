import type { SwitchPageDetail, SwitchSectionDetail } from '@/hooks/useTemplates'

// 전환안 블록 고르기 도움 함수 (T-362)

/** 공통 디자인 이름 */
export const LAYOUT_LABELS: Record<string, string> = {
  'common-cards': '카드',
  'common-list': '목록',
  'common-gallery': '갤러리',
  'common-timeline': '연혁',
  'common-faq': '자주 묻는 질문',
  'common-team': '직원 소개',
}

export const layoutLabel = (layout: string): string => LAYOUT_LABELS[layout] ?? layout

/** 위치를 바꿀 수 있는 블록 — 내 블록이 그대로 남거나 공통 블록으로 바뀌는 것 */
export const MOVABLE = new Set(['kept', 'common_planned'])

/** 고른 순서대로 — 내 블록끼리만 자리를 바꾸고 예시 블록 자리는 그대로 */
export const orderedSections = (
  page: SwitchPageDetail,
  order: string[] | undefined
): SwitchSectionDetail[] => {
  if (!order) return page.sections
  const byId = new Map(page.sections.map((s) => [s.id, s]))
  const queue = order.map((id) => byId.get(id)).filter((s): s is SwitchSectionDetail => !!s)
  return page.sections.map((s) => (MOVABLE.has(s.result) ? (queue.shift() ?? s) : s))
}
