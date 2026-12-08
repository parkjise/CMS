/** 공통 블록 종류 탭 (T-280, 원본 CM-04 '[전체][배너][카드][CTA][FAQ]') */
export type BlockTab = 'all' | 'banner' | 'card' | 'cta' | 'faq' | 'other'

export const BLOCK_TABS: { key: BlockTab; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'banner', label: '배너' },
  { key: 'card', label: '카드' },
  { key: 'cta', label: 'CTA' },
  { key: 'faq', label: 'FAQ' },
  { key: 'other', label: '기타' },
]

const EXACT: Record<string, BlockTab> = {
  HERO_BANNER: 'banner',
  CARD_GRID: 'card',
  SERVICES: 'card',
  GALLERY: 'card',
  CTA: 'cta',
  CONTACT: 'cta',
  FAQ: 'faq',
}

/** 섹션 종류 → 탭. 코드형 종류는 이름으로 짐작한다 */
export function blockTab(sectionType: string): BlockTab {
  if (EXACT[sectionType]) return EXACT[sectionType]
  const t = sectionType.toUpperCase()
  if (t.includes('HERO') || t.includes('BANNER') || t.includes('VISUAL')) return 'banner'
  if (t.includes('FAQ')) return 'faq'
  if (t.includes('CTA') || t.includes('CONTACT')) return 'cta'
  if (t.includes('CARD') || t.includes('SERVICE') || t.includes('GALLERY')) return 'card'
  return 'other'
}
