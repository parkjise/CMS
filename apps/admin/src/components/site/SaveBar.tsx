import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@cms/ui'
import { SAVE_BAR_SLOT_ID } from '@/components/layout/saveBarSlot'
import { useCanEdit } from '@/hooks/useCanEdit'

interface SaveBarProps {
  dirty: boolean
  saving: boolean
  onReset: () => void
  onSave: () => void
  /** 저장할 수 없는 까닭 — 있으면 저장을 막고 이 문구를 보여 준다 (T-225) */
  error?: string
  /** 저장 버튼 글자 — 기본 '변경사항 저장' */
  saveLabel?: ReactNode
  /** 저장을 따로 막을 때 (불러오기 전 등) — 문구 없이 */
  saveDisabled?: boolean
}

/** 관리자 화면 아래 고정 자리 — 레이아웃 밖(단독 테스트)에서는 null 이라 제자리에 그린다 */
function useSaveBarSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setSlot(document.getElementById(SAVE_BAR_SLOT_ID))
  }, [])
  return slot
}

/**
 * 화면 아래 저장 막대 (T-221, 사이트 관리 공통 규칙) — 바꾼 것이 있을 때만 누를 수 있다.
 * T-337: 관리자 화면 맨 아래 고정 자리에 붙어 스크롤과 관계없이 늘 같은 곳에 보인다.
 */
export const SaveBar = ({
  dirty,
  saving,
  onReset,
  onSave,
  error,
  saveLabel = '변경사항 저장',
  saveDisabled = false,
}: SaveBarProps) => {
  const canEdit = useCanEdit()
  const slot = useSaveBarSlot()
  if (!canEdit) return null
  const bar = (
    <div
      data-testid="save-bar"
      className={`z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur md:px-8 md:py-3 ${
        slot ? 'shadow-[0_-2px_8px_rgba(15,23,42,0.04)]' : 'sticky bottom-0 -mx-6 md:-mx-8'
      }`}
    >
      <p
        className={`mr-auto min-w-0 text-sm max-md:basis-full max-md:text-xs ${dirty && error ? 'text-rose-600' : 'text-slate-500'}`}
        role="status"
      >
        {dirty && error
          ? error
          : dirty
            ? '저장되지 않은 변경사항이 있습니다.'
            : '모든 변경사항이 저장되었습니다.'}
      </p>
      <Button
        type="button"
        variant="secondary"
        disabled={!dirty || saving}
        onClick={onReset}
        className="max-md:flex-1"
      >
        변경 취소
      </Button>
      <Button
        type="button"
        loading={saving}
        disabled={!dirty || Boolean(error) || saveDisabled}
        onClick={onSave}
        className="max-md:flex-1"
      >
        {saveLabel}
      </Button>
    </div>
  )
  return slot ? createPortal(bar, slot) : bar
}
