import type { PublicSnsSettings } from '@/lib/publicSite.types'

/**
 * 관리자 SNS '노출 위치'를 코드형 템플릿에 적용 (T-331, 기획서 AD-03).
 *
 * - 푸터: 템플릿 자체 푸터의 SNS 아이콘 · 카카오톡 상담 버튼
 * - 플로팅: 템플릿 빠른 메뉴의 카카오톡 상담(다이나 · 루마), 빠른 메뉴가 없는 템플릿은
 *   공통 카카오톡 버튼(좌 · 우 하단 — KAKAO_BUTTON_TEMPLATES)
 *
 * 섹션(오시는 길 · 예약 안내 · 상담 안내 등) 안의 링크는 섹션 내용이라 그대로 둔다.
 * 설정을 저장한 적이 없으면 둘 다 보인다(관리자 기본값과 같다).
 */
export function snsShown(sns: PublicSnsSettings | null | undefined): {
  footer: boolean
  floating: boolean
} {
  return { footer: sns?.show_in_footer !== false, floating: sns?.show_floating !== false }
}

/** 빠른 메뉴가 없어 공통 카카오톡 버튼(위치 선택 가능)을 띄우는 템플릿 */
export const KAKAO_BUTTON_TEMPLATES: ReadonlySet<string> = new Set(['oliva'])
