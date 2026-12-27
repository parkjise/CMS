import { useState } from 'react'
import { Bookmark } from 'lucide-react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { DESIGN_NAME_MAX, useSaveDesign, useSavedDesigns } from '@/hooks/useSavedDesigns'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useDesignStore } from '@/stores/designStore'

interface SaveDesignButtonProps {
  pageId: string
  section: DraftSection
}

/**
 * 오른쪽 패널 맨 아래 [내 디자인 저장] (T-389, 스튜디오 기획 4장 · 13장).
 * 이 블록의 글 · 사진 · 디자인을 그대로 저장 → 디자인 라이브러리 [내 디자인]에서 다른 페이지에 넣는다.
 */
export function SaveDesignButton({ pageId, section }: SaveDesignButtonProps) {
  const canEdit = useCanEdit()
  const list = useSavedDesigns()
  const [open, setOpen] = useState(false)
  const full = Boolean(list.data && list.data.designs.length >= list.data.limit)
  const reason = !canEdit
    ? '보기 전용 계정이라 저장할 수 없어요.'
    : section.parent_section_id
      ? '섹션 위에 얹은 요소는 저장할 수 없어요. 그 섹션을 골라 주세요.'
      : full
        ? `내 디자인은 ${list.data?.limit}개까지예요. 라이브러리에서 안 쓰는 것을 지워 주세요.`
        : null
  return (
    <section
      aria-labelledby="save-design-title"
      className="space-y-1.5 border-t border-slate-200 pt-4"
    >
      <h3 id="save-design-title" className="sr-only">
        내 디자인 저장
      </h3>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={Boolean(reason)}
        onClick={() => setOpen(true)}
      >
        <Bookmark className="mr-1.5 h-4 w-4" aria-hidden />내 디자인 저장
      </Button>
      <p className="text-[11px] leading-relaxed text-slate-500">
        {reason ?? '이 블록의 글 · 사진 · 디자인을 저장해 다른 페이지에도 넣을 수 있어요.'}
      </p>
      {open && <SaveDialog pageId={pageId} section={section} onClose={() => setOpen(false)} />}
    </section>
  )
}

function SaveDialog({ pageId, section, onClose }: SaveDesignButtonProps & { onClose: () => void }) {
  const save = useSaveDesign()
  const { flush } = useDesignSession(pageId)
  const openLeftPanel = useDesignStore((s) => s.openLeftPanel)
  const [name, setName] = useState(section.label.slice(0, DESIGN_NAME_MAX))
  const error = !name.trim()
    ? '이름을 넣어 주세요.'
    : name.trim().length > DESIGN_NAME_MAX
      ? `${DESIGN_NAME_MAX}자까지예요.`
      : null

  const submit = async () => {
    if (error) return
    // 방금 고친 디자인까지 저장한 뒤에 — 서버는 저장된 블록을 그대로 담는다
    if (!(await flush())) {
      toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 해 주세요.')
      return
    }
    try {
      await save.mutateAsync({ section_id: section.id, name: name.trim() })
    } catch (err) {
      toast.error(pickErrorMessage(err, '내 디자인에 저장하지 못했어요.'))
      return
    }
    onClose()
    toast.action(
      `‘${name.trim()}’을(를) 내 디자인에 저장했어요.`,
      { label: '라이브러리에서 보기', onClick: () => openLeftPanel('design') },
      { duration: 6000 }
    )
  }

  return (
    <Modal open onClose={onClose} title="내 디자인 저장" size="sm">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <p className="text-sm text-slate-600">
          ‘{section.label}’의 글 · 사진 · 디자인을 그대로 저장해요. 넣은 뒤에는 따로 고칠 수 있어요.
        </p>
        <Input
          label="이름"
          value={name}
          maxLength={DESIGN_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          error={error ?? undefined}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" disabled={Boolean(error)} loading={save.isPending}>
            저장
          </Button>
        </div>
      </form>
    </Modal>
  )
}
