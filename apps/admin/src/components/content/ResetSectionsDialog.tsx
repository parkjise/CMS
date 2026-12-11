import { Button, Modal, toast } from '@cms/ui'
import { useResetSections } from '@/hooks/useSections'
import { pickErrorMessage } from '@/lib/errorMessages'

interface ResetSectionsDialogProps {
  open: boolean
  pageKey: string
  onClose: () => void
}

/**
 * [기본 구성으로 되돌리기] 확인 (T-308, 기획서 11.12) — 코드형 템플릿 기본 페이지.
 * 지금 블록은 휴지통으로, 템플릿 처음 구성(샘플)으로. 홈페이지는 발행하면 바뀐다.
 */
export function ResetSectionsDialog({ open, pageKey, onClose }: ResetSectionsDialogProps) {
  const reset = useResetSections()

  const handleReset = () => {
    reset.mutate(pageKey, {
      onSuccess: () => {
        toast.success('기본 구성으로 되돌렸어요. 발행하면 홈페이지에 보여요.')
        onClose()
      },
      onError: (err) => {
        toast.error(pickErrorMessage(err, '기본 구성으로 되돌리지 못했습니다.'))
      },
    })
  }

  return (
    <Modal open={open} onClose={onClose} title="기본 구성으로 되돌릴까요?" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-700">
          이 페이지의 블록이 템플릿 처음 구성(샘플 문구 · 사진)으로 바뀝니다. 지금 블록은 휴지통으로
          가고, 게시판 연결 · 콘텐츠 연결 섹션과 데이터를 연결해 둔 블록은 그대로 남아요. 페이지
          버전에서 예전 구성으로 되돌릴 수 있어요.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="button" variant="danger" onClick={handleReset} disabled={reset.isPending}>
            {reset.isPending ? '되돌리는 중...' : '기본 구성으로 되돌리기'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
