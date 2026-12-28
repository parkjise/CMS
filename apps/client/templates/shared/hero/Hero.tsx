'use client'
import { useState, useEffect, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react'
import './hero.css'
import { heroIds, type HeroId } from './registry'
import type { HeroSlideItem, HeroStatItem, HeroTransition } from './resolve'

export interface HeroProps {
  kicker?: string
  title: string
  subtitle?: string
  imageUrl?: string
  imageAlt?: string
  ctaLabel?: string
  ctaHref?: string
  secondaryLabel?: string
  secondaryHref?: string
  announcementLabel?: string
  announcementHref?: string
  slides?: HeroSlideItem[]
  stats?: HeroStatItem[]
  transition?: HeroTransition
  autoPlayMs?: number
  onAction?: (href: string, label: string) => void
  renderTitle?: () => ReactNode
  renderSubtitle?: () => ReactNode
  renderMedia?: () => ReactNode
  className?: string
}

function HeroActions({
  ctaLabel,
  ctaHref,
  secondaryLabel,
  secondaryHref,
  onAction,
}: Pick<HeroProps, 'ctaLabel' | 'ctaHref' | 'secondaryLabel' | 'secondaryHref' | 'onAction'>) {
  if ((!ctaLabel || !ctaHref) && (!secondaryLabel || !secondaryHref)) return null
  return (
    <div className="thr-actions">
      {ctaLabel && ctaHref && (
        <a
          href={ctaHref}
          className="thr-btn thr-btn--primary"
          onClick={(e) => {
            if (onAction) {
              e.preventDefault()
              onAction(ctaHref, ctaLabel)
            }
          }}
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      )}
      {secondaryLabel && secondaryHref && (
        <a
          href={secondaryHref}
          className="thr-btn thr-btn--ghost"
          onClick={(e) => {
            if (onAction) {
              e.preventDefault()
              onAction(secondaryHref, secondaryLabel)
            }
          }}
        >
          <span>{secondaryLabel}</span>
        </a>
      )}
    </div>
  )
}

/** 01. 풀블리드 럭셔리 센터 히어로 (아난티 · Ken Burns 줌 + 멀티 슬라이드 도트) */
export function LuxuryFullBleedHero(props: HeroProps) {
  const slides: HeroSlideItem[] =
    props.slides && props.slides.length > 0
      ? props.slides
      : [
          {
            title: props.title,
            subtitle: props.subtitle,
            kicker: props.kicker,
            imageUrl: props.imageUrl,
          },
        ]
  const [active, setActive] = useState(0)
  const current = slides[active % slides.length]
  const bgUrl = current.imageUrl || props.imageUrl

  return (
    <section className={`thr-root thr-v1 ${props.className ?? ''}`.trim()} aria-label={current.title}>
      {(props.renderMedia || bgUrl) && (
        <div className="thr-v1-bg">
          {props.renderMedia ? (
            props.renderMedia()
          ) : (
            <img key={bgUrl} src={bgUrl} alt={props.imageAlt ?? ''} />
          )}
        </div>
      )}
      <div className="thr-v1-scrim" aria-hidden="true" />
      <div className="thr-inner">
        {(current.kicker || props.kicker) && (
          <span className="thr-kicker">{current.kicker || props.kicker}</span>
        )}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 key={current.title} className="thr-title">
            {current.title}
          </h1>
        )}
        {props.renderSubtitle ? (
          props.renderSubtitle()
        ) : (
          (current.subtitle || props.subtitle) && (
            <p className="thr-sub">{current.subtitle || props.subtitle}</p>
          )
        )}
        <HeroActions {...props} />
        {slides.length > 1 && (
          <div className="thr-v1-dots" role="group" aria-label="슬라이드 선택">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                className="thr-v1-dot"
                aria-label={`${i + 1}번 슬라이드`}
                aria-pressed={active === i}
                onClick={() => setActive(i)}
              />
            ))}
          </div>
        )}
        <div className="thr-v1-scroll" aria-hidden="true">
          <span />
        </div>
      </div>
    </section>
  )
}

/** 02. 인터랙티브 슬라이드 쇼케이스 + 자동재생·전환효과·하단 타일형 (현대자동차그룹) */
export function ShowcaseCarouselHero(props: HeroProps) {
  const slides: HeroSlideItem[] =
    props.slides && props.slides.length > 0
      ? props.slides
      : [
          {
            title: props.title,
            subtitle: props.subtitle,
            kicker: props.kicker,
            imageUrl: props.imageUrl,
            ctaLabel: props.ctaLabel,
            ctaHref: props.ctaHref,
          },
        ]
  const transition = props.transition ?? 'slide'
  const autoPlayMs = props.autoPlayMs ?? 4500
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(autoPlayMs > 0 && slides.length > 1)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    setPlaying(autoPlayMs > 0 && slides.length > 1)
  }, [autoPlayMs, slides.length])

  useEffect(() => {
    if (!playing || hovered || slides.length <= 1 || autoPlayMs <= 0) return
    const timer = setInterval(() => {
      setActive((i) => (i + 1) % slides.length)
    }, autoPlayMs)
    return () => clearInterval(timer)
  }, [playing, hovered, slides.length, autoPlayMs])

  const current = slides[active % slides.length]

  return (
    <section
      className={`thr-root thr-v2 ${props.className ?? ''}`.trim()}
      aria-label={current.title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onKeyDown={(e) => {
        if (slides.length <= 1) return
        if (e.key === 'ArrowLeft') setActive((i) => (i - 1 + slides.length) % slides.length)
        if (e.key === 'ArrowRight') setActive((i) => (i + 1) % slides.length)
      }}
    >
      <div className="thr-inner">
        <div className="thr-v2-stage">
          {transition === 'slide' ? (
            <div
              className="thr-v2-track"
              style={{ transform: `translate3d(-${(active % slides.length) * 100}%, 0, 0)` }}
            >
              {slides.map((sl, i) => (
                <div className="thr-v2-slide" key={i}>
                  {sl.imageUrl && <img src={sl.imageUrl} alt={sl.title} />}
                  <div className="thr-v2-stage-scrim" aria-hidden="true" />
                  <div className="thr-v2-stage-body">
                    <div>
                      {sl.kicker && <span className="thr-kicker">{sl.kicker}</span>}
                      <h1 className="thr-title">{sl.title}</h1>
                      {sl.subtitle && <p className="thr-sub">{sl.subtitle}</p>}
                      <HeroActions
                        ctaLabel={sl.ctaLabel ?? props.ctaLabel}
                        ctaHref={sl.ctaHref ?? props.ctaHref}
                        onAction={props.onAction}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            slides.map((sl, i) => {
              const isAct = active % slides.length === i
              const cls =
                transition === 'zoom'
                  ? `thr-v2-slide thr-v2-slide--zoom ${isAct ? 'is-active' : ''}`
                  : `thr-v2-slide thr-v2-slide--fade ${isAct ? 'is-active' : ''}`
              return (
                <div className={cls} key={i} aria-hidden={!isAct}>
                  {sl.imageUrl && <img src={sl.imageUrl} alt={sl.title} />}
                  <div className="thr-v2-stage-scrim" aria-hidden="true" />
                  <div className="thr-v2-stage-body">
                    <div>
                      {sl.kicker && <span className="thr-kicker">{sl.kicker}</span>}
                      <h1 className="thr-title">{sl.title}</h1>
                      {sl.subtitle && <p className="thr-sub">{sl.subtitle}</p>}
                      <HeroActions
                        ctaLabel={sl.ctaLabel ?? props.ctaLabel}
                        ctaHref={sl.ctaHref ?? props.ctaHref}
                        onAction={props.onAction}
                      />
                    </div>
                  </div>
                </div>
              )
            })
          )}

          {slides.length > 1 && (
            <div className="thr-v2-controls">
              <button
                type="button"
                className="thr-v2-arrow"
                aria-label={playing ? '자동 재생 일시정지' : '자동 재생 시작'}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button
                type="button"
                className="thr-v2-arrow"
                aria-label="이전 슬라이드"
                onClick={() => setActive((i) => (i - 1 + slides.length) % slides.length)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="thr-v2-arrow"
                aria-label="다음 슬라이드"
                onClick={() => setActive((i) => (i + 1) % slides.length)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>

        {slides.length > 1 && (
          <div className="thr-v2-tiles" role="group" aria-label="주요 항목 선택">
            {slides.map((s, i) => {
              const isAct = active % slides.length === i
              return (
                <button
                  key={i}
                  type="button"
                  className="thr-v2-tile"
                  aria-pressed={isAct}
                  onClick={() => setActive(i)}
                >
                  <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 4 }}>
                    {s.kicker || `0${i + 1}`}
                  </div>
                  <strong style={{ fontSize: 14 }}>{s.title}</strong>
                  {isAct && playing && !hovered && autoPlayMs > 0 && (
                    <span
                      key={`${active}-${autoPlayMs}`}
                      className="thr-v2-progress"
                      style={{ '--thr-auto-ms': `${autoPlayMs}ms` } as React.CSSProperties}
                      aria-hidden="true"
                    />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

/** 03. 호라이즌 아크 + 지표 스트립형 (JAFCO) */
export function HorizonArcHero(props: HeroProps) {
  return (
    <section className={`thr-root thr-v3 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      {props.imageUrl && (
        <img className="thr-v3-photo" src={props.imageUrl} alt={props.imageAlt ?? ''} />
      )}
      <div className="thr-v3-arc" aria-hidden="true" />
      <div className="thr-inner">
        {props.kicker && <span className="thr-kicker">{props.kicker}</span>}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 className="thr-title">{props.title}</h1>
        )}
        {props.renderSubtitle ? (
          props.renderSubtitle()
        ) : (
          props.subtitle && <p className="thr-sub">{props.subtitle}</p>
        )}
        <HeroActions {...props} />
        {props.stats && props.stats.length > 0 && (
          <div className="thr-v3-stats">
            {props.stats.map((st, i) => (
              <div key={i}>
                <span className="thr-v3-stat-val">{st.value}</span>
                <span className="thr-v3-stat-lbl">{st.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

/** 04. 초대형 디스플레이 타이포 + 셰이프 모션형 (Field Energy) */
export function OversizedDisplayHero(props: HeroProps) {
  return (
    <section className={`thr-root thr-v4 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="thr-v4-shape" aria-hidden="true" />
      <div className="thr-v4-ring" aria-hidden="true" />
      <div className="thr-inner">
        {props.kicker && <span className="thr-kicker">{props.kicker}</span>}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 className="thr-title">{props.title}</h1>
        )}
      </div>
      <div className="thr-inner thr-v4-bottom">
        {props.renderSubtitle ? (
          props.renderSubtitle()
        ) : (
          props.subtitle && <p className="thr-sub">{props.subtitle}</p>
        )}
        <HeroActions {...props} />
      </div>
    </section>
  )
}

/** 05. 다크 글로우 + 오빗 셰이프 + 공지 카드형 (Raycast) */
export function DarkGlowProductHero(props: HeroProps) {
  const [glow, setGlow] = useState({ x: 0, y: 0, scale: 1, blur: 34, opacity: 0.85 })

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    const move = () => {
      setGlow({
        x: Math.round((Math.random() - 0.5) * 320),
        y: Math.round((Math.random() - 0.35) * 180),
        scale: Number((0.75 + Math.random() * 0.65).toFixed(2)),
        blur: Math.round(24 + Math.random() * 28),
        opacity: Number((0.62 + Math.random() * 0.38).toFixed(2)),
      })
    }
    const initial = setTimeout(move, 200)
    const timer = setInterval(move, 2800)
    return () => {
      clearTimeout(initial)
      clearInterval(timer)
    }
  }, [])

  return (
    <section className={`thr-root thr-v5 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div
        className="thr-v5-glow"
        aria-hidden="true"
        style={{
          transform: `translate3d(calc(-50% + ${glow.x}px), ${glow.y}px, 0) scale(${glow.scale})`,
          filter: `blur(${glow.blur}px)`,
          opacity: glow.opacity,
        }}
      />
      <div className="thr-v5-orbit" aria-hidden="true" />
      <div className="thr-inner">
        {props.kicker && <span className="thr-kicker">{props.kicker}</span>}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 className="thr-title">{props.title}</h1>
        )}
        {props.renderSubtitle ? (
          props.renderSubtitle()
        ) : (
          props.subtitle && <p className="thr-sub">{props.subtitle}</p>
        )}
        <HeroActions {...props} />
        {props.announcementLabel && props.announcementHref && (
          <a
            href={props.announcementHref}
            className="thr-v5-card"
            onClick={(e) => {
              if (props.onAction) {
                e.preventDefault()
                props.onAction(props.announcementHref!, props.announcementLabel!)
              }
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Sparkles size={17} aria-hidden="true" />
              <strong style={{ fontSize: 14 }}>{props.announcementLabel}</strong>
            </span>
            <ArrowRight size={16} aria-hidden="true" style={{ opacity: 0.7 }} />
          </a>
        )}
      </div>
    </section>
  )
}

/** 06: BioProgressHero (Wells Bio 3단 프로그레스 탭 히어로) */
export function BioProgressHero(props: HeroProps) {
  const slides =
    props.slides && props.slides.length > 0
      ? props.slides
      : [
          {
            kicker: 'INNOVATING DIAGNOSTICS',
            title: props.title,
            subtitle: props.subtitle,
            imageUrl: props.imageUrl,
          },
          {
            kicker: 'CONNECTING DIAGNOSTICS',
            title: props.title,
            subtitle: props.subtitle,
            imageUrl: props.imageUrl,
          },
          {
            kicker: 'TECHNOLOGY FOR LIFE',
            title: props.title,
            subtitle: props.subtitle,
            imageUrl: props.imageUrl,
          },
        ]
  const [idx, setIdx] = useState(0)
  const current = slides[idx % slides.length]

  return (
    <section className={`thr-root thr-v6 ${props.className ?? ''}`.trim()} aria-label={current.title}>
      {(current.imageUrl || props.imageUrl) && (
        <div className="thr-v6-bg">
          <img
            src={current.imageUrl || props.imageUrl}
            alt={props.imageAlt || current.title}
          />
        </div>
      )}
      <div className="thr-v6-scrim" aria-hidden="true" />
      <div className="thr-inner">
        {props.kicker && <span className="thr-kicker">{props.kicker}</span>}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 className="thr-title">{current.title}</h1>
        )}
        {props.renderSubtitle ? (
          props.renderSubtitle()
        ) : (
          (current.subtitle || props.subtitle) && (
            <p className="thr-sub">{current.subtitle || props.subtitle}</p>
          )
        )}
        <HeroActions {...props} />
      </div>
      <div className="thr-v6-tabs" role="group" aria-label="히어로 슬라이드 전환">
        {slides.slice(0, 3).map((s, i) => (
          <button
            key={`${s.title}-${i}`}
            type="button"
            className="thr-v6-tab"
            aria-pressed={idx === i}
            onClick={() => setIdx(i)}
          >
            {s.kicker || `SLIDE 0${i + 1}`}
          </button>
        ))}
      </div>
    </section>
  )
}

export const heroVariants = [
  LuxuryFullBleedHero,
  ShowcaseCarouselHero,
  HorizonArcHero,
  OversizedDisplayHero,
  DarkGlowProductHero,
  BioProgressHero,
] as const

export function Hero({ variant, ...props }: HeroProps & { variant: HeroId }) {
  const index = heroIds.indexOf(variant)
  const Component = heroVariants[index >= 0 ? index : 0]
  return <Component {...props} />
}
