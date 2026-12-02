import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

/**
 * 팀 역할 · 승인 흐름 (T-286, CM-07 ① · G-3) — 서버 `/team/approval` 과 같은 규칙.
 * 관리자: 모두 · 발행자: 작성 + 발행 · 검토자 · 작성자: 작성(승인 흐름이 꺼져 있으면 발행도) ·
 * 보기 전용: 조회만. 서버도 같은 규칙으로 막는다.
 */

export const ROLE_LABELS: Record<string, string> = {
  TENANT_ADMIN: '관리자',
  TENANT_PUBLISHER: '발행자',
  TENANT_REVIEWER: '검토자',
  TENANT_EDITOR: '작성자',
  TENANT_VIEWER: '보기 전용',
}
export const CONTENT_ROLES = new Set(['TENANT_PUBLISHER', 'TENANT_REVIEWER', 'TENANT_EDITOR'])
export const PUBLISH_LOCKED_MESSAGE = '승인 흐름이 켜져 있어 발행은 발행자 · 관리자만 할 수 있어요.'

export interface ApprovalView {
  enabled: boolean
  role: string
  can_publish: boolean
  can_review: boolean
  is_admin: boolean
}

export const APPROVAL_KEY = ['team', 'approval'] as const

export function useApproval() {
  const signedIn = useAuthStore((s) => Boolean(s.user))
  return useQuery({
    queryKey: APPROVAL_KEY,
    enabled: signedIn,
    queryFn: async (): Promise<ApprovalView> => {
      const { data } = await api.get('/v1/team/approval')
      return data.data
    },
    staleTime: 60 * 1000,
  })
}

export function usePermissions() {
  const role = useAuthStore((s) => s.user?.role) ?? ''
  const approval = useApproval().data
  const isAdmin = role === 'TENANT_ADMIN'
  const canEdit = role !== 'TENANT_VIEWER'
  return {
    role,
    isAdmin,
    canEdit,
    isContentRole: CONTENT_ROLES.has(role),
    approvalOn: approval?.enabled === true,
    // 불러오기 전에는 관리자만 — 잠깐 보였다가 막히지 않게
    canPublish: typeof approval?.can_publish === 'boolean' ? approval.can_publish : isAdmin,
  }
}
