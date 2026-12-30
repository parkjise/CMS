import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ElementLinks, followElementLink, siteHref } from '@/components/ElementLinks'
import { CONSULT_OPEN_EVENT, resolveElementLink, sectionLinks, type LinkContext } from '@/lib/elementLinks'
import { useEditStore } from '@/lib/editStore'
import type { PublicSection } from '@/lib/publicSite.types'
import { elementLinkContext } from '@/templates/shared/elementLinkContext'

const ctx: LinkContext = elementLinkContext({
  tenantSlug: 'shop',
  pageKeys: new Set(['about', 'inquiry']),
  boards: [{ slug: 'news' }],
  phone: '02-123-4567',
})

const section = (id: string, link: Record<string, unknown>): PublicSection =>
  ({ id, section_type: 'INTRO', label: '소개', display_order: 1, settings: [], style: { link } }) as unknown as PublicSection

describe('요소 링크 주소 (T-417)', () => {
  it('8가지 가는 곳을 이 사이트 주소로', () => {
    expect(resolveElementLink({ kind: 'page', page: 'about' }, ctx)).toEqual({ href: '/shop/about' })
    expect(resolveElementLink({ kind: 'page', page: 'home' }, ctx)).toEqual({ href: '/shop' })
    expect(resolveElementLink({ kind: 'anchor', section: 's2' }, ctx)).toEqual({
      href: '#section-s2',
      action: 'anchor',
      target: 's2',
    })
    expect(resolveElementLink({ kind: 'url', url: 'https://e.test', newTab: true }, ctx)).toEqual({
      href: 'https://e.test',
      newTab: true,
    })
    expect(resolveElementLink({ kind: 'tel' }, ctx)).toEqual({ href: 'tel:021234567' })
    expect(resolveElementLink({ kind: 'tel', tel: '+82 10-1111-2222' }, ctx)).toEqual({ href: 'tel:+821011112222' })
    expect(resolveElementLink({ kind: 'email', email: 'hi@shop.test' }, ctx)).toEqual({ href: 'mailto:hi@shop.test' })
    expect(resolveElementLink({ kind: 'consult' }, ctx)).toEqual({ href: '/shop/inquiry', action: 'consult' })
    expect(resolveElementLink({ kind: 'file', url: 'https://cdn.test/a.pdf' }, ctx)).toEqual({
      href: 'https://cdn.test/a.pdf',
      download: true,
      newTab: true,
    })
    expect(resolveElementLink({ kind: 'post', board: 'news', post: 'p1' }, ctx)).toEqual({ href: '/shop/b/news/p1' })
  })

  it('갈 수 없으면 링크를 달지 않는다 — 없는 페이지 · 번호 없음 · 위험한 주소', () => {
    expect(resolveElementLink({ kind: 'page', page: 'gone' }, ctx)).toBeNull()
    expect(resolveElementLink({ kind: 'tel' }, { ...ctx, phone: '' })).toBeNull()
    expect(resolveElementLink({ kind: 'url', url: 'javascript:alert(1)' }, ctx)).toBeNull()
    expect(resolveElementLink({ kind: 'file', url: '//evil.test/x' }, ctx)).toBeNull()
  })

  it('미리보기 · 고객 도메인 주소 형식을 따른다', () => {
    const preview = elementLinkContext({ tenantSlug: 'shop', previewQuery: 'draft=t', pageKeys: new Set(['about']) })
    expect(resolveElementLink({ kind: 'page', page: 'about' }, preview)?.href).toBe('/shop/preview?draft=t&page=about')
    const domain = elementLinkContext({ tenantSlug: 'shop', noSlug: true, pageKeys: new Set(['about']) })
    expect(resolveElementLink({ kind: 'page', page: 'about' }, domain)?.href).toBe('/about')
    // 문의 페이지가 없으면 간편상담은 창만 (없으면 아무 데도 안 감)
    expect(resolveElementLink({ kind: 'consult' }, domain)).toEqual({ href: '#', action: 'consult' })
  })

  it('섹션들의 링크 목록', () => {
    const links = sectionLinks(
      [section('s1', { title: { kind: 'page', page: 'about' }, sub: { kind: 'page', page: 'gone' } }), section('s2', {})],
      ctx,
    )
    expect(links).toEqual([{ sectionId: 's1', field: 'title', href: '/shop/about' }])
  })
})

describe('홈페이지에 링크 달기 (T-417)', () => {
  const assign = vi.fn()
  beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, assign })
    assign.mockReset()
    useEditStore.setState({ isEditMode: false, isPreview: false })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  const page = () =>
    render(
      <div>
        <h2 data-section-id="s1" data-field="title">
          제목
        </h2>
        <a href="/x">
          <span data-section-id="s1" data-field="btn">
            버튼
          </span>
        </a>
        <p data-section-id="s1" data-field="body">
          글 <a href="/inline">안 링크</a>
        </p>
        <ElementLinks
          links={[
            { sectionId: 's1', field: 'title', href: '/shop/about' },
            { sectionId: 's1', field: 'btn', href: '/shop/nope' },
            { sectionId: 's1', field: 'body', href: '/shop/body' },
          ]}
        />
      </div>,
    )

  it('글을 누르면 그 주소로, 링크 역할 · Tab 으로 갈 수 있게', () => {
    const { getByText } = page()
    const title = getByText('제목')
    expect(title.getAttribute('role')).toBe('link')
    expect(title.getAttribute('tabindex')).toBe('0')
    fireEvent.click(title)
    expect(assign).toHaveBeenCalledWith('/shop/about')
    assign.mockReset()
    fireEvent.keyDown(title, { key: 'Enter' })
    expect(assign).toHaveBeenCalledWith('/shop/about')
  })

  it('템플릿 링크 안 칸 · 글 안 링크는 그 링크가 먼저', () => {
    const { getByText } = page()
    expect(getByText('버튼').hasAttribute('data-element-link')).toBe(false)
    fireEvent.click(getByText('안 링크'))
    expect(assign).not.toHaveBeenCalled()
  })

  it('편집 모드에서는 달지 않는다', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const { getByText } = page()
    expect(getByText('제목').hasAttribute('role')).toBe(false)
    fireEvent.click(getByText('제목'))
    expect(assign).not.toHaveBeenCalled()
  })

  it('글 · 덮개가 얹힌 배경 사진 — 누른 자리 아래 사진 링크로', () => {
    render(
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element -- 테스트용 사진 칸 */}
        <img alt="" data-section-id="s3" data-field="bg_image_url" />
        <div className="overlay">덮개</div>
        <a href="/menu">메뉴</a>
        <ElementLinks links={[{ sectionId: 's3', field: 'bg_image_url', href: '/shop/about' }]} />
      </div>,
    )
    const img = document.querySelector('img') as HTMLImageElement
    const overlay = document.querySelector('.overlay') as HTMLElement
    const menu = document.querySelector('a[href="/menu"]') as HTMLElement
    document.elementsFromPoint = vi.fn(() => [overlay, img])
    fireEvent.click(overlay)
    expect(assign).toHaveBeenCalledWith('/shop/about')
    assign.mockReset()
    // 위에 있는 링크 · 버튼은 그것이 먼저
    document.elementsFromPoint = vi.fn(() => [menu, img])
    fireEvent.click(menu)
    expect(assign).not.toHaveBeenCalled()
  })

  it('나중에 그려진 칸에도 단다', async () => {
    render(<ElementLinks links={[{ sectionId: 's9', field: 'img', href: '/shop/about' }]} />)
    const img = document.createElement('img')
    img.setAttribute('data-section-id', 's9')
    img.setAttribute('data-field', 'img')
    await act(async () => {
      document.body.appendChild(img)
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(img.getAttribute('role')).toBe('link')
  })
})

describe('가는 방법 (T-417)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('간편상담 — 창이 열리면 문의 페이지로 가지 않는다', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    const onOpen = (e: Event) => e.preventDefault()
    window.addEventListener(CONSULT_OPEN_EVENT, onOpen)
    followElementLink({ sectionId: 's', field: 'f', href: '/shop/inquiry', action: 'consult' })
    expect(assign).not.toHaveBeenCalled()
    window.removeEventListener(CONSULT_OPEN_EVENT, onOpen)
    followElementLink({ sectionId: 's', field: 'f', href: '/shop/inquiry', action: 'consult' })
    expect(assign).toHaveBeenCalledWith('/shop/inquiry')
  })

  it('섹션으로 내려가기', () => {
    const target = document.createElement('section')
    target.setAttribute('data-section-root', 's2')
    target.scrollIntoView = vi.fn()
    document.body.appendChild(target)
    followElementLink({ sectionId: 's', field: 'f', href: '#section-s2', action: 'anchor', target: 's2' })
    expect(target.scrollIntoView).toHaveBeenCalled()
    target.remove()
  })

  it('새 창 · 내려받기는 새 탭으로', () => {
    const clicks: HTMLAnchorElement[] = []
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this)
    })
    followElementLink({ sectionId: 's', field: 'f', href: 'https://cdn.test/a.pdf', download: true, newTab: true })
    expect(clicks[0].target).toBe('_blank')
    expect(clicks[0].rel).toBe('noopener noreferrer')
    expect(clicks[0].hasAttribute('download')).toBe(true)
    spy.mockRestore()
  })
})

describe('템플릿 주소 칸의 링크 값 (T-417b)', () => {
  const sid = '11111111-2222-3333-4444-555555555555'
  const post = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
  afterEach(() => {
    vi.unstubAllGlobals()
    useEditStore.setState({ isEditMode: false, isPreview: false })
  })

  it('page: · post: 주소를 사이트 주소로, 모르는 곳은 #', () => {
    const pages = { about: '/shop/about' }
    const posts = { news: '/shop/b/news/__post__' }
    expect(siteHref('page:about', pages, posts)).toBe('/shop/about')
    expect(siteHref('page:gone', pages, posts)).toBe('#')
    expect(siteHref(`post:news:${post}`, pages, posts)).toBe(`/shop/b/news/${post}`)
    expect(siteHref(`post:old:${post}`, pages, posts)).toBe('#')
    expect(siteHref('https://e.test', pages, posts)).toBeNull()
  })

  it('버튼 주소를 바꿔 달고, 섹션 · 문의 창 주소는 가로챈다', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    const target = document.createElement('section')
    target.setAttribute('data-section-root', sid)
    target.scrollIntoView = vi.fn()
    document.body.appendChild(target)
    const { getByText, unmount } = render(
      <div>
        <a href="page:about">페이지</a>
        <a href={`#section-${sid}`}>내려가기</a>
        <a href="#consult">상담</a>
        <ElementLinks links={[]} pages={{ about: '/shop/about' }} consultHref="/shop/inquiry" />
      </div>,
    )
    expect(getByText('페이지').getAttribute('href')).toBe('/shop/about')
    fireEvent.click(getByText('내려가기'))
    expect(target.scrollIntoView).toHaveBeenCalled()
    fireEvent.click(getByText('상담'))
    expect(assign).toHaveBeenCalledWith('/shop/inquiry')
    unmount()
    target.remove()
  })

  it('편집 모드에서는 주소를 바꾸지 않는다 (고친 값이 원래 글자로 저장되게)', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const { getByText } = render(
      <div>
        <a href="page:about">페이지</a>
        <ElementLinks links={[]} pages={{ about: '/shop/about' }} />
      </div>,
    )
    expect(getByText('페이지').getAttribute('href')).toBe('page:about')
  })
})
