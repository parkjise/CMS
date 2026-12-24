import { describe, expect, it } from 'vitest'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FIT_PAD_TOP,
  FRAME_GAP,
  ZOOM_MAX,
  ZOOM_MIN,
  fitCamera,
  framesOf,
  layoutFrames,
  previewBox,
  zoomAround,
} from '@/lib/designCanvas'

// 스튜디오 캔버스 (T-341 → T-376) — 기기 화면 배치 · 맞춤 · 확대 · 미리보기 크기
describe('framesOf · layoutFrames', () => {
  it('한 기기면 그 화면 하나, 나란히는 PC 다음 모바일', () => {
    expect(framesOf('pc')).toEqual(['pc'])
    expect(framesOf('tablet')).toEqual(['tablet'])
    expect(framesOf('both')).toEqual(['pc', 'mobile'])
  })

  it('나란히 — 간격을 두고 가로로, 높이는 큰 쪽', () => {
    const layout = layoutFrames(['pc', 'mobile'])
    expect(layout.x).toEqual({ pc: 0, mobile: CANVAS_WIDTH.pc + FRAME_GAP })
    expect(layout.width).toBe(CANVAS_WIDTH.pc + FRAME_GAP + CANVAS_WIDTH.mobile)
    expect(layout.height).toBe(Math.max(CANVAS_HEIGHT.pc, CANVAS_HEIGHT.mobile))
  })
})

describe('fitCamera', () => {
  it('좁으면 다 보이게 줄이고 가로 가운데', () => {
    const layout = layoutFrames(['pc'])
    const cam = fitCamera(1000, 900, layout)
    expect(cam.zoom).toBeCloseTo(Math.min((1000 - 96) / 1440, (900 - FIT_PAD_TOP - 88) / 900))
    expect(cam.x).toBe(Math.round((1000 - 1440 * cam.zoom) / 2))
    expect(cam.y).toBeGreaterThanOrEqual(FIT_PAD_TOP)
  })

  it('넉넉해도 100% 보다 키우지 않는다', () => {
    const cam = fitCamera(3000, 2000, layoutFrames(['mobile']))
    expect(cam.zoom).toBe(1)
    expect(cam.x).toBe(Math.round((3000 - 390) / 2))
  })

  it('자리를 아직 모르면 100%', () => {
    expect(fitCamera(0, 0, layoutFrames(['pc']))).toEqual({ zoom: 1, x: 0, y: FIT_PAD_TOP })
  })

  it('아주 작아도 10% 밑으로는 줄이지 않는다', () => {
    expect(fitCamera(120, 160, layoutFrames(['pc', 'mobile'])).zoom).toBe(ZOOM_MIN)
  })
})

describe('zoomAround', () => {
  it('누른 점 아래의 화면이 그대로 있게 확대한다', () => {
    const cam = { zoom: 0.5, x: 100, y: 50 }
    const next = zoomAround(cam, 2, 300, 250)
    expect(next.zoom).toBe(1)
    // 점(300,250) 아래 월드 좌표가 같다
    expect((300 - next.x) / next.zoom).toBeCloseTo((300 - cam.x) / cam.zoom)
    expect((250 - next.y) / next.zoom).toBeCloseTo((250 - cam.y) / cam.zoom)
  })

  it('10% ~ 200% 사이로 막고, 끝이면 그대로', () => {
    const top = { zoom: ZOOM_MAX, x: 0, y: 0 }
    expect(zoomAround(top, 1.25, 0, 0)).toBe(top)
    expect(zoomAround({ zoom: 0.12, x: 0, y: 0 }, 0.5, 0, 0).zoom).toBe(ZOOM_MIN)
  })
})

describe('previewBox', () => {
  it('PC 는 자리를 꽉 채운다', () => {
    expect(previewBox('pc', 1200, 800)).toEqual({ width: 1200, height: 800, scale: 1 })
  })

  it('모바일 · 태블릿은 기기 크기로 그리고 자리에 맞게 줄인다', () => {
    expect(previewBox('mobile', 1200, 1000)).toEqual({ width: 390, height: 844, scale: 1 })
    const tablet = previewBox('tablet', 1200, 512)
    expect(tablet.width).toBe(768)
    expect(tablet.scale).toBeCloseTo(512 / 1024)
  })
})
