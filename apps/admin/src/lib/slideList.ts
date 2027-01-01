/**
 * 슬라이드 장 목록 (T-412c, 스튜디오 기획 16.4) — 섹션 목록 칸(slides · hero_photos · gallery)의 장.
 * 숨긴 장은 장 내용에 `hidden: true` (홈페이지가 뺀다). 값은 칸 하나(목록 전체)로 저장한다.
 */
export type SlideItem = Record<string, unknown>

export const SLIDE_MAX = 20
const TEXT_KEYS = ['title', 'quote', 'copy_primary', 'alt', 'name', 'caption']

export function readSlides(raw: string | null | undefined): SlideItem[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw) as unknown
    return Array.isArray(v)
      ? v.filter((x): x is SlideItem => !!x && typeof x === 'object' && !Array.isArray(x))
      : []
  } catch {
    return []
  }
}

/** 작은 그림 · 첫 글 */
export function slideSummary(item: SlideItem): { image: string | null; text: string } {
  const image = typeof item.image_url === 'string' && item.image_url ? item.image_url : null
  for (const k of TEXT_KEYS) {
    const v = item[k]
    if (typeof v === 'string' && v.trim())
      return { image, text: v.replace(/\*\*/g, '').trim().slice(0, 40) }
  }
  return { image, text: '' }
}

export const isHidden = (item: SlideItem): boolean => item.hidden === true

/** 판에 보이는 몇 번째 장인지 — 숨긴 장은 null */
export function visibleIndex(items: SlideItem[], index: number): number | null {
  if (!items[index] || isHidden(items[index])) return null
  return items.slice(0, index).filter((x) => !isHidden(x)).length
}

/** 바로 아래에 똑같은 장 */
export function duplicateSlide(items: SlideItem[], index: number): SlideItem[] | null {
  if (!items[index] || items.length >= SLIDE_MAX) return null
  const copy = { ...items[index] }
  delete copy.hidden
  return [...items.slice(0, index + 1), copy, ...items.slice(index + 1)]
}

/** 숨기기 · 다시 보이기 — 보이는 장이 하나도 없게는 안 한다 */
export function toggleSlide(items: SlideItem[], index: number): SlideItem[] | null {
  const item = items[index]
  if (!item) return null
  if (!isHidden(item) && items.filter((x) => !isHidden(x)).length <= 1) return null
  const next = { ...item }
  if (isHidden(item)) delete next.hidden
  else next.hidden = true
  return items.map((x, i) => (i === index ? next : x))
}

/** 맨 끝에 새 장 — 마지막 장과 같은 칸, 사진은 그대로(빈 사진 대신) · 글은 비우고 첫 글만 '새 장' */
export function addSlide(items: SlideItem[]): SlideItem[] | null {
  if (items.length >= SLIDE_MAX) return null
  const last = items[items.length - 1] ?? {}
  const next: SlideItem = {}
  let named = false
  for (const [k, v] of Object.entries(last)) {
    if (k === 'hidden') continue
    if (k === 'image_url' || k === 'mobile_image_url') next[k] = v
    else if (typeof v === 'string') {
      const first = !named && TEXT_KEYS.includes(k)
      next[k] = first ? '새 장' : ''
      if (first) named = true
    }
  }
  if (!Object.keys(next).length) next.title = '새 장'
  return [...items, next]
}

/** 끌어서 순서 바꾸기 */
export function moveSlide(items: SlideItem[], from: number, to: number): SlideItem[] | null {
  if (from === to || !items[from] || to < 0 || to >= items.length) return null
  const next = [...items]
  const [it] = next.splice(from, 1)
  next.splice(to, 0, it)
  return next
}
