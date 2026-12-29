import { describe, expect, it } from 'vitest'
import { boxSize, parseBoardLayout, parseBoardWheel } from '@/lib/boardLayout'
import { BOARD_MAX_HEIGHT, boardHeight, cameraToShow, fitBoardCamera, layoutFrames } from '@/lib/designCanvas'

// 디자인 판 (T-405b) — 홈페이지 판 모드(T-405a)가 보낸 자리 읽기 · 판 크기 · 맞춤
describe('판 자리 읽기', () => {
  const good = {
    width: 1440,
    height: 5000,
    viewport: 900,
    sections: [
      { id: 'hero', type: 'HERO', box: { top: 0, left: 0, width: 1440, height: 900 }, slides: { count: 3, current: 5 } },
      { id: 'one', type: null, box: { top: 900, left: 0, width: 1440, height: 300 }, slides: { count: 1, current: 0 } },
      { id: '', box: { top: 0, left: 0, width: 1, height: 1 } },
      { id: 'bad', box: { top: 'x' } },
    ],
    fields: [
      { sectionId: 'hero', field: 'slides.0.title', kind: 'text', box: { top: 300, left: 100, width: 600, height: 60 }, slide: 0, item: 0 },
      { sectionId: 'hero', field: 'x', kind: 'weird', box: { top: 1, left: 1, width: 1, height: 1 }, slide: -1 },
      { sectionId: 'hero', field: 'y', box: { top: 1, left: 1, width: -5, height: 1 } },
    ],
    header: { top: 0, left: 0, width: 1440, height: 80 },
    footer: 'no',
    floating: [{ key: 'quick_menu', box: { top: 700, left: 1300, width: 60, height: 60 } }, { key: 3 }],
  }

  it('모양이 맞는 것만 — 슬라이드 장은 범위 안으로, 한 장은 슬라이드 아님, 이상한 종류는 글', () => {
    const l = parseBoardLayout(JSON.stringify(good))!
    expect(l.sections.map((s) => s.id)).toEqual(['hero', 'one'])
    expect(l.sections[0].slides).toEqual({ count: 3, current: 2 })
    expect(l.sections[1].slides).toBeUndefined()
    expect(l.fields).toHaveLength(2)
    expect(l.fields[0]).toMatchObject({ kind: 'text', slide: 0, item: 0 })
    expect(l.fields[1].kind).toBe('text')
    expect(l.fields[1].slide).toBeUndefined()
    expect(l.header).toMatchObject({ height: 80 })
    expect(l.footer).toBeNull()
    expect(l.floating).toEqual([{ key: 'quick_menu', box: { top: 700, left: 1300, width: 60, height: 60 } }])
  })

  it('JSON 이 아니거나 크기가 없으면 null', () => {
    expect(parseBoardLayout(null)).toBeNull()
    expect(parseBoardLayout('{')).toBeNull()
    expect(parseBoardLayout('{"width":1440}')).toBeNull()
    expect(parseBoardLayout('[1]')).toBeNull()
  })

  it('휠 값 — 너무 큰 값은 줄이고, 모양이 틀리면 null', () => {
    expect(parseBoardWheel('{"dx":0,"dy":99999,"x":1,"y":2,"zoom":true}')).toEqual({ dx: 0, dy: 2000, x: 1, y: 2, zoom: true })
    expect(parseBoardWheel('{"dx":0,"dy":1,"x":1}')).toBeNull()
    expect(parseBoardWheel('nope')).toBeNull()
  })

  it('크기 글', () => {
    expect(boxSize({ top: 0, left: 0, width: 1440.4, height: 899.6 })).toBe('1440 × 900')
  })
})

describe('판 크기 · 맞춤', () => {
  it('판 높이 — 모르면 화면 한 칸, 짧아도 한 칸, 아주 길면 자른다', () => {
    expect(boardHeight('pc', null)).toBe(900)
    expect(boardHeight('mobile', 0)).toBe(844)
    expect(boardHeight('pc', 300)).toBe(900)
    expect(boardHeight('pc', 5200.2)).toBe(5201)
    expect(boardHeight('pc', 99999)).toBe(BOARD_MAX_HEIGHT)
  })

  it('늘어놓은 크기는 판 높이 중 큰 것', () => {
    expect(layoutFrames(['pc', 'mobile'], { pc: 5000, mobile: 7000 }).height).toBe(7000)
    expect(layoutFrames(['pc', 'mobile']).height).toBe(900)
  })

  it('판 맞춤은 폭에 맞추고 맨 위부터 — 100% 보다 키우지 않는다', () => {
    const layout = layoutFrames(['pc', 'mobile'])
    const c = fitBoardCamera(1000, layout)
    expect(c.zoom).toBeCloseTo((1000 - 96) / layout.width)
    expect(c.y).toBe(76)
    expect(fitBoardCamera(5000, layoutFrames(['mobile'])).zoom).toBe(1)
    expect(fitBoardCamera(0, layout)).toEqual({ zoom: 1, x: 0, y: 76 })
  })

  it('고른 섹션을 위쪽 근처로', () => {
    expect(cameraToShow({ zoom: 0.5, x: 10, y: 0 }, 2000)).toEqual({ zoom: 0.5, x: 10, y: 76 - 1000 })
  })
})
