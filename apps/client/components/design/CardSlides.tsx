'use client'

import { useEffect } from 'react'
import { startCardSlides } from '@/lib/cardSlide'
import { useDesignCanvas } from '@/lib/designCanvas'
import { selectEditingUi, useEditStore } from '@/lib/editStore'

/**
 * 카드 묶음 슬라이드 (T-411c) — 공개 화면 · 미리보기는 넘기기 그대로,
 * 스튜디오 판 · 편집 모드는 저절로 넘기기 · 끌기 없이 지금 장만 (고른 카드로는 넘겨 준다)
 */
export function CardSlides() {
  const inCanvas = useDesignCanvas((s) => s.active)
  const editing = useEditStore(selectEditingUi)
  useEffect(() => startCardSlides(document, inCanvas || editing), [inCanvas, editing])
  return null
}
