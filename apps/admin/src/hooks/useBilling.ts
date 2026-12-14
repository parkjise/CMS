import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface Subscription {
  id: string
  tenant_id: string
  plan_type: string
  status: string
  billing_email: string | null
  billing_name: string | null
  monthly_amount: number
  trial_ends_at: string | null
  current_period_start: string
  current_period_end: string
  cancelled_at: string | null
  created_at: string
  /** 결제 수단 (T-207) — 등록 여부 · 카드사 · 끝 4자리 (예전 등록 카드는 비어 있음) */
  has_card?: boolean
  card_company?: string | null
  card_last4?: string | null
}

/** 자동 결제 중이라 카드를 지울 수 없는 상태 — 백엔드 CARD_LOCKED_STATUSES 와 같다 */
export const CARD_LOCKED_STATUSES = ['ACTIVE', 'PAST_DUE']

export interface PaymentHistoryItem {
  id: string
  order_id: string
  amount: number
  status: string
  failure_reason: string | null
  receipt_url: string | null
  paid_at: string | null
  created_at: string
}

/** 구독 때문에 멈춘 상태 — 중단, 또는 해지하고 기간이 끝남 (기획서 15.7, T-134) */
export function isSubscriptionBlocked(sub: Subscription | null | undefined): boolean {
  if (!sub) return false
  if (sub.status === 'SUSPENDED') return true
  return sub.status === 'CANCELLED' && new Date(sub.current_period_end) <= new Date()
}

export function useSubscription() {
  return useQuery<Subscription | null>({
    queryKey: ['billing', 'subscription'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/v1/billing/subscription')
        return (data.data as Subscription | null) ?? null // 구독이 없으면 null (T-319b)
      } catch {
        return null
      }
    },
  })
}

/** 이미지 저장 공간 사용량 · 요금제 한도 (T-037-C) */
export interface StorageUsage {
  used_bytes: number
  quota_bytes: number
}

export function useStorageUsage() {
  return useQuery<StorageUsage>({
    queryKey: ['billing', 'storage'],
    queryFn: async () => {
      const { data } = await api.get('/v1/billing/storage')
      return data.data as StorageUsage
    },
  })
}

export function usePaymentHistory() {
  return useQuery<PaymentHistoryItem[]>({
    queryKey: ['billing', 'history'],
    queryFn: async () => {
      const { data } = await api.get('/v1/billing/history')
      return data.data.items as PaymentHistoryItem[]
    },
  })
}

export interface RegisterCardInput {
  auth_key: string
  customer_key: string
  billing_email?: string
  billing_name?: string
}

export function useRegisterCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: RegisterCardInput) => {
      const { data } = await api.post('/v1/billing/register-card', input)
      return data.data as Subscription
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['billing'] })
    },
  })
}

/** 결제 수단 삭제 (T-207) — 자동 결제 중이면 서버가 409 */
export function useDeleteCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.delete('/v1/billing/card')
      return data.data as Subscription
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['billing'] }),
  })
}

export function useCancelSubscription() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (reason?: string) => {
      const { data } = await api.post('/v1/billing/cancel', { reason })
      return data.data as Subscription
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['billing'] }),
  })
}

export function useChangePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (to_plan: string) => {
      const { data } = await api.post('/v1/billing/change-plan', { to_plan })
      return data.data as Subscription
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['billing'] }),
  })
}
