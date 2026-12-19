import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { TemplateManifest } from '@cms/types'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'
import { findCodeTemplate, resolveCodeTemplate } from '@/templates/registry'
import { CodeTemplateRenderer } from '@/templates/CodeTemplateRenderer'
import {
  isSampleSectionId,
  resolvePageSections,
  resolveSiteInfo,
} from '@/templates/shared/resolveSections'
import { TemplateText } from '@/templates/shared/TemplateText'
import { SAMPLE_SNS } from '@/templates/shared/sampleSite'
import type {
  CodeTemplateEntry,
  CodeTemplateProps,
  SampleContent,
} from '@/templates/shared/contracts'

const manifest: TemplateManifest = {
  key: 'test-code',
  id: 'TPL_TEST_CODE',
  name: '테스트 코드형',
  renderer: 'code',
  styling: 'scss',
  version: '1.0.0',
  pages: [
    {
      key: 'home',
      title: '홈',
      menu: 'none',
      default_sections: ['HERO_SLIDER', 'INTRO', 'SERVICES', 'FAQ'],
    },
  ],
  sections: ['HERO_SLIDER', 'INTRO', 'SERVICES'],
  css_variables: { primary: '#0ea5a0' },
}

const sample: SampleContent = {
  version: '1.0.0',
  site: { phone: '02-0000-0000', brand_name: '샘플 상호' },
  pages: {
    home: [
      {
        section_type: 'HERO_SLIDER',
        label: '메인 비주얼',
        settings: { slides: [{ title: '샘플 슬라이드' }] },
      },
      {
        section_type: 'INTRO',
        label: '브랜드 소개',
        settings: { title: '샘플 제목', description: '샘플 설명' },
      },
      {
        section_type: 'SERVICES',
        label: '서비스',
        settings: { title: '샘플 서비스' },
      },
    ],
  },
}

function makeSection(overrides: Partial<PublicSection>): PublicSection {
  return {
    id: 'sec-1',
    section_type: 'INTRO',
    label: '소개',
    display_order: 0,
    is_active: true,
    settings: [],
    ...overrides,
  }
}

function makeSite(overrides: Partial<PublicSite> = {}): PublicSite {
  return {
    tenant: {
      id: 't-1',
      slug: 'demo',
      name: '데모 상호',
      template_type: 'GENERAL',
      plan_type: 'BASIC',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template: null,
    ...overrides,
  }
}

function FakeTemplate({ sections, siteInfo, pageKey }: CodeTemplateProps) {
  return (
    <main>
      <p>page:{pageKey}</p>
      <p>brand:{siteInfo.brand_name}</p>
      <ul>
        {sections.map((s) => (
          <li key={s.section.id}>{s.section.section_type}</li>
        ))}
      </ul>
    </main>
  )
}

const entry: CodeTemplateEntry = {
  manifest,
  sample,
  load: async () => ({ default: FakeTemplate }),
}

describe('코드형 템플릿 레지스트리 (T-118)', () => {
  it('템플릿 ID 또는 폴더 키로 찾는다 (대소문자 무시)', () => {
    expect(findCodeTemplate('TPL_TEST_CODE', [entry])).toBe(entry)
    expect(findCodeTemplate('tpl_test_code', [entry])).toBe(entry)
    expect(findCodeTemplate('test-code', [entry])).toBe(entry)
  })

  it('없는 키·빈 값은 null (테마형으로 렌더링)', () => {
    expect(findCodeTemplate('warm-trust', [entry])).toBeNull()
    expect(findCodeTemplate('', [entry])).toBeNull()
    expect(findCodeTemplate(null, [entry])).toBeNull()
  })

  it('미리보기 override 가 테넌트 템플릿보다 우선한다', () => {
    const site = makeSite({
      template: {
        code: 'TPL_OTHER',
        template_type: 'GENERAL',
        name: '다른 템플릿',
        css_variables: {},
        section_layouts: [],
      },
    })
    expect(resolveCodeTemplate(site, 'test-code', [entry])).toBe(entry)
    expect(resolveCodeTemplate(site, null, [entry])).toBeNull()
  })

  it('테마형 템플릿이 적용된 테넌트는 코드가 같아도 테마형으로 렌더링한다', () => {
    const site = makeSite({
      template: {
        code: 'TPL_TEST_CODE',
        renderer: 'theme',
        template_type: 'GENERAL',
        name: '테마',
        css_variables: {},
        section_layouts: [],
      },
    })
    expect(resolveCodeTemplate(site, undefined, [entry])).toBeNull()
  })

  it('테넌트 템플릿 코드가 코드형이면 해당 템플릿을 고른다', () => {
    const site = makeSite({
      template: {
        code: 'TPL_TEST_CODE',
        template_type: 'HOSPITAL',
        name: '테스트',
        css_variables: {},
        section_layouts: [],
      },
    })
    expect(resolveCodeTemplate(site, undefined, [entry])).toBe(entry)
  })
})

describe('페이지 섹션 합치기 — 샘플 콘텐츠 (T-118)', () => {
  it('테넌트 섹션이 없으면 샘플로 그리고 편집 불가', () => {
    const result = resolvePageSections(manifest, sample, [], 'home')
    expect(result.map((r) => r.section.section_type)).toEqual([
      'HERO_SLIDER',
      'INTRO',
      'SERVICES',
    ])
    expect(result.every((r) => !r.editable)).toBe(true)
    expect(result.every((r) => isSampleSectionId(r.section.id))).toBe(true)
  })

  it('테넌트 섹션이 있으면 그 섹션만 관리자 순서대로, 빈 칸을 샘플로 채우지 않는다 (T-308)', () => {
    const tenant = makeSection({
      id: 'intro-1',
      settings: [
        { field_key: 'title', field_value: '우리 제목', value_type: 'STRING' },
        { field_key: 'description', field_value: '  ', value_type: 'STRING' },
      ],
    })
    const result = resolvePageSections(manifest, sample, [tenant], 'home')
    expect(result.map((r) => r.section.id)).toEqual(['intro-1'])
    const [intro] = result
    expect(intro.editable).toBe(true)
    const value = (key: string) =>
      intro.section.settings.find((s) => s.field_key === key)?.field_value
    expect(value('title')).toBe('우리 제목')
    expect(value('description')).toBe('  ')
    expect(intro.sampleKeys).toEqual([])
  })

  it('블록을 더하고 순서를 바꾼 그대로 그린다 — 같은 종류 여러 개도 (T-308)', () => {
    const services = makeSection({ id: 'svc', section_type: 'SERVICES', display_order: 0 })
    const intro1 = makeSection({ id: 'i1', section_type: 'INTRO', display_order: 1 })
    const intro2 = makeSection({ id: 'i2', section_type: 'INTRO', display_order: 2 })
    const hidden = makeSection({ id: 'h', section_type: 'HERO_SLIDER', display_order: 3, is_active: false })
    const result = resolvePageSections(manifest, sample, [intro2, hidden, intro1, services], 'home')
    expect(result.map((r) => r.section.id)).toEqual(['svc', 'i1', 'i2'])
  })

  it('목록 샘플은 JSON 문자열로 넘긴다', () => {
    const [hero] = resolvePageSections(manifest, sample, [], 'home')
    const slides = hero.section.settings.find((s) => s.field_key === 'slides')
    expect(slides?.value_type).toBe('JSON')
    expect(JSON.parse(slides?.field_value ?? '[]')).toEqual([{ title: '샘플 슬라이드' }])
  })

  it('비활성 테넌트 섹션과 템플릿 미지원 타입은 그리지 않는다', () => {
    const hidden = makeSection({ id: 'svc', section_type: 'SERVICES', is_active: false })
    const result = resolvePageSections(manifest, sample, [hidden], 'home')
    const types = result.map((r) => r.section.section_type)
    expect(types).not.toContain('SERVICES')
    expect(types).not.toContain('FAQ')
  })

  it('다른 페이지(page_key)의 같은 타입 섹션은 쓰지 않는다', () => {
    const aboutIntro = makeSection({
      id: 'about-intro',
      page_key: 'about',
      settings: [{ field_key: 'title', field_value: '소개 페이지 제목', value_type: 'STRING' }],
    })
    const [, intro] = resolvePageSections(manifest, sample, [aboutIntro], 'home')
    expect(intro.editable).toBe(false)
    expect(intro.section.settings.find((s) => s.field_key === 'title')?.field_value).toBe('샘플 제목')
  })

  it('없는 페이지 키는 빈 목록', () => {
    expect(resolvePageSections(manifest, sample, [], 'nope')).toEqual([])
  })

  it('연결 섹션은 관리자 순서대로 자리 사이에 끼운다 (T-263)', () => {
    const linkedManifest = { ...manifest, sections: [...manifest.sections, 'CONTENT_LIST' as const] }
    const hero = makeSection({ id: 'hero', section_type: 'HERO_SLIDER', display_order: 0 })
    const intro = makeSection({ id: 'intro', section_type: 'INTRO', display_order: 2 })
    const services = makeSection({ id: 'svc', section_type: 'SERVICES', display_order: 3 })
    const between = makeSection({ id: 'c1', section_type: 'CONTENT_LIST', display_order: 1 })
    const last = makeSection({ id: 'c2', section_type: 'CONTENT_LIST', display_order: 9 })
    const hidden = makeSection({ id: 'c3', section_type: 'CONTENT_LIST', display_order: 5, is_active: false })
    const other = makeSection({ id: 'c4', section_type: 'CONTENT_LIST', display_order: 4, page_key: 'about' })
    const result = resolvePageSections(
      linkedManifest,
      sample,
      [last, services, between, hero, intro, hidden, other],
      'home',
    )
    expect(result.map((r) => r.section.id)).toEqual(['hero', 'c1', 'intro', 'svc', 'c2'])
    expect(result[1].editable).toBe(true)
  })

  it('템플릿이 그리지 못하는 연결 섹션은 빼고, 템플릿 섹션이 없으면 샘플 뒤에 연결 섹션', () => {
    const intro = makeSection({ id: 'intro', section_type: 'INTRO', display_order: 5 })
    const linked = makeSection({ id: 'c1', section_type: 'CONTENT_LIST', display_order: 1 })
    // 매니페스트에 CONTENT_LIST 가 없으면 그리지 않는다
    expect(resolvePageSections(manifest, sample, [intro, linked], 'home').map((r) => r.section.id)).not.toContain('c1')
    const linkedManifest = { ...manifest, sections: [...manifest.sections, 'CONTENT_LIST' as const] }
    // 템플릿 섹션이 없는 페이지 — 샘플 자리 순서, 연결 섹션은 그 뒤
    const ids = resolvePageSections(linkedManifest, sample, [linked], 'home').map((r) => r.section.id)
    expect(ids).toEqual(['sample:home:HERO_SLIDER:0', 'sample:home:INTRO:0', 'sample:home:SERVICES:0', 'c1'])
  })

  it('사이트 정보는 샘플 위에 테넌트 상호·SNS 를 덮어쓴다', () => {
    const site = makeSite({
      sns_settings: {
        kakao_url: 'https://pf.kakao.com/demo',
        instagram_url: null,
        facebook_url: null,
        youtube_url: null,
        blog_url: null,
        naver_url: null,
      },
    })
    const info = resolveSiteInfo(sample, site)
    expect(info.brand_name).toBe('데모 상호')
    // 사업체 정보는 샘플을 쓰지 않는다 — 공통 설정이 없으면 비워 숨긴다 (T-036-A)
    expect(info.phone).toBe('')
    expect(info.naver_map_url).toBe('')
    expect(info.kakao_url).toBe('https://pf.kakao.com/demo')
  })

  it('공통 설정 값으로 전화 · 주소 · 지도 링크 · 로고를 채운다 (T-036-A)', () => {
    const site = makeSite({
      site_settings: {
        phone: '051-123-4567',
        email: null,
        address: '부산시 해운대구 1',
        address_detail: '2층',
        hours_weekday: '09:00 - 18:00',
        hours_saturday: null,
        hours_note: null,
        parking: null,
        ceo: '홍길동',
        business_number: '123-45-67890',
        logo_url: 'https://cdn/logo.webp',
        favicon_url: null,
      },
    })
    const info = resolveSiteInfo(sample, site)
    expect(info.phone).toBe('051-123-4567')
    expect(info.address).toBe('부산시 해운대구 1 2층')
    expect(info.naver_map_url).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent('부산시 해운대구 1 2층')}`,
    )
    expect(info.tmap_url).toBe('')
    expect(info.hours_saturday).toBe('')
    expect(info.logo_url).toBe('https://cdn/logo.webp')
    // 카카오 채널을 설정하지 않았으면 샘플 '#' 링크도 쓰지 않는다
    expect(info.kakao_url).toBe('')
  })
})

describe('샘플 개수 (T-120)', () => {
  it('노출 중인 섹션의 is_sample 값만 센다', async () => {
    const { countSampleSettings } = await import('@/lib/sampleCount')
    const shown = makeSection({
      settings: [
        { field_key: 'a', field_value: 'x', value_type: 'STRING', is_sample: true },
        { field_key: 'b', field_value: 'y', value_type: 'STRING', is_sample: false },
      ],
    })
    const hidden = makeSection({
      id: 'h',
      is_active: false,
      settings: [{ field_key: 'a', field_value: 'x', value_type: 'STRING', is_sample: true }],
    })
    expect(countSampleSettings([shown, hidden])).toBe(1)
  })
})

describe('TemplateText (T-118)', () => {
  const section = makeSection({
    id: 'intro-1',
    settings: [{ field_key: 'title', field_value: '첫 줄\n둘째 줄', value_type: 'STRING' }],
  })

  it('편집 가능한 섹션은 EditableText 로 그린다', () => {
    render(<TemplateText section={section} editable field="title" as="h2" multiline />)
    const el = screen.getByRole('heading', { level: 2 })
    expect(el).toHaveAttribute('data-editable', 'text')
    expect(el).toHaveAttribute('data-section-id', 'intro-1')
    expect(el.className).toContain('u-pre-line')
  })

  it('샘플 섹션은 일반 태그로 그린다', () => {
    render(<TemplateText section={section} editable={false} field="title" as="p" className="x" />)
    const el = screen.getByText(/첫 줄/)
    expect(el.tagName).toBe('P')
    expect(el).not.toHaveAttribute('data-editable')
    expect(el).toHaveClass('x')
  })

  it('값이 없으면 아무것도 그리지 않는다', () => {
    const { container } = render(
      <TemplateText section={section} editable={false} field="missing" />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('CodeTemplateRenderer (T-118)', () => {
  const site = makeSite({
    template: {
      code: 'TPL_TEST_CODE',
      template_type: 'HOSPITAL',
      name: '테스트',
      css_variables: { primary: '#ff0000' },
      section_layouts: [],
    },
  })

  it('data-template 루트 아래에 템플릿을 그리고 테넌트 색상을 덮어쓴다', async () => {
    const ui = await CodeTemplateRenderer({ entry, site, tenantSlug: 'demo', pageKey: 'home' })
    const { container } = render(ui)
    const root = container.querySelector('[data-template="test-code"]')
    expect(root).not.toBeNull()
    expect(root).toHaveAttribute('data-template-version', '1.0.0')
    expect(container.querySelector('style:not([data-common-style])')?.textContent).toContain('--color-primary: #ff0000')
    // 공통 블록 변수 (T-356)
    expect(container.querySelector('style[data-common-style]')?.textContent).toContain('--cb-primary')
    expect(screen.getByText('brand:데모 상호')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('샘플 모드는 테넌트 콘텐츠·상호 대신 템플릿 샘플을 그대로 쓴다', async () => {
    const tenantSite = makeSite({
      sections: [
        makeSection({
          id: 'intro-1',
          settings: [{ field_key: 'title', field_value: '우리 제목', value_type: 'STRING' }],
        }),
      ],
    })
    let received: CodeTemplateProps | null = null
    const spyEntry: CodeTemplateEntry = {
      ...entry,
      load: async () => ({
        default: (props: CodeTemplateProps) => {
          received = props
          return null
        },
      }),
    }
    render(
      await CodeTemplateRenderer({
        entry: spyEntry,
        site: tenantSite,
        tenantSlug: 'demo',
        pageKey: 'home',
        preview: true,
        contentSource: 'sample',
      }),
    )
    const props = received as unknown as CodeTemplateProps
    expect(props.siteInfo.brand_name).toBe('샘플 상호')
    const intro = props.sections.find((s) => s.section.section_type === 'INTRO')
    expect(intro?.editable).toBe(false)
    expect(intro?.section.settings.find((s) => s.field_key === 'title')?.field_value).toBe('샘플 제목')
  })

  it('예시 미리보기는 고객 SNS · 운영시간 대신 예시 값, 내 내용은 고객 값 그대로 (T-321)', async () => {
    const tenantSite = makeSite({
      sns_settings: {
        kakao_url: null,
        instagram_url: 'https://www.instagram.com/my-shop',
        facebook_url: null,
        youtube_url: null,
        blog_url: null,
        naver_url: null,
      },
      site_settings: {
        weekly_hours: { mon: { open: '09:00', close: '10:00' } },
      } as unknown as PublicSite['site_settings'],
    })
    const receivedFor = async (contentSource: 'sample' | 'tenant') => {
      let received: CodeTemplateProps | null = null
      const spyEntry: CodeTemplateEntry = {
        ...entry,
        load: async () => ({
          default: (props: CodeTemplateProps) => {
            received = props
            return null
          },
        }),
      }
      render(
        await CodeTemplateRenderer({
          entry: spyEntry,
          site: tenantSite,
          tenantSlug: 'demo',
          pageKey: 'home',
          preview: true,
          contentSource,
        }),
      )
      return received as unknown as CodeTemplateProps
    }

    const sample = await receivedFor('sample')
    expect(sample.site.sns_settings).toEqual(SAMPLE_SNS)
    expect(sample.site.site_settings?.weekly_hours).toBeNull()
    expect(sample.siteInfo.kakao_url).toBe(SAMPLE_SNS.kakao_url)

    const mine = await receivedFor('tenant')
    expect(mine.site.sns_settings?.instagram_url).toBe('https://www.instagram.com/my-shop')
    expect(mine.site.site_settings?.weekly_hours).not.toBeNull()
    // 입력하지 않은 카카오는 예시로 채우지 않는다
    expect(mine.siteInfo.kakao_url).toBe('')
  })

  it('미리보기는 테넌트 색상을 덮어쓰지 않는다 (템플릿 기본 토큰)', async () => {
    const ui = await CodeTemplateRenderer({
      entry,
      site,
      tenantSlug: 'demo',
      pageKey: 'home',
      preview: true,
    })
    const { container } = render(ui)
    expect(container.querySelector('style:not([data-common-style])')).toBeNull()
  })
})

describe('서브 페이지 지원 (T-122)', () => {
  const subManifest: TemplateManifest = {
    ...manifest,
    pages: [
      ...manifest.pages,
      { key: 'biz', title: '사업', menu: 'gnb', default_sections: ['INTRO', 'SERVICES', 'INTRO'] },
    ],
  }
  const subSample: SampleContent = {
    ...sample,
    pages: {
      ...sample.pages,
      biz: [
        { section_type: 'INTRO', label: '첫째', settings: { title: '샘플 1' } },
        { section_type: 'SERVICES', label: '서비스', settings: { title: '샘플 서비스' } },
        { section_type: 'INTRO', label: '둘째', settings: { title: '샘플 2' } },
      ],
    },
  }
  const title = (r: { section: PublicSection }) =>
    r.section.settings.find((s) => s.field_key === 'title')?.field_value

  it('서브 페이지도 테넌트 섹션을 관리자 순서대로 — 샘플 자리와 짝짓지 않는다 (T-308)', () => {
    const second = makeSection({
      id: 'biz-intro-2',
      page_key: 'biz',
      display_order: 5,
      settings: [{ field_key: 'title', field_value: '우리 둘째', value_type: 'STRING' }],
    })
    const first = makeSection({
      id: 'biz-intro-1',
      page_key: 'biz',
      display_order: 1,
      settings: [{ field_key: 'title', field_value: '우리 첫째', value_type: 'STRING' }],
    })
    const result = resolvePageSections(subManifest, subSample, [second, first], 'biz')
    expect(result.map(title)).toEqual(['우리 첫째', '우리 둘째'])
    expect(result.map((r) => r.section.id)).toEqual(['biz-intro-1', 'biz-intro-2'])
  })

  it('템플릿 섹션이 없는 서브 페이지는 샘플 자리 순서로 (같은 종류 여러 개)', () => {
    const result = resolvePageSections(subManifest, subSample, [], 'biz')
    expect(result.map((r) => r.section.id)).toEqual(['sample:biz:INTRO:0', 'sample:biz:SERVICES:0', 'sample:biz:INTRO:1'])
    expect(title(result[2])).toBe('샘플 2')
  })

  it('pageHref: 실제 주소와 미리보기 주소', async () => {
    const { pageHref } = await import('@/templates/shared/contracts')
    expect(pageHref('demo', 'home')).toBe('/demo')
    expect(pageHref('demo', 'about')).toBe('/demo/about')
    expect(pageHref('demo', 'home', 'tpl=TPL_X')).toBe('/demo/preview?tpl=TPL_X')
    expect(pageHref('demo', 'about', 'tpl=TPL_X&content=mine')).toBe(
      '/demo/preview?tpl=TPL_X&content=mine&page=about',
    )
  })
})
