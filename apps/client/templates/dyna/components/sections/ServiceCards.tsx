'use client'

import { useEffect, useRef } from 'react'
import Swiper from 'swiper'
import { A11y, Pagination } from 'swiper/modules'
import { getJson } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'
import { blockLook, lookClass } from '../../../shared/looks'
import { dynaLooks } from '../../looks'

const LOOKS = dynaLooks.blocks.SERVICES
// 모양마다 카드 사진 폭 (T-387b) — 큰 사진 2칸 · 작은 사진 목록
const SIZES: Record<string, string> = {
  cards: '(min-width: 1024px) 20vw, (min-width: 600px) 45vw, 85vw',
  big: '(min-width: 768px) 50vw, 100vw',
  list: '160px',
}

interface ServiceCard {
  image_url: string
  eyebrow?: string
  title: string
  description?: string
  link_url?: string
}

/**
 * 서비스 카드 목록 — 목업 sections/service-cards.html + service-cards.js
 * 1024px 이상: 5단 그리드 / 미만: 슬라이드 (넓어지면 Swiper 해제)
 * 설정 키: eyebrow · title · description (인라인 편집) · cards [{ image_url, eyebrow, title, description, link_url }]
 * (카드 사진 · 글자도 편집 모드에서 — T-125-B · E, 링크는 관리자에서)
 */
export function ServiceCards({ section, editable }: CodeSectionProps) {
  const cards = getJson<ServiceCard[]>(section.settings, 'cards', [])
  const look = blockLook(dynaLooks, section)
  // 기본 모양만 휴대폰에서 슬라이드 — 다른 모양은 격자 그대로 (칸 수 · 보일 개수가 먹도록)
  const slide = look === LOOKS.default
  const viewportRef = useRef<HTMLDivElement>(null)
  const paginationRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport || cards.length === 0 || !slide) return
    const mq = window.matchMedia('(max-width: 1023.98px)')
    let swiper: Swiper | null = null

    const sync = () => {
      if (mq.matches && !swiper) {
        swiper = new Swiper(viewport, {
          modules: [A11y, Pagination],
          wrapperClass: 'service-cards__list',
          slideClass: 'service-cards__item',
          slidesPerView: 1.2,
          spaceBetween: 16,
          breakpoints: { 600: { slidesPerView: 2.3, spaceBetween: 20 } },
          pagination: { el: paginationRef.current, clickable: true },
          a11y: {
            slideRole: 'listitem',
            slideLabelMessage: '{{index}} / {{slidesLength}}',
            paginationBulletMessage: '{{index}}번째 카드로 이동',
          },
        })
      } else if (!mq.matches && swiper) {
        swiper.destroy(true, true)
        swiper = null
      }
    }
    sync()
    mq.addEventListener('change', sync)
    return () => {
      mq.removeEventListener('change', sync)
      swiper?.destroy(true, true)
    }
  }, [cards.length, slide])

  return (
    <section data-section-root={section.id} className={`service-cards${lookClass('service-cards', look, LOOKS)}`} id="services" aria-labelledby="service-cards-title">
      <div className="page-container">
        <header className="section-head">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="section-head__eyebrow" lang="en" maxLength={40} />
          <TemplateText
            section={section}
            editable={editable}
            field="title"
            as="h2"
            id="service-cards-title"
            className="section-head__title"
            multiline
            maxLength={80}
          />
          <TemplateText section={section} editable={editable} field="description" as="p" className="section-head__desc" maxLength={200} />
        </header>

        <div className="service-cards__viewport" ref={viewportRef}>
          {/* 슬라이드(기본 모양 휴대폰)는 Swiper 가 줄을 잡아 칸 수 표식을 달지 않는다 */}
          <ul data-style-grid={slide ? undefined : ''} className="service-cards__list card-grid card-grid--cols-5">
            {cards.map((card, i) => (
              <li data-style-card className="service-cards__item" key={`${card.title}-${i}`}>
                <a className="service-cards__link" href={card.link_url || '#'}>
                  <div data-style-media className="service-cards__media">
                    <TemplateImage
                      section={section}
                      // 버튼은 아래 링크 바로 밑에 — 사진 영역은 마우스를 올리면 흐려진다 (T-125-C)
                      editable={false}
                      item={{ field: 'cards', index: i }}
                      className="service-cards__image"
                      sizes={SIZES[look] ?? SIZES.cards}
                      maxWidth={828}
                      alt=""
                      loading="lazy"
                    />
                  </div>
                  <div className="service-cards__body">
                    <TemplateListText
                      section={section}
                      editable={editable}
                      field="cards"
                      index={i}
                      itemKey="eyebrow"
                      className="service-cards__eyebrow"
                      lang="en"
                      maxLength={30}
                      label={`${i + 1}번 카드 영문 소제목`}
                    />
                    <TemplateListText
                      section={section}
                      editable={editable}
                      field="cards"
                      index={i}
                      itemKey="title"
                      as="h3"
                      className="service-cards__title"
                      maxLength={30}
                      label={`${i + 1}번 카드 제목`}
                    />
                    <TemplateListText
                      section={section}
                      editable={editable}
                      field="cards"
                      index={i}
                      itemKey="description"
                      className="service-cards__desc"
                      maxLength={80}
                      label={`${i + 1}번 카드 설명`}
                    />
                  </div>
                  <ImageEditButtons section={section} editable={editable} item={{ field: 'cards', index: i }} />
                </a>
              </li>
            ))}
          </ul>
          {slide && <div className="service-cards__pagination" ref={paginationRef} />}
        </div>
      </div>
    </section>
  )
}
