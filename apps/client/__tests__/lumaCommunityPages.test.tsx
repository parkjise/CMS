import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { publicApi } from '@/lib/api'
import { useEditStore } from '@/lib/editStore'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import LumaTemplate from '@/templates/luma/Template'

vi.mock('@/lib/api', () => ({ publicApi: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn(async () => null) }))

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

afterEach(() => {
  useEditStore.setState({ isEditMode: false, isPreview: false })
  vi.mocked(publicApi.post).mockReset()
})

const site: PublicSite = {
  member: { enabled: false, reservations: false, social_login: false },
  tenant: { id: 't-1', slug: 'demo', name: '데모 치과', template_type: 'HOSPITAL', plan_type: 'BASIC', custom_domain: null },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const renderPage = (pageKey: string, detailId?: string, editable = false) =>
  render(
    <LumaTemplate
      site={site}
      tenantSlug="demo"
      pageKey={pageKey}
      detailId={detailId}
      sections={resolvePageSections(lumaManifest, lumaSample, [], pageKey).map((r) => (editable ? { ...r, editable: true } : r))}
      siteInfo={resolveSiteInfo(lumaSample, site)}
      preview={false}
    />,
  )

const page = (key: string) => lumaManifest.pages.find((p) => p.key === key)

describe('luma 치료사례 · 커뮤니티 — 페이지 정의 (T-318d)', () => {
  it('치료사례 · 커뮤니티는 상단 메뉴, 공지 아래 FAQ · 미디어룸 · 온라인 예약, 후기 · 인터뷰 · 칼럼 · 비용은 메뉴 밖', () => {
    expect(page('cases')?.menu).toBe('gnb')
    expect(page('notice')).toMatchObject({ menu: 'gnb', tab_title: '공지사항' })
    expect(lumaManifest.pages.filter((p) => p.parent === 'notice').map((p) => p.key)).toEqual(['faq', 'media', 'reservation'])
    for (const key of ['review', 'interview', 'articles', 'fees']) expect(page(key)?.menu).toBe('none')
  })

  it('글 화면 주소를 받는 페이지는 카드 게시판 3곳뿐', () => {
    expect(lumaManifest.pages.filter((p) => p.detail).map((p) => p.key)).toEqual(['cases', 'media', 'review'])
  })
})

describe('luma 카드 게시판 (T-318d)', () => {
  it('치료사례 — 분류 버튼은 글의 분류, 한 쪽 6개 · 쪽 번호, 카드는 글 주소로', () => {
    const { container } = renderPage('cases')
    const filters = within(screen.getByRole('group', { name: '진료별 사례 분류' })).getAllByRole('button')
    expect(filters.map((b) => b.textContent)).toEqual(['전체', '임플란트', '심미치료', '교정치료', '일반진료'])
    expect(container.querySelectorAll('.luma-reviews__item')).toHaveLength(6)
    expect(container.querySelector('.luma-reviews__card')).toHaveAttribute('href', '/demo/cases/1')
    fireEvent.click(screen.getByRole('button', { name: '2페이지' }))
    expect(container.querySelectorAll('.luma-reviews__item')).toHaveLength(2)
  })

  it('분류 · 검색으로 좁히고, 없으면 안내', () => {
    const { container } = renderPage('cases')
    fireEvent.click(screen.getByRole('button', { name: '교정치료' }))
    expect(container.querySelectorAll('.luma-reviews__item')).toHaveLength(2)
    expect(screen.getByText('2', { selector: 'strong' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    fireEvent.change(screen.getByRole('searchbox', { name: '치료사례 검색' }), { target: { value: '정기검진' } })
    expect(container.querySelectorAll('.luma-reviews__item')).toHaveLength(1)
    fireEvent.change(screen.getByRole('searchbox', { name: '치료사례 검색' }), { target: { value: '없는 말' } })
    expect(screen.getByText(/검색 결과가 없습니다/)).toBeInTheDocument()
  })

  it('글 화면 — 상단 소개 없이 제목 · 날짜 · 본문, 목록으로 돌아가기', () => {
    const { container } = renderPage('cases', '3')
    expect(container.querySelector('.luma-sub-page-intro')).toBeNull()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('교정 전, 생활 속 궁금한 점을 정리했어요')
    expect(container.querySelector('.luma-post time')).toHaveTextContent('2026. 11. 08')
    expect(container.querySelectorAll('.luma-post__content > p:not(.luma-community-note)')).toHaveLength(2)
    expect(screen.getByRole('link', { name: /치료사례 목록으로/ })).toHaveAttribute('href', '/demo/cases')
  })

  it('없는 글 번호면 찾을 수 없다고', () => {
    renderPage('media', '99')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('게시물을 찾을 수 없습니다.')
  })

  it('미디어룸 — 채널 배지 · 한 쪽 9개라 쪽 번호 없음', () => {
    const { container } = renderPage('media')
    expect(container.querySelectorAll('.luma-media-room__item')).toHaveLength(9)
    expect(container.querySelector('.luma-media-room__badge')).toHaveTextContent('유튜브')
    expect(screen.queryByRole('navigation', { name: '페이지 이동' })).toBeNull()
  })

  it('편집 모드면 모든 카드를 한 번에', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const { container } = renderPage('cases', undefined, true)
    expect(container.querySelectorAll('.luma-reviews__item')).toHaveLength(8)
  })
})

describe('luma FAQ · 온라인 예약 · 안내 페이지 (T-318d)', () => {
  it('FAQ — 분류 · 검색으로 질문을 좁힌다', () => {
    const { container } = renderPage('faq')
    const visible = () => [...container.querySelectorAll<HTMLDetailsElement>('.luma-sub-faq-results details')].filter((d) => !d.hidden)
    expect(visible()).toHaveLength(28)
    fireEvent.click(screen.getByRole('button', { name: '커뮤니티' }))
    expect(visible().length).toBeGreaterThan(0)
    expect(visible().length).toBeLessThan(28)
    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '공휴일' } })
    expect(visible().map((d) => d.querySelector('summary')?.textContent)).toContain('Q.공휴일에도 진료하나요?')
  })

  it('온라인 예약 — 예약 문의로 접수 (진료 항목 · 희망일)', async () => {
    vi.mocked(publicApi.post).mockResolvedValue({ data: { success: true } })
    const { container } = renderPage('reservation')
    const form = screen.getByRole('form', { name: '온라인 예약 신청' })
    fireEvent.change(within(form).getByRole('textbox', { name: /이름/ }), { target: { value: '홍길동' } })
    fireEvent.change(within(form).getByRole('textbox', { name: /연락처/ }), { target: { value: '010-1234-5678' } })
    fireEvent.change(within(form).getByRole('combobox'), { target: { value: '임플란트' } })
    fireEvent.change(container.querySelector('input[name="date"]') as HTMLInputElement, { target: { value: '2026-12-20' } })
    fireEvent.click(within(form).getByRole('checkbox'))
    fireEvent.submit(form)
    await waitFor(() => expect(publicApi.post).toHaveBeenCalled())
    const [url, body, config] = vi.mocked(publicApi.post).mock.calls[0]
    expect(url).toBe('/inquiries')
    expect(body).toMatchObject({ inquiry_type: 'RESERVATION', name: '홍길동', reserved_date: '2026-12-20', privacy_agree: true })
    expect(config).toMatchObject({ params: { tenant_slug: 'demo' } })
    expect(await screen.findByText(/예약 신청이 접수되었습니다/)).toBeInTheDocument()
  })

  it('온라인 예약 — 동의하지 않으면 보내지 않는다', () => {
    renderPage('reservation')
    const form = screen.getByRole('form', { name: '온라인 예약 신청' })
    fireEvent.submit(form)
    expect(publicApi.post).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent(/필수 항목|동의/)
  })

  it('비용 안내 — 번호 붙은 안내 3개', () => {
    const { container } = renderPage('fees')
    expect(container.querySelectorAll('.luma-sub-detail-list article')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: '비급여 진료비 안내' })).toBeInTheDocument()
  })
})
