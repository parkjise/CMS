import { useEffect } from 'react'
import { toast } from '@cms/ui'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { LOOK_KEY } from '@/lib/designOps'
import { type LookGroup, type LookOption, styleWithLook } from '@/lib/looks'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'

/** 되돌리기 알림 시간 */
export const UNDO_TOAST_MS = 6000

/**
 * 블록 모양 바꾸기 명령 (T-388, 스튜디오 기획 13.1 — 오른쪽 패널 · 라이브러리 · 나중에 AI 가 같이 쓴다).
 * 디자인 변경 기록(⌘Z) · 캔버스 다시 그림 · 알림 [되돌리기]
 */
export function useChooseLook(pageId: string) {
  const { apply, undo } = useDesignSession(pageId)
  const setLookPreview = useDesignStore((s) => s.setLookPreview)
  return (section: DraftSection, group: LookGroup, look: LookOption) => {
    const style = (section.style ?? {}) as SectionStyle
    setLookPreview(null)
    apply(
      {
        kind: 'style',
        sectionId: section.id,
        key: LOOK_KEY,
        label: `${section.label} · 디자인 ‘${look.label}’`,
        before: style,
        after: styleWithLook(style, group, look.key),
      },
      // 모양은 홈페이지가 다시 그려야 보인다 · 빈 사진 칸은 서버가 예시 사진으로 채운다
      { reload: true }
    )
    toast.action(
      `‘${section.label}’을(를) ‘${look.label}’ 모양으로 바꿨어요.`,
      { label: '되돌리기', onClick: () => undo() },
      { duration: UNDO_TOAST_MS }
    )
  }
}

/** 모양 카드에 마우스 · 초점이 머무는 동안 캔버스 미리 보기 (T-388b) */
export function usePreviewHandlers() {
  const setLookPreview = useDesignStore((s) => s.setLookPreview)
  // 패널이 닫히면(블록을 바꾸면) 미리 보기도 끝
  useEffect(() => () => setLookPreview(null), [setLookPreview])
  return (target: string, look: LookOption) => {
    const start = () => setLookPreview({ target, look: look.key, label: look.label })
    const stop = () => setLookPreview(null)
    return { onMouseEnter: start, onFocus: start, onMouseLeave: stop, onBlur: stop }
  }
}
