import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cardsCss } from '@/lib/cardGroup'
import {
  SLIDE_DEFAULT,
  SLIDE_SHOW_EVENT,
  parseSlideMark,
  readSlide,
  sectionSlide,
  slideMark,
  startCardSlides,
} from '@/lib/cardSlide'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { TourSlider } from '@/templates/luma/components/blocks/TourSlider'
import { DoctorSlider } from '@/templates/luma/components/blocks/DoctorSlider'

const SID = '11111111-2222-3333-4444-555555555555'

describe('카드 슬라이드 값 (T-411c)', () => {
  it('읽기 · 표시 왕복 — 모르는 값은 기본', () => {
    expect(readSlide(null)).toBeNull()
    const s = readSlide({ fx: 'fade', auto: 99, dots: false })!
    expect(s).toEqual({ fx: 'fade', auto: 15, arrows: true, dots: false, loop: true, drag: true })
    expect(slideMark(s)).toBe('"fade 15 1 0 1 1"')
    expect(parseSlideMark(slideMark(s))).toEqual(s)
    expect(parseSlideMark('엉뚱')).toEqual(SLIDE_DEFAULT)
    expect(sectionSlide({ cards: { slide: { auto: 3 } } })?.auto).toBe(3)
    expect(sectionSlide({ cards: {} })).toBeNull()
  })

  it('기기마다 슬라이드 배치 — 한 번에 보일 수 · 간격, 템플릿 원래 슬라이드는 빼고', () => {
    const css = sectionStyleCss(
      SID,
      { mobile: { listMode: 'slide', columns: 2, gap: 16 }, pc: { columns: 3 } },
      'code'
    )
    const phone = css.slice(css.indexOf('(max-width: 767px)'))
    expect(phone).toContain(
      ':not([data-style-slider]){--cms-slide:1;--cms-per:2;display:flex !important'
    )
    expect(phone).toContain('flex:0 0 calc((100% - 16px) / 2) !important')
    // 슬라이드 기기에선 칸 수 규칙을 쓰지 않는다
    expect(phone).not.toContain('grid-template-columns:repeat(2')
    expect(css.slice(0, css.indexOf('(max-width: 767px)'))).toContain(
      'grid-template-columns:repeat(3,minmax(0,1fr))'
    )
  })

  it('넘기기 값은 목록 표시로, 화살표 · 진행 끄기는 템플릿 슬라이드에도', () => {
    const css = cardsCss(
      { slide: { fx: 'slide', auto: 4, arrows: false, dots: false } },
      null,
      '[data-section-root="x"]'
    )
    expect(css).toContain(
      '[data-section-root="x"] [data-style-grid]{--cms-slide-set:"slide 4 0 0 1 1"}'
    )
    expect(css).toContain('[data-section-root="x"] [data-slider-arrows]{display:none !important}')
    expect(css).toContain('[data-section-root="x"] [data-slider-dots]{display:none !important}')
  })
})

describe('카드 슬라이드 움직임 (T-411c)', () => {
  // jsdom 은 화면이 숨은 것으로 친다 — 저절로 넘기기를 보려면 보이게
  beforeEach(() => vi.spyOn(document, 'hidden', 'get').mockReturnValue(false))
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  const page = (set: string, cards = 4) => {
    document.body.innerHTML = `<section data-section-root="${SID}"><ul data-style-grid style='--cms-slide:1;--cms-per:2;--cms-slide-set:${set}'>${'<li>카드</li>'.repeat(cards)}</ul></section>`
    const grid = document.querySelector('ul') as HTMLElement
    Array.from(grid.children).forEach((c, i) =>
      Object.defineProperty(c, 'offsetLeft', { value: i * 100 })
    )
    grid.scrollTo = vi.fn() as never
    return grid
  }

  it('화살표 · 점 — 장 수 = 카드 - 보일 수 + 1, 끝나면 처음으로', async () => {
    const grid = page('"slide 0 1 1 1 1"')
    const stop = startCardSlides(document, false)
    const ui = document.querySelector('[data-cms-slide-ui]') as HTMLElement
    expect(ui).not.toBeNull()
    expect(ui.querySelectorAll('.cms-slide-ui__dot')).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: '다음 카드' }))
    expect(grid.scrollTo).toHaveBeenLastCalledWith({ left: 100, behavior: 'smooth' })
    expect(screen.getByRole('button', { name: '2번째 카드로' })).toHaveAttribute('aria-current')
    await userEvent.click(screen.getByRole('button', { name: '3번째 카드로' }))
    await userEvent.click(screen.getByRole('button', { name: '다음 카드' }))
    expect(grid.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' })
    // 판에서 고른 카드로
    document.dispatchEvent(
      new CustomEvent(SLIDE_SHOW_EVENT, { detail: { sectionId: SID, index: 3 } })
    )
    expect(grid.scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'auto' })
    stop()
    expect(document.querySelector('[data-cms-slide-ui]')).toBeNull()
  })

  it('처음으로 꺼짐 · 서서히(한 장씩) · 저절로 넘기기, 판에서는 멈춤', () => {
    vi.useFakeTimers()
    const grid = page('"fade 3 1 0 0 1"')
    let stop = startCardSlides(document, false)
    expect(grid.classList.contains('cms-slide-fade')).toBe(true)
    expect(grid.children[0].classList.contains('cms-slide-cur')).toBe(true)
    expect(screen.getByRole('button', { name: '이전 카드' })).toBeDisabled()
    expect(document.querySelector('.cms-slide-ui__dots')).toBeNull()
    vi.advanceTimersByTime(3000)
    expect(grid.children[1].classList.contains('cms-slide-cur')).toBe(true)
    vi.advanceTimersByTime(9000)
    // 4장에서 멈춘다
    expect(grid.children[3].classList.contains('cms-slide-cur')).toBe(true)
    expect(screen.getByRole('button', { name: '다음 카드' })).toBeDisabled()
    stop()
    expect(grid.classList.contains('cms-slide-fade')).toBe(false)
    stop = startCardSlides(document, true)
    expect(grid.classList.contains('cms-slide-nodrag')).toBe(true)
    vi.advanceTimersByTime(6000)
    expect(grid.children[0].classList.contains('cms-slide-cur')).toBe(true)
    stop()
  })

  it('슬라이드 표시가 없으면 그대로', () => {
    document.body.innerHTML = `<ul data-style-grid><li>a</li><li>b</li></ul>`
    const stop = startCardSlides(document, false)
    expect(document.querySelector('[data-cms-slide-ui]')).toBeNull()
    stop()
  })
})

describe('템플릿 원래 슬라이드 (T-411c)', () => {
  beforeEach(() => vi.spyOn(document, 'hidden', 'get').mockReturnValue(false))
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('둘러보기 — 화살표 · 진행 끄기, 표시', () => {
    const { container } = render(
      <TourSlider
        head={<h2>둘러보기</h2>}
        cards={[<p key="a">a</p>, <p key="b">b</p>]}
        label="둘러보기"
        slide={{ ...SLIDE_DEFAULT, arrows: false, dots: false }}
      />
    )
    expect(container.querySelector('[data-style-slider]')?.getAttribute('data-style-slider')).toBe(
      'auto arrows dots loop drag'
    )
    expect(container.querySelector('[data-slider-off]')?.getAttribute('data-slider-off')).toBe(
      'loop'
    )
    expect(container.querySelector('[data-slider-arrows]')).toHaveAttribute('hidden')
    expect(container.querySelector('[data-slider-dots]')).toHaveAttribute('hidden')
  })

  it('의료진 — 저절로 넘기기 · 처음으로 꺼지면 끝에서 멈춤', () => {
    vi.useFakeTimers()
    const { container } = render(
      <DoctorSlider
        head={<h2>의료진</h2>}
        names={['가', '나']}
        slides={[<p key="a">가</p>, <p key="b">나</p>]}
        note={null}
        slide={{ ...SLIDE_DEFAULT, auto: 2, loop: false }}
      />
    )
    const active = () =>
      Array.from(container.querySelectorAll('.luma-doc')).findIndex((x) =>
        x.classList.contains('is-active')
      )
    expect(active()).toBe(0)
    expect(screen.getByRole('button', { name: '이전 의료진' })).toBeDisabled()
    act(() => vi.advanceTimersByTime(2000))
    expect(active()).toBe(1)
    act(() => vi.advanceTimersByTime(4000))
    expect(active()).toBe(1)
  })
})

describe('판에서 템플릿 슬라이드 고르기 (T-411c)', () => {
  it('처음 누르면 슬라이드 묶음, 고른 채 누르면 칸 · 고칠 수 있는 값', async () => {
    const { pickTarget, sliderOf, targetElements, targetKindLabel, CARDS_FIELD } =
      await import('@/lib/designBridge')
    document.body.innerHTML = `<section data-section-root="${SID}"><div data-style-slider="auto arrows bogus" data-slider-off="loop"><h3 data-section-id="${SID}" data-field="items.0.title">공간</h3></div></section>`
    const title = document.querySelector('h3') as Element
    expect(sliderOf(title)).toMatchObject({
      sectionId: SID,
      can: ['auto', 'arrows'],
      off: ['loop'],
    })
    const group = pickTarget(title, null)
    expect(group).toEqual({ sectionId: SID, field: CARDS_FIELD })
    expect(pickTarget(title, group)).toEqual({ sectionId: SID, field: 'items.0.title' })
    expect(pickTarget(title, null, true)).toEqual({ sectionId: SID, field: 'items.0.title' })
    const els = targetElements(document, group!)
    expect(els.map((e) => e.tagName)).toEqual(['DIV'])
    expect(targetKindLabel(els[0], CARDS_FIELD)).toBe('템플릿 슬라이드')
    document.body.innerHTML = ''
  })
})
