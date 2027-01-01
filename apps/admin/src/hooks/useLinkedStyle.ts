import { useMemo } from 'react'
import { toast } from '@cms/ui'
import type { SectionStyle } from '@/lib/styleSchema'
import {
  type SavedStyles,
  type SavedTextId,
  detachPreset,
  presetOf,
  resolveColor,
  textOf,
} from '@/lib/savedStyles'

/**
 * 요소 디자인 칸의 저장한 스타일 연결 (T-414b) — 연결한 글은 스타일 값이 보이고,
 * 따로 고치면 지금 모양을 그 글에 옮겨 적고 연결을 푼다.
 */
export function useLinkedStyle(style: SectionStyle, field: string, styles: SavedStyles | null) {
  return useMemo(() => {
    const preset = presetOf(style, field)
    return {
      preset,
      /** 연결을 푼 모양 — 보이기 · 고치기에 쓴다 (연결 안 했으면 그대로) */
      shown: preset ? detachPreset(style, field, styles) : style,
      resolve: (v: string | undefined) => resolveColor(v, styles),
    }
  }, [style, field, styles])
}

/** 연결한 글을 따로 고쳤다고 알린다 — 연결이 풀리는 그 한 번만 */
export function detachNote(preset: SavedTextId | undefined, styles: SavedStyles | null): void {
  if (!preset) return
  const name = textOf(styles, preset)?.name ?? '글자 스타일'
  toast.info(`'${name}' 스타일 연결을 풀고 이 글만 바꿨어요 — ⌘Z 로 되돌려요`)
}
