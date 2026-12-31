'use client'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import './greeting.css'
import { greetingIds, type GreetingId } from './registry'
import type { GreetingHighlight } from './resolve'

export interface GreetingProps {
  kicker?: string
  title: string
  lead?: string
  paragraphs?: string[]
  imageUrl?: string
  imageAlt?: string
  company?: string
  signer?: string
  signature?: string
  monogram?: string
  ctaLabel?: string
  ctaHref?: string
  highlights?: GreetingHighlight[]
  onAction?: (href: string) => void
  /** CMS 인라인 편집 등 커스텀 슬롯 렌더링 */
  renderTitle?: () => ReactNode
  renderLead?: () => ReactNode
  renderBody?: () => ReactNode
  renderMedia?: () => ReactNode
  className?: string
}

function MediaFrame({
  imageUrl,
  imageAlt,
  renderMedia,
  className,
}: {
  imageUrl?: string
  imageAlt?: string
  renderMedia?: () => ReactNode
  className: string
}) {
  if (renderMedia) return <div className={className}>{renderMedia()}</div>
  if (!imageUrl) return null
  return (
    <div className={className}>
      <img className="tgr-img" src={imageUrl} alt={imageAlt ?? ''} loading="lazy" />
    </div>
  )
}

function BodyBlocks({
  paragraphs,
  renderBody,
}: {
  paragraphs?: string[]
  renderBody?: () => ReactNode
}) {
  if (renderBody) return <div className="tgr-body">{renderBody()}</div>
  if (!paragraphs || paragraphs.length === 0) return null
  return (
    <div className="tgr-body">
      {paragraphs.map((text, idx) => (
        <p key={idx}>{text}</p>
      ))}
    </div>
  )
}

function ActionLink({
  label,
  href,
  className,
  onAction,
  icon = 'arrow',
}: {
  label?: string
  href?: string
  className: string
  onAction?: (href: string) => void
  icon?: 'arrow' | 'up-right' | 'none'
}) {
  if (!label || !href) return null
  return (
    <a
      href={href}
      className={`tgr-cta ${className}`}
      onClick={(e) => {
        if (onAction) {
          e.preventDefault()
          onAction(href)
        }
      }}
    >
      <span>{label}</span>
      {icon === 'arrow' && <ArrowRight size={15} aria-hidden="true" />}
      {icon === 'up-right' && <ArrowUpRight size={15} aria-hidden="true" />}
    </a>
  )
}

/** 01. 인물 사진 + 서명 2단 분리형 (병원·클리닉·전문직 대표 인사말) */
export function ClinicGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    signature,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v1 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div
          className="tgr-v1-grid"
          style={hasMedia ? undefined : { gridTemplateColumns: '1fr' }}
        >
          <div className="tgr-v1-copy">
            {kicker && <span className="tgr-kicker">{kicker}</span>}
            {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
            {renderLead ? renderLead() : lead && <p className="tgr-lead">{lead}</p>}
            <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
            {(company || signer || signature) && (
              <div className="tgr-v1-sign">
                <div>
                  {company && <p className="tgr-v1-company">{company}</p>}
                  {signer && <p className="tgr-v1-signer">{signer}</p>}
                </div>
                {signature && <span className="tgr-v1-sig-script">{signature}</span>}
              </div>
            )}
            <ActionLink label={ctaLabel} href={ctaHref} className="tgr-v2-cta" onAction={onAction} />
          </div>

          {hasMedia && (
            <div className="tgr-v1-media-wrap">
              <div className="tgr-v1-glow" aria-hidden="true" />
              <MediaFrame
                imageUrl={imageUrl}
                imageAlt={imageAlt}
                renderMedia={renderMedia}
                className="tgr-v1-frame"
              />
              <svg
                className="tgr-v1-seal"
                viewBox="0 0 120 120"
                aria-hidden="true"
              >
                <defs>
                  <path
                    id="tgr-seal-circle"
                    d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                  />
                </defs>
                <text fill="currentColor" fontSize="9.2" fontWeight="600" letterSpacing="2.8">
                  <textPath href="#tgr-seal-circle">
                    TRUSTED CARE • HUMAN CENTERED •
                  </textPath>
                </text>
              </svg>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** 02. 에디토리얼 2단 교차형 (공예·제조·브랜드 철학 인사말) */
export function EditorialSplitGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v2 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div
          className="tgr-v2-grid"
          style={hasMedia ? undefined : { gridTemplateColumns: '1fr' }}
        >
          <div className="tgr-v2-copy">
            {kicker && <span className="tgr-kicker">{kicker}</span>}
            {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
            {renderLead ? renderLead() : lead && <p className="tgr-lead">{lead}</p>}
            <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
            {(company || signer || (ctaLabel && ctaHref)) && (
              <div className="tgr-v2-meta">
                <span>{[company, signer].filter(Boolean).join(' · ')}</span>
                <ActionLink
                  label={ctaLabel}
                  href={ctaHref}
                  className="tgr-v2-cta"
                  onAction={onAction}
                  icon="up-right"
                />
              </div>
            )}
          </div>
          {hasMedia && (
            <MediaFrame
              imageUrl={imageUrl}
              imageAlt={imageAlt}
              renderMedia={renderMedia}
              className="tgr-v2-media"
            />
          )}
        </div>
      </div>
    </section>
  )
}

/** 03. 건축적 비대칭 대형 리드문형 (모노그램 + 메타데이터 인덱스) */
export function ArchitecturalLeadGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    monogram,
    highlights,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v3 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div
          className="tgr-v3-top"
          style={hasMedia ? undefined : { gridTemplateColumns: '1fr' }}
        >
          <div>
            {kicker && <span className="tgr-kicker">{kicker}</span>}
            {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
          </div>
          {hasMedia && (
            <MediaFrame
              imageUrl={imageUrl}
              imageAlt={imageAlt}
              renderMedia={renderMedia}
              className="tgr-v3-media"
            />
          )}
        </div>

        <div className="tgr-v3-bottom">
          <div className="tgr-v3-monogram" aria-hidden="true">
            {monogram || (company ? company.slice(0, 3).toUpperCase() : 'STUDIO')}
          </div>
          <div>
            {renderLead ? renderLead() : lead && <p className="tgr-lead" style={{ marginBottom: 14 }}>{lead}</p>}
            <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
            {highlights && highlights.length > 0 && (
              <div className="tgr-v3-facts">
                {highlights.map((h, i) => (
                  <div key={i}>
                    <span className="tgr-v3-fact-label">{h.label}</span>
                    {h.value && <span className="tgr-v3-fact-val">{h.value}</span>}
                  </div>
                ))}
              </div>
            )}
            {(signer || (ctaLabel && ctaHref)) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18 }}>
                {signer && <span className="tgr-v3-fact-val">{[company, signer].filter(Boolean).join(' — ')}</span>}
                <ActionLink label={ctaLabel} href={ctaHref} className="tgr-v3-cta" onAction={onAction} />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/** 04. 응축 대형 타이포 + 브래킷 미디어형 (크리에이티브 스튜디오 매니페스토) */
export function CondensedDisplayGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v4 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div className="tgr-v4-head">
          {kicker && <span className="tgr-kicker">{kicker}</span>}
          {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
        </div>

        {hasMedia && (
          <div className="tgr-v4-stage">
            <div className="tgr-v4-bracket tgr-v4-bracket--l" aria-hidden="true" />
            <MediaFrame
              imageUrl={imageUrl}
              imageAlt={imageAlt}
              renderMedia={renderMedia}
              className="tgr-v4-media"
            />
            <div className="tgr-v4-bracket tgr-v4-bracket--r" aria-hidden="true" />
          </div>
        )}

        <div className="tgr-v4-foot">
          {renderLead ? renderLead() : lead && <p className="tgr-lead">{lead}</p>}
          <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
          {(company || signer) && (
            <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>
              {[company, signer].filter(Boolean).join(' · ')}
            </p>
          )}
          <ActionLink label={ctaLabel} href={ctaHref} className="tgr-v4-cta" onAction={onAction} icon="up-right" />
        </div>
      </div>
    </section>
  )
}

/** 05. 다크 오프셋 매니페스토형 (디지털 에이전시·테크 기업 인사말) */
export function DarkOffsetGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    highlights,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v5 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div className="tgr-v5-grid">
          <div className="tgr-v5-left">
            {kicker && <span className="tgr-kicker">{kicker}</span>}
            {hasMedia && (
              <MediaFrame
                imageUrl={imageUrl}
                imageAlt={imageAlt}
                renderMedia={renderMedia}
                className="tgr-v5-media"
              />
            )}
          </div>

          <div className="tgr-v5-right">
            {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
            {renderLead ? renderLead() : lead && <p className="tgr-lead">{lead}</p>}
            <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
            {(company || signer) && (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--tgr-muted)' }}>
                {[company, signer].filter(Boolean).join(' — ')}
              </p>
            )}
            <ActionLink label={ctaLabel} href={ctaHref} className="tgr-v5-cta" onAction={onAction} icon="none" />
          </div>
        </div>

        {highlights && highlights.length > 0 && (
          <div className="tgr-v5-strip">
            {highlights.map((h, i) => (
              <div className="tgr-v5-strip-item" key={i}>
                <span className="tgr-v5-strip-label">{h.label}</span>
                {h.value && <span className="tgr-v5-strip-val">{h.value}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

/** 06. 바이오 미션 + 핵심 지표 스트립형 (웰스바이오 회사소개) */
export function BioMissionGreeting(props: GreetingProps) {
  const {
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    highlights,
    ctaLabel,
    ctaHref,
    onAction,
    renderTitle,
    renderLead,
    renderBody,
    renderMedia,
    className = '',
  } = props
  const hasMedia = Boolean(renderMedia || imageUrl)

  return (
    <section className={`tgr-root tgr-v6 ${className}`.trim()} aria-label={title || '인사말'}>
      <div className="tgr-inner">
        <div
          className="tgr-v6-grid"
          style={hasMedia ? undefined : { gridTemplateColumns: '1fr' }}
        >
          <div>
            {kicker && <span className="tgr-v6-kicker">{kicker}</span>}
            {renderTitle ? renderTitle() : title && <h2 className="tgr-title">{title}</h2>}
            {renderLead ? renderLead() : lead && <p className="tgr-lead" style={{ marginTop: 14 }}>{lead}</p>}
            <BodyBlocks paragraphs={paragraphs} renderBody={renderBody} />
            {(signer || (ctaLabel && ctaHref)) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 22 }}>
                {signer && (
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                    {[company, signer].filter(Boolean).join(' · ')}
                  </span>
                )}
                <ActionLink label={ctaLabel} href={ctaHref} className="tgr-cta" onAction={onAction} />
              </div>
            )}
          </div>
          {hasMedia && (
            <MediaFrame
              imageUrl={imageUrl}
              imageAlt={imageAlt}
              renderMedia={renderMedia}
              className="tgr-v6-media"
            />
          )}
        </div>

        {highlights && highlights.length > 0 && (
          <div className="tgr-v6-strip">
            {highlights.map((h, i) => (
              <div key={i} className="tgr-v6-fact">
                <div style={{ fontSize: 12, color: 'var(--tgr-muted)', marginBottom: 4 }}>{h.label}</div>
                {h.value && <strong style={{ fontSize: 20, fontWeight: 700 }}>{h.value}</strong>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export const greetingVariants = [
  ClinicGreeting,
  EditorialSplitGreeting,
  ArchitecturalLeadGreeting,
  CondensedDisplayGreeting,
  DarkOffsetGreeting,
  BioMissionGreeting,
] as const

export function Greeting({ variant, ...props }: GreetingProps & { variant: GreetingId }) {
  const index = greetingIds.indexOf(variant)
  const Component = greetingVariants[index >= 0 ? index : 0]
  return <Component {...props} />
}
