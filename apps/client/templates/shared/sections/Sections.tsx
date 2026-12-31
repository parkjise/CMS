'use client'
import { useState, type ReactNode } from 'react'
import { ArrowRight, X } from 'lucide-react'
import './sections.css'
import { subContents } from './SubContents'
import { industrySections } from './IndustrySections'
import { motionSections } from './MotionSections'
import { companySections } from './CompanySections'
import { sectionIds, type SharedSectionId } from './registry'
import type { SectionCardItem } from './resolve'

export interface SharedSectionProps {
  kicker?: string
  title: string
  subtitle?: string
  imageUrl?: string
  items: SectionCardItem[]
  onAction?: (href: string, label: string) => void
  renderTitle?: () => ReactNode
  renderSubtitle?: () => ReactNode
  className?: string
}

/** 01. 좌측 비주얼 + 우측 선택형 기준 카드 스택 (동탄제일병원) */
export function StickyCardsSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)
  const items = props.items
  const current = items[active % Math.max(1, items.length)]

  return (
    <section className={`tsc-root tsc-v1 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner tsc-v1-grid">
        <div>
          {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
          {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
          {props.renderSubtitle
            ? props.renderSubtitle()
            : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}
          {(current?.imageUrl || props.imageUrl) && (
            <div className="tsc-v1-visual">
              <img src={current?.imageUrl || props.imageUrl} alt={current?.title || props.title} />
            </div>
          )}
        </div>
        <div className="tsc-v1-list" role="group" aria-label="항목 선택">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className="tsc-v1-card"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              <div>
                {item.kicker && (
                  <span className="tsc-kicker" style={{ marginBottom: 4 }}>
                    {item.kicker}
                  </span>
                )}
                <strong style={{ display: 'block', fontSize: 17, marginBottom: 6 }}>{item.title}</strong>
                {item.description && (
                  <span style={{ fontSize: 13.5, color: 'var(--tsc-muted)', lineHeight: 1.55 }}>
                    {item.description}
                  </span>
                )}
              </div>
              {item.imageUrl && (
                <div className="tsc-v1-thumb">
                  <img src={item.imageUrl} alt={item.title} />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

/** 02. 확장형 아코디언 서비스 카드 (네이버 주요 서비스·기술) */
export function AccordionCardsSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)

  return (
    <section className={`tsc-root tsc-v2 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
        {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}

        <div className="tsc-v2-row" role="group" aria-label="서비스 카드">
          {props.items.map((item, i) => {
            const isAct = active === i
            return (
              <button
                key={item.id}
                type="button"
                className={`tsc-v2-panel ${isAct ? 'is-active' : ''}`}
                aria-pressed={isAct}
                onClick={() => setActive(i)}
              >
                {item.imageUrl && <img src={item.imageUrl} alt={item.title} />}
                <div className="tsc-v2-scrim" aria-hidden="true" />
                <div className="tsc-v2-content">
                  {item.category && (
                    <span style={{ fontSize: 12, opacity: 0.8, display: 'block', marginBottom: 6 }}>
                      {item.category}
                    </span>
                  )}
                  <strong style={{ fontSize: isAct ? 22 : 16, display: 'block', lineHeight: 1.35 }}>
                    {item.title}
                  </strong>
                  {isAct && item.description && (
                    <p style={{ margin: '10px 0 0', fontSize: 14, opacity: 0.85, lineHeight: 1.6 }}>
                      {item.description}
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** 03. 카테고리 필터 포트폴리오 갤러리 + 상세 모달 (AAT Architecten) */
export function FilterPortfolioSection(props: SharedSectionProps) {
  const categories = ['전체', ...Array.from(new Set(props.items.map((i) => i.category).filter(Boolean) as string[]))]
  const [cat, setCat] = useState('전체')
  const [selected, setSelected] = useState<SectionCardItem | null>(null)
  const filtered = cat === '전체' ? props.items : props.items.filter((i) => i.category === cat)

  return (
    <section className={`tsc-root tsc-v3 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        <div className="tsc-v3-head">
          <div>
            {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
            {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
          </div>
          {categories.length > 1 && (
            <div className="tsc-v3-tabs" role="group" aria-label="프로젝트 분류">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="tsc-v3-tab"
                  aria-pressed={cat === c}
                  onClick={() => setCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="tsc-v3-grid">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tsc-v3-item"
              onClick={() => setSelected(item)}
            >
              {item.imageUrl && (
                <div className="tsc-v3-img">
                  <img src={item.imageUrl} alt={item.title} />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <strong style={{ fontSize: 16 }}>{item.title}</strong>
                {item.category && (
                  <span style={{ fontSize: 12.5, color: 'var(--tsc-muted)' }}>{item.category}</span>
                )}
              </div>
            </button>
          ))}
        </div>

        {selected && (
          <dialog className="tsc-v3-modal" open aria-label={selected.title}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #eee' }}>
              <strong>{selected.title}</strong>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setSelected(null)}
                style={{ border: 0, background: 'transparent', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            {selected.imageUrl && (
              <img src={selected.imageUrl} alt={selected.title} style={{ width: '100%', maxHeight: 340, objectFit: 'cover', display: 'block' }} />
            )}
            <div style={{ padding: 20 }}>
              {selected.category && <span className="tsc-kicker">{selected.category}</span>}
              <p style={{ margin: 0, lineHeight: 1.65, color: '#444' }}>{selected.description}</p>
            </div>
          </dialog>
        )}
      </div>
    </section>
  )
}

/** 04. 다크 4단계 워크플로우 프로세스 (Linear) */
export function DarkWorkflowSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)
  const current = props.items[active % Math.max(1, props.items.length)]

  return (
    <section className={`tsc-root tsc-v4 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
        {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}

        <div className="tsc-v4-steps" role="group" aria-label="단계 선택">
          {props.items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className="tsc-v4-step"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 4 }}>STEP 0{i + 1}</div>
              <strong style={{ fontSize: 15 }}>{item.title}</strong>
            </button>
          ))}
        </div>

        {current && (
          <div className="tsc-v4-detail">
            <div>
              {current.kicker && <span className="tsc-kicker">{current.kicker}</span>}
              <h3 style={{ margin: '0 0 10px', fontSize: 24 }}>{current.title}</h3>
              {current.description && (
                <p style={{ margin: 0, color: 'var(--tsc-muted)', lineHeight: 1.7 }}>
                  {current.description}
                </p>
              )}
            </div>
            {current.imageUrl && (
              <div style={{ borderRadius: 12, overflow: 'hidden', aspectRatio: '16 / 10' }}>
                <img
                  src={current.imageUrl}
                  alt={current.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

/** 05. 글로벌 스케일 지표 벤토 섹션 (Stripe) */
export function StatsBentoSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)
  const current = props.items[active % Math.max(1, props.items.length)]

  return (
    <section className={`tsc-root tsc-v5 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
        {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}

        <div className="tsc-v5-grid" role="group" aria-label="핵심 지표">
          {props.items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className="tsc-v5-cell"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              <span className="tsc-v5-val">{item.value || item.title}</span>
              <span style={{ display: 'block', marginTop: 6, fontSize: 13.5, color: 'var(--tsc-muted)' }}>
                {item.title}
              </span>
            </button>
          ))}
        </div>

        {current && (
          <div className="tsc-v5-panel">
            <div>
              <strong style={{ display: 'block', fontSize: 16, marginBottom: 4 }}>{current.title}</strong>
              {current.description && (
                <span style={{ fontSize: 14, color: 'var(--tsc-muted)' }}>{current.description}</span>
              )}
            </div>
            {current.ctaLabel && current.ctaHref && (
              <a
                href={current.ctaHref}
                className="tsc-link"
                onClick={(e) => {
                  if (props.onAction) {
                    e.preventDefault()
                    props.onAction(current.ctaHref!, current.ctaLabel!)
                  }
                }}
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

/** 06. 세로형 라운드 풀블리드 포토 4열 카드 (Wells Bio 4대 진단 분야) */
export function VerticalPhotoCardsSection(props: SharedSectionProps) {
  const [active, setActive] = useState<number | null>(null)

  return (
    <section className={`tsc-root tsc-v6 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
        {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}

        <div className="tsc-v6-grid" role="group" aria-label="핵심 분야 선택">
          {props.items.map((item, i) => {
            const isAct = active === i
            return (
              <button
                key={item.id}
                type="button"
                className="tsc-v6-card"
                aria-pressed={isAct}
                onClick={() => setActive(isAct ? null : i)}
              >
                {item.imageUrl && <img src={item.imageUrl} alt={item.title} />}
                <div className="tsc-v6-scrim" aria-hidden="true" />
                <div className="tsc-v6-label">
                  <strong style={{ fontSize: 22, fontWeight: 700 }}>{item.title}</strong>
                  {item.kicker && <span className="tsc-v6-sub">{item.kicker}</span>}
                  {isAct && item.description && <p className="tsc-v6-desc">{item.description}</p>}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** 07. 다크 포토 3열 비즈니스 영역 카드 (Wells Bio 핵심 사업) */
export function BusinessPillarsSection(props: SharedSectionProps) {
  return (
    <section className={`tsc-root tsc-v7 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
        {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
        {props.renderSubtitle
          ? props.renderSubtitle()
          : props.subtitle && (
              <p className="tsc-sub" style={{ marginInline: 'auto' }}>
                {props.subtitle}
              </p>
            )}

        <div className="tsc-v7-grid">
          {props.items.map((item) => (
            <div key={item.id} className="tsc-v7-card">
              {item.imageUrl && <img src={item.imageUrl} alt={item.title} />}
              <div className="tsc-v7-body">
                {item.kicker && (
                  <span className="tsc-kicker" style={{ color: 'var(--tsc-accent)' }}>
                    {item.kicker}
                  </span>
                )}
                <h3 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700 }}>{item.title}</h3>
                {item.description && (
                  <p style={{ margin: 0, fontSize: 14, color: '#e2e8f0', lineHeight: 1.6 }}>
                    {item.description}
                  </p>
                )}
                {item.ctaLabel && item.ctaHref && (
                  <a
                    href={item.ctaHref}
                    className="tsc-link"
                    style={{ color: '#e2e812', marginTop: 14 }}
                    onClick={(e) => {
                      if (props.onAction) {
                        e.preventDefault()
                        props.onAction(item.ctaHref!, item.ctaLabel!)
                      }
                    }}
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** 08. 노란 사각 도트 + 기술 전환 쇼케이스 (Wells Bio 서브 기술안내) */
export function TechShowcaseSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)
  const current = props.items[active % Math.max(1, props.items.length)]

  return (
    <section className={`tsc-root tsc-v8 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        <div className="tsc-v8-head">
          <span className="tsc-v8-dot" aria-hidden="true" />
          <div>
            {props.kicker && <span className="tsc-kicker">{props.kicker}</span>}
            {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
            {props.renderSubtitle
              ? props.renderSubtitle()
              : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}
          </div>
        </div>

        {props.items.length > 0 && (
          <div className="tsc-v8-chips" role="group" aria-label="기술 플랫폼 선택">
            {props.items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className="tsc-v8-chip"
                aria-pressed={active === i}
                onClick={() => setActive(i)}
              >
                {item.title}
              </button>
            ))}
          </div>
        )}

        {current && (
          <div className="tsc-v8-stage">
            {current.imageUrl && (
              <div className="tsc-v8-media">
                <img src={current.imageUrl} alt={current.title} />
              </div>
            )}
            <div>
              {current.kicker && <span className="tsc-kicker">{current.kicker}</span>}
              <h3 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 700 }}>{current.title}</h3>
              {current.description && (
                <p style={{ margin: '0 0 16px', fontSize: 14.5, color: 'var(--tsc-muted)', lineHeight: 1.7 }}>
                  {current.description}
                </p>
              )}
              {current.ctaLabel && current.ctaHref && (
                <a
                  href={current.ctaHref}
                  className="tsc-link"
                  onClick={(e) => {
                    if (props.onAction) {
                      e.preventDefault()
                      props.onAction(current.ctaHref!, current.ctaLabel!)
                    }
                  }}
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/** 09. 풀블리드 배경 4분할 제품안내 컬럼 (Wells Bio /products) */
export function FullBleedSplitColumnsSection(props: SharedSectionProps) {
  const [active, setActive] = useState(0)
  const current = props.items[active % Math.max(1, props.items.length)]
  const bgUrl = current?.imageUrl || props.imageUrl

  return (
    <section className={`tsc-root tsc-v9 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      {bgUrl && (
        <div className="tsc-v9-bg">
          <img src={bgUrl} alt={current?.title || props.title} />
        </div>
      )}
      <div className="tsc-v9-scrim" aria-hidden="true" />
      <div className="tsc-v9-grid" role="group" aria-label="제품 카테고리 선택">
        {props.items.map((item, i) => {
          const isAct = active === i
          return (
            <button
              key={item.id}
              type="button"
              className="tsc-v9-col"
              aria-pressed={isAct}
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <strong style={{ fontSize: 22, fontWeight: 700 }}>{item.title}</strong>
              {item.kicker && (
                <span style={{ fontSize: 12, letterSpacing: '0.12em', opacity: 0.85 }}>
                  {item.kicker}
                </span>
              )}
              {isAct && item.description && (
                <p style={{ margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.55, opacity: 0.9, maxWidth: '24ch' }}>
                  {item.description}
                </p>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** 10. 노란 도트 헤더 + 좌우 교차 지그재그 핵심기술 (Wells Bio /overview) */
export function AlternatingTechZigzagSection(props: SharedSectionProps) {
  return (
    <section className={`tsc-root tsc-v10 ${props.className ?? ''}`.trim()} aria-label={props.title}>
      <div className="tsc-inner">
        <div className="tsc-v10-head">
          <span className="tsc-v8-dot" aria-hidden="true" />
          <div>
            {props.renderTitle ? props.renderTitle() : <h2 className="tsc-title">{props.title}</h2>}
            {props.renderSubtitle
              ? props.renderSubtitle()
              : props.subtitle && <p className="tsc-sub">{props.subtitle}</p>}
          </div>
        </div>

        <div className="tsc-v10-rows">
          {props.items.map((item, i) => (
            <div key={item.id} className={`tsc-v10-row ${i % 2 === 1 ? 'is-reverse' : ''}`}>
              {item.imageUrl && (
                <div className="tsc-v10-media">
                  <img src={item.imageUrl} alt={item.title} />
                </div>
              )}
              <div>
                <span className="tsc-v10-badge">{item.kicker || '핵심 기술'}</span>
                <h3 className="tsc-v10-title">{item.title}</h3>
                {item.description && (
                  <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.75, color: 'var(--tsc-muted)' }}>
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export const sectionVariants = [
  StickyCardsSection,
  AccordionCardsSection,
  FilterPortfolioSection,
  DarkWorkflowSection,
  StatsBentoSection,
  VerticalPhotoCardsSection,
  BusinessPillarsSection,
  TechShowcaseSection,
  FullBleedSplitColumnsSection,
  AlternatingTechZigzagSection,
  ...companySections,
  ...motionSections,
  ...industrySections,
  ...subContents,
] as const

export function SharedSection({
  variant,
  titleSlot,
  subtitleSlot,
  ...props
}: SharedSectionProps & { variant: SharedSectionId; titleSlot?: ReactNode; subtitleSlot?: ReactNode }) {
  const index = sectionIds.indexOf(variant)
  const Component = sectionVariants[index >= 0 ? index : 0]
  return (
    <Component
      {...props}
      renderTitle={titleSlot ? () => titleSlot : props.renderTitle}
      renderSubtitle={subtitleSlot ? () => subtitleSlot : props.renderSubtitle}
    />
  )
}
