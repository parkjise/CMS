import type { ElementAnim } from '@/lib/fieldAnim'
import type { ElementHover } from '@/lib/fieldHover'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 카드 묶음 (T-411, 스튜디오 기획 16.3) — 서버 `CardsStyle` · `CardStyle`, 홈페이지 `lib/cardGroup.ts` 와 같다.
 * 배치 · 칸 수 · 간격 · 카드 모양은 기기마다(`style.pc` · `style.mobile`), 여기는 묶음 효과 · 카드 하나.
 */
export interface CardsStyle {
  hover?: ElementHover
  anim?: ElementAnim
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

// ── 고르기 (T-411b) — 판에서 카드는 칸 이름 대신 '@cards'(묶음) · '@card.N'(N 번째, 0부터) ──
export const CARDS_FIELD = '@cards'
export const cardField = (index: number) => `@card.${index}`

/** '@cards' → 'all', '@card.2' → 2, 아니면 null */
export function parseCardField(field: string | null | undefined): 'all' | number | null {
  if (field === CARDS_FIELD) return 'all'
  const m = /^@card\.(\d{1,2})$/.exec(field ?? '')
  return m ? Number(m[1]) : null
}

/** 카드 묶음이 기기마다 쓰는 값 — [템플릿 처음 배치로]에서 지운다 */
export const CARD_DEVICE_KEYS = [
  'columns',
  'limit',
  'gap',
  'gapY',
  'cardPad',
  'cardBg',
  'cardBorder',
  'cardShadow',
  'cardRadius',
  'listMode',
] as const

/** 묶음 효과 바꾸기 — 빈 값이면 cards 칸째 뺀다 */
export function setCards(style: SectionStyle, patch: Partial<CardsStyle>): SectionStyle {
  const next: CardsStyle = { ...(style.cards ?? {}), ...patch }
  for (const key of Object.keys(next) as (keyof CardsStyle)[])
    if (next[key] === undefined) delete next[key]
  const out: SectionStyle = { ...style }
  if (next.hover || next.anim) out.cards = next
  else delete out.cards
  return out
}

/** 카드 하나 바꾸기 — 빈 값이면 그 카드 · card 칸째 뺀다 */
export function setCard(
  style: SectionStyle,
  index: number,
  patch: Partial<CardStyle>
): SectionStyle {
  const one: CardStyle = { ...(style.card?.[String(index)] ?? {}), ...patch }
  for (const key of Object.keys(one) as (keyof CardStyle)[])
    if (one[key] === undefined) delete one[key]
  const all: Record<string, CardStyle> = { ...(style.card ?? {}) }
  if (Object.keys(one).length) all[String(index)] = one
  else delete all[String(index)]
  const out: SectionStyle = { ...style }
  if (Object.keys(all).length) out.card = all
  else delete out.card
  return out
}

/** 템플릿 처음 배치로 — 기기마다 카드 값 · 묶음 효과 · 카드 하나를 지운다 */
export function resetCards(style: SectionStyle): SectionStyle {
  const out: SectionStyle = { ...style }
  for (const device of ['pc', 'tablet', 'mobile'] as const) {
    const values = { ...(out[device] ?? {}) }
    for (const key of CARD_DEVICE_KEYS) delete values[key]
    if (Object.keys(values).length) out[device] = values
    else delete out[device]
  }
  delete out.cards
  delete out.card
  return out
}
