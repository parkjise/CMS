import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderWithQuery } from './renderWithQuery'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'
import { CollapsedSidebar } from '@/components/layout/CollapsedSidebar'
import { breadcrumbsFor, isTopActive, topLinkOf } from '@/components/layout/navigation'
import { useFeatureStore } from '@/stores/featureStore'
import type { ActiveFeature } from '@/stores/featureStore'

// 관리자 메뉴 정리 (T-383, 스튜디오 기획 6장 · 2026-12-26 사용자 결정)

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get } }))

const meta = (key: string, over: Partial<ActiveFeature> = {}): ActiveFeature => ({
  key,
  name: key,
  menu_path: null,
  menu_icon: null,
  menu_label: null,
  menu_position: 99,
  is_beta: false,
  release_note: null,
  released_at: null,
  ...over,
})

const renderSidebar = (path: string) =>
  renderWithQuery(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>
  )

beforeEach(() => {
  get.mockResolvedValue({ data: { data: [] } })
  useFeatureStore.getState().reset()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
afterEach(() => useFeatureStore.getState().reset())

describe('콘텐츠 › 고급 (T-383)', () => {
  const ADVANCED = [
    '콘텐츠 유형',
    '공통 블록',
    '콘텐츠 성과',
    'AI 콘텐츠 센터',
    '발행 · 승인',
    '다국어 콘텐츠',
  ]

  it('자주 쓰는 3개만 보이고, 나머지는 [고급]을 눌러야 보인다', async () => {
    renderSidebar('/admin/contents')
    for (const label of ['콘텐츠 목록', '콘텐츠 작성', '카테고리 · 태그'])
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    const advanced = screen.getByRole('button', { name: '고급' })
    expect(advanced).toHaveAttribute('aria-expanded', 'false')
    for (const label of ADVANCED)
      expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument()

    await userEvent.click(advanced)
    expect(advanced).toHaveAttribute('aria-expanded', 'true')
    const list = document.getElementById(advanced.getAttribute('aria-controls')!)!
    expect(
      within(list)
        .getAllByRole('link')
        .map((a) => a.textContent)
    ).toEqual(ADVANCED)
  })

  it('고급 메뉴 화면이면 펼친 채 그 메뉴를 켠다', () => {
    renderSidebar('/admin/contents/blocks')
    expect(screen.getByRole('button', { name: '고급' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: '공통 블록' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '콘텐츠 목록' })).not.toHaveAttribute('aria-current')
  })

  it('다국어 스위치가 꺼지면 고급에서도 빠진다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: true }, features: [] })
    renderSidebar('/admin/contents')
    await userEvent.click(screen.getByRole('button', { name: '고급' }))
    expect(screen.queryByRole('link', { name: '다국어 콘텐츠' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '공통 블록' })).toBeInTheDocument()
  })
})

describe('분석 묶음 · SNS 설정 위치 (T-383)', () => {
  it('분석 안에 방문자 분석 · 월간 리포트, 사이트 설정 안에 SNS 설정', async () => {
    renderSidebar('/admin/dashboard')
    await userEvent.click(screen.getByRole('button', { name: '분석' }))
    expect(screen.getByRole('link', { name: '방문자 분석' })).toHaveAttribute(
      'href',
      '/admin/analytics'
    )
    expect(screen.getByRole('link', { name: '월간 리포트' })).toHaveAttribute(
      'href',
      '/admin/reports'
    )
    await userEvent.click(screen.getByRole('button', { name: '사이트 설정' }))
    expect(screen.getByRole('link', { name: 'SNS 설정' })).toHaveAttribute('href', '/admin/sns')
  })

  it('SNS 설정 화면이면 사이트 설정이 펼쳐진다', () => {
    renderSidebar('/admin/sns')
    expect(screen.getByRole('button', { name: '사이트 설정' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    expect(screen.getByRole('link', { name: 'SNS 설정' })).toHaveAttribute('aria-current', 'page')
  })

  it('접힌 묶음에도 하위 메뉴 뱃지 — 월간 리포트 BETA', () => {
    useFeatureStore.setState({
      loaded: true,
      flags: { AI_MONTHLY_REPORT: true, NAVER_ANALYTICS: true },
      features: [meta('AI_MONTHLY_REPORT', { is_beta: true })],
    })
    renderSidebar('/admin/dashboard')
    expect(
      within(screen.getByRole('button', { name: /분석/ })).getByText('BETA')
    ).toBeInTheDocument()
  })

  it('접힌 사이드바 [분석] 아이콘은 보이는 첫 하위 메뉴로 연다', () => {
    useFeatureStore.setState({ loaded: true, flags: { NAVER_ANALYTICS: true }, features: [] })
    render(
      <MemoryRouter>
        <CollapsedSidebar />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: '분석' })).toHaveAttribute('href', '/admin/analytics')
    expect(topLinkOf({ to: '/admin/x' })).toBe('/admin/x')
  })
})

describe('화면 위 경로 · 켜짐 (T-383)', () => {
  it.each([
    ['/admin/sns', ['사이트 설정', 'SNS 설정']],
    ['/admin/analytics', ['분석', '방문자 분석']],
    ['/admin/reports', ['분석', '월간 리포트']],
    ['/admin/contents/blocks', ['콘텐츠']],
    ['/admin/site/menu', ['사이트 설정']],
  ])('%s → %j', (path, labels) => {
    expect(breadcrumbsFor(path).map(({ label }) => label)).toEqual(labels)
  })

  it('[디자인 편집]은 페이지 · 스튜디오 화면 전부에서 켜진다', () => {
    for (const path of ['/admin/pages', '/admin/pages/about/design', '/admin/pages/_history'])
      expect(isTopActive(path, '/admin/pages/_design')).toBe(true)
    expect(isTopActive('/admin/pagesx', '/admin/pages/_design')).toBe(false)
    expect(isTopActive('/admin/boards/b1', '/admin/boards')).toBe(true)
  })
})

describe('메뉴 검색 (T-383)', () => {
  const renderHeader = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(['billing', 'subscription'], null)
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <Header onToggleMenu={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  it('메뉴에서 빠진 페이지 목록 · 메뉴 관리도 찾을 수 있고, 묶음 이름은 결과에 없다', async () => {
    renderHeader()
    await userEvent.click(screen.getByRole('button', { name: '메뉴 검색' }))
    const dialog = screen.getByRole('dialog', { name: '메뉴 검색' })
    expect(within(dialog).getByRole('link', { name: '페이지 목록' })).toHaveAttribute(
      'href',
      '/admin/pages'
    )
    expect(within(dialog).getByRole('link', { name: '메뉴 관리' })).toHaveAttribute(
      'href',
      '/admin/site/menu'
    )
    expect(within(dialog).queryByRole('link', { name: '분석' })).not.toBeInTheDocument()
  })

  it('꺼진 기능의 하위 메뉴는 검색에도 안 보인다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { AI_MONTHLY_REPORT: true }, features: [] })
    renderHeader()
    await userEvent.click(screen.getByRole('button', { name: '메뉴 검색' }))
    const dialog = screen.getByRole('dialog', { name: '메뉴 검색' })
    expect(within(dialog).queryByRole('link', { name: '방문자 분석' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: '월간 리포트' })).toBeInTheDocument()
    // 섹션 편집이 꺼지면 페이지 목록도
    expect(within(dialog).queryByRole('link', { name: '페이지 목록' })).not.toBeInTheDocument()
  })
})
