import type { DraftSection } from '@/hooks/usePageDraft'

/** 블록 전체 확인 필요 (후기 묶음처럼 칸 하나를 집을 수 없을 때, T-395) */
export const REVIEW_ALL = '*'

/** 블록의 확인 필요 칸 — 블록 디자인 값 style.review (T-394) */
export const reviewMarks = (section: Pick<DraftSection, 'style'>): string[] => {
  const marks = (section.style ?? {}).review
  return Array.isArray(marks) ? marks.filter((m): m is string => typeof m === 'string') : []
}

export interface ReviewSpot {
  sectionId: string
  /** 칸 — 블록 전체면 null */
  field: string | null
}

/** 공개를 막는 확인 필요 자리 — 페이지 순서대로, 숨긴 블록(과 그 안)은 빼고 (발행 전 검사와 같게) */
export const reviewSpots = (sections: DraftSection[]): ReviewSpot[] => {
  const hidden = new Set(sections.filter((s) => !s.is_active).map((s) => s.id))
  let grew = true
  while (grew) {
    grew = false
    for (const s of sections) {
      if (!hidden.has(s.id) && s.parent_section_id && hidden.has(s.parent_section_id)) {
        hidden.add(s.id)
        grew = true
      }
    }
  }
  return [...sections]
    .filter((s) => !hidden.has(s.id))
    .sort((a, b) => a.display_order - b.display_order)
    .flatMap((s) => reviewMarks(s).map((m) => ({ sectionId: s.id, field: m === REVIEW_ALL ? null : m })))
}

/** [보기] 다음 자리 — 지금 고른 자리 다음, 끝이면 처음 */
export const nextSpot = (
  spots: ReviewSpot[],
  now: { sectionId: string | null; field: string | null }
): ReviewSpot | null => {
  if (!spots.length) return null
  const at = spots.findIndex((s) => s.sectionId === now.sectionId && s.field === now.field)
  return spots[(at + 1) % spots.length]
}
