'use client'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import gsap from 'gsap'
import { ArrowRight, ChevronRight } from 'lucide-react'
import './subHero.css'
import { subHeroIds, type SharedSubHeroId } from './registry'
import type { SubHeroNavItem } from './resolve'

export interface SharedSubHeroProps {
  eyebrow?: string
  displayTitle?: string
  title: string
  subtitle?: string
  imageUrl?: string
  imageCaption?: string
  breadcrumbs?: SubHeroNavItem[]
  tabs?: SubHeroNavItem[]
  ctaLabel?: string
  ctaHref?: string
  onNavigate?: (href: string, label: string) => void
  renderTitle?: () => ReactNode
  renderSubtitle?: () => ReactNode
  className?: string
}

function useSubHeroMotion(rootRef: RefObject<HTMLElement | null>, keyDep: string) {
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const ctx = gsap.context(() => {
      const words = el.querySelectorAll('[data-tsh-anim="word"]')
      if (words.length > 0) {
        gsap.from(words, {
          y: 26,
          opacity: 0,
          duration: 0.72,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        })
      }

      const fades = el.querySelectorAll('[data-tsh-anim="fade"]')
      if (fades.length > 0) {
        gsap.from(fades, {
          y: 16,
          opacity: 0,
          duration: 0.65,
          delay: 0.16,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        })
      }

      const floats = el.querySelectorAll('[data-tsh-shape="float"]')
      if (floats.length > 0) {
        gsap.to(floats, {
          y: -14,
          x: 10,
          rotation: 8,
          duration: 4.2,
          stagger: 0.45,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }

      const spins = el.querySelectorAll('[data-tsh-shape="spin"]')
      if (spins.length > 0) {
        gsap.to(spins, {
          rotation: 360,
          transformOrigin: '50% 50%',
          duration: 24,
          repeat: -1,
          ease: 'none',
        })
      }

      const pulses = el.querySelectorAll('[data-tsh-shape="pulse"]')
      if (pulses.length > 0) {
        gsap.to(pulses, {
          scale: 1.18,
          opacity: 0.85,
          transformOrigin: '50% 50%',
          duration: 3.2,
          stagger: 0.5,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }
    }, rootRef)

    return () => ctx.revert()
  }, [rootRef, keyDep])
}

function SplitWords({ text }: { text: string }) {
  const words = text.split(/(\s+)/)
  return (
    <>
      {words.map((part, i) =>
        /^\s+$/.test(part) ? (
          part
        ) : (
          <span key={i} className="tsh-word-wrap" aria-hidden="true">
            <span className="tsh-word" data-tsh-anim="word">
              {part}
            </span>
          </span>
        )
      )}
    </>
  )
}

function ShapesLayer({ variant }: { variant: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <div className="tsh-shapes" aria-hidden="true">
      <svg viewBox="0 0 1200 480" preserveAspectRatio="xMidYMid slice">
        {variant === 1 && (
          <>
            <circle
              data-tsh-shape="spin"
              cx="1040"
              cy="110"
              r="92"
              fill="none"
              stroke="var(--tsh-accent)"
              strokeOpacity="0.22"
              strokeWidth="1.5"
              strokeDasharray="10 8"
            />
            <circle
              data-tsh-shape="float"
              cx="1120"
              cy="220"
              r="36"
              fill="var(--tsh-accent)"
              fillOpacity="0.09"
            />
            <rect
              data-tsh-shape="float"
              x="76"
              y="180"
              width="28"
              height="28"
              rx="6"
              fill="none"
              stroke="var(--tsh-accent)"
              strokeOpacity="0.24"
              strokeWidth="1.5"
            />
          </>
        )}
        {variant === 2 && (
          <>
            <polygon
              data-tsh-shape="spin"
              points="180,60 212,114 148,114"
              fill="none"
              stroke="var(--tsh-accent)"
              strokeOpacity="0.28"
              strokeWidth="2"
            />
            <circle
              data-tsh-shape="pulse"
              cx="990"
              cy="130"
              r="46"
              fill="#0f766e"
              fillOpacity="0.1"
            />
            <rect
              data-tsh-shape="float"
              x="1040"
              y="260"
              width="22"
              height="22"
              rx="4"
              transform="rotate(24 1051 271)"
              fill="#111827"
              fillOpacity="0.14"
            />
          </>
        )}
        {variant === 3 && (
          <>
            <g data-tsh-shape="float" stroke="var(--tsh-accent)" strokeOpacity="0.22" strokeWidth="1.5">
              <line x1="1080" y1="330" x2="1120" y2="330" />
              <line x1="1100" y1="310" x2="1100" y2="350" />
            </g>
            <rect
              data-tsh-shape="spin"
              x="1040"
              y="360"
              width="44"
              height="44"
              fill="none"
              stroke="var(--tsh-accent)"
              strokeOpacity="0.18"
              strokeWidth="1.2"
            />
          </>
        )}
        {variant === 4 && (
          <>
            <circle
              data-tsh-shape="pulse"
              cx="980"
              cy="105"
              r="110"
              fill="#818cf8"
              fillOpacity="0.16"
            />
            <circle
              data-tsh-shape="spin"
              cx="1040"
              cy="130"
              r="76"
              fill="none"
              stroke="#818cf8"
              strokeOpacity="0.32"
              strokeWidth="1.2"
              strokeDasharray="6 10"
            />
            <polygon
              data-tsh-shape="float"
              points="1110,60 1126,88 1094,88"
              fill="#818cf8"
              fillOpacity="0.28"
            />
          </>
        )}
        {variant === 5 && (
          <>
            <circle
              data-tsh-shape="float"
              cx="180"
              cy="120"
              r="34"
              fill="none"
              stroke="#635bff"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <polygon
              data-tsh-shape="spin"
              points="1030,90 1060,120 1030,150 1000,120"
              fill="none"
              stroke="#635bff"
              strokeOpacity="0.25"
              strokeWidth="1.5"
            />
            <circle
              data-tsh-shape="pulse"
              cx="940"
              cy="320"
              r="22"
              fill="#635bff"
              fillOpacity="0.12"
            />
          </>
        )}
      </svg>
    </div>
  )
}

function Breadcrumbs({
  items,
  onNavigate,
}: {
  items?: SubHeroNavItem[]
  onNavigate?: (href: string, label: string) => void
}) {
  if (!items || items.length === 0) return null
  return (
    <nav className="tsh-crumb" aria-label="현재 위치">
      {items.map((item, i) => (
        <span key={`${item.label}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {i > 0 && <ChevronRight size={13} aria-hidden="true" />}
          {item.href && i < items.length - 1 ? (
            <a
              href={item.href}
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault()
                  onNavigate(item.href!, item.label)
                }
              }}
            >
              {item.label}
            </a>
          ) : (
            <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}

/** 01. 대형 장식 영문 타이틀 + 우측 한글 제목/설명 + 와이드 배너 (동탄제일병원) */
export function EditorialBannerSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, `${props.displayTitle}-${props.title}`)

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v1 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={1} />
      <div className="tsh-inner">
        <Breadcrumbs items={props.breadcrumbs} onNavigate={props.onNavigate} />
        {(props.displayTitle || props.eyebrow) && (
          <p className="tsh-v1-display">
            <SplitWords text={props.displayTitle || props.eyebrow || ''} />
          </p>
        )}
        <div className="tsh-v1-meta">
          {props.eyebrow && props.displayTitle && (
            <span className="tsh-eyebrow" data-tsh-anim="fade">
              {props.eyebrow}
            </span>
          )}
          <div className="tsh-v1-copy">
            {props.renderTitle ? (
              props.renderTitle()
            ) : (
              <h1 aria-label={props.title}>
                <SplitWords text={props.title} />
              </h1>
            )}
            {props.renderSubtitle
              ? props.renderSubtitle()
              : props.subtitle && <p data-tsh-anim="fade">{props.subtitle}</p>}
          </div>
        </div>
        {props.imageUrl && (
          <div className="tsh-v1-banner" data-tsh-anim="fade">
            <img src={props.imageUrl} alt={props.title} />
          </div>
        )}
      </div>
    </section>
  )
}

/** 02. 파스텔 그라데이션 + 기하학 라인 + 중앙 정렬 + 서브 탭 (카카오 지속가능성) */
export function GradientMeshSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, props.title)
  const [activeIdx, setActiveIdx] = useState(() => {
    const idx = props.tabs?.findIndex((t) => t.active) ?? -1
    return idx >= 0 ? idx : 0
  })

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v2 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={2} />
      <div className="tsh-inner">
        <Breadcrumbs items={props.breadcrumbs} onNavigate={props.onNavigate} />
        {props.eyebrow && (
          <span className="tsh-eyebrow" data-tsh-anim="fade">
            {props.eyebrow}
          </span>
        )}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 aria-label={props.title}>
            <SplitWords text={props.title} />
          </h1>
        )}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && (
              <p className="tsh-v2-sub" data-tsh-anim="fade">
                {props.subtitle}
              </p>
            )}

        {props.tabs && props.tabs.length > 0 && (
          <div className="tsh-v2-tabs" role="navigation" aria-label="서브 메뉴" data-tsh-anim="fade">
            {props.tabs.map((tab, i) => {
              const isAct = i === activeIdx
              return (
                <a
                  key={`${tab.label}-${i}`}
                  href={tab.href || '#'}
                  className={`tsh-v2-tab ${isAct ? 'is-active' : ''}`}
                  aria-current={isAct ? 'page' : undefined}
                  onClick={(e) => {
                    setActiveIdx(i)
                    if (!tab.href || props.onNavigate) {
                      e.preventDefault()
                      if (tab.href && props.onNavigate) props.onNavigate(tab.href, tab.label)
                    }
                  }}
                >
                  {tab.label}
                </a>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

/** 03. 풀블리드 파노라마 사진 + 캡션 + 미니멀 타이틀 바 (Snøhetta) */
export function FullBleedPhotoSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, props.title)

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v3 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={3} />
      {props.imageUrl && (
        <div className="tsh-v3-media">
          <img src={props.imageUrl} alt={props.title} />
        </div>
      )}
      <div className="tsh-v3-body">
        <div>
          <Breadcrumbs items={props.breadcrumbs} onNavigate={props.onNavigate} />
          {props.eyebrow && (
            <span className="tsh-eyebrow" data-tsh-anim="fade">
              {props.eyebrow}
            </span>
          )}
          {props.renderTitle ? (
            props.renderTitle()
          ) : (
            <h1 aria-label={props.title}>
              <SplitWords text={props.title} />
            </h1>
          )}
        </div>
        <div>
          {props.renderSubtitle
            ? props.renderSubtitle()
            : (props.imageCaption || props.subtitle) && (
                <p className="tsh-v3-caption" data-tsh-anim="fade">
                  {props.imageCaption || props.subtitle}
                </p>
              )}
        </div>
      </div>
    </section>
  )
}

/** 04. 다크 테크 대형 좌측 헤드라인 + 라운드 프레임 (Linear) */
export function DarkFrameSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, props.title)

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v4 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={4} />
      <div className="tsh-inner">
        <Breadcrumbs items={props.breadcrumbs} onNavigate={props.onNavigate} />
        {props.eyebrow && (
          <span className="tsh-eyebrow" data-tsh-anim="fade">
            {props.eyebrow}
          </span>
        )}
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 aria-label={props.title}>
            <SplitWords text={props.title} />
          </h1>
        )}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && (
              <p className="tsh-v4-sub" data-tsh-anim="fade">
                {props.subtitle}
              </p>
            )}
        {props.imageUrl && (
          <div className="tsh-v4-frame" data-tsh-anim="fade">
            <img src={props.imageUrl} alt={props.title} />
          </div>
        )}
      </div>
    </section>
  )
}

/** 05. 사선 가이드 + 미니멀 중앙 선언문 + CTA (Stripe) */
export function MinimalStatementSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, props.title)

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v5 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={5} />
      <div className="tsh-inner">
        <Breadcrumbs items={props.breadcrumbs} onNavigate={props.onNavigate} />
        <div className="tsh-v5-emblem" data-tsh-anim="fade">
          <span>{props.eyebrow || props.displayTitle || 'ABOUT US'}</span>
        </div>
        {props.renderTitle ? (
          props.renderTitle()
        ) : (
          <h1 aria-label={props.title}>
            <SplitWords text={props.title} />
          </h1>
        )}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && (
              <p className="tsh-v5-sub" data-tsh-anim="fade">
                {props.subtitle}
              </p>
            )}
        {props.ctaLabel && props.ctaHref && (
          <a
            href={props.ctaHref}
            className="tsh-v5-cta"
            data-tsh-anim="fade"
            onClick={(e) => {
              if (props.onNavigate) {
                e.preventDefault()
                props.onNavigate(props.ctaHref!, props.ctaLabel!)
              }
            }}
          >
            <span>{props.ctaLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  )
}

/** 06. 풀블리드 + 블러 글래스 브레드크럼 + 라임 필 서브 탭 (Wells Bio) */
export function BioGlassSubHero(props: SharedSubHeroProps) {
  const rootRef = useRef<HTMLElement>(null)
  useSubHeroMotion(rootRef, props.title)
  const [activeIdx, setActiveIdx] = useState(() => {
    const idx = props.tabs?.findIndex((t) => t.active) ?? -1
    return idx >= 0 ? idx : 0
  })

  return (
    <section
      ref={rootRef}
      className={`tsh-root tsh-v6 ${props.className ?? ''}`.trim()}
      aria-label={props.title}
    >
      <ShapesLayer variant={4} />
      <div className="tsh-v6-hero">
        {props.imageUrl && <img src={props.imageUrl} alt={props.title} />}
        <div className="tsh-v6-scrim" aria-hidden="true" />
        <div className="tsh-inner">
          {props.eyebrow && (
            <span className="tsh-eyebrow" style={{ color: 'var(--tsh-accent)' }} data-tsh-anim="fade">
              {props.eyebrow}
            </span>
          )}
          {props.renderTitle ? (
            props.renderTitle()
          ) : (
            <h1 aria-label={props.title}>
              <SplitWords text={props.title} />
            </h1>
          )}
          {props.renderSubtitle
            ? props.renderSubtitle()
            : props.subtitle && (
                <p className="tsh-v6-sub" data-tsh-anim="fade">
                  {props.subtitle}
                </p>
              )}

          {props.breadcrumbs && props.breadcrumbs.length > 0 && (
            <nav className="tsh-v6-glass" aria-label="현재 위치" data-tsh-anim="fade">
              {props.breadcrumbs.map((item, i) => (
                <span key={`${item.label}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {i > 0 && <ChevronRight size={13} aria-hidden="true" style={{ opacity: 0.7 }} />}
                  {item.href && i < props.breadcrumbs!.length - 1 ? (
                    <a
                      href={item.href}
                      onClick={(e) => {
                        if (props.onNavigate) {
                          e.preventDefault()
                          props.onNavigate(item.href!, item.label)
                        }
                      }}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <span aria-current={i === props.breadcrumbs!.length - 1 ? 'page' : undefined}>
                      {item.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}
        </div>
      </div>

      {props.tabs && props.tabs.length > 0 && (
        <div className="tsh-v6-tabs-wrap">
          <div className="tsh-v6-tabs" role="navigation" aria-label="서브 메뉴">
            {props.tabs.map((tab, i) => {
              const isAct = i === activeIdx
              return (
                <a
                  key={`${tab.label}-${i}`}
                  href={tab.href || '#'}
                  className={`tsh-v6-tab ${isAct ? 'is-active' : ''}`}
                  aria-current={isAct ? 'page' : undefined}
                  onClick={(e) => {
                    setActiveIdx(i)
                    if (!tab.href || props.onNavigate) {
                      e.preventDefault()
                      if (tab.href && props.onNavigate) props.onNavigate(tab.href, tab.label)
                    }
                  }}
                >
                  {tab.label}
                </a>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

export const subHeroVariants = [
  EditorialBannerSubHero,
  GradientMeshSubHero,
  FullBleedPhotoSubHero,
  DarkFrameSubHero,
  MinimalStatementSubHero,
  BioGlassSubHero,
] as const

export function SharedSubHero({
  variant,
  ...props
}: SharedSubHeroProps & { variant: SharedSubHeroId }) {
  const index = subHeroIds.indexOf(variant)
  const Component = subHeroVariants[index >= 0 ? index : 0]
  return <Component {...props} />
}
