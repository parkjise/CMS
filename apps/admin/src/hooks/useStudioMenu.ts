import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { MenuNode, SiteMenu } from '@cms/types'
import { toast } from '@cms/ui'
import { MENU_KEY, useSiteMenu, useUpdateSiteMenu } from '@/hooks/useSiteSettings'
import { pickErrorMessage } from '@/lib/errorMessages'
import { treeError } from '@/lib/menuTree'

/**
 * 스튜디오 페이지 패널 · [페이지] 탭의 메뉴 (T-377) — [메뉴 관리]와 같은 트리(`/site-settings/menu`).
 * 바꾸면 화면에 바로 보이고 곧바로 저장한다(목업처럼 [저장] 없이). 저장에 실패하면 되돌린다.
 * 홈페이지 상단 메뉴는 발행 없이 바로 바뀐다 — [메뉴 관리]와 같다.
 */
export function useStudioMenu() {
  const queryClient = useQueryClient()
  const query = useSiteMenu()
  const save = useUpdateSiteMenu()

  const commit = useCallback(
    (next: MenuNode[] | null, done?: string): boolean => {
      const before = queryClient.getQueryData<SiteMenu>(MENU_KEY)
      if (!next || !before) return false
      const problem = treeError(next)
      if (problem) {
        toast.error(problem)
        return false
      }
      queryClient.setQueryData<SiteMenu>(MENU_KEY, { ...before, nodes: next })
      save.mutate(next, {
        onSuccess: () => {
          if (done) toast.success(done)
        },
        onError: (err) => {
          queryClient.setQueryData(MENU_KEY, before)
          toast.error(pickErrorMessage(err, '메뉴를 저장하지 못했어요. 다시 시도해 주세요.'))
        },
      })
      return true
    },
    [queryClient, save],
  )

  return { menu: query.data, isLoading: query.isLoading, isError: query.isError, commit, saving: save.isPending }
}
