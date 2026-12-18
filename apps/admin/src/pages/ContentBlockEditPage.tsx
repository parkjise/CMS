import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, History } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { getFormForType } from '@/components/content/forms'
import { SectionPreviewContext } from '@/components/content/forms/previewContext'
import { preserveRichText } from '@/components/content/forms/utils'
import { BlockVersionHistory } from '@/components/contents/BlockVersionHistory'
import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type ContentBlock,
  useContentBlock,
  usePreviewContentBlock,
  useUpdateBlockSettings,
} from '@/hooks/useContentBlocks'
import type { SettingUpdate } from '@/hooks/useSection'
import type { Section } from '@/hooks/useSections'
import { pickErrorMessage } from '@/lib/errorMessages'
import { adminPagePath } from '@/lib/pageKey'
import { buildSectionDraftUrl } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'

/** 블록 → 섹션 편집 폼이 받는 모양 (폼 · 사진 올리기를 섹션과 함께 쓴다) */
const asSection = (block: ContentBlock): Section => ({
  id: block.id,
  tenant_id: '',
  section_type: block.section_type,
  label: block.name,
  display_order: 0,
  is_active: true,
  page_key: 'home',
  block_id: block.id,
  settings: block.settings.map((s) => ({ ...s, id: `${block.id}:${s.field_key}`, is_sample: false })),
  created_at: block.updated_at,
  updated_at: block.updated_at,
})

/** 바뀐 값이 오면 폼을 새 값으로 다시 연다 (되돌리기 · 다른 곳에서 고침) */
const settingsKey = (block: ContentBlock) => `${block.id}:${block.version}`

/**
 * 공통 블록 수정 (T-280, 원본 CM-04) — /admin/contents/blocks/{id}
 * 섹션 편집과 같은 폼, 저장하면 참조형으로 이어진 섹션도 함께 바뀐다.
 */
export function ContentBlockEditPage() {
  const { blockId } = useParams()
  const canEdit = useCanEdit()
  const { data: block, isLoading, isError } = useContentBlock(blockId)
  const update = useUpdateBlockSettings()
  const preview = usePreviewContentBlock()
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const [showHistory, setShowHistory] = useState(false)
  // 폼의 [미리보기] 로 제출 — 저장 대신 그 순간 연 새 탭을 미리보기로 (섹션 편집과 같은 방식)
  const previewIntent = useRef<{ win: Window | null } | null>(null)
  const previewActions = useMemo(
    () => ({
      markPreview: () => {
        const intent = { win: window.open('', '_blank') }
        previewIntent.current = intent
        // 폼이 제출되지 않으면 빈 탭을 닫고 다음 제출은 저장으로
        window.setTimeout(() => {
          if (previewIntent.current === intent) {
            intent.win?.close()
            previewIntent.current = null
          }
        }, 0)
      },
      isPreviewing: preview.isPending,
    }),
    [preview.isPending]
  )

  const back = (
    <Link
      to="/admin/contents/blocks"
      className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      공통 블록
    </Link>
  )

  if (isLoading) {
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      </div>
    )
  }
  if (isError || !block) {
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        <p className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          공통 블록을 찾을 수 없습니다. 목록에서 다시 골라 주세요.
        </p>
      </div>
    )
  }

  const Form = getFormForType(block.section_type, block.settings)
  const used = block.usage.length

  const submit = async (raw: SettingUpdate[]) => {
    const settings = preserveRichText(asSection(block).settings, raw)
    const intent = previewIntent.current
    if (intent) {
      previewIntent.current = null
      await openPreview(settings, intent.win)
      return
    }
    try {
      await update.mutateAsync({ id: block.id, settings })
      toast.success(used ? `저장했어요. 이 블록을 쓰는 ${used}곳도 바뀌었어요.` : '저장했어요.')
    } catch (err) {
      toast.error(pickErrorMessage(err, '저장하지 못했어요.'))
    }
  }

  /** 저장하지 않은 값으로 이 블록 하나만 그린 미리보기 */
  const openPreview = async (settings: SettingUpdate[], win: Window | null) => {
    if (!win) {
      toast.error('새 탭이 차단되었습니다. 브라우저에서 팝업을 허용해주세요.')
      return
    }
    try {
      const { token } = await preview.mutateAsync({ id: block.id, settings })
      win.opener = null
      win.location.href = buildSectionDraftUrl(tenantSlug, token, 'home')
    } catch (err) {
      win.close()
      toast.error(pickErrorMessage(err, '미리보기를 열지 못했어요.'))
    }
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      {back}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{block.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {block.type_label} · 버전 {block.version} · 사용 {used}곳
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" onClick={() => setShowHistory(true)}>
            <History className="mr-1 h-4 w-4" aria-hidden="true" />
            버전 이력
          </Button>
        </div>
      </div>

      {used > 0 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="note">
          <p>저장하면 이 블록을 그대로 쓰는(참조형) {used}곳이 함께 바뀌어요.</p>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs" aria-label="쓰는 곳">
            {block.usage.map((u) => (
              <li key={u.section_id}>
                <Link
                  to={adminPagePath(u.page_key, `/sections/${u.section_id}`)}
                  className="rounded bg-white px-2 py-1 text-slate-600 hover:bg-slate-100"
                >
                  {u.page_key === 'home' ? '홈' : u.page_key} · {u.label}
                  {!u.is_active && ' (숨김)'}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-slate-500">
          아직 쓰는 곳이 없어요. 페이지의 섹션 추가에서 &lsquo;공통 블록에서&rsquo;로 넣어요.
        </p>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <ReadOnlyFieldset>
          <SectionPreviewContext.Provider value={previewActions}>
            <Form key={settingsKey(block)} section={asSection(block)} isSaving={update.isPending} onSubmit={submit} />
          </SectionPreviewContext.Provider>
        </ReadOnlyFieldset>
      </div>

      {showHistory && (
        <BlockVersionHistory
          blockId={block.id}
          blockName={block.name}
          usageCount={used}
          canEdit={canEdit}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}
