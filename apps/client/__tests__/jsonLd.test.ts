import { describe, expect, it } from 'vitest'
import { buildLocalBusinessJsonLd, serializeJsonLd } from '@/lib/jsonLd'
import type { PublicSite, PublicSection } from '@/lib/publicSite.types'

function mapSection(overrides: Record<string, string> = {}): PublicSection {
  const settings = Object.entries({
    address: '서울시 강남구 테헤란로 1',
    address_detail: '5층',
    latitude: '37.5012',
    longitude: '127.0396',
    ...overrides,
  }).map(([field_key, field_value]) => ({
    field_key,
    field_value,
    value_type: 'text',
  }))
  return {
    id: 'sec-map',
    section_type: 'MAP',
    label: '오시는 길',
    display_order: 0,
    is_active: true,
    settings,
  }
}

function buildSite(partial: Partial<PublicSite> = {}): PublicSite {
  return {
    tenant: {
      id: 't-1',
      slug: 'my-clinic',
      name: 'OO의원',
      template_type: 'HOSPITAL',
      plan_type: 'STANDARD',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template: null,
    ...partial,
  }
}

describe('buildLocalBusinessJsonLd (T-074)', () => {
  it('업종별 schema.org 타입을 매핑한다', () => {
    const types: Array<[string, string]> = [
      ['HOSPITAL', 'MedicalBusiness'],
      ['PENSION', 'LodgingBusiness'],
      ['RESTAURANT', 'Restaurant'],
      ['STARTUP', 'Organization'],
      ['GENERAL', 'LocalBusiness'],
    ]
    for (const [industry, schema] of types) {
      const site = buildSite({
        tenant: {
          id: 't',
          slug: 's',
          name: 'n',
          template_type: industry,
          plan_type: 'BASIC',
          custom_domain: null,
        },
      })
      expect(buildLocalBusinessJsonLd(site)['@type']).toBe(schema)
    }
  })

  it('알 수 없는 업종은 LocalBusiness로 폴백한다', () => {
    const site = buildSite({
      tenant: {
        id: 't',
        slug: 's',
        name: 'n',
        template_type: 'UNKNOWN',
        plan_type: 'BASIC',
        custom_domain: null,
      },
    })
    expect(buildLocalBusinessJsonLd(site)['@type']).toBe('LocalBusiness')
  })

  it('기본 필드(@context, name, url)를 포함한다', () => {
    const ld = buildLocalBusinessJsonLd(buildSite())
    expect(ld['@context']).toBe('https://schema.org')
    expect(ld.name).toBe('OO의원')
    expect(ld.url).toContain('/my-clinic')
  })

  it('MAP 섹션에서 주소와 geo 좌표를 주입한다', () => {
    const ld = buildLocalBusinessJsonLd(buildSite({ sections: [mapSection()] }))
    expect(ld.address).toMatchObject({
      '@type': 'PostalAddress',
      streetAddress: '서울시 강남구 테헤란로 1 5층',
      addressCountry: 'KR',
    })
    expect(ld.geo).toMatchObject({
      '@type': 'GeoCoordinates',
      latitude: 37.5012,
      longitude: 127.0396,
    })
  })

  it('0,0 좌표는 geo로 주입하지 않는다', () => {
    const ld = buildLocalBusinessJsonLd(
      buildSite({
        sections: [mapSection({ latitude: '0', longitude: '0' })],
      })
    )
    expect(ld.geo).toBeUndefined()
  })

  it('템플릿 샘플 그대로인 주소 · 좌표는 넣지 않는다 (T-322)', () => {
    const section = mapSection()
    section.settings = section.settings.map((s) => ({ ...s, is_sample: true }))
    const ld = buildLocalBusinessJsonLd(buildSite({ sections: [section] }))
    expect(ld.address).toBeUndefined()
    expect(ld.geo).toBeUndefined()
  })

  it('MAP 섹션이 없으면 address/geo를 생략한다', () => {
    const ld = buildLocalBusinessJsonLd(buildSite())
    expect(ld.address).toBeUndefined()
    expect(ld.geo).toBeUndefined()
  })

  it('SEO 설명/이미지와 SNS sameAs를 주입한다', () => {
    const site = buildSite({
      seo_settings: {
        meta_title: '제목',
        meta_description: '강남 통증의학과',
        og_image_url: 'https://cdn/og.png',
        google_analytics_id: null,
        naver_site_verification: null,
        google_site_verification: null,
      },
      sns_settings: {
        kakao_url: 'https://pf.kakao.com/x',
        instagram_url: null,
        facebook_url: null,
        youtube_url: null,
        blog_url: null,
        naver_url: null,
      },
    })
    const ld = buildLocalBusinessJsonLd(site)
    expect(ld.description).toBe('강남 통증의학과')
    expect(ld.image).toBe('https://cdn/og.png')
    expect(ld.sameAs).toEqual(['https://pf.kakao.com/x'])
  })

  it('공통 설정의 전화 · 이메일 · 주소를 넣고, 주소는 오시는 길 섹션보다 먼저 쓴다 (T-036-A)', () => {
    const site = buildSite({
      sections: [mapSection({ address: '섹션 주소', latitude: '37.5', longitude: '127.0' })],
      site_settings: {
        phone: '02-1234-5678',
        email: 'hello@clinic.kr',
        address: '공통 주소 1',
        address_detail: '3층',
        hours_weekday: '09:00 - 18:00',
        hours_saturday: null,
        hours_note: null,
        parking: null,
        ceo: null,
        business_number: null,
        logo_url: null,
        favicon_url: null,
      },
    })
    const ld = buildLocalBusinessJsonLd(site)
    expect(ld.telephone).toBe('02-1234-5678')
    expect(ld.email).toBe('hello@clinic.kr')
    expect((ld.address as Record<string, string>).streetAddress).toBe('공통 주소 1 3층')
    // 좌표는 여전히 섹션에서, 자유 입력 영업시간은 넣지 않는다
    expect(ld.geo).toBeDefined()
    expect(ld).not.toHaveProperty('openingHours')
  })

  it('공통 설정이 없으면 전화 · 이메일을 넣지 않는다', () => {
    const ld = buildLocalBusinessJsonLd(buildSite())
    expect(ld).not.toHaveProperty('telephone')
    expect(ld).not.toHaveProperty('email')
  })

  it('SEO 대표 키워드 배열을 쉼표 구분 문자열로 주입하고, 비면 넣지 않는다 (T-040-A)', () => {
    const withKeywords = buildSite({
      seo_settings: {
        meta_title: null,
        meta_description: null,
        og_image_url: null,
        google_analytics_id: null,
        naver_site_verification: null,
        google_site_verification: null,
        keywords: ['강남 통증의학과', ' 허리 비수술 ', ''],
      },
    })
    expect(buildLocalBusinessJsonLd(withKeywords).keywords).toBe('강남 통증의학과, 허리 비수술')
    const empty = buildSite({
      seo_settings: { ...withKeywords.seo_settings!, keywords: [] },
    })
    expect(buildLocalBusinessJsonLd(empty)).not.toHaveProperty('keywords')
  })

  it('SEO에 keywords가 문자열이어도 쉼표 구분 문자열로 주입한다', () => {
    const site = buildSite({
      seo_settings: {
        meta_title: null,
        meta_description: null,
        og_image_url: null,
        google_analytics_id: null,
        naver_site_verification: null,
        // 현재 타입엔 없지만 백엔드가 향후 내려줄 경우를 대비
        keywords: '강남, 통증의학과, 도수치료',
      } as never,
    })
    expect(buildLocalBusinessJsonLd(site).keywords).toBe('강남, 통증의학과, 도수치료')
  })
})

describe('serializeJsonLd (T-079 XSS 방지)', () => {
  it('테넌트가 주입한 </script> 페이로드가 이스케이프되어 태그 탈출을 막는다', () => {
    const site = buildSite({
      tenant: {
        id: 't-1',
        slug: 'evil',
        name: '</script><img src=x onerror=alert(document.cookie)>',
        template_type: 'GENERAL',
        plan_type: 'BASIC',
        custom_domain: null,
      },
    })
    const html = serializeJsonLd(buildLocalBusinessJsonLd(site))
    // 원시 </script> 시퀀스가 그대로 남으면 안 된다 (대소문자 무관)
    expect(html.toLowerCase()).not.toContain('</script')
    expect(html).not.toContain('<')
    expect(html).not.toContain('>')
    // 이스케이프된 형태로는 포함되어야 한다
    expect(html).toContain('\\u003c/script\\u003e')
    // 여전히 유효한 JSON 이어야 한다
    const parsed = JSON.parse(html)
    expect(parsed.name).toBe('</script><img src=x onerror=alert(document.cookie)>')
  })

  it('메타 설명의 앰퍼샌드/꺾쇠도 이스케이프한다', () => {
    const site = buildSite({
      seo_settings: {
        meta_title: null,
        meta_description: 'A & B <tag>',
        og_image_url: null,
        google_analytics_id: null,
        naver_site_verification: null,
      } as never,
    })
    const html = serializeJsonLd(buildLocalBusinessJsonLd(site))
    expect(html).toContain('\\u0026')
    expect(html).not.toContain('<')
    expect(html).not.toContain('>')
    expect(JSON.parse(html).description).toBe('A & B <tag>')
  })
})
