import { Button, Modal } from '@cms/ui'

interface ResetTemplateDialogProps {
  open: boolean
  templateName: string
  isPending: boolean
  onConfirm: () => void
  onClose: () => void
}

/**
 * 초기화면으로 되돌리기 확인 (T-329, 기획서 11.12) — 무엇이 처음으로 돌아가고
 * 무엇이 남는지, 7일 안에 되돌릴 수 있다는 것을 보여 준다.
 */
export function ResetTemplateDialog({
  open,
  templateName,
  isPending,
  onConfirm,
  onClose,
}: ResetTemplateDialogProps) {
  if (!open) return null
  return (
    <Modal open onClose={onClose} title="초기화면으로 되돌릴까요?" size="sm">
      <div className="space-y-4 text-sm text-slate-700">
        <p>
          <strong>{templateName}</strong> 템플릿을 처음 골랐을 때 모습으로 되돌려요.
        </p>
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="font-medium text-slate-900">처음 예시로 돌아가요</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>템플릿 기본 페이지의 글 · 사진 · 블록</li>
            <li>상단 메뉴 이름 · 순서</li>
            <li>색 · 글꼴 조정</li>
          </ul>
          <p className="mt-3 font-medium text-slate-900">그대로 남아요</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>직접 만든 페이지</li>
            <li>사업체 정보 · 게시판 글 · 문의</li>
          </ul>
        </div>
        <p className="text-slate-500">
          되돌린 뒤 7일 안에는 [이전 템플릿으로 롤백]으로 되돌리기 전 상태로 돌아갈 수 있어요.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="button" onClick={onConfirm} disabled={isPending}>
            {isPending ? '되돌리는 중…' : '초기화면으로 되돌리기'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
