/**
 * 디자인 판 자리 (T-405b) — 홈페이지 판 모드(`apps/client/lib/boardMode.ts`, T-405a)가 보낸
 * `layout` 메시지. 받은 값은 믿지 않고 모양을 확인해 쓴다 (숫자 · 글자만, 개수 한도).
 */

export interface BoardBox {
  top: number
  left: number
  width: number
  height: number
}

export interface BoardSectionBox {
  id: string
  type: string | null
  box: BoardBox
  slides?: { count: number; current: number }
  /** 슬라이드 설정 (T-412b) — 고칠 수 있는 값 · 템플릿 처음 값 */
  slideshow?: { show: SlideshowKey[]; base: Slideshow; list?: string }
}

export interface BoardFieldBox {
  sectionId: string
  field: string
  kind: 'text' | 'image' | 'button' | 'link'
  box: BoardBox
  slide?: number
  item?: number
}

export interface BoardLayout {
  width: number
  height: number
  viewport: number
  sections: BoardSectionBox[]
  fields: BoardFieldBox[]
  header: BoardBox | null
  footer: BoardBox | null
  floating: { key: string; box: BoardBox }[]
  /** 헤더 · 푸터 디자인에서 이 템플릿이 하는 칸 (T-413c) — 모르면 null(모두 된다고 본다) */
  supports?: { header: string[] | null; footer: string[] | null }
}

import { type Slideshow, type SlideshowKey, parseSlideshowInfo } from '@/lib/slideshow'

const MAX_SECTIONS = 300
const MAX_FIELDS = 3000
const KINDS = new Set(['text', 'image', 'button', 'link'])

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown, max = 200): string | null =>
  typeof v === 'string' && v.length > 0 && v.length <= max ? v : null

function boxOf(v: unknown): BoardBox | null {
  if (!v || typeof v !== 'object') return null
  const b = v as Record<string, unknown>
  const top = num(b.top)
  const left = num(b.left)
  const width = num(b.width)
  const height = num(b.height)
  if (top === null || left === null || width === null || height === null || width < 0 || height < 0) return null
  return { top, left, width, height }
}

const index = (v: unknown): number | undefined => {
  const n = num(v)
  return n !== null && Number.isInteger(n) && n >= 0 ? n : undefined
}

/** 메시지 값(JSON 글자) → 판 자리. 모양이 틀리면 null */
export function parseBoardLayout(value: string | null | undefined): BoardLayout | null {
  if (!value) return null
  let raw: unknown
  try {
    raw = JSON.parse(value)
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  const width = num(d.width)
  const height = num(d.height)
  const viewport = num(d.viewport)
  if (width === null || height === null || viewport === null || height < 0) return null

  const sections: BoardSectionBox[] = []
  for (const s of Array.isArray(d.sections) ? d.sections.slice(0, MAX_SECTIONS) : []) {
    const r = (s ?? {}) as Record<string, unknown>
    const id = str(r.id)
    const box = boxOf(r.box)
    if (!id || !box) continue
    const item: BoardSectionBox = { id, type: str(r.type, 60), box }
    const sl = (r.slides ?? null) as Record<string, unknown> | null
    const count = index(sl?.count)
    const current = index(sl?.current)
    if (count !== undefined && count > 1 && current !== undefined) {
      item.slides = { count, current: Math.min(current, count - 1) }
    }
    const show = parseSlideshowInfo(r.slideshow)
    if (show) item.slideshow = show
    sections.push(item)
  }

  const fields: BoardFieldBox[] = []
  for (const f of Array.isArray(d.fields) ? d.fields.slice(0, MAX_FIELDS) : []) {
    const r = (f ?? {}) as Record<string, unknown>
    const sectionId = str(r.sectionId)
    const field = str(r.field)
    const box = boxOf(r.box)
    if (!sectionId || !field || !box) continue
    const kind = KINDS.has(r.kind as string) ? (r.kind as BoardFieldBox['kind']) : 'text'
    const item: BoardFieldBox = { sectionId, field, kind, box }
    const slide = index(r.slide)
    if (slide !== undefined) item.slide = slide
    const it = index(r.item)
    if (it !== undefined) item.item = it
    fields.push(item)
  }

  const floating: BoardLayout['floating'] = []
  for (const f of Array.isArray(d.floating) ? d.floating.slice(0, 20) : []) {
    const r = (f ?? {}) as Record<string, unknown>
    const key = str(r.key, 60)
    const box = boxOf(r.box)
    if (key && box) floating.push({ key, box })
  }

  const sup = (d.supports ?? {}) as Record<string, unknown>
  const words = (v: unknown): string[] | null =>
    Array.isArray(v) ? v.filter((w): w is string => typeof w === 'string' && /^[a-zA-Z]{1,30}$/.test(w)).slice(0, 40) : null
  return {
    width,
    height,
    viewport,
    sections,
    fields,
    header: boxOf(d.header),
    footer: boxOf(d.footer),
    floating,
    supports: { header: words(sup.header), footer: words(sup.footer) },
  }
}

/** 섹션 크기 글 — "1440 × 900" */
export const boxSize = (b: BoardBox): string => `${Math.round(b.width)} × ${Math.round(b.height)}`

/** 판 안 휠 (T-405b) — 홈페이지 판 모드가 넘긴 값 */
export interface BoardWheel {
  dx: number
  dy: number
  /** 판 위 자리 (iframe 안 px) */
  x: number
  y: number
  /** ⌘ · Ctrl (또는 트랙패드 오므리기) — 확대 */
  zoom: boolean
}

export function parseBoardWheel(value: string | null | undefined): BoardWheel | null {
  if (!value || value.length > 300) return null
  try {
    const d = JSON.parse(value) as Record<string, unknown>
    const dx = num(d.dx)
    const dy = num(d.dy)
    const x = num(d.x)
    const y = num(d.y)
    if (dx === null || dy === null || x === null || y === null) return null
    const clamp = (n: number) => Math.max(-2000, Math.min(2000, n))
    return { dx: clamp(dx), dy: clamp(dy), x, y, zoom: d.zoom === true }
  } catch {
    return null
  }
}
