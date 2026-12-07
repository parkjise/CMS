import { type ReactNode, useState } from 'react'
import { toast } from '@cms/ui'
import { PublishCheckDialog } from '@/components/pages/PublishCheckDialog'
import type { Page } from '@/hooks/usePages'
import { type PageCheck, usePublishCheck } from '@/hooks/usePageVersions'
import { usePublishPages } from '@/hooks/usePublish'
import { pickErrorMessage } from '@/lib/errorMessages'

/**
 * 발행 흐름 (T-276 · T-293) — 저장 → 발행 전 검사 → 문제가 없으면 바로, 있으면 검사 창.
 * [발행] 버튼 · 페이지 목록 [⋯] 메뉴가 함께 쓴다. dialog 를 화면에 같이 그려야 한다.
 */
export function usePublishFlow(
  page: Page,
  beforePublish?: () => Promise<boolean>
): { run: () => Promise<void>; busy: boolean; dialog: ReactNode } {
  const publish = usePublishPages()
  const publishCheck = usePublishCheck()
  const [check, setCheck] = useState<PageCheck | null>(null)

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

  const dialog = check && (
    <PublishCheckDialog
      title={`${page.title} 발행 전 검사`}
      check={check}
      onPublish={publishNow}
      onClose={() => setCheck(null)}
      publishing={publish.isPending}
    />
  )

  return { run, busy: publish.isPending || publishCheck.isPending, dialog }
}
