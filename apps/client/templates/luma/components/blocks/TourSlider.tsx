'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { CardSlide } from '@/lib/cardSlide'
import { useSlideAuto } from '@/lib/useSlideAuto'

interface Props {
  /** 머리글 (eyebrow · 제목 · 설명) */
  head: ReactNode
  /** 공간 카드 (article 안쪽) */
  cards: ReactNode[]
  label: string
  /** 넘기기 값 (T-411c, 스튜디오 카드 묶음 패널) — 없으면 템플릿 처음 그대로 */
  slide?: CardSlide | null
}

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

/**
 * 공간 둘러보기 가로 넘기기 — 목업 main.js initClinicTour (T-318a).
 * 가로 스크롤 + 좌우 버튼 · 진행 막대 · 마우스 끌기. 카드 글자는 서버에서 그린 그대로.
 */
export function TourSlider({ head, cards, label, slide }: Props) {
  const set = { arrows: true, dots: true, loop: false, drag: true, auto: 0, ...slide }
  const sliderRef = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(cards.length ? 100 / cards.length : 100)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  const update = useCallback(() => {
    const slider = sliderRef.current
    if (!slider) return
    const max = slider.scrollWidth - slider.clientWidth
    if (max <= 0) {
      setProgress(100)
      setAtStart(true)
      setAtEnd(true)
      return
    }
    const min = 100 / Math.max(cards.length, 1)
    setProgress(Math.min(Math.max(min + (slider.scrollLeft / max) * (100 - min), min), 100))
    setAtStart(slider.scrollLeft <= 5)
    setAtEnd(slider.scrollLeft >= max - 5)
  }, [cards.length])

  useEffect(() => {
    const slider = sliderRef.current
    if (!slider) return
    update()
    slider.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    // 마우스로 끌어 넘기기 (목업과 같음)
    let down = false
    let startX = 0
    let startLeft = 0
    const onDown = (e: MouseEvent) => {
      down = true
      startX = e.pageX
      startLeft = slider.scrollLeft
    }
    const onUp = () => {
      down = false
    }
    const onMove = (e: MouseEvent) => {
      if (!down) return
      e.preventDefault()
      slider.scrollLeft = startLeft - (e.pageX - startX) * 1.5
    }
    if (set.drag) {
      slider.addEventListener('mousedown', onDown)
      window.addEventListener('mouseup', onUp)
      slider.addEventListener('mousemove', onMove)
    }
    return () => {
      slider.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      slider.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      slider.removeEventListener('mousemove', onMove)
    }
  }, [update, set.drag])

  const step = (dir: 1 | -1) => {
    const slider = sliderRef.current
    if (!slider) return
    // 끝나면 처음으로 (T-411c) — 끝에서 다음은 맨 앞, 처음에서 이전은 맨 뒤
    const max = slider.scrollWidth - slider.clientWidth
    if (set.loop && dir === 1 && slider.scrollLeft >= max - 5) return slider.scrollTo({ left: 0, behavior: 'smooth' })
    if (set.loop && dir === -1 && slider.scrollLeft <= 5) return slider.scrollTo({ left: max, behavior: 'smooth' })
    const card = slider.querySelector<HTMLElement>('.luma-tour__card')
    slider.scrollBy({ left: dir * (card ? card.offsetWidth + 24 : 380), behavior: 'smooth' })
  }
  useSlideAuto(sliderRef, set.auto, () => {
    const slider = sliderRef.current
    // 끝에서 멈춤 — 처음으로가 꺼져 있으면
    if (!set.loop && slider && slider.scrollLeft >= slider.scrollWidth - slider.clientWidth - 5) return
    step(1)
  })

  return (
    <>
      <div className="luma-container">
        <div className="luma-tour__top">
          <div className="luma-tour__head">{head}</div>
          <div className="luma-tour__paging" aria-label="둘러보기 슬라이드 이동" data-slider-arrows="" hidden={!set.arrows}>
            <button type="button" className="luma-tour__btn luma-tour__btn--prev" aria-label="이전 공간" disabled={atStart && !set.loop} onClick={() => step(-1)}>
              <Arrow d="M15 19l-7-7 7-7" />
            </button>
            <button type="button" className="luma-tour__btn luma-tour__btn--next" aria-label="다음 공간" disabled={atEnd && !set.loop} onClick={() => step(1)}>
              <Arrow d="M9 5l7 7-7 7" />
            </button>
          </div>
        </div>
      </div>

      <div className="luma-tour__slider-wrap" data-style-slider="auto arrows dots loop drag" data-slider-off="loop">
        <div className="luma-tour__slider" ref={sliderRef} tabIndex={0} role="region" aria-label={label}>
          {cards.map((card, i) => (
            <article className="luma-tour__card" key={i}>
              {card}
            </article>
          ))}
        </div>
        <div className="luma-container">
          <div className="luma-tour__progress" aria-hidden="true" data-slider-dots="" hidden={!set.dots}>
            <div className="luma-tour__progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </>
  )
}
