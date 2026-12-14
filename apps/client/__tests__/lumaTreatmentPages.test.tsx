import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { PublicPage, PublicSite } from '@/lib/publicSite.types'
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
  tenant: { id: 't-1', slug: 'demo', name: '데모 치과', template_type: 'HOSPITAL', plan_type: 'BASIC', custom_domain: null },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const GROUPS: Record<string, string[]> = {
  cosmetic: ['veneer', 'same-day-veneer', 'gum-contouring', 'whitening'],
  implant: ['immediate-implant', 'implant-tech'],
  ortho: ['braces', 'partial-ortho', 'aligners'],
  general: ['scaling', 'prosthetic', 'caries', 'root-canal', 'sedation', 'wisdom-tooth'],
}

const renderPage = (pageKey: string, over: Partial<PublicSite> = {}, editable = false) =>
  render(
    <LumaTemplate
      site={{ ...site, ...over }}
      tenantSlug="demo"
      pageKey={pageKey}
      sections={resolvePageSections(lumaManifest, lumaSample, [], pageKey).map((r) => (editable ? { ...r, editable: true } : r))}
      siteInfo={resolveSiteInfo(lumaSample, site)}
      preview={false}
    />,
  )

describe('luma 진료 19쪽 — 페이지 정의 (T-318c)', () => {
  it('진료 묶음 4개는 상단 메뉴, 하위 진료는 그 아래 — 상단 메뉴 순서는 목업과 같다', () => {
    const gnb = lumaManifest.pages.filter((p) => p.menu === 'gnb').map((p) => p.key)
    expect(gnb).toEqual(['about', 'cosmetic', 'implant', 'ortho', 'general', 'cases', 'notice'])
    for (const [hub, subs] of Object.entries(GROUPS)) {
      expect(lumaManifest.pages.filter((p) => p.parent === hub).map((p) => p.key)).toEqual(subs)
    }
    expect(Object.values(GROUPS).flat().length + Object.keys(GROUPS).length).toBe(19)
  })
})

describe('luma 진료 페이지 화면 (T-318c)', () => {
  it('안내 — 사진 · 개념도 · 확인할 점, 상담 링크는 온라인 예약 페이지로', () => {
    const { container } = renderPage('implant')
    expect(screen.getByRole('heading', { level: 2, name: /다시 씹는 일상까지/ })).toHaveTextContent('함께 생각하는 임플란트.')
    expect(container.querySelector('.luma-treatment__diagram img')?.getAttribute('src')).toContain('/templates/luma/1.0.0/treatment/implant.svg')
    expect([...container.querySelectorAll('.luma-treatment__explain article > span')].map((s) => s.textContent)).toEqual(['01', '02', '03', '04'])
    expect(within(container.querySelector('.luma-treatment__feature') as HTMLElement).getByRole('link')).toHaveAttribute('href', '/demo/reservation')
  })

  it('하위 진료 바로가기 — 페이지 키를 주소로, 숨긴 페이지 카드는 빠진다', () => {
    const { container, unmount } = renderPage('implant')
    const grid = container.querySelector('.luma-treatment__option-grid') as HTMLElement
    expect(within(grid).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/demo/immediate-implant', '/demo/implant-tech'])
    unmount()
    const hiddenPage: PublicPage = {
      page_key: 'implant-tech',
      title: '특수 표면·보조 기술 안내',
      origin: 'TEMPLATE',
      parent_key: 'implant',
      show_in_menu: true,
      is_public: false,
      seo_title: null,
      seo_description: null,
      og_image_url: null,
      noindex: false,
    }
    const hidden = renderPage('implant', { pages: [hiddenPage] })
    const grid2 = hidden.container.querySelector('.luma-treatment__option-grid') as HTMLElement
    expect(within(grid2).getAllByRole('link')).toHaveLength(1)
  })

  it('진료 과정 — STEP 번호 · 주의 사항 목록 · 안내 글', () => {
    const { container } = renderPage('veneer')
    expect([...container.querySelectorAll('.luma-treatment__process ol li > span')].map((s) => s.textContent)).toEqual(['STEP 01', 'STEP 02', 'STEP 03', 'STEP 04'])
    expect(container.querySelectorAll('.luma-treatment__care li')).toHaveLength(3)
    expect(container.querySelector('.luma-treatment__options')).toBeNull()
  })

  it('편집 모드면 주의 사항을 글 한 칸으로 고친다', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const { container } = renderPage('veneer', {}, true)
    expect(container.querySelectorAll('.luma-treatment__care li')).toHaveLength(0)
  })

  it('위치 메뉴 — 하위 진료 페이지에서 그 묶음의 페이지들', () => {
    renderPage('root-canal')
    const nav = screen.getByRole('navigation', { name: '현재 페이지 경로' })
    expect(within(nav).getByRole('button', { name: '상위 메뉴: 일반진료' })).toBeInTheDocument()
    expect(within(nav).getByRole('button', { name: '서브페이지: 신경치료' })).toBeInTheDocument()
  })

  it('메인 진료과목 카드는 진료 페이지로', () => {
    const { container } = renderPage('home')
    expect([...container.querySelectorAll('.luma-treat__card')].map((a) => a.getAttribute('href'))).toEqual([
      '/demo/implant',
      '/demo/ortho',
      '/demo/general',
      '/demo/cosmetic',
    ])
  })
})
