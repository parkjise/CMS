import { useRef, useState } from 'react'
import { PanelBottom, PanelTop } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import type { FloatingLayout } from '@cms/types'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useFloatingEditor } from '@/hooks/useFloatingLayout'
import { usePreviewHandlers } from '@/hooks/useChooseLook'
import { useTemplateLooks } from '@/hooks/useTemplateLooks'
import { type LookGroup, type LookOption, tagText } from '@/lib/looks'
import { useDesignStore } from '@/stores/designStore'

type Part = 'header' | 'footer'

const PART_LABEL: Record<Part, string> = { header: '헤더', footer: '푸터' }
const UNDO_TOAST_MS = 6000

interface Pending {
  part: Part
  look: LookOption
}

const pick = (group: LookGroup, key: unknown) =>
  typeof key === 'string' && group.looks.some((l) => l.key === key) ? key : group.default

/**
 * 헤더 · 푸터 디자인 (T-388, 스튜디오 기획 13.2) — 모든 페이지가 바뀌어 확인 창 뒤 적용.
 * 떠 있는 요소 설정의 chrome 초안에 저장 → 캔버스를 다시 그린다 · [공개] 해야 홈페이지에.
 */
export function ChromeLookPicker({ only }: { only?: Part } = {}) {
  const looks = useTemplateLooks()
  const canEdit = useCanEdit()
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const { layout, change } = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => toast.error('헤더 · 푸터 모양을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const [pending, setPending] = useState<Pending | null>(null)
  const preview = usePreviewHandlers()
  const titleId = `chrome-looks-title${only ? `-${only}` : ''}`
  // 되돌리기는 알림을 누르는 때의 최신 설정에 — 그 사이 다른 요소를 옮겼을 수 있다
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const parts = (['header', 'footer'] as const).filter(
    (p) => looks.data?.[p] && (!only || p === only)
  )
  if (!parts.length || !layout) return null

  const setChrome = (base: FloatingLayout, part: Part, key: string, group: LookGroup) => {
    const chrome = { ...(base.chrome ?? {}), [part]: key === group.default ? null : key }
    change({ ...base, chrome })
  }

  const confirm = () => {
    if (!pending) return
    const group = looks.data?.[pending.part]
    if (!group) return
    const before = pick(group, layout.chrome?.[pending.part])
    setChrome(layout, pending.part, pending.look.key, group)
    const part = pending.part
    toast.action(
      `${PART_LABEL[part]}를 ‘${pending.look.label}’로 바꿨어요.`,
      {
        label: '되돌리기',
        onClick: () => {
          if (layoutRef.current) setChrome(layoutRef.current, part, before, group)
        },
      },
      { duration: UNDO_TOAST_MS }
    )
    setPending(null)
  }

  return (
    <section
      aria-labelledby={titleId}
      className={only ? 'space-y-3' : 'mt-6 space-y-3 border-t border-slate-200 pt-4'}
    >
      <div>
        <h3 id={titleId} className="text-sm font-semibold text-slate-900">
          {only ? `${PART_LABEL[only]} 디자인` : '헤더 · 푸터 디자인'}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          모든 페이지에 같이 보여요. 공개해야 홈페이지에 나와요.
        </p>
      </div>
      {parts.map((part) => {
        const group = looks.data![part]!
        const current = pick(group, layout.chrome?.[part])
        const Icon = part === 'header' ? PanelTop : PanelBottom
        return (
          <div
            key={part}
            role="radiogroup"
            aria-label={`${PART_LABEL[part]} 모양`}
            className="space-y-1.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {PART_LABEL[part]}
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {group.looks.map((look) => {
                const on = look.key === current
                return (
                  <button
                    key={look.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={!canEdit && !on}
                    {...preview(part, look)}
                    onClick={() => canEdit && !on && setPending({ part, look })}
                    className={`rounded-lg border px-3 py-2 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${
                      on ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-sm font-medium text-slate-900">{look.label}</span>
                    {tagText(look.tags) && (
                      <span className="block text-[11px] text-slate-500">{tagText(look.tags)}</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {!canEdit && <p className="text-[11px] text-slate-500">보기 전용 계정이라 바꿀 수 없어요.</p>}
      {pending && (
        <Modal
          open
          onClose={() => setPending(null)}
          title={`${PART_LABEL[pending.part]} 모양 바꾸기`}
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              {PART_LABEL[pending.part]}를 ‘{pending.look.label}’로 바꿀까요? 모든 페이지의{' '}
              {PART_LABEL[pending.part]}가 바뀌어요.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPending(null)}>
                취소
              </Button>
              <Button type="button" onClick={confirm}>
                바꾸기
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
