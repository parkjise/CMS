import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { Inbox } from 'lucide-react'
import { EmptyState } from '@/components/layout/EmptyState'
import { PlanCard } from '@/components/billing/PlanCard'
import { PLANS } from '@/lib/plans'

// 관리자 화면 디자인 정리 (T-342)
describe('EmptyState', () => {
  it('아이콘 · 제목 · 설명 · 버튼을 한 모양으로', () => {
    render(
      <EmptyState
        icon={Inbox}
        title="비어 있어요"
        description="여기에 모여요"
        action={<button type="button">추가</button>}
      />
    )
    expect(screen.getByText('비어 있어요')).toBeInTheDocument()
    expect(screen.getByText('여기에 모여요')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '추가' })).toBeInTheDocument()
  })

  it('표 안에서는 테두리 없이', () => {
    const { container } = render(<EmptyState bare icon={Inbox} title="없음" />)
    expect(container.firstChild).not.toHaveClass('border-dashed')
  })
})

describe('PlanCard 뱃지', () => {
  it('추천 · 현재 플랜 뱃지가 이름 줄 안에 있다 (카드 테두리에 떠 있지 않게)', () => {
    const plan = PLANS.find((p) => p.highlighted) ?? PLANS[0]
    render(<PlanCard plan={{ ...plan, highlighted: true }} isCurrent onUpgrade={() => {}} />)
    const heading = screen.getByRole('heading', { name: plan.name })
    const row = heading.parentElement as HTMLElement
    expect(within(row).getByText('추천')).toBeInTheDocument()
    expect(within(row).getByText('현재 플랜')).toBeInTheDocument()
    expect(within(row).getByText('현재 플랜')).not.toHaveClass('absolute')
  })
})
