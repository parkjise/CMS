import type { DesignDevice } from '@/stores/designStore'

/** 기기별 캔버스 폭 — 홈페이지가 이 폭의 레이아웃으로 그려진다 (T-341: PC 는 실제 PC 폭) */
export const CANVAS_WIDTH: Record<DesignDevice, number> = { pc: 1440, tablet: 768, mobile: 390 }

export interface CanvasFit {
  /** 화면에 맞게 줄이는 비율 (1 이하) */
  scale: number
  /** iframe 실제 폭 · 높이 (줄이기 전) */
  width: number
  height: number
}

/**
 * 캔버스 맞춤 (T-341, 2026-12-17 사용자: "반만 잘려 있는 느낌") — 예전에는 PC 캔버스가 남은 폭(800px 남짓)
 * 그대로라 홈페이지가 태블릿 레이아웃으로 그려졌다. 실제 폭으로 그리고 남은 자리에 맞게 줄인다.
 * 자리를 아직 모르면(0) 줄이지 않는다.
 */
export function canvasFit(availWidth: number, availHeight: number, base: number): CanvasFit {
  const scale = availWidth > 0 ? Math.min(1, availWidth / base) : 1
  return {
    scale,
    width: base,
    height: availHeight > 0 ? Math.round(availHeight / scale) : 0,
  }
}
