import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections } from '@/templates/shared/resolveSections'
import type { PublicSection } from '@/lib/publicSite.types'

vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn().mockResolvedValue({}) } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn().mockResolvedValue(null) }))

import { publicApi } from '@/lib/api'
import { CorpFaq, CorpInquiry, CorpJobs } from '@/templates/dyna/components/corp/CorpBlocks'

/** 다이나 고객지원 블록 (T-314e) */
const block = (pageKey: string, layout: string): PublicSection => {
  const found = resolvePageSections(dynaManifest, dynaSample, [], pageKey).find(
    ({ section }) => section.settings.find((s) => s.field_key === 'layout')?.field_value === layout,
  )
  if (!found) throw new Error(`${pageKey} 에 ${layout} 없음`)
  return found.section
}

describe('다이나 고객지원 블록 (T-314e)', () => {
  it('자주 묻는 질문: details 로 펼침, 첫 질문만 펼쳐 둠', () => {
    const { container } = render(<CorpFaq section={block('faq', 'corp-faq')} editable={false} tenantSlug="demo" />)
    const items = container.querySelectorAll('details.corp-accordion__item')
    expect(items).toHaveLength(6)
    expect((items[0] as HTMLDetailsElement).open).toBe(true)
    expect((items[1] as HTMLDetailsElement).open).toBe(false)
  })

  it('채용 공고: 꼬리표 3개 · 지원 버튼', () => {
    const { container } = render(<CorpJobs section={block('recruit', 'corp-jobs')} editable={false} tenantSlug="demo" />)
    expect(container.querySelectorAll('.corp-recruit__layout--2')).toHaveLength(3)
    expect(container.querySelectorAll('.corp-recruit__layout--3')[0].children).toHaveLength(3)
    expect(screen.getAllByRole('link', { name: /지원하기/ })[0]).toHaveAttribute('href', 'page:inquiry') // 주소로 바꾸는 일은 템플릿이 (dynaSubPages)
  })

  it('문의 폼: 빈 칸 · 동의 안내 후, 채우면 방문자 문의 API 로 보낸다 (회사명 · 유형은 본문 앞)', async () => {
    render(
      <CorpInquiry
        section={block('inquiry', 'corp-inquiry')}
        editable={false}
        tenantSlug="demo"
        business={{ phone: '02-777-0000' }}
      />,
    )
    // 상담 카드 대표전화는 사이트 공통 설정 값
    expect(screen.getByText('02-777-0000')).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: /문의 접수하기/ })
    fireEvent.click(submit)
    expect(await screen.findByText('필수 항목을 입력해 주세요.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/문의 유형/), { target: { value: '양산 부품 공급 및 단가 협의' } })
    fireEvent.change(screen.getByLabelText(/회사명/), { target: { value: '(주)테스트' } })
    fireEvent.change(screen.getByLabelText(/담당자명/), { target: { value: '홍길동 팀장' } })
    fireEvent.change(screen.getByLabelText(/업무용 이메일/), { target: { value: 'a@b.co' } })
    fireEvent.change(screen.getByLabelText(/휴대폰 번호/), { target: { value: '010-1234-5678' } })
    fireEvent.change(screen.getByLabelText(/문의 제목/), { target: { value: '견적 요청' } })
    fireEvent.change(screen.getByLabelText(/상세 문의 내용/), { target: { value: '부품 1만 개 견적 부탁드립니다.' } })
    fireEvent.click(submit)
    expect(await screen.findByText('개인정보 수집 및 이용에 동의해 주세요.')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText(/개인정보 수집 및 이용에 동의합니다/))
    fireEvent.click(submit)
    await waitFor(() => expect(publicApi.post).toHaveBeenCalled())
    expect(publicApi.post).toHaveBeenCalledWith(
      '/inquiries',
      expect.objectContaining({
        name: '홍길동 팀장',
        phone: '010-1234-5678',
        email: 'a@b.co',
        subject: '견적 요청',
        message: '[양산 부품 공급 및 단가 협의] 회사명: (주)테스트\n\n부품 1만 개 견적 부탁드립니다.',
        privacy_agree: true,
      }),
      { params: { tenant_slug: 'demo' } },
    )
    expect(await screen.findByText(/문의가 접수되었습니다/)).toBeInTheDocument()
  })

  it('문의 폼: 편집 모드에서는 폼 대신 안내', () => {
    render(<CorpInquiry section={block('inquiry', 'corp-inquiry')} editable tenantSlug="demo" />)
    expect(screen.queryByRole('button', { name: /문의 접수하기/ })).toBeNull()
    expect(screen.getByText(/문의 관리/)).toBeInTheDocument()
  })
})
