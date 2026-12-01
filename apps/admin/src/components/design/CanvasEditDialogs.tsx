import { useState } from 'react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { CanvasSaveError, type CanvasChange, useCanvasSave } from '@/hooks/useDesignEdit'
import type { DraftSection } from '@/hooks/usePageDraft'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { linkError, linkUrlField, listKeyOf, readField } from '@/lib/fieldPath'
import { type CanvasDialog, useDesignStore } from '@/stores/designStore'

interface CanvasEditDialogsProps {
  pageId: string
  sections: DraftSection[]
}


/** 칸 경로의 화면 이름 — 목록 안 칸이면 '슬라이드 1 · 제목' */
const pathLabel = (field: string): string => {
  const parts = field.split('.')
  if (parts.length === 1) return fieldLabel(field)
  const index = parts.find((p) => /^\d+$/.test(p))
  const last = parts[parts.length - 1]
  return `${fieldLabel(listKeyOf(field))} ${index !== undefined ? Number(index) + 1 : ''} · ${fieldLabel(/^\d+$/.test(last) ? listKeyOf(field) : last)}`
}

/**
 * 캔버스에서 두 번 눌러 여는 바꾸기 창 (T-270, PM-03) — 사진 바꾸기 · 버튼 · 링크 고치기.
 * 저장은 캔버스 글자 고치기와 같은 API, 저장하면 캔버스를 다시 그린다.
 */
export function CanvasEditDialogs({ pageId, sections }: CanvasEditDialogsProps) {
  const dialog = useDesignStore((s) => s.dialog)
  const openDialog = useDesignStore((s) => s.openDialog)
  const section = dialog ? sections.find((s) => s.id === dialog.sectionId) : undefined
  if (!dialog || !section) return null
  const close = () => openDialog(null)
  const key = `${dialog.kind}:${dialog.sectionId}:${dialog.field}`
  return dialog.kind === 'image' ? (
    <ImageDialog key={key} pageId={pageId} section={section} dialog={dialog} onClose={close} />
  ) : (
    <LinkDialog key={key} pageId={pageId} section={section} dialog={dialog} onClose={close} />
  )
}

interface DialogProps {
  pageId: string
  section: DraftSection
  dialog: CanvasDialog
  onClose: () => void
}

function useSave(pageId: string, sectionId: string, onClose: () => void) {
  const save = useCanvasSave(pageId)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const run = (changes: CanvasChange[]) =>
    save.mutate(
      { sectionId, changes },
      {
        onSuccess: () => {
          toast.success('저장했습니다.')
          reloadCanvas()
          onClose()
        },
        onError: (error) =>
          toast.error(
            error instanceof CanvasSaveError
              ? error.message
              : pickErrorMessage(error, '저장하지 못했어요. 잠시 후 다시 시도해주세요.'),
          ),
      },
    )
  return { run, isPending: save.isPending }
}

function ImageDialog({ pageId, section, dialog, onClose }: DialogProps) {
  const [url, setUrl] = useState(() => readField(section.settings, dialog.field))
  const { run, isPending } = useSave(pageId, section.id, onClose)
  return (
    <Modal open onClose={onClose} title="사진 바꾸기" size="md">
      <div className="space-y-4">
        <ImageUploadField
          label={pathLabel(dialog.field)}
          value={url}
          onChange={setUrl}
          sectionId={section.id}
          context="hero"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            disabled={isPending || !url}
            onClick={() => run([{ field: dialog.field, value: url }])}
          >
            저장
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function LinkDialog({ pageId, section, dialog, onClose }: DialogProps) {
  const urlField = linkUrlField(section.settings, dialog.field, dialog.urlField)
  // 누른 칸이 주소 칸이면 글자 칸은 없다
  const textField = dialog.field === urlField ? null : dialog.field
  const [text, setText] = useState(() => (textField ? readField(section.settings, textField) : ''))
  const [url, setUrl] = useState(() => (urlField ? readField(section.settings, urlField) : ''))
  const { run, isPending } = useSave(pageId, section.id, onClose)
  const error = linkError(url.trim())

  const submit = () => {
    if (error) return
    const changes: CanvasChange[] = []
    if (textField) changes.push({ field: textField, value: text.trim() })
    if (urlField) changes.push({ field: urlField, value: url.trim() })
    run(changes)
  }

  return (
    <Modal open onClose={onClose} title="링크 고치기" size="md">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {textField && (
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{pathLabel(textField)}</span>
            <Input value={text} onChange={(e) => setText(e.target.value)} aria-label="글자" />
          </label>
        )}
        {urlField ? (
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{pathLabel(urlField)}</span>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              aria-label="링크 주소"
              aria-invalid={Boolean(error)}
              placeholder="https://"
            />
            {error && <span className="text-xs text-rose-600">{error}</span>}
          </label>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            이 링크는 템플릿이 정한 주소라 여기서 바꿀 수 없어요.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" disabled={isPending || Boolean(error) || (!textField && !urlField)}>
            저장
          </Button>
        </div>
      </form>
    </Modal>
  )
}
