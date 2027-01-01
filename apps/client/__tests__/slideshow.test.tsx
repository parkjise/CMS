/**
 * 섹션 슬라이드 설정 (T-412) — 읽기 · 스타일 · 숨긴 장 · 올리바 효과 · 판에서 장 바꾸기
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections } from '@/templates/shared/resolveSections'
import type { ResolvedSection } from '@/templates/shared/contracts'
import { popupGate } from '@/templates/shared/popup/popupGate'
import { readSlideshow, slideshowCss, swiperEffect, withDefaults } from '@/lib/slideshow'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { measureBoard, showSlide } from '@/lib/boardMode'

const made: Record<string, unknown>[] = []
vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    slides: HTMLElement[] = []
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
    params: Record<string, unknown>
    constructor(_el: unknown, params: Record<string, unknown>) {
      this.params = params
      made.push(params)
    }
  },
}))
vi.mock('swiper/modules', () => ({
  A11y: {},
  Autoplay: {},
  EffectCreative: {},
  EffectFade: {},
  Navigation: {},
  Pagination: {},
}))
vi.mock('gsap', () => ({
  default: { fromTo: vi.fn(), set: vi.fn(), registerPlugin: vi.fn() },
  gsap: {},
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))

import { Hero as OlivaHero } from '@/templates/oliva/components/sections/Hero'
import { HeroSlider } from '@/templates/dyna/components/sections/HeroSlider'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})
afterEach(() => {
  vi.useRealTimers()
  popupGate.set(false)
  made.length = 0
})

const oliva = resolvePageSections(olivaManifest, olivaSample, [], 'home')
const dyna = resolvePageSections(dynaManifest, dynaSample, [], 'home')
const heroOf = (list: ResolvedSection[]) =>
  list.find((s) => s.section.section_type === 'HERO_SLIDER') as ResolvedSection
const withStyle = (
  item: ResolvedSection,
  style: object,
  list?: { key: string; value: unknown }
): ResolvedSection => ({
  ...item,
  section: {
    ...item.section,
    style,
    settings: list
      ? [
          ...item.section.settings.filter((s) => s.field_key !== list.key),
          { field_key: list.key, field_value: JSON.stringify(list.value), value_type: 'JSON' },
        ]
      : item.section.settings,
  },
})

describe('읽기 · 스타일', () => {
  it('맞는 값만 읽고, 비운 값은 템플릿 처음 값', () => {
    const show = readSlideshow({
      slideshow: {
        fx: 'flip',
        speed: 50,
        auto: 99,
        arrows: 'top',
        pager: 'bar',
        text: { kind: 'enter', fx: 'up' },
        x: 1,
      },
    })
    expect(show.fx).toBe('flip')
    expect(show.speed).toBe(200)
    expect(show.auto).toBe(15)
    expect(show.arrows).toBeUndefined()
    expect(show.pager).toBe('bar')
    expect(show.text?.fx).toBe('up')
    expect(
      readSlideshow({ slideshow: { text: { kind: 'scroll', sfx: 'grow' } } }).text
    ).toBeUndefined()
    const all = withDefaults(
      { auto: 0 },
      {
        fx: 'fade',
        speed: 900,
        auto: 5,
        pause: true,
        drag: false,
        loop: true,
        arrows: 'none',
        pager: 'dots',
        play: false,
      }
    )
    expect(all.auto).toBe(0)
    expect(all.fx).toBe('fade')
  })

  it('다이나 효과 — 서서히 · 천천히 다가가기는 fade, 나머지 셋은 creative', () => {
    expect(swiperEffect('slide')).toEqual({ effect: 'slide' })
    expect(swiperEffect('kenburns').effect).toBe('fade')
    for (const fx of ['zoom', 'cover', 'flip'] as const)
      expect(swiperEffect(fx).effect).toBe('creative')
  })

  it('화살표 · 몇 번째 표시 · 재생 단추 · 글 움직임 · 높이', () => {
    const css = slideshowCss('[data-section-root="s"]', {
      slideshow: {
        arrows: 'none',
        pager: 'number',
        play: false,
        fx: 'kenburns',
        text: { kind: 'enter', fx: 'up' },
      },
    })
    expect(css).toContain('[data-slide-arrow]{display:none !important}')
    expect(css).toContain(
      '[data-slide-pager]:not([data-slide-pager~="number"]){display:none !important}'
    )
    expect(css).toContain('[data-slide-play]{display:none !important}')
    expect(css).toContain('cms-kenburns')
    expect(css).toContain('[data-slide-changed]')
    expect(css).toContain('[data-slide-text="2"]')
    expect(slideshowCss('[x]', {})).toBe('')
    expect(css).toContain("[data-slide-total]::before{content:'/ '")
    expect(slideshowCss('[x]', { slideshow: { auto: 0, play: true } })).toContain(
      '[data-slide-play]{display:none'
    )
    const side = slideshowCss('[x]', { slideshow: { arrows: 'side' } })
    expect(side).toContain('[data-slide-arrow="prev"]{left:24px')
    const full = sectionStyleCss('0000aaaa-1111', {
      pc: { slideHeight: 0 },
      mobile: { slideHeight: 480 },
    })
    expect(full).toContain('height:100svh')
    expect(full).toContain('height:480px')
    // 240 보다 낮은 값은 무시
    expect(sectionStyleCss('0000aaaa-1111', { pc: { slideHeight: 100 } })).not.toContain(
      '[data-style-slideshow]{height'
    )
  })
})

describe('올리바 메인 사진', () => {
  const slides = [
    { image_url: '/a.jpg', alt: '가', quote: 'first' },
    { image_url: '/b.jpg', alt: '나', quote: 'second', hidden: true },
    { image_url: '/c.jpg', alt: '다', quote: 'third' },
  ]

  it('숨긴 장은 빼고, 고른 효과 · 빠르기를 단다', () => {
    const item = withStyle(
      heroOf(oliva),
      { slideshow: { fx: 'flip', speed: 1200 } },
      { key: 'hero_photos', value: slides }
    )
    const { container } = render(<OlivaHero {...item} tenantSlug="demo" />)
    const box = container.querySelector('[data-style-slideshow]') as HTMLElement
    expect(box).toHaveAttribute('data-slide-fx', 'flip')
    expect(box.style.getPropertyValue('--cms-slide-speed')).toBe('1200ms')
    expect(container.querySelectorAll('[data-slide]')).toHaveLength(2)
    expect(container.querySelector('[data-slide-pager="number"]')).toHaveTextContent('1 / 2')
    // 글 칸 번호는 원래 자리 — 세 번째 장은 hero_photos.2
    fireEvent.click(screen.getByRole('button', { name: '다음 사진' }))
    expect(container.querySelector('[data-field="hero_photos.2.quote"]')).toHaveTextContent('third')
    expect(container.querySelector('section')).toHaveAttribute('data-slide-changed')
    // 떠난 장에 is-prev (효과 방향)
    expect(container.querySelectorAll('[data-slide]')[0]).toHaveClass('is-prev')
  })

  it('끝나면 처음으로가 꺼지면 끝에서 멈추고, 자동 넘기기 0 은 끔', () => {
    vi.useFakeTimers()
    const item = withStyle(
      heroOf(oliva),
      { slideshow: { loop: false, auto: 0 } },
      { key: 'hero_photos', value: slides }
    )
    const { container } = render(<OlivaHero {...item} tenantSlug="demo" />)
    act(() => {
      vi.advanceTimersByTime(20000)
    })
    expect(container.querySelectorAll('[data-slide]')[0]).toHaveClass('is-active')
    expect(screen.getByRole('button', { name: '이전 사진' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '다음 사진' }))
    expect(screen.getByRole('button', { name: '다음 사진' })).toBeDisabled()
  })

  it('자동 넘기기 초를 바꾸면 그 간격으로', () => {
    vi.useFakeTimers()
    const item = withStyle(
      heroOf(oliva),
      { slideshow: { auto: 2 } },
      { key: 'hero_photos', value: slides }
    )
    const { container } = render(<OlivaHero {...item} tenantSlug="demo" />)
    act(() => {
      vi.advanceTimersByTime(2100)
    })
    expect(container.querySelectorAll('[data-slide]')[1]).toHaveClass('is-active')
  })

  it('판이 장 수를 읽고 그 장으로 바꾼다', () => {
    const item = withStyle(heroOf(oliva), {}, { key: 'hero_photos', value: slides })
    const { container } = render(
      <div data-section-wrapper={item.section.id}>
        <OlivaHero {...item} tenantSlug="demo" />
      </div>
    )
    const layout = measureBoard(document, 900)
    const sec = layout.sections.find((s) => s.id === item.section.id)
    expect(sec?.slides).toEqual({ count: 2, current: 0 })
    // 스튜디오 창이 쓸 고칠 수 있는 값 · 처음 값 (T-412b)
    expect(sec?.slideshow?.show).toContain('fx')
    expect(sec?.slideshow?.base).toMatchObject({ fx: 'fade', arrows: 'none', pager: 'dots' })
    act(() => {
      expect(showSlide(document, item.section.id, 1)).toBe(true)
    })
    expect(container.querySelectorAll('[data-slide]')[1]).toHaveClass('is-active')
    expect(showSlide(document, item.section.id, 5)).toBe(false)
  })
})

describe('다이나 메인 비주얼', () => {
  it('고른 효과 · 빠르기 · 자동 넘기기로 만들고 숨긴 장은 뺀다', () => {
    const base = heroOf(dyna)
    const slides = [
      { image_url: '/a.jpg', title: '하나' },
      { image_url: '/b.jpg', title: '둘', hidden: true },
      { image_url: '/c.jpg', title: '셋' },
    ]
    const item = withStyle(
      base,
      { slideshow: { fx: 'zoom', speed: 1500, auto: 0, drag: false } },
      { key: 'slides', value: slides }
    )
    const { container } = render(<HeroSlider {...item} tenantSlug="demo" />)
    expect(container.querySelectorAll('.hero-slider__slide')).toHaveLength(2)
    const params = made.at(-1)!
    expect(params.effect).toBe('creative')
    expect(params.speed).toBe(1500)
    expect(params.autoplay).toBe(false)
    expect(params.allowTouchMove).toBe(false)
    expect(container.querySelector('[data-field="slides.2.title"]')).toHaveTextContent('셋')
  })

  it('비우면 템플릿 처음 값 그대로 (옆으로 · 0.6초 · 5초)', () => {
    render(<HeroSlider {...heroOf(dyna)} tenantSlug="demo" />)
    const params = made.at(-1)!
    expect(params.effect).toBe('slide')
    expect(params.speed).toBe(600)
    expect((params.autoplay as { delay: number }).delay).toBe(5000)
  })
})
