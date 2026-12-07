import { toast } from '@cms/ui'
import { type Page, usePreviewPage } from '@/hooks/usePages'
import { pickErrorMessage } from '@/lib/errorMessages'
import { buildSectionDraftUrl, buildSitePageUrl } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'

/** 미리보기 열기 — 버튼 · 목록 메뉴(T-293)가 함께 쓴다 */
export function usePagePreview(page: Page) {
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const preview = usePreviewPage()

  const open = async () => {
    // 팝업 차단을 피하려고 누른 순간 탭을 먼저 연다 (섹션 [미리보기]와 같은 방식)
    const win = window.open('', '_blank')
    if (!win) {
      toast.error('새 탭이 차단되었습니다. 브라우저에서 팝업을 허용해주세요.')
      return
    }
    try {
      const { token, page_key } = await preview.mutateAsync(page.id)
      win.opener = null
      win.location.href = buildSectionDraftUrl(tenantSlug, token, page_key)
    } catch (error) {
      win.close()
      toast.error(pickErrorMessage(error, '미리보기를 열지 못했습니다.'))
    }
  }

  return {
    open,
    isPending: preview.isPending,
    siteUrl: buildSitePageUrl(tenantSlug, page.page_key),
  }
}
