'use client'

import { memo, useEffect, useRef, useState } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import Swiper from 'swiper'
import { A11y, Autoplay, EffectCreative, EffectFade, Navigation, Pagination } from 'swiper/modules'
import { type SlideshowDefaults, readSlideshow, swiperEffect, withDefaults } from '@/lib/slideshow'
import { gsap } from 'gsap'
import { getJson } from '@/lib/sectionSettings'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import type { PublicSection } from '@/lib/publicSite.types'
import type { CodeSectionProps } from '../../../shared/contracts'
import { popupGate } from '../../../shared/popup/popupGate'

interface HeroSlide {
  image_url: string
  /** 휴대폰용 사진 (관리자 목록 편집기, T-037-E) — 없으면 PC 사진 */
  mobile_image_url?: string
  title: string
  copy_primary?: string
  copy_secondary?: string
  /** 배경 동영상 주소 (mp4, 목업 hero-slider--video) — 있으면 사진 위에 겹쳐 재생, 사진은 첫 화면 · 대체 화면 */
  video_url?: string
  /** 이 장 숨기기 (T-412 장 목록) */
  hidden?: boolean
}

/** 템플릿 처음 값 (T-412) — 옆으로 밀기 · 5초 · 화살표는 아래 모아서 */
const DEFAULTS: SlideshowDefaults = {
  fx: 'slide',
  speed: 600,
  auto: 5,
  pause: true,
  drag: true,
  loop: true,
  arrows: 'bottom',
  pager: 'dots',
  play: true,
}

// 슬라이드 목록은 Swiper 가 DOM 순서를 바꾸므로(loop) 상태 변경 때 다시 그리지 않게 분리
// 사진은 TemplateImage 가 바꾼 값(저장 전)을 스스로 읽어 그 <img> 만 바꾼다 — 슬라이드 목록은 그대로
const HeroTrack = memo(function HeroTrack({
  section,
  slides,
  at,
}: {
  section: PublicSection
  slides: HeroSlide[]
  /** 장마다 원래 칸 번호 (숨긴 장을 빼도 편집은 제 칸으로) */
  at: number[]
}) {
  return (
    <div className="hero-slider__track swiper-wrapper">
      {slides.map((slide, i) => (
        <div
          className={`hero-slider__slide swiper-slide${slide.video_url ? ' hero-slider__slide--video' : ''}`}
          key={`${slide.image_url}-${at[i]}`}
          data-slide=""
        >
          <TemplateImage
            section={section}
            // 편집 버튼은 슬라이드 위 글자 · 조작 영역에 가리지 않게 아래 layout 에 (지금 슬라이드)
            editable={false}
            item={{ field: 'slides', index: at[i] }}
            mobileKey="mobile_image_url"
            className="hero-slider__image"
            sizes="100vw"
            alt=""
            // 첫 슬라이드는 첫 화면 주인공 이미지 — 먼저 받고, 나머지는 나중에
            fetchPriority={i === 0 ? 'high' : 'low'}
            loading={i === 0 ? 'eager' : 'lazy'}
          />
          {slide.video_url && (
            // 소리 없는 배경 영상 — 재생 · 정지는 지금 슬라이드일 때만 (syncVideos)
            <video
              className="hero-slider__video"
              src={slide.video_url}
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              tabIndex={-1}
            />
          )}
        </div>
      ))}
    </div>
  )
})

/**
 * 메인 비주얼 슬라이드 — 목업 sections/hero-slider.html + assets/js/hero-slider.js
 * 설정 키: slides [{ image_url, mobile_image_url, title, copy_primary, copy_secondary, video_url }]
 * 슬라이드 추가 · 순서는 관리자(AD-02)에서, 사진 · 글자는 편집 모드에서도 바꾼다 (T-125-B · E)
 */
export function HeroSlider({ section, editable }: CodeSectionProps) {
  // 숨긴 장은 빼고 (T-412) — 칸 번호(편집)는 원래 자리로
  const all = getJson<HeroSlide[]>(section.settings, 'slides', [])
  const visibleAt = all.map((_, i) => i).filter((i) => all[i].hidden !== true)
  const slides = visibleAt.map((i) => all[i])
  const atKey = visibleAt.join(',')
  const own = readSlideshow(section.style)
  const ownText = !!own.text
  const set = withDefaults(own, DEFAULTS)
  // 바꾸면 스와이퍼를 새로 만든다
  const setKey = `${set.fx}|${set.speed}|${set.auto}|${set.pause}|${set.drag}|${set.loop}`
  const [changed, setChanged] = useState(false)
  const viewportRef = useRef<HTMLDivElement>(null)
  const bulletsRef = useRef<HTMLDivElement>(null)
  const prevRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const contentRefs = useRef<(HTMLDivElement | null)[]>([])
  const swiperRef = useRef<Swiper | null>(null)
  const [index, setIndex] = useState(0)
  const [running, setRunning] = useState(true)
  // 팝업이 닫힐 때 편집 중이면 다시 움직이지 않게 (아래 편집 모드 효과가 값을 맞춘다)
  const editingRef = useRef(false)

  useEffect(() => {
    if (!viewportRef.current || slides.length === 0) return
    // 지금 슬라이드의 영상만 재생 — 동작 줄이기 설정이면 재생하지 않고 사진만 (목업 syncVideos)
    const syncVideos = (s: Swiper) => {
      const videos = s.slides.map((slide) => slide.querySelector<HTMLVideoElement>('video'))
      if (videos.every((video) => !video)) return
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      videos.forEach((video, i) => {
        if (!video) return
        if (i === s.activeIndex && !reduceMotion) video.play().catch(() => {})
        else video.pause()
      })
    }
    const swiper = new Swiper(viewportRef.current, {
      modules: [A11y, Autoplay, EffectCreative, EffectFade, Navigation, Pagination],
      slidesPerView: 1,
      loop: set.loop && slides.length > 2,
      rewind: set.loop && slides.length === 2,
      speed: set.speed,
      ...swiperEffect(set.fx),
      allowTouchMove: set.drag,
      autoplay:
        set.auto > 0
          ? { delay: set.auto * 1000, disableOnInteraction: false, pauseOnMouseEnter: set.pause }
          : false,
      pagination: { el: bulletsRef.current, clickable: true },
      navigation: { prevEl: prevRef.current, nextEl: nextRef.current },
      on: {
        init: syncVideos,
        slideChange: (s) => {
          setIndex(s.realIndex)
          // 처음 켜질 때(끝없이 돌기 준비)도 불린다 — 첫 장이 아닐 때부터 바뀐 것으로
          if (s.realIndex !== 0) setChanged(true)
        },
        slideChangeTransitionEnd: syncVideos,
        autoplayTimeLeft: (_s, _time, ratio) => {
          if (fillRef.current) fillRef.current.style.transform = `scaleX(${1 - ratio})`
        },
        autoplayStart: () => setRunning(true),
        autoplayStop: () => setRunning(false),
      },
    })
    swiperRef.current = swiper
    // 메인 팝업이 떠 있는 동안은 멈추고, 닫히면 다시 (목업 mainPopupGate, T-299)
    const onPopup = (open: boolean) => {
      if (open) {
        swiper.autoplay?.stop()
        swiper.slides.forEach((slide) => slide.querySelector('video')?.pause())
      } else if (!editingRef.current) {
        if (set.auto > 0) swiper.autoplay?.start()
        syncVideos(swiper)
      }
    }
    if (popupGate.isOpen()) onPopup(true)
    const unsubscribe = popupGate.subscribe(onPopup)
    return () => {
      unsubscribe()
      swiper.destroy(true, true)
      swiperRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 설정은 setKey 로 묶어 본다
  }, [slides.length, atKey, setKey])

  // 편집 모드에서는 저절로 넘어가거나 끌려 넘어가지 않게 — 글자를 고치는 도중 슬라이드가 바뀌지 않도록 (T-125-E)
  // 스튜디오 캔버스 안에서도 — 고르려던 글이 다음 장으로 바뀌거나 글을 끌 때 슬라이드가 넘어가지 않게
  const inCanvas = useDesignCanvas((s) => s.active)
  const isEditing = (useEditStore(selectEditingUi) && editable) || inCanvas
  useEffect(() => {
    const swiper = swiperRef.current
    if (!swiper) return
    editingRef.current = isEditing
    swiper.allowTouchMove = !isEditing && set.drag
    if (isEditing) swiper.autoplay?.stop()
    // 팝업이 떠 있으면 닫힐 때 다시 움직인다 (T-299)
    else if (!popupGate.isOpen() && set.auto > 0) swiper.autoplay?.start()
  }, [isEditing, slides.length, setKey, set.drag, set.auto])

  // 슬라이드가 바뀌면 카피를 아래에서 위로 차례로 등장
  // 첫 화면 카피는 바로 보이게 둔다 — 숨겼다 나타내면 첫 화면 표시(LCP)가 애니메이션만큼 늦어진다 (T-125)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const panel = contentRefs.current[index]
    if (!panel) return
    // 고객이 고른 글 움직임(T-412)은 lib/slideshow 가 CSS 로 — 템플릿 움직임은 쉰다
    if (ownText) return
    const els = panel.querySelectorAll(
      '.hero-slider__title, .hero-slider__copy-line--primary, .hero-slider__copy-line--secondary',
    )
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(
      els,
      { y: 30, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.6, ease: 'power2.out', overwrite: true },
    )
  }, [index, ownText])

  if (slides.length === 0) return null

  const toggleAutoplay = () => {
    const swiper = swiperRef.current
    if (!swiper) return
    if (swiper.autoplay?.running) swiper.autoplay.stop()
    else if (set.auto > 0) swiper.autoplay?.start()
  }
  const autoplayLabel = running ? '자동 재생 정지' : '자동 재생 시작'

  return (
    <section
      data-section-root={section.id}
      className="hero-slider"
      aria-roledescription="carousel"
      aria-label="메인 비주얼"
      data-slide-changed={changed ? '' : undefined}
    >
      <div className="hero-slider__viewport swiper" ref={viewportRef} data-style-slideshow="fx speed auto pause drag loop arrows pager play text height" data-slide-base={JSON.stringify(DEFAULTS)} data-slide-list="slides">
        <HeroTrack section={section} slides={slides} at={visibleAt} />

        <div className="hero-slider__layout">
          <ImageEditButtons
            section={section}
            editable={editable}
            item={{ field: 'slides', index: visibleAt[index] ?? index }}
            mobileKey="mobile_image_url"
            context="hero"
            label={`${index + 1}번 슬라이드 사진 변경`}
            className="tpl-image-edit-group--below-header"
          />
          <div className="hero-slider__bullets" ref={bulletsRef} data-slide-pager="dots" />

          {slides.map((slide, i) => (
            <div
              className="hero-slider__content"
              key={`content-${visibleAt[i]}`}
              data-slide-panel=""
              hidden={i !== index}
              ref={(el) => {
                contentRefs.current[i] = el
              }}
            >
              <TemplateListText
                section={section}
                editable={editable}
                field="slides"
                index={visibleAt[i]}
                itemKey="title"
                slideText={1}
                as="h2"
                className="hero-slider__title"
                maxLength={40}
                label={`${i + 1}번 슬라이드 제목`}
              />
              {(slide.copy_primary || slide.copy_secondary) && (
                <p className="hero-slider__copy" lang="en">
                  <TemplateListText
                    section={section}
                    editable={editable}
                    field="slides"
                    index={visibleAt[i]}
                    itemKey="copy_primary"
                    slideText={2}
                    className="hero-slider__copy-line hero-slider__copy-line--primary"
                    maxLength={40}
                    label={`${i + 1}번 슬라이드 영문 카피 1`}
                  />
                  <TemplateListText
                    section={section}
                    editable={editable}
                    field="slides"
                    index={visibleAt[i]}
                    itemKey="copy_secondary"
                    slideText={3}
                    className="hero-slider__copy-line hero-slider__copy-line--secondary"
                    maxLength={40}
                    label={`${i + 1}번 슬라이드 영문 카피 2`}
                  />
                </p>
              )}
            </div>
          ))}

          <div className="hero-slider__controls">
            {/* 진행 표시: 장식용 (슬라이드 위치는 Swiper a11y 가 안내) */}
            <div className="hero-slider__progress" aria-hidden="true" data-slide-pager="number bar">
              <strong className="hero-slider__progress-current" data-slide-pager="number">
                {index + 1}
              </strong>
              <span className="hero-slider__progress-track" data-slide-pager="bar">
                <span className="hero-slider__progress-fill" ref={fillRef} />
              </span>
              <span className="hero-slider__progress-total" data-slide-pager="number" data-slide-total="">
                {slides.length}
              </span>
            </div>
            <button
              className="hero-slider__button hero-slider__button--autoplay"
              type="button"
              data-slide-play=""
              aria-label={autoplayLabel}
              title={autoplayLabel}
              onClick={toggleAutoplay}
            >
              <i className={running ? 'ri-pause-line' : 'ri-play-line'} aria-hidden="true" />
            </button>
            <button
              className="hero-slider__button hero-slider__button--prev"
              type="button"
              aria-label="이전 슬라이드"
              data-slide-arrow="prev"
              ref={prevRef}
            >
              <i className="ri-arrow-left-s-line" aria-hidden="true" />
            </button>
            <button
              className="hero-slider__button hero-slider__button--next"
              type="button"
              aria-label="다음 슬라이드"
              data-slide-arrow="next"
              ref={nextRef}
            >
              <i className="ri-arrow-right-s-line" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
