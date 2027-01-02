import { useCallback, useEffect } from 'react'
import { parseCardField } from '@/lib/cardGroup'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useSectionLimits } from '@/hooks/useSections'
import { PAGE_SELECTION, moveBy, structureOf } from '@/lib/designTree'
import { useDesignStore } from '@/stores/designStore'
import { pathLabel } from '@/lib/fieldPath'
import type { SectionStyle } from '@/lib/styleSchema'
import { isTextField, toggleBold, toggleTextFlag } from '@/lib/textStyle'
import { useFeatureStore } from '@/stores/featureStore'
import { toast } from '@cms/ui'
import { useQueryClient } from '@tanstack/react-query'
import { SAVED_STYLES_KEY, type SavedStylesView } from '@/hooks/useSavedStyles'
import { detachPreset } from '@/lib/savedStyles'
import { type ClipKind, copyDesign, pasteDesign } from '@/lib/designClip'
import { isImageField } from '@/lib/textStyle'
import { redoPanel, undoPanel } from '@/lib/panelHistory'

/** 고른 칸이 글(버튼 포함)인지 사진인지 — 디자인 복사 · 붙이기 (T-407) */
export function clipKindOf(section: DraftSection | undefined, field: string | null): ClipKind | null {
  if (isTextField(section, field)) return 'text'
  if (isImageField(section, field)) return 'image'
  return null
}

export type DesignKey =
  | 'undo'
  | 'redo'
  | 'up'
  | 'down'
  | 'delete'
  | 'escape'
  | 'bold'
  | 'italic'
  | 'copyDesign'
  | 'pasteDesign'
  | 'shortcuts'

/** 키 → 편집기 명령 — 홈페이지 캔버스(designBridge)와 같은 규칙 */
export function designKeyOf(
  e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'> & { code?: string },
): DesignKey | null {
  const mod = e.metaKey || e.ctrlKey
  const key = e.key.toLowerCase()
  // 디자인만 복사 · 붙이기 (T-407) — 맥은 Option 이 글자를 바꿔서(ç · √) 자판 자리로
  if (mod && e.altKey && !e.shiftKey && (e.code === 'KeyC' || key === 'c')) return 'copyDesign'
  if (mod && e.altKey && !e.shiftKey && (e.code === 'KeyV' || key === 'v')) return 'pasteDesign'
  // 단축키 모음 (T-407)
  if (mod && !e.altKey && (key === '/' || e.code === 'Slash')) return 'shortcuts'
  if (mod && key === 'z') return e.shiftKey ? 'redo' : 'undo'
  if (e.ctrlKey && !e.metaKey && key === 'y') return 'redo'
  // 고른 글 굵게 · 기울임 (T-378b)
  if (mod && !e.shiftKey && !e.altKey && key === 'b') return 'bold'
  if (mod && !e.shiftKey && !e.altKey && key === 'i') return 'italic'
  if (e.altKey && e.key === 'ArrowUp') return 'up'
  if (e.altKey && e.key === 'ArrowDown') return 'down'
  if (!mod && !e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) return 'delete'
  if (e.key === 'Escape') return 'escape'
  return null
}

/** 글자를 치는 곳이면 단축키를 쓰지 않는다 — 입력칸 · 서식 편집 · 열린 창 */
const typingTarget = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  if (!el?.closest) return false
  return Boolean(
    el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="menu"]'),
  )
}

/**
 * 디자인 편집기 단축키 (T-271, PM-03) — Ctrl/⌘+Z 되돌리기, Ctrl/⌘+Shift+Z · Ctrl+Y 다시 실행,
 * Alt+↑↓ 고른 섹션 위 · 아래로, Delete 고른 섹션 지우기(확인 창), Esc 페이지 선택.
 * 캔버스 안에서 누른 키는 캔버스가 메시지로 보내 같은 처리로 온다.
 */
export function useDesignKeyboard(pageId: string, pageKey: string, sections: DraftSection[]) {
  const { undo, redo, apply, flush } = useDesignSession(pageId)
  const canEdit = useCanEdit()
  const canMove = useFeatureStore((s) => s.isEnabled('DRAG_SECTION_ORDER')) && canEdit
  const limits = useSectionLimits(pageKey)
  const setKeyHandler = useDesignStore((s) => s.setKeyHandler)
  const queryClient = useQueryClient()

  const run = useCallback(
    (command: string) => {
      const { selection, select, requestDelete, dialog, previewing, exactField } = useDesignStore.getState()
      // 미리보기 중에는 편집 단축키를 막는다 (T-376)
      if (dialog || previewing) return
      const section = sections.find((s) => s.id === selection.sectionId)
      // 공통 영역 판(T-413c) · 저장한 스타일 칸(T-414b)이 보이면 되돌리기는 그 값부터 — 블록 기록과 따로 둔다.
      // 둘 다 보이는 동안만 기록을 걸어 두고, 더 없으면(false) 블록 되돌리기로
      const chrome = useDesignStore.getState().chromeHistory
      if (chrome && (command === 'undo' || command === 'redo')) {
        if (command === 'undo' ? chrome.undo() : chrome.redo()) return
      }
      // 저장한 스타일 · 페이지 전체 움직임 — 칸이 닫혀 있어도, 블록과 고친 차례대로 (T-416 H3)
      if (command === 'undo' && undoPanel()) return
      if (command === 'redo' && redoPanel()) return
      if (command === 'escape') select(PAGE_SELECTION)
      if (command === 'shortcuts') useDesignStore.getState().setShortcutsOpen(true)
      if (command === 'copyDesign') {
        const kind = clipKindOf(section, exactField)
        if (!section || !exactField || !kind) {
          toast.info('글 · 사진 · 버튼을 고른 뒤 복사해요.')
          return
        }
        const clip = copyDesign((section.style ?? {}) as SectionStyle, exactField, kind, pathLabel(exactField))
        if (!clip) {
          toast.info('이 요소는 아직 디자인을 바꾸지 않았어요.')
          return
        }
        useDesignStore.getState().setDesignClip(clip)
        toast.success('디자인을 복사했어요 — 다른 요소를 고르고 붙이기 (⌘⌥V)')
      }
      if (!canEdit) return
      if (command === 'pasteDesign') {
        const clip = useDesignStore.getState().designClip
        if (!clip) {
          toast.info('먼저 디자인을 복사해요 (⌘⌥C).')
          return
        }
        // 여러 개 고름이면 그 칸들에 한 번에 (T-408a) — 되돌리기 한 번
        const many = useDesignStore.getState().multi
        const fields = section && many.length > 1 ? many : exactField ? [exactField] : []
        if (!section || fields.length === 0 || (fields.length === 1 && !clipKindOf(section, fields[0]))) {
          toast.info('붙일 글 · 사진 · 버튼을 골라요.')
          return
        }
        const before = (section.style ?? {}) as SectionStyle
        let after = before
        let done = 0
        for (const field of fields) {
          const kind = clipKindOf(section, field)
          const next = kind ? pasteDesign(after, field, kind, clip) : null
          if (next) {
            after = next
            done += 1
          }
        }
        if (done === 0) {
          toast.info('글 모양은 글 · 버튼에만 붙여요.')
          return
        }
        const one = fields.length === 1
        apply(
          {
            kind: 'style',
            sectionId: section.id,
            key: one ? `text.${fields[0]}` : `text.multi`,
            label: one
              ? `${section.label} · ${pathLabel(fields[0])} 디자인 붙임`
              : `${section.label} · ${done}개 디자인 붙임`,
            before,
            after,
          },
          { reload: false },
        )
        if (!one && done < fields.length) toast.info(`${fields.length - done}개는 종류가 달라 공통 모양만 붙일 게 없었어요.`)
      }
      if (command === 'undo') undo()
      if (command === 'redo') redo()
      if ((command === 'up' || command === 'down') && section && canMove) {
        const items = moveBy(sections, section.id, command === 'up' ? -1 : 1)
        if (items) {
          apply({
            kind: 'structure',
            label: `${section.label} ${command === 'up' ? '위로' : '아래로'}`,
            before: structureOf(sections),
            after: items,
          })
        }
      }
      // 고른 글 굵게 · 기울임 (T-378b) — 글자 칸을 골랐을 때만
      if ((command === 'bold' || command === 'italic') && section && isTextField(section, exactField)) {
        const before = (section.style ?? {}) as SectionStyle
        apply(
          {
            kind: 'style',
            sectionId: section.id,
            key: `text.${exactField}.${command}`,
            label: `${section.label} · ${pathLabel(exactField)} ${command === 'bold' ? '굵게' : '기울임'}`,
            before,
            // 굵게는 글자 스타일의 굵기 — 연결한 글이면 지금 모양을 옮겨 적고 연결을 푼다 (T-414b)
            after:
              command === 'bold'
                ? toggleBold(detachPreset(before, exactField, queryClient.getQueryData<SavedStylesView>(SAVED_STYLES_KEY)?.styles ?? null), exactField)
                : toggleTextFlag(before, exactField, command),
          },
          { reload: false },
        )
      }
      // 카드 묶음 · 카드 하나(T-411b)를 고른 채 지우기는 블록을 지우지 않는다
      if (command === 'delete' && section && !selection.field && parseCardField(exactField) === null) {
        const l = limits.data
        const deletable =
          l?.can_delete && (!l.deletable_types || l.deletable_types.includes(section.section_type))
        if (deletable) void flush().then((ok) => ok && requestDelete(section.id))
      }
    },
    [sections, canEdit, canMove, limits.data, undo, redo, apply, flush, queryClient],
  )

  useEffect(() => {
    setKeyHandler(run)
    const onKey = (e: KeyboardEvent) => {
      const command = designKeyOf(e)
      if (!command || typingTarget(e.target) || useDesignStore.getState().previewing) return
      // 목록 · 버튼 위 Delete · Backspace 는 지우기 — 브라우저 뒤로 가기 등을 막는다
      e.preventDefault()
      run(command)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      setKeyHandler(null)
    }
  }, [run, setKeyHandler])
}
