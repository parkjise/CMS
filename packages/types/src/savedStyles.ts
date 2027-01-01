/**
 * 저장한 스타일 (T-414, 스튜디오 기획 16.3) — 사이트 전체 색 4개 · 글자 스타일 4개.
 * 서버 `schemas/saved_styles.py` 와 같은 모양. 글 · 버튼은 섹션 디자인 `text.{칸}.pc` 에서
 * 색 · 배경 `"@c1"`~`"@c4"`, `preset` 으로 연결한다.
 */
export type SavedColorId = 'c1' | 'c2' | 'c3' | 'c4'
export type SavedTextId = 'title' | 'heading' | 'body' | 'small'
export type SavedTextFont = 'sans' | 'serif' | 'serif-en' | 'mono'

export const SAVED_COLOR_IDS: readonly SavedColorId[] = ['c1', 'c2', 'c3', 'c4']
export const SAVED_TEXT_IDS: readonly SavedTextId[] = ['title', 'heading', 'body', 'small']

export interface SavedColor {
  id: SavedColorId
  name: string
  /** #rrggbb */
  value: string
}

export interface SavedText {
  id: SavedTextId
  name: string
  font: SavedTextFont
  size: number
  mobileSize: number
  weight: number
  lineHeight: number
  letterSpacing: number
  /** #rrggbb 또는 저장한 색 "@c1"~"@c4" */
  color: string
}

export interface SavedStyles {
  colors: SavedColor[]
  texts: SavedText[]
}

/** 섹션 디자인에서 저장한 색을 가리키는 값인지 — "@c1"~"@c4" */
export const isSavedColorLink = (value: unknown): value is `@${SavedColorId}` =>
  typeof value === 'string' && /^@c[1-4]$/.test(value)
