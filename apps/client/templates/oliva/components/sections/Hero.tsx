'use client'

import { useEffect, useRef, useState } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import { getJson } from '@/lib/sectionSettings'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { popupGate } from '../../../shared/popup/popupGate'
import { getString } from '@/lib/sectionSettings'
import { ArrowIcon } from '../ArrowIcon'
import { SLIDESHOW_SHOW_EVENT, type SlideshowDefaults, readSlideshow, withDefaults } from '@/lib/slideshow'

interface Slide {
  image_url: string
  alt?: string
  quote?: string
  /** 이 장 숨기기 (T-412 장 목록) */
  hidden?: boolean
}

/** 템플릿 처음 값 (T-412) — 서서히 · 5.5초 · 점만 */
const DEFAULTS: SlideshowDefaults = {
  fx: 'fade',
  speed: 900,
  auto: 5.5,
  pause: true,
  drag: false,
  loop: true,
  arrows: 'none',
  pager: 'dots',
  play: false,
}

/**
 * 메인 비주얼 — 목업 sections/hero.html (T-303, HERO_SLIDER)
 * 설정 키: eyebrow · title_en · title · description · button_label/url · link_label/url · hint
 *          hero_photos [{ image_url, alt, quote }]
 * 아치형 사진이 천천히 바뀌고 아래 인용 글이 함께 바뀐다. 팝업 · 편집 중 · 움직임 줄이기면 멈춘다.
 */
export function Hero({ section, editable }: CodeSectionProps) {
  // 숨긴 장은 빼고, 칸 번호(편집)는 원래 자리로 (T-412)
  const all = getJson<Slide[]>(section.settings, 'hero_photos', [])
  const shown = all.map((slide, at) => ({ slide, at })).filter((x) => x.slide.hidden !== true)
  const slides = shown.map((x) => x.slide)
  const set = withDefaults(readSlideshow(section.style), DEFAULTS)
  const [current, setCurrent] = useState(0)
  const [prev, setPrev] = useState<number | null>(null)
  const [changed, setChanged] = useState(false)
  const [paused, setPaused] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [popupOpen, setPopupOpen] = useState(false)
  // 스튜디오 캔버스 안에서는 저절로 넘기지 않는다 — 고르려던 글이 바뀌지 않게
  const inCanvas = useDesignCanvas((s) => s.active)
  const isEditing = useEditStore(selectEditingUi) || inCanvas
  const count = slides.length
  const index = count ? current % count : 0

  useEffect(() => {
    setPopupOpen(popupGate.isOpen())
    return popupGate.subscribe(setPopupOpen)
  }, [])

  // 장 바꾸기 — 끝나면 처음으로가 꺼져 있으면 처음 · 끝에서 멈춘다
  const go = (i: number) => {
    if (count < 2) return
    const next = set.loop ? ((i % count) + count) % count : Math.min(count - 1, Math.max(0, i))
    if (next === index) return
    setPrev(index)
    setCurrent(next)
    setChanged(true)
  }
  const goRef = useRef(go)
  goRef.current = go

  useEffect(() => {
    if (count < 2 || (paused && set.pause) || popupOpen || isEditing || stopped || set.auto <= 0) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      if (!set.loop && index >= count - 1) return
      goRef.current(index + 1)
    }, set.auto * 1000)
    return () => window.clearInterval(timer)
  }, [count, paused, popupOpen, isEditing, stopped, set.auto, set.pause, set.loop, index])

  // 판에서 장 바꾸기 (스튜디오 장 단추 · 장 목록)
  useEffect(() => {
    const onShow = (e: Event) => {
      const { sectionId, index: i } = (e as CustomEvent<{ sectionId: string; index: number }>).detail ?? {}
      if (sectionId === section.id && typeof i === 'number') setCurrent(i)
    }
    document.addEventListener(SLIDESHOW_SHOW_EVENT, onShow)
    return () => document.removeEventListener(SLIDESHOW_SHOW_EVENT, onShow)
  }, [section.id])

  // 손으로 끌어 넘기기 (켰을 때만, 판 · 편집 중엔 안 함)
  const dragFrom = useRef<number | null>(null)
  const dragOn = set.drag && !isEditing

  const buttonUrl = getString(section.settings, 'button_url')
  const linkUrl = getString(section.settings, 'link_url')
  const titleId = `oliva-hero-title-${section.id}`

  return (
    <section
      data-section-root={section.id}
      className="oliva-hero"
      aria-labelledby={titleId}
      data-slide-changed={changed ? '' : undefined}
    >
      <div className="oliva-hero__inner">
        <div className="oliva-hero__content">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow oliva-hero__eyebrow" lang="en" maxLength={40} />
          <TemplateText section={section} editable={editable} field="title_en" as="h1" className="oliva-hero__title-en" lang="it" multiline maxLength={40} />
          <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-hero__title-kr" multiline maxLength={40} />
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-hero__desc" multiline maxLength={160} />
          <div className="oliva-hero__actions">
            {buttonUrl && (
              <a href={buttonUrl} className="oliva-btn oliva-btn--primary">
                <TemplateText section={section} editable={editable} field="button_label" as="span" maxLength={20} />
                <ArrowIcon />
              </a>
            )}
            {linkUrl && (
              <a href={linkUrl} className="oliva-link-arrow">
                <TemplateText section={section} editable={editable} field="link_label" as="span" maxLength={20} />
              </a>
            )}
          </div>
        </div>

        <div className="oliva-hero__visual">
          <div
            className="oliva-hero__slider"
            aria-roledescription="carousel"
            aria-label="대표 사진"
            data-style-slideshow="fx speed auto pause drag loop arrows pager play text height" data-slide-base={JSON.stringify(DEFAULTS)} data-slide-list="hero_photos"
            data-slide-fx={set.fx}
            style={{ '--cms-slide-speed': `${set.speed}ms` } as React.CSSProperties}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            onPointerDown={dragOn ? (e) => (dragFrom.current = e.clientX) : undefined}
            onPointerUp={
              dragOn
                ? (e) => {
                    const from = dragFrom.current
                    dragFrom.current = null
                    if (from === null || Math.abs(e.clientX - from) < 40) return
                    go(index + (e.clientX < from ? 1 : -1))
                  }
                : undefined
            }
          >
            <div className="oliva-hero__slides">
              {slides.map((slide, i) => (
                <div
                  key={`${slide.image_url}-${shown[i].at}`}
                  data-slide=""
                  className={`oliva-hero__slide${i === index ? ' is-active' : ''}${i === prev && i !== index ? ' is-prev' : ''}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} / ${count}`}
                  aria-hidden={i !== index}
                >
                  <TemplateImage
                    section={section}
                    editable={false}
                    item={{ field: 'hero_photos', index: shown[i].at, key: 'image_url' }}
                    className="oliva-hero__image"
                    sizes="(min-width: 821px) 50vw, 100vw"
                    maxWidth={1600}
                    alt={slide.alt ?? ''}
                    {...(i === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                  />
                </div>
              ))}
            </div>
            {count > 1 && (
              <>
                <button
                  type="button"
                  className="oliva-hero__arrow oliva-hero__arrow--prev"
                  data-slide-arrow="prev"
                  aria-label="이전 사진"
                  disabled={!set.loop && index === 0}
                  onClick={() => go(index - 1)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="oliva-hero__arrow oliva-hero__arrow--next"
                  data-slide-arrow="next"
                  aria-label="다음 사진"
                  disabled={!set.loop && index === count - 1}
                  onClick={() => go(index + 1)}
                >
                  ›
                </button>
              </>
            )}
            {count > 1 && (
              <div className="oliva-hero__pager">
                <span className="oliva-hero__count" data-slide-pager="number" aria-hidden="true">
                  {index + 1} / {count}
                </span>
                <span className="oliva-hero__bar" data-slide-pager="bar" aria-hidden="true">
                  <i style={{ width: `${((index + 1) / count) * 100}%` }} />
                </span>
                <button
                  type="button"
                  className="oliva-hero__play"
                  data-slide-play=""
                  aria-label={stopped ? '자동 넘기기 시작' : '자동 넘기기 멈춤'}
                  onClick={() => setStopped((v) => !v)}
                >
                  {stopped ? '▶' : '❚❚'}
                </button>
              </div>
            )}
            {count > 1 && (
              <div className="oliva-hero__nav" aria-label="사진 고르기" data-slide-pager="dots">
                {slides.map((_, i) => (
                  <button
                    type="button"
                    key={i}
                    className={`oliva-hero__dot${i === index ? ' is-active' : ''}`}
                    aria-label={`${i + 1}번 사진 보기`}
                    aria-current={i === index}
                    onClick={() => go(i)}
                  />
                ))}
              </div>
            )}
          </div>
          {count > 0 && (
            <ImageEditButtons
              section={section}
              editable={editable}
              item={{ field: 'hero_photos', index: shown[index].at, key: 'image_url' }}
              label={`${index + 1}번 사진`}
            />
          )}
          <div className="oliva-hero__caption" data-slide-panel="">
            {count > 0 && (
              <TemplateListText
                key={shown[index].at}
                section={section}
                editable={editable}
                field="hero_photos"
                index={shown[index].at}
                slideText={1}
                itemKey="quote"
                as="span"
                className="oliva-hero__quote"
                lang="en"
                maxLength={60}
                label={`${index + 1}번 사진 글`}
              />
            )}
            <TemplateText section={section} editable={editable} field="hint" as="span" className="oliva-hero__hint" maxLength={20} />
          </div>
        </div>
      </div>
    </section>
  )
}
