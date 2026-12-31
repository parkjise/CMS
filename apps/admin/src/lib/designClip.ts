import type { ElementBox, TextPcStyle, TextStyleEntry } from '@/lib/textStyle'
import type { ElementHover } from '@/lib/fieldHover'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 디자인만 복사 · 붙이기 (T-407, 스튜디오 기획 16.4 작은 도구 · 목업 copyDesign) —
 * 한 요소의 모양(`style.text[칸]`)을 다른 요소에. 글 · 위치(style.move) · 크기(w · h) · 링크는 옮기지 않는다.
 * 글 모양은 글 · 버튼끼리, 사진 맞춤은 사진끼리, 여백 · 배경 · 모서리 · 테두리 · 투명도는 서로.
 * 애니메이션(`style.anim[칸]`, T-409) · 마우스 올렸을 때(`style.hover[칸]`, T-410)도 서로 (목업 DESIGN_KEYS).
 */
export type ClipKind = 'text' | 'image'

export interface DesignClip {
  kind: ClipKind
  /** 칸 이름 — 안내에 쓴다 */
  label: string
  pc: Partial<TextPcStyle>
  mobile: Partial<ElementBox>
  anim?: Record<string, unknown>
  hover?: ElementHover
}

const SHARED_KEYS = ['margin', 'padding', 'opacity', 'bg', 'radius', 'border'] as const
const TEXT_KEYS = [
  'font',
  'size',
  'color',
  'bold',
  'italic',
  'weight',
  'lineHeight',
  'letterSpacing',
  'align',
] as const
const IMAGE_KEYS = ['fit'] as const
const MOBILE_SHARED = ['margin', 'padding'] as const
const MOBILE_TEXT = ['size'] as const

const pick = <T extends object>(from: T | undefined, keys: readonly string[]): Partial<T> => {
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const value = (from as Record<string, unknown> | undefined)?.[key]
    if (value !== undefined) out[key] = structuredClone(value)
  }
  return out as Partial<T>
}

const pcKeys = (kind: ClipKind) => [...SHARED_KEYS, ...(kind === 'text' ? TEXT_KEYS : IMAGE_KEYS)]
const mobileKeys = (kind: ClipKind) => [...MOBILE_SHARED, ...(kind === 'text' ? MOBILE_TEXT : [])]

/** 고른 칸의 디자인 — 바꾼 값이 하나도 없으면 null */
export function copyDesign(
  style: SectionStyle,
  field: string,
  kind: ClipKind,
  label: string
): DesignClip | null {
  const entry = style.text?.[field]
  const pc = pick(entry?.pc, pcKeys(kind))
  const mobile = pick(entry?.mobile, mobileKeys(kind))
  const anim = style.anim?.[field]
  const hover = style.hover?.[field]
  if (!Object.keys(pc).length && !Object.keys(mobile).length && !anim && !hover) return null
  return {
    kind,
    label,
    pc,
    mobile,
    ...(anim ? { anim: structuredClone(anim) } : {}),
    ...(hover ? { hover: { ...hover } } : {}),
  }
}

/** 붙일 수 있는 값만 — 글 모양은 글끼리, 사진 맞춤은 사진끼리 */
function usable(clip: DesignClip, kind: ClipKind) {
  const same = clip.kind === kind
  return {
    pc: pick(clip.pc, same ? pcKeys(kind) : SHARED_KEYS),
    mobile: pick(clip.mobile, same ? mobileKeys(kind) : MOBILE_SHARED),
  }
}

/** 붙인 뒤 디자인 — 옮길 값이 없으면 null. 복사한 쪽에 없는 값은 건드리지 않는다 (목업과 같다) */
export function pasteDesign(
  style: SectionStyle,
  field: string,
  kind: ClipKind,
  clip: DesignClip
): SectionStyle | null {
  const { pc, mobile } = usable(clip, kind)
  const hasBox = Object.keys(pc).length > 0 || Object.keys(mobile).length > 0
  if (!hasBox && !clip.anim && !clip.hover) return null
  let out: SectionStyle = { ...style }
  if (hasBox) {
    const entry: TextStyleEntry = style.text?.[field] ?? {}
    const next: TextStyleEntry = { ...entry }
    if (Object.keys(pc).length) next.pc = { ...entry.pc, ...pc }
    if (Object.keys(mobile).length) next.mobile = { ...entry.mobile, ...mobile }
    out = { ...out, text: { ...style.text, [field]: next } }
  }
  if (clip.anim) out = { ...out, anim: { ...style.anim, [field]: structuredClone(clip.anim) } }
  if (clip.hover) out = { ...out, hover: { ...style.hover, [field]: { ...clip.hover } } }
  return out
}
