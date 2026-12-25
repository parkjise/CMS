import { isImageKey, parseList } from '@/components/content/forms/listValue'
import type { DraftSection } from '@/hooks/usePageDraft'

/** 스튜디오 [미디어] 패널 (T-377) */

/** 이 칸이 사진 주소 칸인지 — 목록 안 칸(slides.0.image_url)은 마지막 이름으로 */
export const isImageField = (field: string | null): boolean =>
  Boolean(field) && isImageKey((field as string).split('.').pop() ?? '')

/** 올린 사진(http · //) 또는 템플릿 예시 사진(홈페이지 안 경로 /templates/…) */
const isUrl = (value: unknown): value is string =>
  typeof value === 'string' &&
  (/^(https?:)?\/\//.test(value.trim()) || /^\/[^/].*\.(jpe?g|png|webp|gif|avif|svg)$/i.test(value.trim()))

/** 이 페이지 블록들이 쓰는 사진 주소 — 목록(카드 · 슬라이드) 안 사진도, 겹치지 않게 */
export function pageImages(sections: DraftSection[]): string[] {
  const out = new Set<string>()
  for (const section of sections) {
    for (const setting of section.settings) {
      const value = setting.field_value ?? ''
      if (isImageKey(setting.field_key) && isUrl(value)) out.add(value.trim())
      const list = parseList(value)
      if (!list) continue
      for (const item of list) {
        if (typeof item !== 'object' || item === null) continue
        for (const [key, v] of Object.entries(item)) if (isImageKey(key) && isUrl(v)) out.add(v.trim())
      }
    }
  }
  return [...out]
}


/** 이 블록의 사진 칸 — 목록(갤러리 · 슬라이드) 안 사진은 'gallery.0.image_url' 처럼 */
export function imageFieldsOf(section: DraftSection): string[] {
  const out: string[] = []
  for (const setting of section.settings) {
    if (isImageKey(setting.field_key)) out.push(setting.field_key)
    const list = parseList(setting.field_value ?? '')
    if (!list) continue
    list.forEach((item, index) => {
      if (typeof item !== 'object' || item === null) return
      for (const key of Object.keys(item)) if (isImageKey(key)) out.push(`${setting.field_key}.${index}.${key}`)
    })
  }
  return out
}
