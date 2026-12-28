import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { lumaLooks } from '@/templates/luma/looks'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { lookKind } from '@/templates/shared/looks'

vi.mock('@/lib/api', () => ({ publicApi: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn(async () => null) }))

import LumaTemplate from '@/templates/luma/Template'

/** T-387c 블록 · 헤더 · 푸터 모양 고르기 — 루마 (스튜디오 기획 13장) */

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

const site: PublicSite = {
  tenant: {
    id: 't',
    slug: 'demo',
    name: '데모',
    template_type: 'HOSPITAL',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const base = resolvePageSections(lumaManifest, lumaSample, [], 'home')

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

const renderHome = (
  sections = base,
  chrome?: { header?: string; footer?: string },
  phone = '02-123-4567'
) => {
  const s: PublicSite = chrome
    ? ({
        ...site,
        site_settings: { floating_layout: { grouped: true, items: {}, chrome } },
      } as PublicSite)
    : site
  return render(
    <LumaTemplate
      site={s}
      tenantSlug="demo"
      pageKey="home"
      sections={sections}
      siteInfo={{ ...resolveSiteInfo(lumaSample, s), phone }}
      preview={false}
    />
  )
}

describe('루마 모양 목록 (T-387c)', () => {
  it('서버 모양 파일(TPL_LUMA.looks.json)과 같다', () => {
    const file = join(__dirname, '../../backend/app/data/templates/TPL_LUMA.looks.json')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(lumaLooks)
  })

  it('모양 종류는 메인 블록에 실제로 있는 종류다', () => {
    const kinds = new Set(base.map(({ section }) => kindOf(section)))
    for (const kind of Object.keys(lumaLooks.blocks)) expect(kinds).toContain(kind)
  })
})

describe('루마 홈페이지에 모양 그리기', () => {
  it('기본 모양은 수식 클래스 없이 — 의료진 넘기기 · 둘러보기 슬라이더 그대로', () => {
    const { container } = renderHome()
    expect(container.querySelector('[class*="--look-"]')).toBeNull()
    expect(container.querySelector('.luma-docs__pager')).not.toBeNull()
    expect(container.querySelector('.luma-tour__slider')).not.toBeNull()
  })

  it('진료 과목 2칸 큰 사진 · 사진 없는 목록', () => {
    for (const look of ['big', 'list']) {
      const { container, unmount } = renderHome(homeWith({ 'CONTENT_BLOCK:treatments': look }))
      expect(container.querySelector(`.luma-treat--look-${look} [data-style-grid]`)).not.toBeNull()
      unmount()
    }
  })

  it('의료진 카드 · 줄 — 넘기기 없이 모두 펼친다', () => {
    for (const look of ['cards', 'rows']) {
      const { container, unmount } = renderHome(homeWith({ 'CONTENT_BLOCK:doctors': look }))
      const sect = container.querySelector(`.luma-doctors--look-${look}`)!
      expect(sect.querySelector('.luma-docs__pager')).toBeNull()
      const docs = sect.querySelectorAll('.luma-docs--all > .luma-doc')
      expect(docs.length).toBeGreaterThan(1)
      docs.forEach((d) => expect(d.getAttribute('aria-hidden')).toBeNull())
      unmount()
    }
  })

  it('둘러보기 격자 · 큰 사진 — 슬라이더 대신 격자', () => {
    for (const look of ['grid', 'mosaic']) {
      const { container, unmount } = renderHome(homeWith({ 'CONTENT_BLOCK:clinic-tour': look }))
      expect(
        container.querySelector(`.luma-tour--look-${look} .luma-tour__grid[data-style-grid]`)
      ).not.toBeNull()
      expect(container.querySelector('.luma-tour__slider')).toBeNull()
      unmount()
    }
  })

  it('오시는 길 넓은 지도 · 아래 지도', () => {
    for (const look of ['full', 'stack']) {
      const { container, unmount } = renderHome(homeWith({ MAP: look }))
      expect(container.querySelector(`.luma-location--look-${look}`)).not.toBeNull()
      unmount()
    }
  })

  it('헤더 위 안내 띠 — 본문 여백도 늘리는 표식, 푸터 한 줄 간단', () => {
    const { container } = renderHome(base, { header: 'bar', footer: 'simple' })
    expect(container.querySelector('.luma-has-header-bar')).not.toBeNull()
    expect(
      container.querySelector('.luma-header--look-bar .luma-header__bar-phone')?.textContent
    ).toBe('02-123-4567')
    expect(container.querySelector('.luma-footer--look-simple')).not.toBeNull()
  })

  it('띠에 쓸 전화 · 시간이 없으면 기본 헤더', () => {
    const { container } = render(
      <LumaTemplate
        site={
          {
            ...site,
            site_settings: {
              floating_layout: { grouped: true, items: {}, chrome: { header: 'bar' } },
            },
          } as PublicSite
        }
        tenantSlug="demo"
        pageKey="home"
        sections={base}
        siteInfo={{ brand_name: '데모' }}
        preview={false}
      />
    )
    expect(container.querySelector('.luma-has-header-bar')).toBeNull()
    expect(container.querySelector('.luma-header__bar')).toBeNull()
  })

  it('헤더 처음부터 흰 바탕', () => {
    const { container } = renderHome(base, { header: 'solid' })
    expect(container.querySelector('.luma-header--look-solid.is-scrolled')).not.toBeNull()
  })
})
