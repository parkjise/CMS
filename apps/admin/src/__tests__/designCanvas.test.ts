import { describe, expect, it } from 'vitest'
import { CANVAS_WIDTH, canvasFit } from '@/lib/designCanvas'

// 디자인 편집기 캔버스 맞춤 (T-341)
describe('canvasFit', () => {
  it('자리가 좁으면 실제 폭으로 그리고 비율만큼 줄인다', () => {
    const fit = canvasFit(720, 800, CANVAS_WIDTH.pc)
    expect(fit.scale).toBe(0.5)
    expect(fit.width).toBe(1440)
    expect(fit.height).toBe(1600)
  })

  it('자리가 넉넉하면 줄이지 않는다', () => {
    expect(canvasFit(1000, 700, CANVAS_WIDTH.mobile)).toEqual({ scale: 1, width: 390, height: 700 })
  })

  it('자리를 아직 모르면 그대로', () => {
    expect(canvasFit(0, 0, CANVAS_WIDTH.tablet)).toEqual({ scale: 1, width: 768, height: 0 })
  })
})
