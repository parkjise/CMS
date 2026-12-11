import { describe, expect, it } from 'vitest'
import { withPageLinks } from '@/templates/shared/pageLinks'
import type { PublicSection } from '@/lib/publicSite.types'

const section = (settings: PublicSection['settings']): PublicSection => ({
  id: 's1',
  section_type: 'CONTENT_BLOCK',
  label: '',
  display_order: 0,
  is_active: true,
  page_key: 'about',
  settings,
})
const hrefFor = (key: string) => (key === 'gone' ? null : `/demo/${key}`)

describe('page: 링크 (T-314e)', () => {
  it('맨 바깥 칸 · 목록 안 칸 모두 사이트 주소로, 없는 페이지는 #', () => {
    const out = withPageLinks(
      section([
        { field_key: 'primary_url', field_value: 'page:inquiry', value_type: 'STRING' },
        {
          field_key: 'cards',
          field_value: JSON.stringify([{ link_url: 'page:business-products', title: 'page:x' }, { link_url: 'page:gone' }]),
          value_type: 'JSON',
        },
      ]),
      hrefFor,
    )
    expect(out.settings[0].field_value).toBe('/demo/inquiry')
    // 링크 칸(*_url)만 — 글자 칸의 'page:' 는 그대로
    expect(JSON.parse(out.settings[1].field_value ?? '')).toEqual([
      { link_url: '/demo/business-products', title: 'page:x' },
      { link_url: '#' },
    ])
  })

  it('page: 가 없으면 같은 섹션 그대로 · 이상한 키는 바꾸지 않는다', () => {
    const plain = section([{ field_key: 'link_url', field_value: 'https://a.com', value_type: 'STRING' }])
    expect(withPageLinks(plain, hrefFor)).toBe(plain)
    const odd = withPageLinks(section([{ field_key: 'link_url', field_value: 'page:../x', value_type: 'STRING' }]), hrefFor)
    expect(odd.settings[0].field_value).toBe('page:../x')
  })
})
