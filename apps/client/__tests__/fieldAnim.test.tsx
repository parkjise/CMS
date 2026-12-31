import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ANIM_BOOT_JS,
  animCss,
  animMark,
  layoutRect,
  parseAnimMark,
  readAnim,
  readAnims,
  scrollFrame,
  scrollProgress,
  type ScrollAnim,
} from '@/lib/fieldAnim'
import { findAnimated, startFieldAnim } from '@/components/design/FieldAnim'
import { ownAnimMark } from '@/lib/fieldAnim'
import { sectionStyleCss } from '@/lib/widgetStyle'

const SID = '11111111-2222-3333-4444-555555555555'
const ROOT = `[data-section-wrapper="${SID}"] > section`

describe('애니메이션 값 읽기 (T-409)', () => {
  it('나타날 때 · 스크롤에 맞춰 — 빈 값은 기본, 범위 밖은 안으로, 모르는 효과는 뺀다', () => {
    expect(readAnim({ kind: 'enter', fx: 'up' })).toEqual({
      kind: 'enter',
      fx: 'up',
      trigger: 'view',
      dur: 700,
      delay: 0,
      ease: 'out',
      dist: 'mid',
      repeat: 'once',
    })
    expect(
      readAnim({ kind: 'enter', fx: 'pop', dur: 9000, delay: -5, ease: 'cubic-bezier(0,0,1,1)' })
    ).toMatchObject({
      dur: 2000,
      delay: 0,
      ease: 'out',
    })
    expect(readAnim({ kind: 'scroll', sfx: 'grow', amt: 3, sdir: 'diag', smooth: false })).toEqual({
      kind: 'scroll',
      sfx: 'grow',
      amt: 10,
      sdir: 'up',
      smooth: false,
    })
    expect(readAnim({ kind: 'enter', fx: 'spin' })).toBeNull()
    expect(readAnim({ kind: 'scroll' })).toBeNull()
    expect(readAnim('up')).toBeNull()
    expect(
      Object.keys(
        readAnims({
          '*': { kind: 'enter', fx: 'fade' },
          title: { kind: 'enter', fx: 'up' },
          'x"]{}': { kind: 'enter', fx: 'up' },
        })
      )
    ).toEqual(['*', 'title'])
  })

  it('홈페이지 표시는 저장 값과 같게 되읽힌다', () => {
    const enter = readAnim({
      kind: 'enter',
      fx: 'type',
      trigger: 'load',
      dur: 1200,
      delay: 300,
      ease: 'bounce',
      dist: 'long',
      repeat: 'every',
    })!
    const scroll = readAnim({
      kind: 'scroll',
      sfx: 'parallax',
      amt: 60,
      sdir: 'left',
      smooth: false,
    })!
    expect(animMark(enter)).toBe('enter type load 1200 300 bounce long every')
    expect(parseAnimMark(`"${animMark(enter)}"`)).toEqual(enter)
    expect(parseAnimMark(` "${animMark(scroll)}"`)).toEqual(scroll)
    expect(parseAnimMark('')).toBeNull()
    expect(parseAnimMark('"enter up"')).toBeNull()
  })
})

describe('애니메이션 스타일시트', () => {
  it('화면에 보일 때 — 켜짐 표시 아래에서만 첫 장면에 멈추고, cms-in 이 붙으면 움직인다 (움직임 줄이기는 안)', () => {
    const css = animCss(
      SID,
      { main_title: { kind: 'enter', fx: 'up', dur: 900, delay: 200, dist: 'long' } },
      ROOT
    )
    const sel = `[data-section-id="${SID}"][data-field="main_title"]`
    expect(css).toContain(`${sel}{--cms-anim:"enter up view 900 200 out long once"}`)
    expect(css).toContain(
      `@media (prefers-reduced-motion:no-preference){html.cms-anim-on ${sel}{--cms-d:1.8;animation:cms-fx-up 900ms ease-out 200ms backwards !important;animation-play-state:paused !important}`
    )
    expect(css).toContain(`html.cms-anim-on ${sel}.cms-in{animation-play-state:running !important}`)
    expect(css).toContain(`html.cms-anim-on ${sel}.cms-reset{animation:none !important}`)
  })

  it('마우스 올릴 때는 숨기지 않고 올릴 때마다, 블록 전체("*")는 블록 맨 바깥에', () => {
    const css = animCss(
      SID,
      { '*': { kind: 'enter', fx: 'zoom', trigger: 'hover', ease: 'bounce' } },
      ROOT
    )
    expect(css).toContain(`${ROOT}{--cms-anim:"enter zoom hover 700 0 bounce mid once"}`)
    expect(css).toContain(
      `html.cms-anim-on ${ROOT}:hover{animation:cms-fx-zoom 700ms cubic-bezier(.34,1.56,.64,1) 0ms backwards !important}`
    )
    expect(css).not.toContain('paused')
  })

  it('스크롤 효과 — 움직임은 transform, 진해지기는 filter (요소 투명도 · 옮긴 거리와 안 겹침)', () => {
    const css = animCss(
      SID,
      { a: { kind: 'scroll', sfx: 'parallax' }, b: { kind: 'scroll', sfx: 'fadein', amt: 80 } },
      ROOT
    )
    expect(css).toContain(
      '[data-field="a"]{transform:translate(var(--cms-sx,0px),var(--cms-sy,0px)) scale(var(--cms-ss,1)) rotate(var(--cms-sr,0deg)) !important;will-change:transform}'
    )
    expect(css).toContain('[data-field="b"]{filter:opacity(var(--cms-so,1)) !important}')
    expect(css).not.toMatch(/[^-]opacity:/)
    expect(css).not.toContain('translate:')
  })

  it('블록 스타일시트에 같이 들어가고, 이상한 블록 id 면 없다', () => {
    expect(sectionStyleCss(SID, { anim: { title: { kind: 'enter', fx: 'fade' } } })).toContain(
      '--cms-anim:"enter fade view'
    )
    expect(
      sectionStyleCss(SID, { anim: { title: { kind: 'enter', fx: 'fade' } } }, 'code')
    ).toContain(`html.cms-anim-on [data-section-id="${SID}"][data-field="title"]`)
    expect(animCss('x"]{', { title: { kind: 'enter', fx: 'fade' } }, ROOT)).toBe('')
  })
})

describe('스크롤 효과 계산', () => {
  const anim = (sfx: ScrollAnim['sfx'], sdir: ScrollAnim['sdir'] = 'up'): ScrollAnim => ({
    kind: 'scroll',
    sfx,
    amt: 100,
    sdir,
    smooth: true,
  })

  it('지나가는 정도 — 아래에서 들어올 때 0, 위로 나갈 때 1', () => {
    expect(scrollProgress(800, 200, 800)).toBe(0)
    expect(scrollProgress(-200, 200, 800)).toBe(1)
    expect(scrollProgress(300, 200, 800)).toBe(0.5)
  })

  it('천천히 따라오기는 가운데서 원래 자리 · 방향대로, 진해지기 · 커지기는 가운데까지 끝난다', () => {
    expect(scrollFrame(anim('parallax'), 0.5, 1, 1000)).toEqual({ x: 0, y: 0, s: 1, r: 0, o: 1 })
    expect(scrollFrame(anim('parallax'), 1, 0.5, 1000).y).toBe(-60)
    expect(scrollFrame(anim('parallax', 'right'), 0, 1, 1000).x).toBe(-120)
    expect(scrollFrame(anim('fadein'), 0, 1, 1000).o).toBeCloseTo(0.1)
    expect(scrollFrame(anim('fadein'), 0.6, 1, 1000).o).toBe(1)
    expect(scrollFrame(anim('grow'), 0, 1, 1000).s).toBeCloseTo(0.65)
    expect(scrollFrame(anim('rotate'), 1, 1, 1000).r).toBe(12)
    expect(scrollFrame(anim('slide', 'left'), 1, 1, 1000).x).toBe(-80)
  })

  it('잠깐 붙어 있기 — 0.4~0.6 동안 스크롤만큼 내려 제자리처럼, 0.8 에 원래대로', () => {
    expect(scrollFrame(anim('stick'), 0.3, 1, 1000).y).toBe(0)
    expect(scrollFrame(anim('stick'), 0.5, 1, 1000).y).toBeCloseTo(100)
    expect(scrollFrame(anim('stick'), 0.6, 1, 1000).y).toBeCloseTo(200)
    expect(scrollFrame(anim('stick'), 0.8, 1, 1000).y).toBeCloseTo(0)
  })
})

describe('그리기 전 켜기 스크립트', () => {
  afterEach(() => {
    document.documentElement.className = ''
    vi.useRealTimers()
  })

  it('움직임 줄이기가 아니면 켜고, 4초 안에 준비 표시가 없으면 끈다 (스크립트 오류에도 글이 보이게)', () => {
    vi.useFakeTimers()
    window.matchMedia = vi
      .fn()
      .mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia
    new Function(ANIM_BOOT_JS)()
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(true)
    vi.advanceTimersByTime(4000)
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(false)
  })

  it('움직임 줄이기면 켜지 않는다', () => {
    window.matchMedia = vi
      .fn()
      .mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia
    new Function(ANIM_BOOT_JS)()
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(false)
  })
})

describe('애니메이션 움직이기 (FieldAnim)', () => {
  let observed: Element[]
  let unobserved: Element[]
  let fire: (entries: { target: Element; isIntersecting: boolean }[]) => void
  let reduced = false

  beforeEach(() => {
    observed = []
    unobserved = []
    reduced = false
    window.matchMedia = vi.fn((q: string) => ({
      matches: q.includes('reduce') ? reduced : false,
    })) as unknown as typeof window.matchMedia
    class FakeIO {
      constructor(cb: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
        fire = cb
      }
      observe(el: Element) {
        observed.push(el)
      }
      unobserve(el: Element) {
        unobserved.push(el)
      }
      disconnect() {}
    }
    ;(window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeIO
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)
      return 0
    })
    document.body.innerHTML = `
      <h2 data-section-id="${SID}" data-field="title" style='--cms-anim:"enter up view 700 0 out mid once"'>제목</h2>
      <p data-section-id="${SID}" data-field="desc" style='--cms-anim:"enter fade load 700 0 out mid once"'>설명</p>
      <p data-section-id="${SID}" data-field="sub" style='--cms-anim:"enter fade view 700 0 out mid every"'>부제</p>
      <img data-section-id="${SID}" data-field="image" style='--cms-anim:"scroll parallax 100 up 0"' alt="">
      <p data-section-id="${SID}" data-field="plain">그대로</p>`
  })
  afterEach(() => {
    document.documentElement.className = ''
    vi.restoreAllMocks()
  })

  const el = (field: string) => document.querySelector(`[data-field="${field}"]`) as HTMLElement

  it('표시가 달린 칸만 찾는다', () => {
    expect(findAnimated(document).map((x) => x.el.getAttribute('data-field'))).toEqual([
      'title',
      'desc',
      'sub',
      'image',
    ])
  })

  it('페이지 열릴 때는 바로, 화면에 보일 때는 들어오면 — 한 번만이면 그만 보고, 볼 때마다면 나가면 되감는다', () => {
    const stop = startFieldAnim(document)
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(true)
    expect(document.documentElement.classList.contains('cms-anim-ready')).toBe(true)
    expect(el('desc').classList.contains('cms-in')).toBe(true)
    expect(observed).toEqual([el('title'), el('sub')])
    fire([
      { target: el('title'), isIntersecting: true },
      { target: el('sub'), isIntersecting: true },
    ])
    expect(el('title').classList.contains('cms-in')).toBe(true)
    expect(unobserved).toEqual([el('title')])
    fire([{ target: el('sub'), isIntersecting: false }])
    expect(el('sub').classList.contains('cms-in')).toBe(false)
    expect(el('sub').classList.contains('cms-reset')).toBe(false) // 다음 화면에서 뗐다
    stop()
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(false)
    expect(el('title').classList.contains('cms-in')).toBe(false)
  })

  it('스크롤 효과는 원래 자리로 재서 값을 단다', () => {
    vi.spyOn(el('image'), 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 800,
      width: 100,
      height: 200,
      right: 100,
      bottom: 1000,
      x: 0,
      y: 800,
      toJSON: () => ({}),
    })
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
    const stop = startFieldAnim(document)
    // 들어올 때(0) — 위로 천천히: 가운데보다 아래로 120px
    expect(el('image').style.getPropertyValue('--cms-sy')).toBe('120.0px')
    stop()
    expect(el('image').style.getPropertyValue('--cms-sy')).toBe('')
  })

  it('움직임 줄이기면 켜지 않고 칸도 건드리지 않는다', () => {
    reduced = true
    document.documentElement.classList.add('cms-anim-on')
    startFieldAnim(document)
    expect(document.documentElement.classList.contains('cms-anim-on')).toBe(false)
    expect(el('desc').classList.contains('cms-in')).toBe(false)
  })
})

describe('애니메이션을 뺀 자리 (자동 간격 묶음 · 휴대폰 맞춤이 잴 때)', () => {
  it('효과가 달린 칸은 transform 이동만큼 되돌리고, 없는 칸은 그대로', () => {
    document.body.innerHTML = `<p id="a" style='--cms-anim:"enter up view 700 0 out mid once";transform:translateY(26px)'>a</p><p id="b">b</p>`
    const a = document.getElementById('a') as HTMLElement
    const b = document.getElementById('b') as HTMLElement
    const rect = {
      left: 10,
      top: 126,
      width: 200,
      height: 40,
      right: 210,
      bottom: 166,
      x: 10,
      y: 126,
      toJSON: () => ({}),
    }
    vi.spyOn(a, 'getBoundingClientRect').mockReturnValue(rect)
    vi.spyOn(b, 'getBoundingClientRect').mockReturnValue(rect)
    Object.defineProperty(a, 'offsetWidth', { value: 200 })
    Object.defineProperty(a, 'offsetHeight', { value: 40 })
    ;(window as unknown as { DOMMatrixReadOnly: unknown }).DOMMatrixReadOnly = class {
      m41 = 0
      m42 = 26
    }
    expect(layoutRect(a)).toEqual({ left: 10, top: 100, width: 200, height: 40 })
    expect(layoutRect(b)).toEqual({ left: 10, top: 126, width: 200, height: 40 })
  })
})

describe('직접 단 표시만 (T-409b)', () => {
  it('블록 전체 효과가 안쪽 글로 물려 내려온 값은 빼고, 따로 단 값은 쓴다', () => {
    const mark = '"scroll fadein 40 up 1"'
    document.body.innerHTML = `
      <section data-section-root="${SID}" style='--cms-anim:${mark}'>
        <h2 data-section-id="${SID}" data-field="title" style='--cms-anim:${mark}'>물려받음</h2>
        <p data-section-id="${SID}" data-field="desc" style='--cms-anim:"enter up view 700 0 out mid once"'>따로</p>
      </section>`
    expect(ownAnimMark(document.querySelector('section') as Element)).toBe(mark)
    expect(ownAnimMark(document.querySelector('h2') as Element)).toBe('')
    expect(findAnimated(document).map((x) => x.el.tagName)).toEqual(['SECTION', 'P'])
  })
})
