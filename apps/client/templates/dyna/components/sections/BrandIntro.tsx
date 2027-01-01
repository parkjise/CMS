'use client'

import { memo, useEffect, useRef } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import Swiper from 'swiper'
import { A11y, Autoplay } from 'swiper/modules'
import { type SlideshowDefaults, readSlideshow, withDefaults } from '@/lib/slideshow'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { getJson } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'
import type { PublicSection } from '@/lib/publicSite.types'
import { blockLook, lookClass } from '../../../shared/looks'
import { dynaLooks } from '../../looks'

const LOOKS = dynaLooks.blocks.INTRO

interface GalleryImage {
  image_url: string
  alt: string
  /** 이 장 숨기기 (T-412 장 목록) */
  hidden?: boolean
}

/** 템플릿 처음 값 (T-412) — 부채꼴로 3초마다 */
const DEFAULTS: SlideshowDefaults = {
  fx: 'slide',
  speed: 700,
  auto: 3,
  pause: true,
  drag: true,
  loop: true,
  arrows: 'none',
  pager: 'none',
  play: false,
}
interface Feature {
  name: string
  name_en?: string
  icon_url?: string
  link_url?: string
}

// 보이는 영역보다 카드가 많아야 loop 가 자연스러워 목록을 4번 반복해 그린다 (목업 JS 의 cloneNode 대체)
const REPEAT = 4

interface GalleryProps {
  section: PublicSection
  editable: boolean
  images: GalleryImage[]
  /** 장마다 원래 칸 번호 (숨긴 장을 빼도 편집은 제 칸으로) */
  at: number[]
}

const Gallery = memo(function Gallery({ section, editable, images, at }: GalleryProps) {
  const set = withDefaults(readSlideshow(section.style), DEFAULTS)
  const setKey = `${set.speed}|${set.auto}|${set.pause}|${set.drag}|${set.loop}`
  const viewportRef = useRef<HTMLDivElement>(null)
  const swiperRef = useRef<Swiper | null>(null)
  // 스튜디오 캔버스 안에서는 저절로 돌거나 끌려 넘어가지 않게 (사진을 고르거나 끌 때)
  const inCanvas = useDesignCanvas((s) => s.active)
  const inCanvasRef = useRef(inCanvas)
  inCanvasRef.current = inCanvas

  useEffect(() => {
    if (!viewportRef.current || images.length === 0) return
    const updateCards = (swiper: Swiper) => {
      swiper.slides.forEach((slide) => {
        const progress = Math.max(-1, Math.min(1, (slide as HTMLElement & { progress?: number }).progress ?? 0))
        const distance = Math.abs(progress)
        const card = slide.querySelector<HTMLElement>('.brand-intro__gallery-card')
        if (!card) return
        card.style.transform = `translateY(${distance * 158}px) scale(${1 - distance * 0.25}) rotate(${-progress * 44}deg)`
        card.style.opacity = String(1 - distance * 0.7)
      })
    }
    const swiper = new Swiper(viewportRef.current, {
      modules: [A11y, Autoplay],
      // 슬라이드 설정 (T-412) — 부채꼴 모양은 템플릿 그대로, 넘기기만 고객 값
      initialSlide: 1,
      slidesPerView: 1,
      centeredSlides: true,
      spaceBetween: '25%',
      watchSlidesProgress: true,
      loop: set.loop,
      loopAdditionalSlides: 3,
      speed: set.speed,
      grabCursor: set.drag,
      allowTouchMove: set.drag,
      autoplay:
        set.auto > 0 ? { delay: set.auto * 1000, disableOnInteraction: false, pauseOnMouseEnter: set.pause } : false,
      a11y: { prevSlideMessage: '이전 이미지', nextSlideMessage: '다음 이미지', slideLabelMessage: '' },
      on: {
        init: updateCards,
        setTranslate: updateCards,
        setTransition: (s, duration) => {
          s.slides.forEach((slide) => {
            const card = slide.querySelector<HTMLElement>('.brand-intro__gallery-card')
            if (card) card.style.transitionDuration = `${duration}ms`
          })
        },
      },
    })
    swiperRef.current = swiper
    if (inCanvasRef.current) {
      swiper.autoplay?.stop()
      swiper.allowTouchMove = false
    }
    return () => {
      swiper.destroy(true, true)
      swiperRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 설정은 setKey 로 묶어 본다
  }, [images.length, setKey])

  useEffect(() => {
    const swiper = swiperRef.current
    if (!swiper) return
    swiper.allowTouchMove = !inCanvas && set.drag
    if (inCanvas) swiper.autoplay?.stop()
    else if (set.auto > 0) swiper.autoplay?.start()
  }, [inCanvas, setKey, set.drag, set.auto])

  const repeated = Array.from({ length: REPEAT }, () => images).flat()

  return (
    <div className="brand-intro__gallery">
      <div
        className="brand-intro__gallery-viewport swiper"
        data-style-slideshow="speed auto pause drag loop" data-slide-base={JSON.stringify(DEFAULTS)} data-slide-list="gallery"
        role="region"
        aria-label="브랜드 이미지 갤러리"
        ref={viewportRef}
      >
        <div className="brand-intro__gallery-track swiper-wrapper">
          {repeated.map((image, i) => (
            <div
              className="brand-intro__gallery-slide swiper-slide"
              key={`${image.image_url}-${i}`}
              aria-label={`${images.length}개 중 ${(i % images.length) + 1}번째 이미지`}
              aria-hidden={i >= images.length ? true : undefined}
            >
              <figure className="brand-intro__gallery-card">
                <TemplateImage
                  section={section}
                  // 무한 흐름용 반복 카드는 바꾼 사진만 보여 주고 버튼은 원래 카드에만 (T-125-B)
                  editable={editable && i < images.length}
                  item={{ field: 'gallery', index: at[i % images.length] }}
                  className="brand-intro__gallery-image"
                  sizes="(min-width: 768px) 40vw, 80vw"
                  maxWidth={1200}
                  alt={i < images.length ? image.alt : ''}
                  loading="lazy"
                />
              </figure>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})

interface StaticGalleryProps {
  section: PublicSection
  editable: boolean
  /** split: 첫 사진 하나 크게 · grid: 앞 사진 여러 장 */
  count: number
}

/** 돌아가지 않는 사진 (T-387b) — 사진이 없으면 '이미지 없음' 자리 */
function StaticGallery({ section, editable, count }: StaticGalleryProps) {
  return (
    <ul data-style-grid className="brand-intro__photos">
      {Array.from({ length: count }, (_, i) => (
        <li className="brand-intro__photo" key={i}>
          <TemplateImage
            section={section}
            editable={editable}
            item={{ field: 'gallery', index: i }}
            className="brand-intro__photo-image"
            sizes={count === 1 ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 768px) 33vw, 100vw'}
            maxWidth={1200}
            alt=""
            loading="lazy"
            placeholder
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * 브랜드 소개 + 이미지 갤러리 + 대표 서비스 3종 — 목업 sections/brand-intro.html + brand-intro.js
 * 설정 키: title · description · signature_title · signature_desc (인라인 편집)
 *          gallery [{ image_url, alt }] · features [{ name, name_en, icon_url, link_url }]
 *          (기능 이름 · 영문 이름 · 아이콘은 편집 모드에서도 — T-125-C, 링크는 관리자에서)
 */
export function BrandIntro({ section, editable }: CodeSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const gallery = getJson<GalleryImage[]>(section.settings, 'gallery', [])
  // 숨긴 장은 빼고 (T-412)
  const galleryAt = gallery.map((_, i) => i).filter((i) => gallery[i].hidden !== true)
  const shownGallery = galleryAt.map((i) => gallery[i])
  const features = getJson<Feature[]>(section.settings, 'features', [])
  const look = blockLook(dynaLooks, section)
  const turning = look === LOOKS.default

  // 스크롤로 다가오면 위 모서리가 둥글어짐
  useEffect(() => {
    const el = sectionRef.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.registerPlugin(ScrollTrigger)
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
        {
          borderTopLeftRadius: 120,
          borderTopRightRadius: 120,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            end: 'top 40%',
            toggleActions: 'play reverse play reverse',
          },
        },
      )
    })
    return () => ctx.revert()
  }, [])

  return (
    <section data-section-root={section.id} className={`brand-intro${lookClass('brand-intro', look, LOOKS)}`} id="about" aria-labelledby="brand-intro-title" ref={sectionRef}>
      <div className="brand-intro__glow" aria-hidden="true" />
      <div className="brand-intro__glow brand-intro__glow--bottom-left" aria-hidden="true" />

      <div className="page-container brand-intro__top">
        <header className="brand-intro__head">
          <TemplateText
            section={section}
            editable={editable}
            field="title"
            as="h2"
            id="brand-intro-title"
            className="brand-intro__title"
            multiline
            maxLength={60}
            lang="en"
          />
          <TemplateText
            section={section}
            editable={editable}
            field="description"
            as="p"
            className="brand-intro__desc"
            maxLength={200}
          />
        </header>
        {!turning && (
          <StaticGallery
            section={section}
            editable={editable}
            count={look === 'split' ? 1 : Math.max(3, Math.min(gallery.length, 6))}
          />
        )}
      </div>

      {turning && shownGallery.length > 0 && (
        <Gallery section={section} editable={editable} images={shownGallery} at={galleryAt} />
      )}

      <div className="brand-intro__signature">
        <TemplateText
          section={section}
          editable={editable}
          field="signature_title"
          as="h3"
          className="brand-intro__signature-title"
          multiline
          maxLength={40}
          lang="en"
        />
        <TemplateText
          section={section}
          editable={editable}
          field="signature_desc"
          as="p"
          className="brand-intro__signature-desc"
          maxLength={80}
        />

        {features.length > 0 && (
          <div className="page-container">
            <ul className="brand-intro__features">
              {features.map((f, i) => (
                <li className="brand-intro__feature" key={`${f.name}-${i}`}>
                  <a className="brand-intro__feature-link" href={f.link_url || '#'}>
                    <span className="brand-intro__feature-text">
                      <TemplateListText
                        section={section}
                        editable={editable}
                        field="features"
                        index={i}
                        itemKey="name"
                        as="strong"
                        className="brand-intro__feature-name"
                        maxLength={20}
                        label={`${i + 1}번 기능 이름`}
                      />
                      <TemplateListText
                        section={section}
                        editable={editable}
                        field="features"
                        index={i}
                        itemKey="name_en"
                        className="brand-intro__feature-en"
                        lang="en"
                        maxLength={40}
                        label={`${i + 1}번 기능 영문 이름`}
                      />
                    </span>
                    {f.icon_url && (
                      <span className="brand-intro__feature-icon" aria-hidden="true">
                        {/* 장식용 아이콘 — 버튼은 aria-hidden 밖(li)에 */}
                        <TemplateImage
                          section={section}
                          editable={false}
                          item={{ field: 'features', index: i, key: 'icon_url' }}
                          className="brand-intro__feature-icon-image"
                          sizes="180px"
                          maxWidth={640}
                          alt=""
                        />
                      </span>
                    )}
                  </a>
                  {f.icon_url && (
                    <ImageEditButtons
                      section={section}
                      editable={editable}
                      item={{ field: 'features', index: i, key: 'icon_url' }}
                      label={`${i + 1}번 아이콘 변경`}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
