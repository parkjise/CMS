import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { olivaLooks } from '@/templates/oliva/looks'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { blockLook, chromeLook, lookClass, lookKind } from '@/templates/shared/looks'
import OlivaTemplate from '@/templates/oliva/Template'

/** T-387a 블록 · 헤더 · 푸터 모양 고르기 — 올리바 (스튜디오 기획 13장) */

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

const SID = '11111111-1111-4111-8111-111111111111'

const site: PublicSite = {
  member: { enabled: false, reservations: false, social_login: false },
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 식당',
    template_type: 'RESTAURANT',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const base = resolvePageSections(olivaManifest, olivaSample, [], 'home')

const kindOf = (section: PublicSection) =>
  lookKind(
    section.section_type,
    section.settings.find((s) => s.field_key === 'layout')?.field_value
  )

/** 종류별 모양 · 칸 값을 바꾼 메인 */
const homeWith = (looks: Record<string, string>, settings: Record<string, string> = {}) =>
  base.map((item) => {
    const look = looks[kindOf(item.section)]
    if (!look) return item
    const keep = item.section.settings.filter((s) => !(s.field_key in settings))
    const extra = Object.entries(settings).map(([field_key, field_value]) => ({
      ...keep[0],
      field_key,
      field_value,
    }))
    return { ...item, section: { ...item.section, style: { look }, settings: [...keep, ...extra] } }
  })

const renderHome = (sections = base, chrome?: { header?: string; footer?: string }) => {
  const s: PublicSite = chrome
    ? ({
        ...site,
        site_settings: { floating_layout: { grouped: true, items: {}, chrome } },
      } as PublicSite)
    : site
  return render(
    <OlivaTemplate
      site={s}
      tenantSlug="demo"
      pageKey="home"
      sections={sections}
      siteInfo={{ ...resolveSiteInfo(olivaSample, s), phone: '02-123-4567' }}
      preview={false}
    />
  )
}

describe('모양 목록 (T-387a)', () => {
  it('서버 모양 파일(TPL_OLIVA.looks.json)과 같다', () => {
    const file = join(__dirname, '../../backend/app/data/templates/TPL_OLIVA.looks.json')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(olivaLooks)
  })

  it('종류마다 모양 3개 · 헤더 3개 · 푸터 2개, 기본 모양이 목록에 있고 설명표가 붙는다', () => {
    for (const group of Object.values(olivaLooks.blocks)) {
      expect(group.looks).toHaveLength(3)
      expect(group.looks.map((l) => l.key)).toContain(group.default)
      for (const look of group.looks) expect(look.tags?.mood).toBeTruthy()
    }
    expect(olivaLooks.header?.looks).toHaveLength(3)
    expect(olivaLooks.footer?.looks).toHaveLength(2)
  })

  it('모양 종류는 메인 블록에 실제로 있는 종류다', () => {
    const kinds = new Set(base.map(({ section }) => kindOf(section)))
    for (const kind of Object.keys(olivaLooks.blocks)) expect(kinds).toContain(kind)
  })
})

describe('지금 모양 고르기', () => {
  const intro = base.find(({ section }) => section.section_type === 'INTRO')!.section

  it('저장이 없거나 모르는 이름이면 기본 모양', () => {
    expect(blockLook(olivaLooks, intro)).toBe('center')
    expect(blockLook(olivaLooks, { ...intro, style: { look: 'zigzag' } })).toBe('center')
    expect(blockLook(olivaLooks, { ...intro, style: { look: 'split' } })).toBe('split')
  })

  it('고를 모양이 없는 블록은 빈 이름', () => {
    const hero = base.find(({ section }) => section.section_type === 'HERO_SLIDER')!.section
    expect(blockLook(olivaLooks, hero)).toBe('')
  })

  it('헤더 · 푸터는 공개 설정의 chrome, 없으면 기본', () => {
    expect(chromeLook(olivaLooks, 'header', null)).toBe('basic')
    expect(
      chromeLook(olivaLooks, 'header', { grouped: true, items: {}, chrome: { header: 'bar' } })
    ).toBe('bar')
    expect(
      chromeLook(olivaLooks, 'footer', { grouped: true, items: {}, chrome: { footer: 'nope' } })
    ).toBe('basic')
  })

  it('기본 모양은 수식 클래스를 붙이지 않는다', () => {
    const group = olivaLooks.blocks.INTRO
    expect(lookClass('oliva-philosophy', 'center', group)).toBe('')
    expect(lookClass('oliva-philosophy', 'split', group)).toBe(' oliva-philosophy--look-split')
  })
})

describe('올리바 블록이 모양대로 그린다', () => {
  it('기본 메인은 지금과 같다 — 수식 클래스 · 이미지 없음 자리가 없다', () => {
    const { container } = renderHome()
    expect(container.querySelector('[class*="--look-"]')).toBeNull()
    expect(container.querySelector('.tpl-image-empty')).toBeNull()
    expect(container.querySelector('.oliva-philosophy__media')).toBeNull()
    // 대표 메뉴 목록은 칸 수 · 개수 표시가 달린다
    expect(container.querySelector('.oliva-menu__grid[data-style-grid]')).not.toBeNull()
  })

  it('대표 메뉴 2칸 큰 사진 · 메뉴판 목록 — 같은 요리 이름 · 가격, 가운데 내림은 기본 모양만', () => {
    const photo = renderHome(homeWith({ 'CONTENT_BLOCK:menu-showcase': 'photo' }))
    const menu = photo.container.querySelector('.oliva-menu')!
    expect(menu.className).toContain('oliva-menu--look-photo')
    expect(menu.querySelector('.oliva-dish-card--offset')).toBeNull()
    const names = [...menu.querySelectorAll('.oliva-dish-card__name-kr')].map(
      (el) => el.textContent
    )
    photo.unmount()

    const list = renderHome(homeWith({ 'CONTENT_BLOCK:menu-showcase': 'list' }))
    const listMenu = list.container.querySelector('.oliva-menu')!
    expect(listMenu.className).toContain('oliva-menu--look-list')
    expect(
      [...listMenu.querySelectorAll('.oliva-dish-card__name-kr')].map((el) => el.textContent)
    ).toEqual(names)
    expect(listMenu.querySelector('.oliva-menu__title')?.textContent).toBeTruthy()
  })

  it('소개 글 · 사진 — 사진이 있으면 그 사진, 비면 이미지 없음', () => {
    const withPhoto = renderHome(
      homeWith({ INTRO: 'split' }, { image_url: '/templates/oliva/1.0.0/pasta-making.webp' })
    )
    const intro = withPhoto.container.querySelector('.oliva-philosophy')!
    expect(intro.className).toContain('oliva-philosophy--look-split')
    expect(intro.querySelector('img.oliva-philosophy__img')?.getAttribute('src')).toContain(
      'pasta-making'
    )
    expect(intro.querySelector('.oliva-philosophy__title')?.textContent).toBeTruthy()
    withPhoto.unmount()

    const empty = renderHome(homeWith({ INTRO: 'cover' }, { image_url: '' }))
    const blank = empty.container.querySelector('.oliva-philosophy')!
    expect(blank.className).toContain('oliva-philosophy--look-cover')
    expect(blank.querySelector('.tpl-image-empty')?.textContent).toBe('이미지 없음')
  })

  it('공간 격자 — 큰 사진 · 작은 사진 뒤에 사진 목록, 칸 수 표시', () => {
    const photos = JSON.stringify([
      { image_url: '/templates/oliva/1.0.0/rattan-chairs.webp', caption: '창가 자리' },
      { image_url: '', caption: '빈 사진' },
    ])
    const { container } = renderHome(
      homeWith({ 'CONTENT_BLOCK:space-gallery': 'grid' }, { photos })
    )
    const space = container.querySelector('.oliva-space')!
    expect(space.className).toContain('oliva-space--look-grid')
    const items = space.querySelectorAll('.oliva-space__photos[data-style-grid] > li')
    expect(items).toHaveLength(4)
    expect(items[2].textContent).toContain('창가 자리')
    expect(items[3].querySelector('.tpl-image-empty')).not.toBeNull()
    expect(space.querySelector('.oliva-space__gallery')).toBeNull()
  })

  it('오시는 길 지도 사진 — 지도 자리 사진 칸 + 같은 주소 · 시간 정보', () => {
    const { container } = renderHome(homeWith({ MAP: 'map' }, { map_image_url: '' }))
    const location = container.querySelector('.oliva-location')!
    expect(location.className).toContain('oliva-location--look-map')
    expect(location.querySelector('.oliva-location__media .tpl-image-empty')).not.toBeNull()
    expect(location.querySelector('.oliva-location__info')).not.toBeNull()
  })

  it('헤더 위 안내 띠 · 가운데 로고, 푸터 한 줄 간단', () => {
    const bar = renderHome(base, { header: 'bar', footer: 'simple' })
    const header = bar.container.querySelector('.oliva-header')!
    expect(header.className).toContain('oliva-header--look-bar')
    expect(header.querySelector('.oliva-header__bar-phone')?.textContent).toBe('02-123-4567')
    expect(bar.container.querySelector('.oliva-footer')?.className).toContain(
      'oliva-footer--look-simple'
    )
    bar.unmount()

    const center = renderHome(base, { header: 'center' })
    expect(center.container.querySelector('.oliva-header')?.className).toContain(
      'oliva-header--look-center'
    )
    expect(center.container.querySelector('.oliva-header__bar')).toBeNull()
  })
})

describe('칸 수 · 보일 개수 (디자인 columns · limit)', () => {
  it('목록 뒤 칸을 숨기고, 휴대폰은 따로 줄인다', () => {
    const css = sectionStyleCss(
      SID,
      { pc: { columns: 4, limit: 6 }, mobile: { columns: 1, limit: 3 } },
      'code'
    )
    expect(css).toContain(
      '[data-style-grid]{display:grid !important;grid-template-columns:repeat(4,minmax(0,1fr)) !important}'
    )
    expect(css).toContain('[data-style-grid] > :nth-child(n+7){display:none !important}')
    const mobile = css.slice(css.indexOf('@media (max-width: 767px)'))
    expect(mobile).toContain('[data-style-grid] > :nth-child(n+4){display:none !important}')
  })

  it('범위 밖 개수는 쓰지 않는다', () => {
    expect(sectionStyleCss(SID, { pc: { limit: 0 } }, 'code')).not.toContain('nth-child')
    expect(sectionStyleCss(SID, { pc: { limit: 99 } }, 'code')).not.toContain('nth-child')
  })
})
