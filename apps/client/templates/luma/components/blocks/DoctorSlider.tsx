'use client'

import { useRef, useState, type ReactNode } from 'react'
import type { CardSlide } from '@/lib/cardSlide'
import { useSlideAuto } from '@/lib/useSlideAuto'

interface Props {
  /** 섹션 머리글 왼쪽 (eyebrow · 제목) */
  head: ReactNode
  /** 의료진 이름 — 위쪽 탭 */
  names: string[]
  /** 의료진마다 article 안쪽 (사진 · 소개) */
  slides: ReactNode[]
  note: ReactNode
  /** 넘기기 값 (T-411c) — 저절로 · 화살표 · 끝나면 처음으로 */
  slide?: CardSlide | null
}

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

/**
 * 의료진 넘기기 — 목업 main.js initDoctors (T-318a). 이름 탭 · 좌우 버튼으로 한 명씩.
 * 글자 · 사진은 서버에서 그린 그대로 받아 보이는 사람만 바꾼다 (편집 모드에서도 탭으로 넘겨 고친다).
 */
export function DoctorSlider({ head, names, slides, note, slide }: Props) {
  const [active, setActive] = useState(0)
  const count = slides.length
  const set = { arrows: true, loop: true, auto: 0, ...slide }
  // 끝나면 처음으로가 꺼져 있으면 처음 · 끝에서 멈춘다 (T-411c)
  const go = (i: number) => setActive(set.loop ? (i + count) % count : Math.min(count - 1, Math.max(0, i)))
  const wrapRef = useRef<HTMLDivElement>(null)
  useSlideAuto(wrapRef, count > 1 ? set.auto : 0, () =>
    setActive((a) => (set.loop ? (a + 1) % count : Math.min(count - 1, a + 1)))
  )
  return (
    <>
      <div className="luma-section-head luma-section-head--dark">
        <div>{head}</div>
        {count > 1 && (
          <div className="luma-docs__pager" role="tablist" aria-label="의료진 선택">
            {names.map((name, i) => (
              <button
                type="button"
                key={i}
                role="tab"
                className={i === active ? 'is-active' : undefined}
                aria-selected={i === active}
                onClick={() => setActive(i)}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="luma-docs__wrap" ref={wrapRef} data-style-slider="auto arrows loop">
        {count > 1 && set.arrows && (
          <button type="button" className="luma-docs__arrow luma-docs__arrow--prev" aria-label="이전 의료진" data-slider-arrows="" disabled={!set.loop && active === 0} onClick={() => go(active - 1)}>
            <Arrow d="M15 19l-7-7 7-7" />
          </button>
        )}
        <div className="luma-docs">
          {slides.map((slide, i) => (
            <article className={`luma-doc${i === active ? ' is-active' : ''}`} key={i} aria-hidden={i !== active} inert={i !== active}>
              {slide}
            </article>
          ))}
        </div>
        {count > 1 && set.arrows && (
          <button type="button" className="luma-docs__arrow luma-docs__arrow--next" aria-label="다음 의료진" data-slider-arrows="" disabled={!set.loop && active === count - 1} onClick={() => go(active + 1)}>
            <Arrow d="M9 5l7 7-7 7" />
          </button>
        )}
      </div>
      {note}
    </>
  )
}
