import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { useEditStore } from '@/lib/editStore'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import LumaTemplate from '@/templates/luma/Template'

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
})

const site: PublicSite = {
  member: { enabled: false, reservations: false, social_login: false },
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 치과',
    template_type: 'HOSPITAL',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const ABOUT_GROUP = ['about', 'doctors', 'equipment', 'visit', 'tour', 'press']

const renderPage = (pageKey: string, info: Record<string, string> = {}) =>
  render(
    <LumaTemplate
      site={site}
      tenantSlug="demo"
      pageKey={pageKey}
      sections={resolvePageSections(lumaManifest, lumaSample, [], pageKey)}
      siteInfo={{ ...resolveSiteInfo(lumaSample, site), ...info }}
      preview={false}
    />,
  )

const layouts = (pageKey: string) =>
  resolvePageSections(lumaManifest, lumaSample, [], pageKey).map(({ section }) => {
    const layout = section.settings.find((s) => s.field_key === 'layout')?.field_value
    return layout ? `${section.section_type}:${layout}` : section.section_type
  })

describe('luma 병원 소개 묶음 — 페이지 정의 (T-318b)', () => {
  it('병원 소개는 상단 메뉴, 나머지 5쪽은 그 아래 하위 메뉴', () => {
    const pages = lumaManifest.pages.filter((p) => ABOUT_GROUP.includes(p.key))
    expect(pages.map((p) => p.key)).toEqual(ABOUT_GROUP)
    expect(pages[0]).toMatchObject({ menu: 'gnb', tab_title: '병원 소개 · 진료철학' })
    for (const p of pages.slice(1)) expect(p).toMatchObject({ menu: 'sub', parent: 'about' })
  })

  it('쪽마다 샘플 섹션이 정의 순서대로, 끝은 예약 안내 띠', () => {
    expect(layouts('about')).toEqual([
      'CONTENT_BLOCK:sub-story',
      'CONTENT_BLOCK:sub-values',
      'CONTENT_BLOCK:sub-process',
      'CONTENT_BLOCK:sub-cta',
    ])
    expect(layouts('doctors')).toEqual(['SUB_HERO', 'CONTENT_BLOCK:doctor-profiles', 'CONTENT_BLOCK:sub-cta'])
    expect(layouts('equipment')).toEqual(['SUB_HERO', 'CONTENT_BLOCK:equipment', 'CONTENT_BLOCK:sub-cta'])
    expect(layouts('visit')).toEqual(['SUB_HERO', 'CONTENT_BLOCK:visit-info', 'CONTENT_BLOCK:visit-map', 'CONTENT_BLOCK:sub-cta'])
    expect(layouts('tour')).toEqual(['SUB_HERO', 'CONTENT_BLOCK:tour-gallery', 'CONTENT_BLOCK:sub-cta'])
    expect(layouts('press')).toEqual(['SUB_HERO', 'CONTENT_BLOCK:detail-list', 'CONTENT_BLOCK:sub-cta'])
  })
})

describe('luma 서브 페이지 화면 (T-318b)', () => {
  it('위치 메뉴 — 상위 메뉴 · 하위 페이지, 지금 페이지 표시, 눌러 펼치고 Esc 로 닫는다', () => {
    renderPage('doctors')
    const nav = screen.getByRole('navigation', { name: '현재 페이지 경로' })
    expect(within(nav).getByRole('link', { name: '홈으로' })).toHaveAttribute('href', '/demo')
    const top = within(nav).getByRole('button', { name: '상위 메뉴: 병원 소개' })
    const sub = within(nav).getByRole('button', { name: '서브페이지: 의료진 소개' })
    expect(sub).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(sub)
    expect(sub).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(sub.getAttribute('aria-controls')!) as HTMLElement
    const links = within(panel).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['병원 소개 · 진료철학', '의료진 소개', '디지털 장비', '진료시간·오시는 길', '치과 둘러보기', '언론 보도'])
    expect(within(panel).getByRole('link', { name: '의료진 소개' })).toHaveAttribute('aria-current', 'page')
    // 하나를 열면 다른 하나는 닫힌다
    fireEvent.click(top)
    expect(top).toHaveAttribute('aria-expanded', 'true')
    expect(sub).toHaveAttribute('aria-expanded', 'false')
    fireEvent.keyDown(top, { key: 'Escape' })
    expect(top).toHaveAttribute('aria-expanded', 'false')
  })

  it('메인에는 위치 메뉴가 없고, 서브 페이지는 감싸개 클래스로 서브 스타일을 쓴다', () => {
    const home = renderPage('home')
    expect(screen.queryByRole('navigation', { name: '현재 페이지 경로' })).not.toBeInTheDocument()
    expect(home.container.querySelector('.luma-sub-page')).toBeNull()
    home.unmount()
    const { container } = renderPage('about')
    expect(container.querySelector('.luma-sub-page')).not.toBeNull()
  })

  it('병원 소개 — 진료철학 · 기준 카드 · 방문 단계, 단계 링크는 진료시간 페이지로', () => {
    const { container } = renderPage('about')
    expect(screen.getByRole('heading', { name: /치아를 넘어/ })).toHaveTextContent('일상을 생각합니다.')
    expect(screen.getByRole('heading', { name: '우리가 지켜가는 진료의 기준' })).toBeInTheDocument()
    expect(screen.getByText('충분히 설명하겠습니다')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').filter((li) => li.closest('.luma-sub-process'))).toHaveLength(4)
    expect(container.querySelector('#journey .luma-sub-text-link')).toHaveAttribute('href', '/demo/visit')
    // 예약 안내 띠 → 온라인 예약 페이지 (T-318d)
    expect(screen.getByRole('link', { name: /진료 예약·상담/ })).toHaveAttribute('href', '/demo/reservation')
  })

  it('의료진 — 프로필마다 약력 목록 · 진료 분야 꼬리표', () => {
    const { container } = renderPage('doctors')
    const profiles = container.querySelectorAll('.luma-doctor-profile')
    expect(profiles).toHaveLength(3)
    expect(within(profiles[0] as HTMLElement).getByRole('heading', { level: 2 })).toHaveTextContent('김서윤 원장')
    expect(profiles[0].querySelectorAll('.luma-doctor-profile__career li')).toHaveLength(4)
    expect([...profiles[0].querySelectorAll('.luma-doctor-profile__fields span')].map((s) => s.textContent)).toEqual(['임플란트 상담', '보철치료', '구강 검진'])
  })

  it('편집 모드면 약력 · 진료 분야를 글 한 칸으로 고친다', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const sections = resolvePageSections(lumaManifest, lumaSample, [], 'doctors').map((r) => ({ ...r, editable: true }))
    const { container } = render(
      <LumaTemplate site={site} tenantSlug="demo" pageKey="doctors" sections={sections} siteInfo={resolveSiteInfo(lumaSample, site)} preview={false} />,
    )
    expect(container.querySelectorAll('.luma-doctor-profile__career li')).toHaveLength(0)
    expect(container.querySelectorAll('.luma-doctor-profile__fields span')).toHaveLength(0)
  })

  it('디지털 장비 — 분류 탭은 group 값으로, 탭을 누르거나 좌우 키로 바꾼다', () => {
    renderPage('equipment')
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['진단·검사 장비 03', '진료·관리 장비 03'])
    const panel = (tab: HTMLElement) => document.getElementById(tab.getAttribute('aria-controls')!) as HTMLElement
    expect(panel(tabs[0])).toBeVisible()
    expect(panel(tabs[1])).not.toBeVisible()
    fireEvent.click(tabs[1])
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    expect(within(panel(tabs[1])).getByRole('heading', { name: '고압증기 멸균기' })).toBeVisible()
    fireEvent.keyDown(tabs[1], { key: 'ArrowRight' })
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[0]).toHaveFocus()
  })

  it('진료시간 · 오시는 길 — 사업체 운영 시간 · 주소가 샘플보다 먼저', () => {
    const { container, unmount } = renderPage('visit')
    expect(container.querySelector('.luma-sub-hours')).toHaveTextContent('월·목요일야간진료09:30 – 20:30')
    expect(screen.getByText('서울특별시 강남구 테헤란로 123, 5층')).toBeInTheDocument()
    expect(container.querySelector('iframe.luma-visit-map__frame')).not.toBeNull()
    unmount()
    const real = renderPage('visit', {
      address: '서울 마포구 테스트로 1',
      hours_rows: JSON.stringify([{ days: '월~금', time: '10:00 ~ 19:00' }]),
    })
    expect(real.container.querySelector('.luma-sub-hours')).toHaveTextContent('월~금10:00 ~ 19:00')
    expect(screen.queryByText('월·목요일')).not.toBeInTheDocument()
    const card = real.container.querySelector('.luma-sub-visit-card') as HTMLElement
    expect(within(card).getByText('서울 마포구 테스트로 1')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: /네이버 지도/ }).getAttribute('href')).toContain(encodeURIComponent('서울 마포구 테스트로 1'))
  })

  it('치과 둘러보기 — 원본 4장만 읽히고(복사본은 숨김), 작은 사진을 누르면 그 사진', () => {
    const { container } = renderPage('tour')
    expect(screen.getAllByRole('group')).toHaveLength(4)
    expect(container.querySelectorAll('.luma-space__slide[aria-hidden="true"]')).toHaveLength(8)
    expect(container.querySelector('.luma-space__status p')).toHaveTextContent('01 / 04')
    fireEvent.click(screen.getByRole('button', { name: '일상의 건강을 살피는 곳 사진 보기' }))
    expect(screen.getByRole('button', { name: '일상의 건강을 살피는 곳 사진 보기' })).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('.luma-space__status p')).toHaveTextContent('03 / 04')
  })

  it('언론 보도 — 번호 붙은 안내 목록', () => {
    const { container } = renderPage('press')
    expect([...container.querySelectorAll('.luma-sub-detail-list__num')].map((n) => n.textContent)).toEqual(['01', '02', '03'])
    expect(screen.getByRole('heading', { name: '보도자료 안내' })).toBeInTheDocument()
  })

  it('서브 페이지의 오시는 길 바로가기는 진료시간 · 오시는 길 페이지로', () => {
    renderPage('press')
    const quick = screen.getByRole('complementary', { name: '빠른 메뉴 및 상단 이동' })
    expect(within(quick).getByRole('link', { name: '오시는길' })).toHaveAttribute('href', '/demo/visit')
  })

  it('헤더 큰 하위 메뉴에 병원 소개 6쪽', () => {
    renderPage('about')
    const item = screen.getAllByRole('link', { name: '병원 소개' })[0].closest('li') as HTMLElement
    expect(within(item).getAllByRole('link').map((l) => l.textContent)).toContain('언론 보도')
  })
})
