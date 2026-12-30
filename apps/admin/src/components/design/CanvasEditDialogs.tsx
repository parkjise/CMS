import { useState } from 'react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { type CanvasChange, fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { LinkFields } from '@/components/design/LinkSec'
import { type ElementLink, linkProblem, parseUrlValue, toUrlValue } from '@/lib/elementLink'
import { linkUrlField, pathLabel, readField } from '@/lib/fieldPath'
import { type CanvasDialog, useDesignStore } from '@/stores/designStore'
import './elementPanel.css'

interface CanvasEditDialogsProps {
  pageId: string
  sections: DraftSection[]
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
  if (dialog.kind === 'textlink') return <TextLinkDialog key={key} pageId={pageId} dialog={dialog} />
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

/** 바꾼 값을 변경 기록에 — 화면에 바로 보이고 1초 뒤 자동저장 (T-271) */
function useSave(pageId: string, section: DraftSection, label: string, onClose: () => void) {
  const { apply } = useDesignSession(pageId)
  const run = (changes: CanvasChange[]) => {
    const op = fieldsOp(section, changes, label)
    if (!op) {
      toast.error('고친 칸을 찾지 못했어요. 화면을 새로 불러올게요.')
      useDesignStore.getState().reloadCanvas()
    } else {
      apply(op)
    }
    onClose()
  }
  return { run, isPending: false }
}

function ImageDialog({ pageId, section, dialog, onClose }: DialogProps) {
  const [url, setUrl] = useState(() => readField(section.settings, dialog.field))
  const { run, isPending } = useSave(pageId, section, `${section.label} · 사진 바꿈`, onClose)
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
  // 가는 곳은 요소 칸 [링크]와 같은 고르기 (T-417b) — 고르지 않으면 지금 주소 그대로
  const current = urlField ? readField(section.settings, urlField) : ''
  const [link, setLink] = useState<ElementLink | null>(() => parseUrlValue(current))
  const [touched, setTouched] = useState(false)
  const { run, isPending } = useSave(pageId, section, `${section.label} · 링크 고침`, onClose)
  const nextUrl = touched && link ? toUrlValue(link) : current
  const invalid = touched && (!link || Boolean(linkProblem(link)) || nextUrl === null)

  const submit = () => {
    if (invalid) return
    const changes: CanvasChange[] = []
    if (textField) changes.push({ field: textField, value: text.trim() })
    if (urlField && nextUrl !== null) changes.push({ field: urlField, value: nextUrl })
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
          <div className="fg-panel rounded-lg border border-slate-200 p-3 text-sm">
            <LinkFields
              pageId={pageId}
              live
              fieldMode
              link={link ?? { kind: 'page' }}
              legacy={parseUrlValue(current) ? '' : current}
              onChange={(next) => {
                setLink(next)
                setTouched(true)
              }}
            />
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            이 링크는 템플릿이 정한 주소라 여기서 바꿀 수 없어요.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" disabled={isPending || invalid || (!textField && !urlField)}>
            저장
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * 글 일부 링크 (T-417c, 목업 linkSec '글 일부만') — 판에서 서식 글을 고치다 글을 골라 ⌘K.
 * 고른 곳은 캔버스가 기억하고, 여기서 고른 주소를 걸어 저장한다. 새 탭은 다른 사이트 주소만.
 */
function TextLinkDialog({ pageId, dialog }: { pageId: string; dialog: CanvasDialog }) {
  const reply = useDesignStore((s) => s.replyTextLink)
  const [link, setLink] = useState<ElementLink>(() => parseUrlValue(dialog.href ?? '') ?? { kind: 'page' })
  const href = toUrlValue(link)
  const problem = linkProblem(link) ?? (href === null ? '주소를 넣어 주세요.' : null)
  const legacy = dialog.href && !parseUrlValue(dialog.href) ? dialog.href : ''
  return (
    <Modal open onClose={() => reply(null)} title="글 일부에 링크" size="md">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!problem && href) reply(href)
        }}
      >
        {dialog.text && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
            고른 글 · <strong>{dialog.text}</strong>
          </p>
        )}
        <div className="fg-panel rounded-lg border border-slate-200 p-3 text-sm">
          <LinkFields pageId={pageId} live fieldMode link={link} legacy={legacy} onChange={setLink} />
        </div>
        <div className="flex justify-end gap-2">
          {dialog.href && (
            <Button type="button" variant="secondary" onClick={() => reply('')}>
              링크 빼기
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={() => reply(null)}>
            취소
          </Button>
          <Button type="submit" disabled={Boolean(problem)}>
            {dialog.href ? '바꾸기' : '링크 걸기'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
