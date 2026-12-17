import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { InquiryPreviewModal } from '@/components/inquiries/InquiryPreviewModal'
import { InquiryDetailPage } from '@/pages/InquiryDetailPage'
import { breadcrumbsFor } from '@/components/layout/navigation'

const BASE = 'http://localhost:8000/api'
const LONG = Array.from({ length: 30 }, (_, i) => `${i + 1}번째 줄`).join('\n')

const detail = (overrides: Record<string, unknown> = {}) => ({
  id: 'q1',
  tenant_id: 't1',
  inquiry_type: 'CONSULT',
  name: '홍길동',
  phone: '010-1234-5678',
  email: 'hong@example.com',
  message: LONG,
  status: 'PENDING',
  is_read: false,
  admin_memo: '내부 메모',
  subject: '견적 문의',
  is_board: false,
  is_secret: false,
  answer: null,
  answered_at: null,
  reserved_date: null,
  reserved_time: null,
  attachments: [],
  created_at: '2026-12-17T01:00:00Z',
  updated_at: '2026-12-17T01:00:00Z',
  ...overrides,
})

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

// 문의 미리보기 · 상세 페이지 (T-345, 2026-12-17 사용자 요청)
describe('문의 미리보기 모달', () => {
  it('간략 정보만 보여 주고 [상세보기]는 상세 페이지로, 열면 읽음 처리', async () => {
    let patched: Record<string, unknown> | null = null
    server.use(
      http.get(`${BASE}/v1/inquiries/q1`, () =>
        HttpResponse.json({ success: true, data: detail() })
      ),
      http.patch(`${BASE}/v1/inquiries/q1`, async ({ request }) => {
        patched = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ success: true, data: detail({ is_read: true }) })
      })
    )
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <InquiryPreviewModal inquiryId="q1" onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    )
    const dialog = await screen.findByRole('dialog', { name: '문의 미리보기' })
    expect(await within(dialog).findByText('홍길동')).toBeInTheDocument()
    expect(within(dialog).getByText('010-1234-5678')).toBeInTheDocument()
    expect(within(dialog).getByTestId('inquiry-preview-message')).toHaveClass('line-clamp-6')
    // 처리(상태 · 메모 · 저장)는 미리보기에 없다
    expect(within(dialog).queryByLabelText('상태 변경')).toBeNull()
    expect(within(dialog).queryByText('내부 메모')).toBeNull()
    expect(within(dialog).getByRole('link', { name: '상세보기' })).toHaveAttribute(
      'href',
      '/admin/inquiries/q1'
    )
    await waitFor(() => expect(patched).toEqual({ is_read: true }))
  })
})

describe('문의 상세 페이지', () => {
  const renderPage = () =>
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={['/admin/inquiries/q1']}>
          <Routes>
            <Route path="/admin/inquiries/:inquiryId" element={<InquiryDetailPage />} />
            <Route path="/admin/inquiries" element={<p>문의 목록 화면</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )

  it('전체 내용 · 처리 칸 · 목록으로 링크, 저장해도 페이지에 남는다', async () => {
    const user = userEvent.setup()
    let saved = false
    server.use(
      http.get(`${BASE}/v1/inquiries/q1`, () =>
        HttpResponse.json({ success: true, data: detail({ is_read: true }) })
      ),
      http.patch(`${BASE}/v1/inquiries/q1`, () => {
        saved = true
        return HttpResponse.json({ success: true, data: detail({ is_read: true }) })
      })
    )
    renderPage()
    expect(await screen.findByText(/30번째 줄/)).toBeInTheDocument()
    const aside = screen.getByRole('complementary', { name: '문의 처리' })
    expect(within(aside).getByLabelText('상태 변경')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '목록으로' })).toHaveAttribute(
      'href',
      '/admin/inquiries'
    )
    await user.click(within(aside).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(saved).toBe(true))
    expect(screen.getByRole('heading', { name: '문의 상세' })).toBeInTheDocument()
  })

  it('삭제하면 목록으로 돌아간다', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    server.use(
      http.get(`${BASE}/v1/inquiries/q1`, () =>
        HttpResponse.json({ success: true, data: detail({ is_read: true }) })
      ),
      http.delete(`${BASE}/v1/inquiries/q1`, () => new HttpResponse(null, { status: 204 }))
    )
    renderPage()
    await user.click(await screen.findByRole('button', { name: '문의 삭제' }))
    expect(await screen.findByText('문의 목록 화면')).toBeInTheDocument()
  })

  it('경로 표시는 문의 관리 / 문의 상세', () => {
    expect(breadcrumbsFor('/admin/inquiries/q1')).toEqual([
      { label: '문의 관리', to: '/admin/inquiries' },
      { label: '문의 상세' },
    ])
  })
})
