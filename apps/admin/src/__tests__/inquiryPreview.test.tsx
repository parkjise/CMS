import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { InquiryTable } from '@/components/inquiries/InquiryTable'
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
describe('문의 목록 — 이름에 마우스를 올리면 미리보기, 누르면 상세 페이지 (T-346)', () => {
  const listItem = {
    id: 'q1',
    inquiry_type: 'CONSULT',
    name: '홍길동',
    phone: '010-1234-5678',
    email: 'hong@example.com',
    status: 'PENDING' as const,
    is_read: false,
    admin_memo: null,
    created_at: '2026-12-17T01:00:00Z',
  }
  const renderTable = (onSelect = vi.fn()) =>
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={['/admin/inquiries']}>
          <Routes>
            <Route
              path="/admin/inquiries"
              element={
                <InquiryTable
                  data={{ items: [listItem], total: 1, page: 1, limit: 20 } as never}
                  isLoading={false}
                  filters={{ page: 1, limit: 20 }}
                  onFiltersChange={vi.fn()}
                  onSelect={onSelect}
                />
              }
            />
            <Route path="/admin/inquiries/:inquiryId" element={<p>상세 페이지 화면</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )

  it('마우스를 올리면 간략 정보가 뜨고, 읽음 처리는 하지 않는다 · 떠나면 닫힌다', async () => {
    const user = userEvent.setup()
    let patched = false
    server.use(
      http.get(`${BASE}/v1/inquiries/q1`, () =>
        HttpResponse.json({ success: true, data: detail() })
      ),
      http.patch(`${BASE}/v1/inquiries/q1`, () => {
        patched = true
        return HttpResponse.json({ success: true, data: detail() })
      })
    )
    renderTable()
    const name = screen.getAllByRole('link', { name: '홍길동' }).at(-1)!
    await user.hover(name)
    const card = await screen.findByTestId('inquiry-hover-preview')
    expect(await within(card).findByText('010-1234-5678')).toBeInTheDocument()
    expect(within(card).getByText('견적 문의')).toBeInTheDocument()
    expect(within(card).getByTestId('inquiry-preview-message')).toHaveClass('line-clamp-4')
    // 처리 칸은 미리보기에 없다
    expect(within(card).queryByText('내부 메모')).toBeNull()
    await user.unhover(name)
    await waitFor(() => expect(screen.queryByTestId('inquiry-hover-preview')).toBeNull())
    expect(patched).toBe(false)
  })

  it('이름을 누르면 상세 페이지로', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(`${BASE}/v1/inquiries/q1`, () =>
        HttpResponse.json({ success: true, data: detail() })
      )
    )
    const onSelect = vi.fn()
    renderTable(onSelect)
    const name = screen.getAllByRole('link', { name: '홍길동' }).at(-1)!
    expect(name).toHaveAttribute('href', '/admin/inquiries/q1')
    await user.click(name)
    expect(await screen.findByText('상세 페이지 화면')).toBeInTheDocument()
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
