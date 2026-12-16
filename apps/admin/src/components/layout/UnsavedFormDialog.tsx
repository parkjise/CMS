import { Button, Modal } from '@cms/ui'

interface UnsavedFormDialogProps {
  open: boolean
  onStay: () => void
  onDiscard: () => void
  /** 없으면 [저장하고 이동]을 보이지 않는다 */
  onSave?: () => void
  /** 이동하는 곳 — "다른 섹션으로" · "목록으로" */
  target?: string
}

/**
 * 입력칸에 저장하지 않은 글이 있을 때 이동 전 확인 (T-328, QA 2026-12-16) —
 * [머무르기] · [저장하지 않고 이동] · [저장하고 이동]
 */
export function UnsavedFormDialog({
  open,
  onStay,
  onDiscard,
  onSave,
  target = '다른 곳으로',
}: UnsavedFormDialogProps) {
  if (!open) return null
  return (
    <Modal open onClose={onStay} title="저장하지 않은 입력이 있어요" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-700">
          입력칸에서 고친 내용을 아직 저장하지 않았어요. {target} 가면 고친 내용이 사라져요.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onStay}>
            머무르기
          </Button>
          <Button type="button" variant="secondary" onClick={onDiscard}>
            저장하지 않고 이동
          </Button>
          {onSave && (
            <Button type="button" onClick={onSave}>
              저장하고 이동
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
