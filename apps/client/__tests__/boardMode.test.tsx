import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import {
  boardViewportHeight,
  freezeViewportUnits,
  itemIndexOf,
  measureBoard,
  pageBox,
  pinFixed,
  replaceViewportUnits,
  showSlide,
  eagerMedia,
  type BoardLayout,
} from '@/lib/boardMode'
import { parseDesignMessage, designMessage, MAX_EDIT_VALUE } from '@/lib/designBridge'
import { BoardMode } from '@/components/design/BoardMode'

const ADMIN = 'http://localhost:3001'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-board-mode')
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** jsdom 은 자리를 재지 않는다 — 요소마다 상자를 정해 준다 */
function place(el: Element, top: number, left: number, width: number, height: number) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    top,
    left,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect)
}

describe('판 화면 높이', () => {
  it('주소 값이 있으면 그 값, 없거나 이상하면 폭으로 PC 900 · 휴대폰 844', () => {
    expect(boardViewportHeight('700', 1440)).toBe(700)
    expect(boardViewportHeight(undefined, 1440)).toBe(900)
    expect(boardViewportHeight(null, 390)).toBe(844)
    expect(boardViewportHeight('abc', 390)).toBe(844)
    expect(boardViewportHeight('99999', 1440)).toBe(900)
  })

  it('vh · svh · dvh 를 px 로 바꾼다 — calc 안도', () => {
    expect(replaceViewportUnits('100vh', 900)).toBe('900px')
    expect(replaceViewportUnits('calc(100svh - 80px)', 900)).toBe('calc(900px - 80px)')
    expect(replaceViewportUnits('50dvh', 844)).toBe('422px')
    expect(replaceViewportUnits('12px', 900)).toBe('12px')
  })

  it('스타일시트 · 인라인 스타일의 화면 높이를 고정한다 — 미디어 안 규칙도, 두 번 바꾸지 않는다', () => {
    document.head.innerHTML =
      '<style>.hero{min-height:100vh}@media (min-width:1px){.sub{height:50vh}}.x{color:red}</style>'
    document.body.innerHTML = '<div id="a" style="height: 80vh"></div>'
    const seen = new WeakSet<object>()
    expect(freezeViewportUnits(document, 900, seen)).toBe(3)
    const sheet = document.styleSheets[0]
    expect((sheet.cssRules[0] as CSSStyleRule).style.minHeight).toBe('900px')
    expect(((sheet.cssRules[1] as CSSMediaRule).cssRules[0] as CSSStyleRule).style.height).toBe('450px')
    expect((document.getElementById('a') as HTMLElement).style.height).toBe('720px')
    expect(freezeViewportUnits(document, 900, seen)).toBe(0)
  })

  it('멈춤 CSS 시트는 건드리지 않는다', () => {
    document.head.innerHTML = '<style data-design-freeze>.a{height:100vh}</style>'
    expect(freezeViewportUnits(document, 900)).toBe(0)
  })
})

describe('붙은 요소', () => {
  it('위에 붙은 헤더는 위에, 아래에 붙은 퀵메뉴는 첫 화면 바닥에서 같은 거리로', () => {
    document.body.innerHTML =
      '<header id="h" style="position:fixed;top:0"></header><div id="q" style="position:fixed;bottom:20px"></div>'
    const q = document.getElementById('q') as HTMLElement
    Object.defineProperty(q, 'offsetHeight', { value: 100 })
    expect(pinFixed(document, 900)).toBe(2)
    const h = document.getElementById('h') as HTMLElement
    expect(h.style.position).toBe('absolute')
    expect(h.style.top).toBe('0px')
    expect(q.style.position).toBe('absolute')
    expect(q.style.top).toBe('780px')
    // 다시 불러도 그대로
    expect(pinFixed(document, 900)).toBe(0)
  })

  it('위 · 아래 둘 다 정한 덮개는 첫 화면 높이로', () => {
    document.body.innerHTML = '<div id="d" style="position:fixed;top:0;bottom:0"></div>'
    pinFixed(document, 844)
    expect((document.getElementById('d') as HTMLElement).style.height).toBe('844px')
  })

  it('편집 도구 덮개는 그대로', () => {
    document.body.innerHTML =
      '<div id="o" style="position:fixed;z-index:2147483646"></div><div id="i" data-board-ignore style="position:fixed"></div>'
    expect(pinFixed(document, 900)).toBe(0)
    expect((document.getElementById('o') as HTMLElement).style.position).toBe('fixed')
  })

  it('늦게 불러오는 사진을 바로', () => {
    document.body.innerHTML = '<img loading="lazy" src="a.jpg"><img src="b.jpg">'
    expect(eagerMedia(document)).toBe(1)
    expect(document.querySelector('img')?.getAttribute('loading')).toBe('eager')
  })
})

describe('자리 재기', () => {
  it('상자를 페이지 기준으로', () => {
    expect(pageBox({ top: 10, left: 5, width: 100.04, height: 20 }, 0, 300)).toEqual({
      top: 310,
      left: 5,
      width: 100,
      height: 20,
    })
  })

  it('칸 이름에서 목록 순번', () => {
    expect(itemIndexOf('slides.2.title')).toBe(2)
    expect(itemIndexOf('items.0')).toBe(0)
    expect(itemIndexOf('main_title')).toBeUndefined()
  })

  function slideDoc() {
    document.body.innerHTML = `
      <header id="hd"></header>
      <section data-section-root="s1" data-section-type="HERO">
        <div class="swiper">
          <div class="swiper-slide swiper-slide-duplicate" data-swiper-slide-index="2">
            <h2 data-section-id="s1" data-field="slides.2.title">복사본</h2>
          </div>
          <div class="swiper-slide" data-swiper-slide-index="0">
            <h2 id="t0" data-section-id="s1" data-field="slides.0.title">첫 장</h2>
            <img id="i0" data-section-id="s1" data-field="slides.0.image" data-editable="image">
          </div>
          <div class="swiper-slide" data-swiper-slide-index="1">
            <a href="/x"><span id="b1" data-section-id="s1" data-field="slides.1.button_text">버튼</span></a>
          </div>
          <div class="swiper-slide" data-swiper-slide-index="2"></div>
        </div>
      </section>
      <section data-section-root="s2"><p id="p" data-section-id="s2" data-field="description">글</p></section>
      <footer id="ft"></footer>
      <a id="fl" data-floating-key="quick_menu" href="#">빠른 메뉴</a>`
    place(document.getElementById('hd')!, 0, 0, 1440, 80)
    place(document.querySelector('[data-section-root="s1"]')!, 0, 0, 1440, 900)
    place(document.querySelector('[data-section-root="s2"]')!, 900, 0, 1440, 400)
    place(document.getElementById('t0')!, 300, 100, 600, 60)
    place(document.getElementById('i0')!, 0, 0, 1440, 900)
    place(document.getElementById('b1')!, 400, 100, 120, 44)
    place(document.getElementById('p')!, 980, 120, 500, 40)
    place(document.getElementById('ft')!, 1300, 0, 1440, 200)
    place(document.getElementById('fl')!, 780, 1340, 60, 60)
    const swiper = document.querySelector('.swiper') as Element & { swiper?: unknown }
    const sw = { params: { loop: true }, realIndex: 1, slideToLoop: vi.fn(), slideTo: vi.fn() }
    swiper.swiper = sw
    return sw
  }

  it('섹션 · 칸 · 슬라이드 · 헤더 · 푸터 · 떠 있는 요소 자리를 모두 담는다', () => {
    slideDoc()
    const layout = measureBoard(document, 900)
    expect(layout.viewport).toBe(900)
    expect(layout.sections.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(layout.sections[0]).toMatchObject({ type: 'HERO', slides: { count: 3, current: 1 } })
    expect(layout.sections[1].slides).toBeUndefined()
    // 복사본 칸은 빼고, 크기 0 인 칸(jsdom 기본)도 뺀다
    expect(layout.fields.map((f) => f.field)).toEqual([
      'slides.0.title',
      'slides.0.image',
      'slides.1.button_text',
      'description',
    ])
    expect(layout.fields[0]).toMatchObject({ kind: 'text', slide: 0, item: 0, box: { top: 300, left: 100 } })
    expect(layout.fields[1].kind).toBe('image')
    expect(layout.fields[2]).toMatchObject({ kind: 'link', slide: 1, item: 1 })
    expect(layout.fields[3].slide).toBeUndefined()
    expect(layout.header).toMatchObject({ height: 80 })
    expect(layout.footer).toMatchObject({ top: 1300 })
    expect(layout.floating).toEqual([{ key: 'quick_menu', box: { top: 780, left: 1340, width: 60, height: 60 } }])
  })

  it('헤더 · 푸터가 하는 디자인 칸을 알린다 (T-413c) — 없으면 null', () => {
    slideDoc()
    expect(measureBoard(document, 900).supports).toEqual({ header: null, footer: null })
    document.getElementById('hd')!.setAttribute('data-header-supports', 'bg color  height')
    document.getElementById('ft')!.setAttribute('data-footer-supports', '')
    expect(measureBoard(document, 900).supports).toEqual({ header: ['bg', 'color', 'height'], footer: [] })
  })

  it('슬라이드 장 바꾸기 — 돌려 보기면 진짜 번호로, 없는 장 · 없는 섹션은 false', () => {
    const sw = slideDoc()
    expect(showSlide(document, 's1', 2)).toBe(true)
    expect(sw.slideToLoop).toHaveBeenCalledWith(2, 0)
    expect(showSlide(document, 's1', 3)).toBe(false)
    expect(showSlide(document, 's1', -1)).toBe(false)
    expect(showSlide(document, 's2', 0)).toBe(false)
    expect(showSlide(document, 'nope', 0)).toBe(false)
  })
})

describe('메시지', () => {
  it('자리(layout)는 긴 값도 받고, 다른 메시지는 지금 한도 그대로', () => {
    const long = 'x'.repeat(MAX_EDIT_VALUE + 10)
    expect(parseDesignMessage(designMessage('layout', null, null, { value: long }))?.value).toBe(long)
    expect(parseDesignMessage(designMessage('edit', 's', 'f', { value: long }))?.value).toBeUndefined()
    expect(parseDesignMessage(designMessage('slide', 's1', null, { value: '2' }))?.type).toBe('slide')
  })
})

describe('판 모드 부품', () => {
  function framed() {
    const parent = { postMessage: vi.fn() }
    vi.spyOn(window, 'parent', 'get').mockReturnValue(parent as unknown as Window)
    return parent
  }

  it('iframe 밖(방문자 화면)에서는 아무것도 하지 않는다', () => {
    render(<BoardMode adminUrl={ADMIN} />)
    expect(document.documentElement.hasAttribute('data-board-mode')).toBe(false)
    expect(document.querySelector('style[data-design-freeze="board"]')).toBeNull()
  })

  it('관리자 화면 안이면 판 표시 · CSS 를 넣고 자리를 보낸다, 끄면 되돌린다', () => {
    const parent = framed()
    document.body.innerHTML = '<section data-section-root="s1"></section>'
    const { unmount } = render(<BoardMode adminUrl={ADMIN} viewport="900" />)
    expect(document.documentElement.hasAttribute('data-board-mode')).toBe(true)
    expect(document.querySelector('style[data-design-freeze="board"]')).not.toBeNull()
    const sent = parent.postMessage.mock.calls.find(([m]) => m.type === 'layout')
    expect(sent?.[1]).toBe(ADMIN)
    const layout = JSON.parse(sent?.[0].value) as BoardLayout
    expect(layout.viewport).toBe(900)
    expect(layout.sections.map((s) => s.id)).toEqual(['s1'])
    unmount()
    expect(document.documentElement.hasAttribute('data-board-mode')).toBe(false)
    expect(document.querySelector('style[data-design-freeze="board"]')).toBeNull()
  })

  it('같은 자리는 다시 보내지 않고, 바뀌면 다시 보낸다', async () => {
    vi.useFakeTimers()
    const parent = framed()
    document.body.innerHTML = '<section data-section-root="s1"></section>'
    render(<BoardMode adminUrl={ADMIN} />)
    const count = () => parent.postMessage.mock.calls.filter(([m]) => m.type === 'layout').length
    const first = count()
    vi.advanceTimersByTime(3000)
    expect(count()).toBe(first)
    const extra = document.createElement('section')
    extra.setAttribute('data-section-root', 's2')
    document.body.appendChild(extra)
    await Promise.resolve()
    vi.advanceTimersByTime(500)
    expect(count()).toBe(first + 1)
  })

  it('화면이 계속 바뀌어도 오래 미루지 않고 보낸다', async () => {
    vi.useFakeTimers()
    const parent = framed()
    document.body.innerHTML = '<section data-section-root="s1"></section>'
    render(<BoardMode adminUrl={ADMIN} />)
    const count = () => parent.postMessage.mock.calls.filter(([m]) => m.type === 'layout').length
    vi.advanceTimersByTime(3000)
    const first = count()
    const s = document.querySelector('section') as HTMLElement
    // 100ms 마다 조금씩 바뀐다 — 120ms 기다림이 매번 다시 시작돼도
    for (let i = 0; i < 8; i += 1) {
      const extra = document.createElement('div')
      extra.setAttribute('data-section-root', `x${i}`)
      document.body.appendChild(extra)
      s.className = `c${i}`
      await Promise.resolve()
      vi.advanceTimersByTime(100)
    }
    expect(count()).toBeGreaterThan(first)
  })

  it('판 안 휠은 막고 관리자에게 넘긴다 — ⌘ 이면 확대 표시', () => {
    const parent = framed()
    document.body.innerHTML = '<section data-section-root="s1"></section>'
    render(<BoardMode adminUrl={ADMIN} />)
    const e = new WheelEvent('wheel', { deltaX: 3, deltaY: 40, clientX: 100, clientY: 200, metaKey: true, cancelable: true })
    window.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
    const sent = parent.postMessage.mock.calls.find(([m]) => m.type === 'wheel')
    expect(sent?.[1]).toBe(ADMIN)
    expect(JSON.parse(sent?.[0].value)).toEqual({ dx: 3, dy: 40, x: 100, y: 200, zoom: true })
  })

  it('허락한 관리자 주소의 슬라이드 요청만 따른다', () => {
    framed()
    document.body.innerHTML =
      '<section data-section-root="s1"><div class="swiper"><div class="swiper-slide"></div><div class="swiper-slide"></div></div></section>'
    const el = document.querySelector('.swiper') as Element & { swiper?: unknown }
    const slideTo = vi.fn()
    el.swiper = { slideTo, params: {} }
    render(<BoardMode adminUrl={ADMIN} />)
    const msg = designMessage('slide', 's1', null, { value: '1' })
    window.dispatchEvent(new MessageEvent('message', { data: msg, origin: 'https://evil.example' }))
    expect(slideTo).not.toHaveBeenCalled()
    window.dispatchEvent(new MessageEvent('message', { data: msg, origin: ADMIN }))
    expect(slideTo).toHaveBeenCalledWith(1, 0)
  })
})
