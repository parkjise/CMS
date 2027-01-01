import type { Slideshow, SlideshowKey } from '@/lib/slideshow'
import { useDesignStore } from '@/stores/designStore'

export interface SlideshowInfo {
  show: SlideshowKey[]
  base: Slideshow
  /** 장 목록 칸 (T-412c) — slides · hero_photos · gallery */
  list?: string
}

/** 판이 보낸 그 섹션 슬라이드 표시 — 지금 기기 판을 먼저, 없으면 다른 기기 판 */
export function useSlideshowInfo(sectionId: string): SlideshowInfo | null {
  return useDesignStore((s) => {
    const order = [s.device, 'pc', 'mobile', 'tablet'] as const
    for (const d of order) {
      const sec = s.boardLayouts[d]?.sections.find((x) => x.id === sectionId)
      if (sec?.slideshow) return sec.slideshow
    }
    return null
  })
}
