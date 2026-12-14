'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLumaEditing } from '../EditSwitch'

interface Props {
  head: ReactNode
  slides: ReactNode[]
  thumbs: { image: string; name: string }[]
  note: ReactNode
  editable: boolean
}

const ArrowSvg = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M4 12h16m-6-6 6 6-6 6" />
  </svg>
)

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * 공간 사진 줄 — 원본 앞뒤에 복사본을 두어 끝없이 이어 보인다 (목업 initSubSpaceGallery).
 * 편집 중에는 복사본 없이 원본만 (같은 칸이 셋 생기지 않게).
 */
export function TourRail({ head, slides, thumbs, note, editable }: Props) {
  const editing = useLumaEditing(editable)
  const total = slides.length
  const loop = !editing && total > 1
  const rail = useRef<HTMLDivElement>(null)
  const physical = useRef(loop ? total : 0)
  const [index, setIndex] = useState(0)
  const frame = useRef(0)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)

  const slideEls = () => [...(rail.current?.querySelectorAll<HTMLElement>('.luma-space__slide') ?? [])]

  const update = useCallback(() => {
    const el = rail.current
    frame.current = 0
    if (!el || !total) return
    const box = el.getBoundingClientRect()
    const center = box.left + box.width / 2
    let best = Infinity
    slideEls().forEach((slide, i) => {
      const b = slide.getBoundingClientRect()
      const d = Math.abs(b.left + b.width / 2 - center)
      if (d < best) {
        best = d
        physical.current = i
      }
    })
    setIndex(physical.current % total)
  }, [total])

  const go = useCallback(
    (next: number, smooth = true) => {
      const el = rail.current
      const slide = slideEls()[next]
      if (!el || !slide) return
      const b = slide.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      const left = b.left - box.left + el.scrollLeft - (box.width - b.width) / 2
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (typeof el.scrollTo === 'function') el.scrollTo({ left, behavior: smooth && !reduce ? 'smooth' : 'instant' })
      physical.current = next
      setIndex(next % Math.max(total, 1))
      if (!smooth) update()
    },
    [total, update],
  )

  useEffect(() => {
    if (!loop) return
    const id = requestAnimationFrame(() => go(total, false))
    const el = rail.current
    const observer = 'ResizeObserver' in window && el ? new ResizeObserver(() => go((physical.current % total) + total, false)) : null
    if (observer && el) observer.observe(el)
    return () => {
      cancelAnimationFrame(id)
      observer?.disconnect()
    }
  }, [loop, total, go])

  const onScroll = () => {
    if (!frame.current) frame.current = requestAnimationFrame(update)
    clearTimeout(settle.current)
    settle.current = setTimeout(() => {
      update()
      // 복사본에 머물면 같은 사진의 원본 자리로 조용히 옮긴다
      if (loop && (physical.current < total || physical.current >= total * 2)) go((physical.current % total) + total, false)
    }, 180)
  }

  const count = loop ? total * 3 : total
  const last = count - 1
  const step = (dir: 1 | -1) => go(Math.min(last, Math.max(0, physical.current + dir)))
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else if (event.key === 'Home') go(loop ? total : 0)
    else if (event.key === 'End') go(loop ? total * 2 - 1 : last)
    else return
    event.preventDefault()
  }
  const pick = (i: number) => {
    const candidates = loop ? [i, i + total, i + total * 2] : [i]
    go(candidates.reduce((b, c) => (Math.abs(c - physical.current) < Math.abs(b - physical.current) ? c : b)))
  }

  const copies = loop ? [0, 1, 2] : [1]
  return (
    <>
      <div className="luma-container luma-space__head">
        {head}
        <div className="luma-space__arrows">
          <button type="button" aria-label="이전 공간 보기" onClick={() => step(-1)}>
            <ArrowSvg />
          </button>
          <button type="button" aria-label="다음 공간 보기" onClick={() => step(1)}>
            <ArrowSvg />
          </button>
        </div>
      </div>
      <div ref={rail} className="luma-space__rail" tabIndex={0} role="region" aria-label="공간 사진 · 좌우 방향키 또는 스와이프로 이동" onScroll={onScroll} onKeyDown={onKeyDown}>
        {copies.map((copy) =>
          slides.map((slide, i) =>
            copy === 1 ? (
              <figure key={`${copy}-${i}`} className="luma-space__slide" role="group" aria-label={`${i + 1} / ${total} · ${thumbs[i]?.name ?? ''}`}>
                {slide}
              </figure>
            ) : (
              <figure key={`${copy}-${i}`} className="luma-space__slide" aria-hidden="true" inert>
                {slide}
              </figure>
            ),
          ),
        )}
      </div>
      <div className="luma-container">
        <div className="luma-space__status">
          <p aria-live="polite">
            {pad(index + 1)} <span>/ {pad(total)}</span>
          </p>
          <div className="luma-space__progress" aria-hidden="true">
            <span style={{ width: `${100 / Math.max(total, 1)}%`, transform: `translateX(${index * 100}%)` }} />
          </div>
        </div>
        <div className="luma-space__thumbs" aria-label="공간 사진 선택">
          {thumbs.map((t, i) => (
            <button key={i} type="button" aria-label={`${t.name} 사진 보기`} aria-pressed={index === i} onClick={() => pick(i)}>
              {t.image && <img src={t.image} alt="" width={200} height={130} loading="lazy" />}
              <span>{t.name}</span>
            </button>
          ))}
        </div>
        {note}
      </div>
    </>
  )
}
