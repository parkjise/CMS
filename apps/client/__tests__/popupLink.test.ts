import { afterEach, describe, expect, it, vi } from 'vitest'
import { popupHref } from '@/lib/popupLink'

const { custom } = vi.hoisted(() => ({ custom: { on: false } }))
vi.mock('@/lib/siteHost', () => ({
  onCustomHost: () => custom.on,
  sitePath: (slug: string, path = '') => (custom.on ? path || '/' : `/${slug}${path}`),
}))

// 팝업 링크 — 사이트 안 주소에 사업체 주소를 붙인다 (T-350, 고객 QA 2026-12-18)
describe('popupHref', () => {
  afterEach(() => {
    custom.on = false
  })

  it('사이트 안 주소는 /{slug} 를 붙인다', () => {
    expect(popupHref('sodam', '/winter')).toBe('/sodam/winter')
    expect(popupHref('sodam', '/b/faq?c=1')).toBe('/sodam/b/faq?c=1')
    expect(popupHref('sodam', '/')).toBe('/sodam')
    expect(popupHref('sodam', ' /winter ')).toBe('/sodam/winter')
  })

  it('이미 /{slug} 로 시작하면 두 번 붙이지 않는다', () => {
    expect(popupHref('sodam', '/sodam/winter')).toBe('/sodam/winter')
    expect(popupHref('sodam', '/sodam')).toBe('/sodam')
    // 이름이 겹치는 다른 주소는 사이트 안 주소로
    expect(popupHref('sodam', '/sodamx')).toBe('/sodam/sodamx')
  })

  it('외부 주소 · // 주소 · 상대 주소는 그대로', () => {
    expect(popupHref('sodam', 'https://example.com/a')).toBe('https://example.com/a')
    expect(popupHref('sodam', '//cdn.example.com/a')).toBe('//cdn.example.com/a')
    expect(popupHref('sodam', 'tel:0212345678')).toBe('tel:0212345678')
  })

  it('고객 도메인에서는 slug 없이', () => {
    custom.on = true
    expect(popupHref('sodam', '/winter')).toBe('/winter')
    expect(popupHref('sodam', '/sodam/winter')).toBe('/winter')
    expect(popupHref('sodam', '/sodam')).toBe('/')
  })
})
