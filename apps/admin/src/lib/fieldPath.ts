import { fieldLabel } from '@/lib/fieldLabels'
import type { SectionSetting } from '@/hooks/useSections'
import { isImageKey } from '@/components/content/forms/listValue'

/**
 * 캔버스 칸 경로 (T-270) — 홈페이지가 다는 `data-field` 는 칸 이름(`main_title`) 또는
 * 목록 안 칸(`slides.0.title`, `years.1.months.0.text`). 저장은 칸 하나 단위라
 * 목록 안 칸을 고치면 목록 전체를 새 값으로 보낸다 (홈페이지 인라인 편집 T-125-B 와 같다).
 */
export const listKeyOf = (field: string): string => field.split('.')[0]

const parts = (field: string): (string | number)[] =>
  field
    .split('.')
    .slice(1)
    .map((p) => (/^\d+$/.test(p) ? Number(p) : p))

const settingValue = (settings: SectionSetting[], key: string): string | null =>
  settings.find((s) => s.field_key === key)?.field_value ?? null

/** 칸의 지금 값 — 목록 안 칸이면 그 자리 글자. 없으면 '' */
export function readField(settings: SectionSetting[], field: string): string {
  const raw = settingValue(settings, listKeyOf(field))
  const path = parts(field)
  if (path.length === 0) return raw ?? ''
  let node: unknown = parse(raw)
  for (const p of path) {
    if (node === null || typeof node !== 'object') return ''
    node = (node as Record<string | number, unknown>)[p]
  }
  return typeof node === 'string' ? node : ''
}

const parse = (raw: string | null): unknown => {
  try {
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/**
 * 고친 값을 저장할 칸 · 값. 목록 안 칸이면 목록 전체(JSON)에 그 자리만 바꿔서.
 * 목록이 아니거나 그 자리가 없으면 null(저장하지 않는다 — 화면과 저장 값이 어긋난 것).
 */
export function writeField(
  settings: SectionSetting[],
  field: string,
  value: string,
): { field: string; value: string } | null {
  const key = listKeyOf(field)
  const path = parts(field)
  if (path.length === 0) return { field: key, value }
  const root = parse(settingValue(settings, key))
  if (root === null || typeof root !== 'object') return null
  const copy = structuredClone(root) as Record<string | number, unknown>
  let node: Record<string | number, unknown> = copy
  for (const p of path.slice(0, -1)) {
    const next = node[p]
    if (next === null || typeof next !== 'object') return null
    node = next as Record<string | number, unknown>
  }
  const last = path[path.length - 1]
  if (!(last in node)) return null
  node[last] = value
  return { field: key, value: JSON.stringify(copy) }
}

const URL_KEY = /(^|_)(url|link|href)$/

/**
 * 버튼 · 링크의 주소 칸 — 홈페이지가 알려 준 칸이 있으면 그것, 없으면 같은 항목(목록이면 그 자리)
 * 안에서 주소처럼 생긴 칸(…_url · link · href, 사진 칸 제외) 중 첫 번째.
 */
export function linkUrlField(
  settings: SectionSetting[],
  field: string,
  urlField?: string | null,
): string | null {
  if (urlField) return urlField
  const path = field.split('.')
  if (path.length > 1) {
    const itemPath = path.slice(0, -1).join('.')
    const raw = parse(settingValue(settings, path[0]))
    let node: unknown = raw
    for (const p of path.slice(1, -1)) {
      node = node && typeof node === 'object' ? (node as Record<string, unknown>)[p] : null
    }
    if (node && typeof node === 'object') {
      const key = Object.keys(node).find((k) => URL_KEY.test(k) && !isImageKey(k))
      if (key) return `${itemPath}.${key}`
    }
    return null
  }
  return settings.map((s) => s.field_key).find((k) => URL_KEY.test(k) && !isImageKey(k)) ?? null
}

// 홈페이지 링크로 쓸 수 있는 주소 — 서버도 다시 검사한다
const SAFE_LINK = /^(https?:\/\/|\/|#|tel:|mailto:)/i
// 사이트 페이지 (T-314e) — page:{페이지 키}, 홈페이지가 사이트 주소로 바꾼다
const PAGE_LINK = /^page:[a-z0-9][a-z0-9/-]{0,99}$/

/** 링크 주소 문제 — 비었거나 괜찮으면 undefined */
export const linkError = (url: string): string | undefined =>
  !url || PAGE_LINK.test(url) || (SAFE_LINK.test(url) && !/[\s<>"'`]/.test(url))
    ? undefined
    : 'https:// · / · # · tel: · mailto: 로 시작하는 주소만 쓸 수 있어요. 사이트 페이지는 page:페이지키 (예: page:inquiry)'

/** 칸 경로의 화면 이름 — 목록 안 칸이면 '슬라이드 1 · 제목' */
export const pathLabel = (field: string): string => {
  const parts = field.split('.')
  if (parts.length === 1) return fieldLabel(field)
  const index = parts.find((p) => /^\d+$/.test(p))
  const last = parts[parts.length - 1]
  return `${fieldLabel(listKeyOf(field))} ${index !== undefined ? Number(index) + 1 : ''} · ${fieldLabel(/^\d+$/.test(last) ? listKeyOf(field) : last)}`
}

/**
 * 버튼 글 칸과 짝인 주소 칸 (T-417b) — 목록 안이면 같은 항목의 주소 칸, 아니면 이름 앞부분이 같은
 * 주소 칸(button_text → button_url · cta_label → cta_url). loose 면 주소 칸이 하나뿐일 때 그 칸.
 */
export function pairedUrlField(settings: SectionSetting[], field: string, loose = false): string | null {
  if (field.includes('.')) return linkUrlField(settings, field)
  if (URL_KEY.test(field) && !isImageKey(field)) return field
  const keys = settings.map((s) => s.field_key).filter((k) => URL_KEY.test(k) && !isImageKey(k))
  const stem = field.replace(/_(text|label|title|name)$/, '')
  return keys.find((k) => k.replace(/_(url|link|href)$/, '') === stem) ?? (loose && keys.length === 1 ? keys[0] : null)
}
