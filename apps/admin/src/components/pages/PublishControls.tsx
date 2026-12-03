import { useState } from 'react'
import { ScheduleButton } from '@/components/contents/ScheduleButton'
import { RequestReviewButton } from '@/components/contents/ReviewBar'
import { PUBLISH_LOCKED_MESSAGE, usePermissions } from '@/hooks/usePermissions'
import { Link } from 'react-router'
import { GitCompare, History, Send } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
import { type PageCheck, usePublishCheck } from '@/hooks/usePageVersions'
import { usePublications, usePublishPages, useUnpublishPage } from '@/hooks/usePublish'
import { pickErrorMessage } from '@/lib/errorMessages'
import { versionsPagePath } from '@/lib/pageVersions'
import { PUBLISH_LABEL, needsPublish } from '@/lib/publishStatus'
import { PublishCheckDialog } from './PublishCheckDialog'

interface PublishControlsProps {
  page: Page
  /** 발행 전에 기다리던 변경을 저장 — 디자인 편집기 자동저장 (실패하면 false) */
  beforePublish?: () => Promise<boolean>
  /** 툴바(작게) · 페이지 화면(보통) */
  size?: 'sm' | 'md'
  /** [버전] 링크 — 버전 화면 안에서는 끈다 */
  showVersions?: boolean
}

const BTN = {
  sm: 'h-8 px-3',
  md: 'h-9 px-3',
}

/**
 * [발행] · [발행 이력] (T-275, 페이지 기획서 PM-06) — 저장은 초안만 바꾸고, 발행해야 홈페이지에 보인다.
 * 이력 창에서 누가 · 언제 · 어느 버전을 발행했는지 보고, 이전 발행본으로 되돌리거나 비공개로 돌린다.
 * 발행 전에 검사한다 (T-276) — 오류는 막고 경고는 확인 뒤 발행. [버전]은 비교 · 롤백 화면.
 */
export function PublishControls({
  page,
  beforePublish,
  size = 'md',
  showVersions = true,
}: PublishControlsProps) {
  const canEdit = useCanEdit()
  // 승인 흐름(T-286)이면 발행은 발행자 · 관리자만
  const { canPublish } = usePermissions()
  const publish = usePublishPages()
  const publishCheck = usePublishCheck()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [check, setCheck] = useState<PageCheck | null>(null)
  const pending = needsPublish(page.publish_status)

  const publishNow = async () => {
    try {
      const done = await publish.mutateAsync([page.page_key])
      setCheck(null)
      toast.success(
        done.length
          ? '발행했습니다. 홈페이지에 반영됐어요.'
          : '바뀐 내용이 없어 이미 공개된 그대로예요.'
      )
    } catch (error) {
      toast.error(pickErrorMessage(error, '발행하지 못했습니다.'))
    }
  }

  // 저장 → 발행 전 검사(T-276) → 문제가 없으면 바로, 있으면 검사 창
  const run = async () => {
    if (beforePublish && !(await beforePublish())) {
      toast.error('저장하지 못한 변경이 있어 발행하지 않았어요. 상태 줄에서 다시 시도해 주세요.')
      return
    }
    let found: PageCheck
    try {
      found = await publishCheck.mutateAsync(page.id)
    } catch (error) {
      toast.error(pickErrorMessage(error, '발행 전 검사를 하지 못했습니다.'))
      return
    }
    if (found.errors.length || found.warnings.length) {
      setCheck(found)
      return
    }
    await publishNow()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setHistoryOpen(true)}
        className={`inline-flex ${BTN[size]} items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50`}
      >
        <History className="h-4 w-4" aria-hidden />
        발행 이력
      </button>
      {/* 버전 비교 · 롤백 (T-276) */}
      {showVersions && (
        <Link
          to={versionsPagePath(page.page_key)}
          className={`inline-flex ${BTN[size]} items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50`}
        >
          <GitCompare className="h-4 w-4" aria-hidden />
          버전
        </Link>
      )}
      {/* 발행 권한이 없으면 검토 요청 (T-287) — 승인되면 발행자가 발행 */}
      {canEdit && !canPublish && (
        <span title={PUBLISH_LOCKED_MESSAGE}>
          <RequestReviewButton kind="page" targetKey={page.page_key} size={size} />
        </span>
      )}
      {/* 예약 발행 (T-288) */}
      {canEdit && canPublish && <ScheduleButton kind="page" targetKey={page.page_key} size={size} />}
      {canEdit && canPublish && (
        <button
          type="button"
          onClick={run}
          disabled={publish.isPending || publishCheck.isPending}
          title={pending ? '저장한 초안을 홈페이지에 공개해요' : '이미 공개된 그대로예요'}
          className={`inline-flex ${BTN[size]} items-center gap-1.5 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50`}
        >
          <Send className="h-4 w-4" aria-hidden />
          발행
          {pending && (
            <span
              className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-300"
              aria-label="발행 안 된 변경 있음"
            />
          )}
        </button>
      )}
      {historyOpen && <PublishHistory page={page} onClose={() => setHistoryOpen(false)} />}
      {check && (
        <PublishCheckDialog
          title={`${page.title} 발행 전 검사`}
          check={check}
          onPublish={publishNow}
          onClose={() => setCheck(null)}
          publishing={publish.isPending}
        />
      )}
    </>
  )
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

function PublishHistory({ page, onClose }: { page: Page; onClose: () => void }) {
  const canEdit = useCanEdit()
  const { canPublish } = usePermissions()
  const history = usePublications(page.id)
  const unpublish = useUnpublishPage()
  const published = page.publish_status === 'published' || page.publish_status === 'changed'

  const run = async (mode: 'previous' | 'hide') => {
    try {
      await unpublish.mutateAsync({ pageId: page.id, mode })
      toast.success(
        mode === 'previous'
          ? '이전 발행본으로 되돌렸어요.'
          : '홈페이지에서 이 페이지 내용을 내렸어요.'
      )
      await history.refetch()
    } catch (error) {
      toast.error(pickErrorMessage(error, '발행을 취소하지 못했습니다.'))
    }
  }

  return (
    <Modal open onClose={onClose} title={`${page.title} 발행 이력`} size="md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          지금 상태:{' '}
          <span className="font-semibold text-slate-900">{PUBLISH_LABEL[page.publish_status]}</span>
        </p>
        {history.isLoading ? (
          <div className="h-24 animate-pulse rounded bg-slate-100" />
        ) : !history.data?.length ? (
          <p className="text-sm text-slate-500">아직 발행한 적이 없어요.</p>
        ) : (
          <ol className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {history.data.map((row, i) => (
              <li
                key={`${row.created_at}-${i}`}
                className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    {row.status === 'PUBLISHED' ? `버전 ${row.version} 발행` : '발행 취소 (비공개)'}
                    {i === 0 && (
                      <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                        지금
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {row.published_by_email ?? '자동'}
                    {row.memo ? ` · ${row.memo}` : ''}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-slate-400">{when(row.created_at)}</time>
              </li>
            ))}
          </ol>
        )}
        {canEdit && canPublish && published && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="secondary"
              disabled={unpublish.isPending}
              onClick={() => run('previous')}
            >
              이전 발행본으로 되돌리기
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={unpublish.isPending}
              onClick={() => run('hide')}
            >
              비공개로 (발행 취소)
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
