import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TransitionMetrics } from '@/hooks/useTransitionMetrics'

// 템플릿 전환 출시 지표 카드 (T-365b)

const useTransitionMetrics = vi.fn()
vi.mock('@/hooks/useTransitionMetrics', () => ({
  useTransitionMetrics: (days: number) => useTransitionMetrics(days),
}))

import { TransitionMetricsCard } from '@/components/monitoring/TransitionMetricsCard'

const SAMPLE: TransitionMetrics = {
  days: 30,
  plans_created: 8,
  applied: 6,
  completion_rate: 0.75,
  blocks: 40,
  manual_blocks: 5,
  manual_ratio: 0.125,
  ai_recommended: 10,
  ai_kept: 7,
  ai_keep_rate: 0.7,
  ai_tokens: 12000,
  ai_cost_usd: 0.0072,
  ai_cost_per_transition_usd: 0.0012,
  rollbacks: 3,
  rollback_reasons: [
    { reason: 'design', label: '디자인이 마음에 들지 않아요', count: 1 },
    { reason: 'content', label: '내용이 빠지거나 틀려요', count: 0 },
    { reason: 'layout', label: '배치가 이상해요', count: 1 },
    { reason: 'other', label: '기타', count: 1 },
    { reason: 'none', label: '고르지 않음', count: 0 },
  ],
  rollback_notes: ['메뉴가 사라졌어요'],
}

describe('템플릿 전환 지표 카드', () => {
  beforeEach(() => useTransitionMetrics.mockReset())

  it('완료율 · 직접 바꾼 비율 · AI 유지율 · 전환당 비용 · 사유를 보여 준다', () => {
    useTransitionMetrics.mockReturnValue({ data: SAMPLE, isLoading: false, isError: false })
    render(<TransitionMetricsCard />)
    expect(screen.getByRole('heading', { name: '템플릿 전환 지표' })).toBeInTheDocument()
    expect(screen.getByText('75%')).toBeInTheDocument()
    expect(screen.getByText('전환안 8개 중 6개 적용')).toBeInTheDocument()
    expect(screen.getByText('12.5%')).toBeInTheDocument()
    expect(screen.getByText('70%')).toBeInTheDocument()
    expect(screen.getByText('$0.0012')).toBeInTheDocument()
    expect(screen.getByText('배치가 이상해요')).toBeInTheDocument()
    expect(screen.getByText('메뉴가 사라졌어요')).toBeInTheDocument()
  })

  it('기록이 없으면 비율은 — 로', () => {
    useTransitionMetrics.mockReturnValue({
      data: {
        ...SAMPLE,
        plans_created: 0,
        applied: 0,
        completion_rate: null,
        manual_ratio: null,
        ai_keep_rate: null,
        ai_cost_per_transition_usd: null,
        rollback_notes: [],
      },
      isLoading: false,
      isError: false,
    })
    render(<TransitionMetricsCard />)
    expect(screen.getAllByText('—')).toHaveLength(4)
  })

  it('기간을 바꾸면 그 기간으로 다시 부른다', async () => {
    useTransitionMetrics.mockReturnValue({ data: SAMPLE, isLoading: false, isError: false })
    render(<TransitionMetricsCard />)
    expect(useTransitionMetrics).toHaveBeenLastCalledWith(30)
    await userEvent.setup().selectOptions(screen.getByLabelText('기간'), '90')
    expect(useTransitionMetrics).toHaveBeenLastCalledWith(90)
  })

  it('불러오지 못하면 안내', () => {
    useTransitionMetrics.mockReturnValue({ data: undefined, isLoading: false, isError: true })
    render(<TransitionMetricsCard />)
    expect(screen.getByText('전환 지표를 불러오지 못했습니다.')).toBeInTheDocument()
  })
})
