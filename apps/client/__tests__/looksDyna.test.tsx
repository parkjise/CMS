import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { dynaLooks } from '@/templates/dyna/looks'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { blockLook, lookKind } from '@/templates/shared/looks'

vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
  },
}))
vi.mock('swiper/modules', () => ({ EffectCreative: {}, EffectFade: {}, A11y: {},
  Autoplay: {},
  Keyboard: {},
  Navigation: {},
  Pagination: {},
  Thumbs: {},
}))
vi.mock('gsap', () => ({
  gsap: { fromTo: vi.fn(), registerPlugin: vi.fn(), context: () => ({ revert: vi.fn() }) },
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))
vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn() }))
vi.mock('@/templates/shared/board/CustomBoard', () => ({ CustomBoard: () => null }))

import DynaTemplate from '@/templates/dyna/Template'

/** T-387b 블록 · 헤더 · 푸터 모양 고르기 — 다이나 (스튜디오 기획 13장) */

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
  tenant: {
    id: 't',
    slug: 'demo',
    name: '데모',
    template_type: 'CORPORATE',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const base = resolvePageSections(dynaManifest, dynaSample, [], 'home')

const kindOf = (section: PublicSection) =>
  lookKind(
    section.section_type,
    section.settings.find((s) => s.field_key === 'layout')?.field_value
  )

const homeWith = (looks: Record<string, string>) =>
  base.map((item) => {
    const look = looks[kindOf(item.section)]
    return look ? { ...item, section: { ...item.section, style: { look } } } : item
  })

const renderHome = (sections = base, chrome?: { header?: string; footer?: string }) => {
  const s: PublicSite = chrome
    ? ({
        ...site,
        site_settings: { floating_layout: { grouped: true, items: {}, chrome } },
      } as PublicSite)
    : site
  return render(
    <DynaTemplate
      site={s}
      tenantSlug="demo"
      pageKey="home"
      sections={sections}
      siteInfo={{ ...resolveSiteInfo(dynaSample, s), phone: '02-123-4567' }}
      preview={false}
    />
  )
}

describe('다이나 모양 목록 (T-387b)', () => {
  it('서버 모양 파일(TPL_DYNA.looks.json)과 같다', () => {
    const file = join(__dirname, '../../backend/app/data/templates/TPL_DYNA.looks.json')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(dynaLooks)
  })

  it('블록마다 3개, 헤더 3개 · 푸터 2개 — 기본 모양이 목록 안에 있다', () => {
    for (const group of Object.values(dynaLooks.blocks)) {
      expect(group.looks).toHaveLength(3)
      expect(group.looks.map((l) => l.key)).toContain(group.default)
    }
    expect(dynaLooks.header?.looks).toHaveLength(3)
    expect(dynaLooks.footer?.looks).toHaveLength(2)
  })

  it('모양 종류는 메인 블록에 실제로 있는 종류다', () => {
    const kinds = new Set(base.map(({ section }) => kindOf(section)))
    for (const kind of Object.keys(dynaLooks.blocks)) expect(kinds).toContain(kind)
  })

  it('저장된 모양이 없거나 모르는 이름이면 기본 모양', () => {
    const stats = base.find(({ section }) => section.section_type === 'STATS')!.section
    expect(blockLook(dynaLooks, stats)).toBe('bento')
    expect(blockLook(dynaLooks, { ...stats, style: { look: 'zigzag' } })).toBe('bento')
    expect(blockLook(dynaLooks, { ...stats, style: { look: 'photo' } })).toBe('photo')
  })
})

describe('다이나 홈페이지에 모양 그리기', () => {
  it('기본 모양은 수식 클래스 없이 지금 그대로 — 소개는 돌아가는 사진, 카드는 슬라이드 쪽 번호', () => {
    const { container } = renderHome()
    expect(container.querySelector('[class*="--look-"]')).toBeNull()
    expect(container.querySelector('.brand-intro__gallery')).not.toBeNull()
    expect(container.querySelector('.brand-intro__photos')).toBeNull()
    expect(container.querySelector('.service-cards__pagination')).not.toBeNull()
    expect(container.querySelector('.service-cards__list')?.hasAttribute('data-style-grid')).toBe(
      false
    )
  })

  it('서비스 카드 2칸 큰 사진 · 작은 사진 목록 — 슬라이드 없이 격자, 칸 수 표식', () => {
    for (const look of ['big', 'list']) {
      const { container, unmount } = renderHome(homeWith({ SERVICES: look }))
      expect(container.querySelector(`.service-cards--look-${look}`)).not.toBeNull()
      expect(container.querySelector('.service-cards__pagination')).toBeNull()
      expect(container.querySelector('.service-cards__list')?.hasAttribute('data-style-grid')).toBe(
        true
      )
      unmount()
    }
  })

  it('숫자 사진 바탕 — 사진이 없으면 이미지 없음, 목업 배치(bento)는 풀린다', () => {
    const { container } = renderHome(homeWith({ STATS: 'photo' }))
    const sect = container.querySelector('.data-sect--look-photo')!
    expect(sect.querySelector('.data-sect__bg [aria-label="이미지 없음"]')).not.toBeNull()
    expect(sect.querySelector('.data-sect__grid--bento')).toBeNull()
    expect(sect.querySelector('.data-sect__grid')?.hasAttribute('data-style-grid')).toBe(true)
  })

  it('소개 글 · 사진 / 사진 3칸 — 돌아가는 사진 대신 고정 사진', () => {
    let r = renderHome(homeWith({ INTRO: 'split' }))
    expect(r.container.querySelector('.brand-intro--look-split')).not.toBeNull()
    expect(r.container.querySelector('.brand-intro__gallery')).toBeNull()
    expect(r.container.querySelectorAll('.brand-intro__photo')).toHaveLength(1)
    r.unmount()
    r = renderHome(homeWith({ INTRO: 'grid' }))
    expect(r.container.querySelectorAll('.brand-intro__photo').length).toBeGreaterThanOrEqual(3)
  })

  it('최근 소식 카드 · 대표 글', () => {
    for (const look of ['cards', 'feature']) {
      const { container, unmount } = renderHome(homeWith({ NOTICE_LATEST: look }))
      expect(container.querySelector(`.notice--look-${look} .notice__list`)).not.toBeNull()
      unmount()
    }
  })

  it('헤더 위 안내 띠 · 꽉 찬 띠, 푸터 한 줄 간단', () => {
    let r = renderHome(base, { header: 'bar', footer: 'simple' })
    expect(r.container.querySelector('.header-bar__phone')?.textContent).toContain('02-123-4567')
    const footer = r.container.querySelector('.footer--look-simple')!
    expect(footer.querySelector('.footer__block--legal')).not.toBeNull()
    expect(footer.querySelector('.footer__block--contact')).toBeNull()
    r.unmount()
    r = renderHome(base, { header: 'full' })
    expect(r.container.querySelector('.header--look-full')).not.toBeNull()
    expect(r.container.querySelector('.header-bar')).toBeNull()
  })

  it('모르는 헤더 · 푸터 모양은 기본으로', () => {
    const { container } = renderHome(base, { header: 'side', footer: 'zigzag' })
    expect(container.querySelector('.header--look-side')).toBeNull()
    expect(container.querySelector('.footer--look-zigzag')).toBeNull()
  })
})
