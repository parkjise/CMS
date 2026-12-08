import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { hospitalAManifest } from '@/templates/hospital-a/manifest'
import { hospitalASample } from '@/templates/hospital-a/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'

vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
  },
}))
vi.mock('swiper/modules', () => ({
  A11y: {}, Autoplay: {}, Keyboard: {}, Navigation: {}, Pagination: {}, Thumbs: {},
}))
vi.mock('gsap', () => ({
  gsap: { fromTo: vi.fn(), registerPlugin: vi.fn(), context: () => ({ revert: vi.fn() }) },
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))
vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn() }))
// 게시판 본문은 서버 컴포넌트(async) — 하위 탭만 본다 (T-216)
vi.mock('@/templates/hospital-a/components/board/CustomBoard', () => ({ CustomBoard: () => null }))

import HospitalATemplate from '@/templates/hospital-a/Template'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    cb(0)
    return 0
  }
})

const site: PublicSite = {
  tenant: { id: 't', slug: 'demo', name: '데모', template_type: 'HOSPITAL', plan_type: 'BASIC', custom_domain: null },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}


// 코드형 템플릿 디자인 적용 (T-274, G-2) — 섹션 맨 바깥 표시 · 본문 맨 앞 스타일시트

const sectionsOf = (pageKey: string) => resolvePageSections(hospitalAManifest, hospitalASample, [], pageKey)

const drawWith = (pageKey: string, style: Record<string, unknown>) => {
  // 스타일시트는 실제 섹션(uuid)만 — 첫 섹션을 실제 섹션처럼
  const sections = sectionsOf(pageKey).map((s, i) =>
    i === 0 ? { ...s, section: { ...s.section, id: '11111111-2222-3333-4444-555555555555', style } } : s,
  )
  return {
    sections,
    ...render(
      <HospitalATemplate
        site={site}
        tenantSlug="demo"
        pageKey={pageKey}
        sections={sections}
        siteInfo={resolveSiteInfo(hospitalASample, site)}
        preview={false}
      />,
    ),
  }
}

describe('hospital-a 디자인 적용 (T-274)', () => {
  it('모든 페이지의 모든 섹션이 맨 바깥 요소에 표시를 단다', () => {
    // 상담 게시판은 비동기 서버 컴포넌트라 jsdom 에서 페이지가 그려지지 않는다 — 감싸개는 다른 게시판(공지)으로 확인
    for (const page of hospitalAManifest.pages.filter((p) => p.key !== 'consult')) {
      const { container, unmount } = drawWith(page.key, {})
      const roots = new Set(
        Array.from(container.querySelectorAll('[data-section-root]')).map((el) => el.getAttribute('data-section-root')),
      )
      for (const { section } of sectionsOf(page.key).slice(1)) {
        expect(roots, `${page.key} ${section.section_type}`).toContain(section.id)
      }
      unmount()
    }
  })

  it('디자인이 있는 섹션만 본문 맨 앞에 스타일시트 — 섹션 사이에 끼우지 않는다', () => {
    const { container, sections } = drawWith('home', { pc: { paddingTop: 12 }, mobile: { hidden: true } })
    const main = container.querySelector('main')!
    const tags = main.querySelectorAll('style[data-section-style]')
    expect(tags).toHaveLength(1)
    expect(main.firstElementChild).toBe(tags[0])
    const id = sections[0].section.id
    expect(tags[0].textContent).toContain(
      `:is([data-section-root="${id}"]:not([data-section-contents]),[data-section-root="${id}"][data-section-contents] > *){padding-top:12px !important}`,
    )
    expect(tags[0].textContent).toContain(`[data-section-root="${id}"]{display:none !important}`)
    expect(tags[0].textContent).toContain('@media (max-width: 767px)')
  })

  it('목록 · 카드 · 사진 표시가 템플릿 요소에 있다', () => {
    const { container } = drawWith('about', {})
    expect(container.querySelector('[data-style-grid]')).not.toBeNull()
    expect(container.querySelector('[data-style-card]')).not.toBeNull()
    expect(container.querySelector('[data-style-media]')).not.toBeNull()
  })
})
