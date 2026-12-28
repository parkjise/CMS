import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ADMIN_NAVIGATION } from '@/components/layout/navigation'
import { lastPageKey, rememberLastPage } from '@/lib/pageKey'

// 페이지 관리 하위 메뉴 (T-338, 2026-12-17 사용자 요청) — 페이지 추가 · 디자인 편집 · 버전 관리 · 발행 이력

const pagesData = {
  enabled: true,
  limits: { used: 0, limit: 5, can_create: true, reason: null },
  pages: [
    { id: 'p-home', page_key: 'home', title: '홈', publish_status: 'published', is_public: true },
    {
      id: 'p-about',
      page_key: 'about',
      title: '회사 소개',
      publish_status: 'changed',
      is_public: true,
    },
  ],
}
const publications = vi.fn()
vi.mock('@/hooks/usePages', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/usePages')>()),
  usePages: () => ({ data: pagesData, isLoading: false, isError: false }),
}))
vi.mock('@/hooks/usePublish', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/usePublish')>()),
  usePublications: (id: string) => ({ data: publications(id), isLoading: false }),
}))
vi.mock('@/components/pages/PublishControls', () => ({ PublishControls: () => null }))

import { DesignPickerPage, OpenStudioPage, VersionsPickerPage } from '@/pages/PagePickerPage'
import { PublishHistoryPage } from '@/pages/PublishHistoryPage'

const Where = () => <p data-testid="where">{useLocation().pathname}</p>

describe('페이지 관리 하위 메뉴 (T-338)', () => {
  beforeEach(() => {
    localStorage.clear()
    publications.mockReset().mockReturnValue([])
  })

  it('왼쪽 메뉴는 스튜디오 기획 6장대로 — 페이지 관리 묶음 대신 [디자인 편집] 한 줄 (T-383)', () => {
    expect(ADMIN_NAVIGATION.map((item) => item.label)).toEqual([
      '대시보드',
      '디자인 편집',
      '콘텐츠',
      '게시판',
      '문의',
      '사이트 설정',
      '템플릿',
      '분석',
      '요금제',
      '팀원',
    ])
    const design = ADMIN_NAVIGATION.find((item) => item.label === '디자인 편집')
    expect(design).toMatchObject({ to: '/admin/pages/_design' })
    expect(design?.children).toBeUndefined()
  })

  it('[디자인 편집]은 고르는 화면 없이 마지막으로 연 페이지의 스튜디오를 연다 (T-383)', () => {
    rememberLastPage('about')
    render(
      <MemoryRouter initialEntries={['/admin/pages/_design']}>
        <Routes>
          <Route path="/admin/pages/_design" element={<OpenStudioPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/pages/about/design')
  })

  it.each([
    ['?page=about', '/admin/pages/about/design'],
    // 페이지가 아닌 홈페이지 주소(글 상세 등)는 홈
    ['?page=notice%2F12', '/admin/pages/home/design'],
    ['', '/admin/pages/home/design'],
  ])('홈페이지 [스튜디오에서 열기] %s → %s (T-383)', (search, path) => {
    rememberLastPage('gone')
    render(
      <MemoryRouter initialEntries={[`/admin/pages/_design${search}`]}>
        <Routes>
          <Route path="/admin/pages/_design" element={<OpenStudioPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByTestId('where')).toHaveTextContent(path)
  })

  it('페이지 고르기는 목록형 · 카드형 — 위쪽 아이콘으로 바꾸고 기억한다 (T-341)', async () => {
    const user = userEvent.setup()
    const renderPicker = () =>
      render(
        <MemoryRouter initialEntries={['/admin/pages/_design']}>
          <Routes>
            <Route path="/admin/pages/_design" element={<DesignPickerPage />} />
          </Routes>
        </MemoryRouter>
      )
    const view = renderPicker()
    const listView = screen.getByRole('radio', { name: '목록형' })
    expect(listView).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('list', { name: '디자인 편집할 페이지' })).toHaveAttribute(
      'data-view',
      'list'
    )
    await user.click(screen.getByRole('radio', { name: '카드형' }))
    const list = screen.getByRole('list', { name: '디자인 편집할 페이지' })
    expect(list).toHaveAttribute('data-view', 'card')
    // 카드 하나 = 맨 위 페이지 하나 (T-344)
    expect(within(list).getAllByRole('link', { name: /디자인 편집$/ })).toHaveLength(2)
    view.unmount()
    // 다시 열어도 카드형
    renderPicker()
    expect(screen.getByRole('radio', { name: '카드형' })).toHaveAttribute('aria-checked', 'true')
  })

  it('카드형은 하위 페이지를 상위 카드 안에 넣는다 — 검색하면 맞는 하위만 (T-344)', async () => {
    localStorage.setItem('cms-admin-page-picker-view', 'card')
    const child = {
      id: 'p-ceo',
      page_key: 'about-greeting',
      parent_key: 'about',
      depth: 1,
      title: 'CEO 인사말',
      publish_status: 'published',
      is_public: true,
    }
    pagesData.pages.push(child as (typeof pagesData.pages)[number])
    try {
      const user = userEvent.setup()
      render(
        <MemoryRouter initialEntries={['/admin/pages/_design']}>
          <Routes>
            <Route path="/admin/pages/_design" element={<DesignPickerPage />} />
          </Routes>
        </MemoryRouter>
      )
      const list = screen.getByRole('list', { name: '디자인 편집할 페이지' })
      // 카드는 홈 · 회사 소개 두 개, CEO 인사말은 회사 소개 카드 안
      expect(
        within(list).getAllByRole('link', { name: /^(홈|회사 소개) 디자인 편집$/ })
      ).toHaveLength(2)
      const inner = screen.getByRole('list', { name: '회사 소개 하위 페이지' })
      // 카드 높이는 같게, 하위는 카드 안에서 스크롤
      expect(inner.closest('li')).toHaveClass('h-64')
      expect(inner).toHaveClass('overflow-y-auto')
      expect(within(inner).getByRole('link', { name: 'CEO 인사말 디자인 편집' })).toHaveAttribute(
        'href',
        '/admin/pages/about-greeting/design'
      )
      // 목록형 — 아이콘은 맨 위 페이지에만, 하위는 └
      await user.click(screen.getByRole('radio', { name: '목록형' }))
      const rows = within(screen.getByRole('list', { name: '디자인 편집할 페이지' })).getAllByRole(
        'link'
      )
      const ceo = rows.find((r) => r.textContent?.includes('CEO 인사말'))!
      expect(ceo.firstElementChild?.tagName.toLowerCase()).toBe('span')
      expect(ceo).toHaveTextContent('└')
      expect(rows[0].firstElementChild?.tagName.toLowerCase()).toBe('svg')
      await user.click(screen.getByRole('radio', { name: '카드형' }))
      await user.type(screen.getByRole('searchbox', { name: '페이지 찾기' }), 'CEO')
      expect(screen.queryByRole('link', { name: '홈 디자인 편집' })).toBeNull()
      expect(screen.getByRole('link', { name: 'CEO 인사말 디자인 편집' })).toBeInTheDocument()
    } finally {
      pagesData.pages.pop()
    }
  })

  it('[디자인 편집] · [버전 관리]는 페이지를 고르는 화면 — 아무 페이지나 열 수 있다 (T-339)', async () => {
    rememberLastPage('about')
    const user = userEvent.setup()
    const view = render(
      <MemoryRouter initialEntries={['/admin/pages/_design']}>
        <Routes>
          <Route path="/admin/pages/_design" element={<DesignPickerPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    )
    const list = screen.getByRole('list', { name: '디자인 편집할 페이지' })
    const items = within(list).getAllByRole('link')
    expect(items.map((a) => a.getAttribute('href'))).toEqual([
      '/admin/pages/home/design',
      '/admin/pages/about/design',
    ])
    // 마지막으로 연 페이지에 '최근'
    expect(within(items[1]).getByText('최근')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: '페이지 찾기' }), '회사')
    expect(within(list).getAllByRole('link')).toHaveLength(1)
    await user.click(within(list).getByRole('link', { name: /회사 소개/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/pages/about/design')
    view.unmount()

    render(
      <MemoryRouter>
        <VersionsPickerPage />
      </MemoryRouter>
    )
    expect(
      within(screen.getByRole('list', { name: '버전 관리할 페이지' })).getByRole('link', {
        name: /홈/,
      })
    ).toHaveAttribute('href', '/admin/pages/home/versions')
  })

  it('발행 이력 — 페이지를 고르면 그 페이지 이력, 마지막 페이지로 기억', async () => {
    publications.mockImplementation((id: string) =>
      id === 'p-about'
        ? [
            {
              status: 'PUBLISHED',
              version: 3,
              memo: '봄 소식',
              published_by_email: 'owner@example.com',
              created_at: '2026-12-16T01:00:00Z',
            },
          ]
        : []
    )
    render(
      <MemoryRouter>
        <PublishHistoryPage />
      </MemoryRouter>
    )
    expect(screen.getByText(/아직 발행한 적이 없어요/)).toBeInTheDocument()
    await userEvent
      .setup()
      .selectOptions(screen.getByRole('combobox', { name: '페이지 고르기' }), 'about')
    const list = screen.getByRole('region', { name: '회사 소개 발행 이력' })
    expect(within(list).getByText('버전 3 발행')).toBeInTheDocument()
    expect(within(list).getByText(/owner@example.com · 봄 소식/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '버전 관리' })).toHaveAttribute(
      'href',
      '/admin/pages/about/versions'
    )
    expect(lastPageKey()).toBe('about')
  })
})
