import { useState } from 'react'
import { Button, Modal } from '@cms/ui'
import type { RollbackReason, RollbackRequest } from '@/hooks/useTemplates'

interface RollbackReasonDialogProps {
  open: boolean
  isPending: boolean
  onConfirm: (body: RollbackRequest) => void
  onClose: () => void
}

const REASONS: Array<{ value: RollbackReason; label: string }> = [
  { value: 'design', label: '디자인이 마음에 들지 않아요' },
  { value: 'content', label: '내용이 빠지거나 틀려요' },
  { value: 'layout', label: '배치가 이상해요' },
  { value: 'other', label: '기타' },
]
const NOTE_MAX = 200

/**
 * 이전 템플릿으로 롤백 확인 (T-365b) — 되돌리는 까닭을 고를 수 있다(고르지 않아도 된다).
 * 고른 사유는 템플릿 전환을 고치는 데만 쓴다 — 출시 지표 '되돌리기 사유'.
 */
export function RollbackReasonDialog({
  open,
  isPending,
  onConfirm,
  onClose,
}: RollbackReasonDialogProps) {
  const [reason, setReason] = useState<RollbackReason | null>(null)
  const [note, setNote] = useState('')
  if (!open) return null

  const close = () => {
    setReason(null)
    setNote('')
    onClose()
  }
  const confirm = () => {
    const trimmed = note.trim()
    onConfirm({
      reason,
      note: reason === 'other' && trimmed ? trimmed : null,
    })
  }

  return (
    <Modal open onClose={close} title="이전 템플릿으로 롤백할까요?" size="sm">
      <div className="space-y-4 text-sm text-slate-700">
        <p>마지막으로 바꾸기 전 템플릿과 내용으로 돌아가요. 롤백한 뒤 받은 문의는 그대로예요.</p>
        <fieldset>
          <legend className="font-medium text-slate-900">되돌리는 까닭 (선택)</legend>
          <p className="mt-0.5 text-xs text-slate-500">
            알려 주시면 템플릿 바꾸기를 고치는 데 써요. 고르지 않아도 돼요.
          </p>
          <div className="mt-2 space-y-1.5">
            {REASONS.map((r) => (
              <label key={r.value} className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="rollback-reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                />
                {r.label}
              </label>
            ))}
          </div>
          {reason === 'other' && (
            <textarea
              aria-label="기타 사유"
              className="mt-2 w-full rounded-lg border border-slate-300 p-2 text-sm"
              rows={2}
              maxLength={NOTE_MAX}
              placeholder="짧게 적어 주세요 (200자까지)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            취소
          </Button>
          <Button type="button" onClick={confirm} disabled={isPending}>
            {isPending ? '롤백 중…' : '롤백'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
