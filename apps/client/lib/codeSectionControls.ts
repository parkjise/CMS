import { isMobileHidden } from '@/lib/mobileSettings'
import type { ResolvedSection } from '@/templates/shared/contracts'

/** 코드형 편집 모드 섹션 컨트롤 하나 (T-308) — 서버가 만들어 클라이언트 컴포넌트에 넘긴다 */
export interface CodeSectionControl {
  id: string
  label: string
  display_order: number
  mobileHidden: boolean
  /** 데이터 연결로 채운 칸이 있는 섹션 (T-310) */
  connected: boolean
}

/** 그릴 섹션 → 컨트롤 목록 (사업체 섹션만) */
export function codeSectionControls(sections: ResolvedSection[]): CodeSectionControl[] {
  return sections
    .filter((s) => s.editable)
    .map(({ section }) => ({
      id: section.id,
      label: section.label,
      display_order: section.display_order,
      mobileHidden: isMobileHidden(section),
      connected: Boolean(section.bound_keys?.length),
    }))
}
