'use client'

import { useEffect, useState } from 'react'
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

interface Slide {
  image_url: string
  alt?: string
  quote?: string
}

const AUTOPLAY_MS = 5500

/**
 * 메인 비주얼 — 목업 sections/hero.html (T-303, HERO_SLIDER)
 * 설정 키: eyebrow · title_en · title · description · button_label/url · link_label/url · hint
 *          hero_photos [{ image_url, alt, quote }]
 * 아치형 사진이 천천히 바뀌고 아래 인용 글이 함께 바뀐다. 팝업 · 편집 중 · 움직임 줄이기면 멈춘다.
 */
export function Hero({ section, editable }: CodeSectionProps) {
  const slides = getJson<Slide[]>(section.settings, 'hero_photos', [])
  const [current, setCurrent] = useState(0)
  const [paused, setPaused] = useState(false)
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

  useEffect(() => {
    if (count < 2 || paused || popupOpen || isEditing) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setCurrent((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [count, paused, popupOpen, isEditing])

  const buttonUrl = getString(section.settings, 'button_url')
  const linkUrl = getString(section.settings, 'link_url')
  const titleId = `oliva-hero-title-${section.id}`

  return (
    <section data-section-root={section.id} className="oliva-hero" aria-labelledby={titleId}>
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
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <div className="oliva-hero__slides">
              {slides.map((slide, i) => (
                <div
                  key={`${slide.image_url}-${i}`}
                  className={`oliva-hero__slide${i === index ? ' is-active' : ''}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} / ${count}`}
                  aria-hidden={i !== index}
                >
                  <TemplateImage
                    section={section}
                    editable={false}
                    item={{ field: 'hero_photos', index: i, key: 'image_url' }}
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
              <div className="oliva-hero__nav" aria-label="사진 고르기">
                {slides.map((_, i) => (
                  <button
                    type="button"
                    key={i}
                    className={`oliva-hero__dot${i === index ? ' is-active' : ''}`}
                    aria-label={`${i + 1}번 사진 보기`}
                    aria-current={i === index}
                    onClick={() => setCurrent(i)}
                  />
                ))}
              </div>
            )}
          </div>
          {count > 0 && (
            <ImageEditButtons
              section={section}
              editable={editable}
              item={{ field: 'hero_photos', index, key: 'image_url' }}
              label={`${index + 1}번 사진`}
            />
          )}
          <div className="oliva-hero__caption">
            {count > 0 && (
              <TemplateListText
                section={section}
                editable={editable}
                field="hero_photos"
                index={index}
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
