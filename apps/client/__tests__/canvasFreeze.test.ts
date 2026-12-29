import { afterEach, describe, expect, it, vi } from 'vitest'
import { freezeCanvas, revealSlide, stopMotion } from '@/lib/canvasFreeze'
import { safeCanvasPath, targetKindLabel } from '@/lib/designBridge'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('캔버스 멈춤', () => {
  it('슬라이드 자동 넘김 · 손으로 넘기기 · 영상 재생을 멈춘다', () => {
    document.body.innerHTML = '<div class="swiper"></div><video></video>'
    const stop = vi.fn()
    const el = document.querySelector('.swiper') as Element & { swiper?: unknown }
    const swiper = { autoplay: { running: true, stop }, allowTouchMove: true }
    el.swiper = swiper
    const video = document.querySelector('video')!
    Object.defineProperty(video, 'paused', { value: false })
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => undefined)
    stopMotion(document)
    expect(stop).toHaveBeenCalled()
    expect(swiper.allowTouchMove).toBe(false)
    expect(pause).toHaveBeenCalled()
  })

  it('켜면 멈춤 CSS 를 넣고, 끄면 뺀다', () => {
    const off = freezeCanvas(document)
    expect(document.querySelector('style[data-design-freeze]')?.textContent).toContain('animation-duration: 0s')
    off()
    expect(document.querySelector('style[data-design-freeze]')).toBeNull()
  })

  it('고른 칸이 다른 슬라이드 안이면 그 슬라이드로', () => {
    document.body.innerHTML =
      '<div class="swiper"><div class="swiper-slide"></div><div class="swiper-slide"><b id="t"></b></div></div>'
    const el = document.querySelector('.swiper') as Element & { swiper?: unknown }
    const slideTo = vi.fn()
    el.swiper = { slides: document.querySelectorAll('.swiper-slide'), params: {}, slideTo }
    revealSlide(document.getElementById('t'))
    expect(slideTo).toHaveBeenCalledWith(1, 0)
  })

  it('반복 슬라이드는 원래 번호로', () => {
    document.body.innerHTML =
      '<div class="swiper"><div class="swiper-slide" data-swiper-slide-index="2"><b id="t"></b></div></div>'
    const el = document.querySelector('.swiper') as Element & { swiper?: unknown }
    const slideToLoop = vi.fn()
    el.swiper = { slides: document.querySelectorAll('.swiper-slide'), params: { loop: true }, slideToLoop }
    revealSlide(document.getElementById('t'))
    expect(slideToLoop).toHaveBeenCalledWith(2, 0)
  })
})

describe('조용히 옮길 경로 · 이름표', () => {
  it('같은 홈페이지 안 경로만', () => {
    expect(safeCanvasPath('/qa?draft=abc&design=1')).toBe('/qa?draft=abc&design=1')
    expect(safeCanvasPath('//evil.com/x')).toBeNull()
    expect(safeCanvasPath('https://evil.com')).toBeNull()
    expect(safeCanvasPath(null)).toBeNull()
  })

  it('요소 종류 이름', () => {
    document.body.innerHTML =
      '<h2 id="h" data-field="title">제목</h2><p id="p" data-field="body">글</p><img id="i" data-editable="image" data-field="image_url" /><a id="a" data-field="cta">버튼</a><li id="l" data-field="cards.0"></li>'
    const $ = (id: string) => document.getElementById(id)
    expect(targetKindLabel($('h'), 'title')).toBe('제목')
    expect(targetKindLabel($('p'), 'body')).toBe('텍스트')
    expect(targetKindLabel($('i'), 'image_url')).toBe('이미지')
    expect(targetKindLabel($('a'), 'cta')).toBe('버튼')
    expect(targetKindLabel($('l'), 'cards')).toBe('목록')
    expect(targetKindLabel($('p'), null)).toBe('섹션')
  })
})
