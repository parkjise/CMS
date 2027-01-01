import { type ReactNode, useState } from 'react'
import { toast } from '@cms/ui'
import { PublishCheckDialog } from '@/components/pages/PublishCheckDialog'
import type { Page } from '@/hooks/usePages'
import { type CheckIssue, type PageCheck, usePublishCheck } from '@/hooks/usePageVersions'
import { usePublishPages } from '@/hooks/usePublish'
import { useFloatingLayout, usePublishFloating } from '@/hooks/useFloatingLayout'
import { usePermissions } from '@/hooks/usePermissions'
import { SAVED_STYLES_KEY, useSavedStyles } from '@/hooks/useSavedStyles'
import { useQueryClient } from '@tanstack/react-query'
import { pickErrorMessage } from '@/lib/errorMessages'

/**
 * 발행 흐름 (T-276 · T-293) — 저장 → 발행 전 검사 → 문제가 없으면 바로, 있으면 검사 창.
 * [발행] 버튼 · 페이지 목록 [⋯] 메뉴가 함께 쓴다. dialog 를 화면에 같이 그려야 한다.
 * 스튜디오(`withFloating`)는 떠 있는 요소 초안도 함께 공개한다 — 위치 쓰기는 관리자만 (T-379 · T-380c).
 */
export const FLOATING_CHANGED_NOTE = '떠 있는 요소 위치 변경됨 — 모든 페이지에 함께 공개돼요'
export const SAVED_STYLES_CHANGED_NOTE = '저장한 스타일(색 · 글자 스타일) 변경됨 — 모든 페이지에 함께 공개돼요'

export function usePublishFlow(
  page: Page,
  beforePublish?: () => Promise<boolean>,
  {
    withFloating = false,
    onIssue,
  }: { withFloating?: boolean; onIssue?: (issue: CheckIssue) => void } = {}
): { run: () => Promise<void>; busy: boolean; dialog: ReactNode } {
  const publish = usePublishPages()
  const publishCheck = usePublishCheck()
  const { isAdmin } = usePermissions()
  const floating = useFloatingLayout({ enabled: withFloating && isAdmin })
  const publishFloating = usePublishFloating()
  // 저장한 스타일 초안(T-414b)도 떠 있는 요소 발행에 함께 탄다 — 떠 있는 요소 값이 그대로여도
  const saved = useSavedStyles({ enabled: withFloating && isAdmin })
  const stylesPending = withFloating && isAdmin && saved.data?.has_draft === true
  const floatingPending = (withFloating && isAdmin && floating.data?.has_draft === true) || stylesPending
  // 서버의 떠 있는 요소 초안 표시는 저장한 스타일 초안도 센다 — 위치가 실제로 바뀐 때만 그 안내
  const layoutChanged =
    floating.data?.has_draft === true &&
    (!stylesPending || JSON.stringify(floating.data.layout) !== JSON.stringify(floating.data.published ?? floating.data.layout))
  const queryClient = useQueryClient()
  const [check, setCheck] = useState<PageCheck | null>(null)

  const publishNow = async () => {
    try {
      const done = await publish.mutateAsync([page.page_key])
      const floated = floatingPending ? await publishFloating.mutateAsync() : false
      if (stylesPending) void queryClient.invalidateQueries({ queryKey: SAVED_STYLES_KEY })
      setCheck(null)
      toast.success(
        done.length || floated
          ? '발행했습니다. 홈페이지에 반영됐어요.'
          : '바뀐 내용이 없어 이미 공개된 그대로예요.'
      )
    } catch (error) {
      toast.error(pickErrorMessage(error, '발행하지 못했습니다.'))
    }
  }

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
    // 떠 있는 요소가 바뀌었으면 함께 공개된다고 먼저 알린다
    if (found.errors.length || found.warnings.length || floatingPending) {
      setCheck(found)
      return
    }
    await publishNow()
  }

  const dialog = check && (
    <PublishCheckDialog
      title={`${page.title} 발행 전 검사`}
      check={check}
      onPublish={publishNow}
      onClose={() => setCheck(null)}
      publishing={publish.isPending || publishFloating.isPending}
      notes={[
        ...(floatingPending && layoutChanged ? [FLOATING_CHANGED_NOTE] : []),
        ...(stylesPending ? [SAVED_STYLES_CHANGED_NOTE] : []),
      ]}
      onIssue={
        onIssue &&
        ((issue: CheckIssue) => {
          setCheck(null)
          onIssue(issue)
        })
      }
    />
  )

  return { run, busy: publish.isPending || publishCheck.isPending || publishFloating.isPending, dialog }
}
