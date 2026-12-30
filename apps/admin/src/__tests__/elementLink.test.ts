import { describe, expect, it } from 'vitest'
import {
  cleanLink,
  linkBadgeOf,
  linkProblem,
  linkSourceOf,
  linkText,
  parseUrlValue,
  setStyleLink,
  toUrlValue,
  withKind,
} from '@/lib/elementLink'
import { pairedUrlField } from '@/lib/fieldPath'
import type { SectionSetting } from '@/hooks/useSections'

const sid = '11111111-2222-3333-4444-555555555555'
const post = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const set = (field_key: string, field_value: string) => ({ field_key, field_value }) as SectionSetting

describe('요소 링크 도우미 (T-417b)', () => {
  it('주소 칸 글자 ↔ 가는 곳', () => {
    const cases: [string, ReturnType<typeof parseUrlValue>][] = [
      ['page:about', { kind: 'page', page: 'about' }],
      [`post:news:${post}`, { kind: 'post', board: 'news', post }],
      [`#section-${sid}`, { kind: 'anchor', section: sid }],
      ['#consult', { kind: 'consult' }],
      ['tel:021234567', { kind: 'tel', tel: '021234567' }],
      ['mailto:hi@a.test', { kind: 'email', email: 'hi@a.test' }],
      ['https://e.test', { kind: 'url', url: 'https://e.test' }],
    ]
    for (const [value, link] of cases) {
      expect(parseUrlValue(value)).toEqual(link)
      expect(toUrlValue(link!)).toBe(value)
    }
    expect(parseUrlValue('/about')).toBeNull()
    expect(parseUrlValue('')).toBeNull()
    expect(toUrlValue({ kind: 'tel', tel: '02-123-4567' })).toBe('tel:021234567')
    expect(toUrlValue({ kind: 'tel' })).toBeNull()
    expect(toUrlValue({ kind: 'url', url: 'javascript:alert(1)' })).toBeNull()
  })

  it('덜 고른 링크는 저장하지 않게 알린다', () => {
    expect(linkProblem({ kind: 'page' })).toBe('페이지를 골라 주세요.')
    expect(linkProblem({ kind: 'url', url: '//evil.test' })).not.toBeNull()
    expect(linkProblem({ kind: 'tel' })).toBeNull()
    expect(linkProblem({ kind: 'email', email: 'nope' })).not.toBeNull()
    expect(linkProblem({ kind: 'post', board: 'news' })).not.toBeNull()
    expect(linkProblem({ kind: 'consult' })).toBeNull()
  })

  it('종류를 바꾸면 그 종류 값만 · 저장은 빈 값 빼고', () => {
    expect(withKind({ kind: 'page', page: 'about' }, 'url')).toEqual({ kind: 'url' })
    expect(cleanLink({ kind: 'url', url: ' https://e.test ', newTab: false, page: 'x' })).toEqual({ kind: 'url', url: 'https://e.test' })
    const style = setStyleLink({ pc: { paddingTop: 4 } } as never, 'title', { kind: 'consult', page: 'x' })
    expect(style).toEqual({ pc: { paddingTop: 4 }, link: { title: { kind: 'consult' } } })
    expect(setStyleLink(style, 'title', null)).toEqual({ pc: { paddingTop: 4 } })
  })

  it('링크 자리 — 디자인 값 · 템플릿 주소 칸 · 🔒', () => {
    const base = { style: {}, field: 'button_text', urlField: null, urlValue: '' }
    expect(linkSourceOf({ ...base, kind: 'text' })).toEqual({ mode: 'style', link: null })
    expect(linkSourceOf({ ...base, kind: 'button', urlField: 'button_url', urlValue: 'page:about' })).toEqual({
      mode: 'field',
      urlField: 'button_url',
      value: 'page:about',
      link: { kind: 'page', page: 'about' },
    })
    expect(linkSourceOf({ ...base, kind: 'text', boardKind: 'link' })).toEqual({ mode: 'fixed' })
    // 이름만 버튼 같은 글(판은 글)은 디자인 값으로
    expect(linkSourceOf({ ...base, kind: 'button', boardKind: 'text' })).toEqual({ mode: 'style', link: null })
  })

  it('판 표시 · 한 줄', () => {
    const names = { pageTitle: (k: string) => (k === 'about' ? '회사 소개' : null) }
    const common = { sectionId: 's', field: 'f', urlField: null, urlValue: '', names, pageKeys: new Set(['about']) }
    expect(linkBadgeOf({ ...common, boardKind: 'text', style: { link: { f: { kind: 'page', page: 'about' } } } })).toMatchObject({
      icon: '🔗',
      text: '📄 회사 소개 /about',
    })
    expect(linkBadgeOf({ ...common, boardKind: 'text', style: { link: { f: { kind: 'page', page: 'gone' } } } })).toMatchObject({
      icon: '⚠',
      gone: true,
    })
    expect(linkBadgeOf({ ...common, boardKind: 'link', style: {} })).toMatchObject({ icon: '🔒', fixed: true })
    expect(linkBadgeOf({ ...common, boardKind: 'text', style: {} })).toBeNull()
    expect(linkText({ kind: 'url', url: 'https://e.test', newTab: true })).toBe('🌐 https://e.test · 새 탭')
    expect(linkText({ kind: 'tel' })).toBe('📞 대표 번호')
  })

  it('버튼 글과 짝인 주소 칸', () => {
    const settings = [set('button_text', '상담'), set('button_url', '/x'), set('hero_image_url', 'a.png'), set('more_link', '/y')]
    expect(pairedUrlField(settings, 'button_text')).toBe('button_url')
    expect(pairedUrlField(settings, 'more_label')).toBe('more_link')
    expect(pairedUrlField(settings, 'main_title')).toBeNull()
    expect(pairedUrlField([set('cta_text', '가'), set('link_url', '/z')], 'cta_text', true)).toBe('link_url')
    expect(pairedUrlField([set('slides', JSON.stringify([{ title: 'a', link_url: '/a' }]))], 'slides.0.title')).toBe('slides.0.link_url')
  })
})
