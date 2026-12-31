import type { ElementHover } from '@/lib/fieldHover'

/**
 * 카드 묶음 (T-411, 스튜디오 기획 16.3) — 서버 `CardsStyle` · `CardStyle`, 홈페이지 `lib/cardGroup.ts` 와 같다.
 * 배치 · 칸 수 · 간격 · 카드 모양은 기기마다(`style.pc` · `style.mobile`), 여기는 묶음 효과 · 카드 하나.
 */
export interface CardsStyle {
  hover?: ElementHover
  anim?: Record<string, unknown>
  /** 카드마다 차례로 (처음 켜짐) */
  stagger?: boolean
  /** 한 장씩 늦게 (40~400ms, 처음 120) */
  gap?: number
}

/** 카드 하나만 — 몇 번째(0부터)로 저장 */
export interface CardStyle {
  bg?: string
  border?: boolean
  radius?: number
  hidden?: boolean
}
