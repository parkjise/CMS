'use client'
import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUp, ChevronDown, Menu, X } from 'lucide-react'
import './fullpage.css'

export interface FullPageHeroSlide {
  id: string
  tabLabel: string
  title: string
  subtitle: string
  imageUrl: string
}

export interface FullPageCardItem {
  id: string
  title: string
  description: string
  imageUrl?: string
  badge?: string
}

export interface FullPageNavLink {
  label: string
  href: string
}

export interface WellsBioFullPageProps {
  brandName: string
  lang?: 'KR' | 'EN'
  headerSlot?: ReactNode
  navLinks: FullPageNavLink[]
  shopHref: string
  heroSlides: FullPageHeroSlide[]
  visionTitle: string
  visionSubtitle: string
  techAreas: FullPageCardItem[]
  businessPillars: FullPageCardItem[]
  inquiryHref: string
  resourcesHref: string
  endingTitle: string
  endingSubtitle: string
  endingImageUrl: string
  addressLine: string
  phoneLine: string
  privacyHref: string
  familySites: FullPageNavLink[]
  onAction?: (href: string, label: string) => void
}

export function WellsBioFullPage(props: WellsBioFullPageProps) {
  const [lang, setLang] = useState<'KR' | 'EN'>(props.lang ?? 'KR')
  const [slideIdx, setSlideIdx] = useState(0)
  const [techIdx, setTechIdx] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [familyOpen, setFamilyOpen] = useState(false)

  const currentSlide = props.heroSlides[slideIdx % Math.max(1, props.heroSlides.length)]
  const activeTech = props.techAreas[techIdx % Math.max(1, props.techAreas.length)]

  const handleLinkClick = (e: React.MouseEvent, href: string, label: string) => {
    if (props.onAction) {
      e.preventDefault()
      props.onAction(href, label)
    }
  }

  return (
    <div className="tfp-root" data-template-fullpage="FULLPAGE001">
      {props.headerSlot ? (
        props.headerSlot
      ) : (
        <header className="tfp-header">
          <div className="tfp-container tfp-header-inner">
            <a
              href="#top"
              className="tfp-logo"
              onClick={(e) => handleLinkClick(e, '#top', props.brandName)}
            >
              <span className="tfp-logo-mark" aria-hidden="true">
                N
              </span>
              <span>{props.brandName}</span>
            </a>

            <nav className="tfp-nav" aria-label="주 메뉴">
              {props.navLinks.map((nav) => (
                <a
                  key={nav.label}
                  href={nav.href}
                  onClick={(e) => handleLinkClick(e, nav.href, nav.label)}
                >
                  {nav.label}
                </a>
              ))}
            </nav>

            <div className="tfp-header-actions">
              <a
                href={props.shopHref}
                className="tfp-pill-btn"
                onClick={(e) => handleLinkClick(e, props.shopHref, 'SHOP')}
              >
                SHOP
              </a>
              <div className="tfp-lang" role="group" aria-label="언어 선택">
                {(['KR', 'EN'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={lang === code}
                    onClick={() => setLang(code)}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="tfp-burger"
                aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>
          {menuOpen && (
            <div className="tfp-mobile-drawer">
              {props.navLinks.map((nav) => (
                <a
                  key={nav.label}
                  href={nav.href}
                  onClick={(e) => {
                    setMenuOpen(false)
                    handleLinkClick(e, nav.href, nav.label)
                  }}
                >
                  {nav.label}
                </a>
              ))}
            </div>
          )}
        </header>
      )}

      {/* Hero */}
      {currentSlide && (
        <section className="tfp-hero" aria-label="메인 히어로">
          <div className="tfp-hero-bg">
            <img src={currentSlide.imageUrl} alt={currentSlide.title} />
          </div>
          <div className="tfp-hero-scrim" aria-hidden="true" />
          <div className="tfp-container tfp-hero-content">
            <h1>{currentSlide.title}</h1>
            <p>{currentSlide.subtitle}</p>
          </div>
          <div className="tfp-container tfp-hero-tabs" role="group" aria-label="히어로 슬라이드 선택">
            {props.heroSlides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="tfp-hero-tab"
                aria-pressed={slideIdx === i}
                onClick={() => setSlideIdx(i)}
              >
                {s.tabLabel}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Vision */}
      <section className="tfp-vision" aria-label="기업 비전">
        <div className="tfp-container">
          <h2>{props.visionTitle}</h2>
          <p>{props.visionSubtitle}</p>
        </div>
      </section>

      {/* 4대 진단 기술 */}
      <section className="tfp-section" aria-label="핵심 진단 분야">
        <div className="tfp-container">
          <div className="tfp-sec-head">
            <span className="tfp-kicker">DIAGNOSTIC PLATFORMS</span>
            <h2>4대 핵심 진단 기술</h2>
          </div>
          <div className="tfp-grid-4" role="group" aria-label="진단 기술 선택">
            {props.techAreas.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className="tfp-tech-card"
                aria-pressed={techIdx === i}
                onClick={() => setTechIdx(i)}
              >
                {item.imageUrl && <img src={item.imageUrl} alt={item.title} />}
                <strong style={{ display: 'block', fontSize: 17, marginBottom: 6 }}>
                  {item.title}
                </strong>
                <span style={{ fontSize: 13.5, color: 'var(--tfp-muted)', lineHeight: 1.55 }}>
                  {item.description}
                </span>
              </button>
            ))}
          </div>
          {activeTech && (
            <p style={{ marginTop: 18, fontSize: 14, color: 'var(--tfp-muted)' }}>
              선택된 플랫폼: <strong style={{ color: 'var(--tfp-fg)' }}>{activeTech.title}</strong> —{' '}
              {activeTech.description}
            </p>
          )}
        </div>
      </section>

      {/* 3대 핵심 사업 (다크) */}
      <section className="tfp-biz" aria-label="핵심 사업 영역">
        <div className="tfp-container">
          <div className="tfp-sec-head">
            <span className="tfp-kicker" style={{ color: 'var(--tfp-accent)' }}>
              HEALTHCARE INNOVATION
            </span>
            <h2>글로벌 비즈니스 영역</h2>
          </div>
          <div className="tfp-biz-grid">
            {props.businessPillars.map((pillar) => (
              <div key={pillar.id} className="tfp-biz-card">
                {pillar.badge && (
                  <span style={{ fontSize: 11.5, color: 'var(--tfp-accent)', fontWeight: 700 }}>
                    {pillar.badge}
                  </span>
                )}
                <h3 style={{ margin: '8px 0 10px', fontSize: 20 }}>{pillar.title}</h3>
                <p style={{ margin: 0, fontSize: 14, color: '#cbd5e1', lineHeight: 1.65 }}>
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 고객문의 / 자료실 CTA */}
      <section className="tfp-section" aria-label="지원 및 자료">
        <div className="tfp-container tfp-cta-grid">
          <a
            href={props.inquiryHref}
            className="tfp-cta-box"
            onClick={(e) => handleLinkClick(e, props.inquiryHref, '고객문의')}
          >
            <div>
              <strong style={{ display: 'block', fontSize: 19, marginBottom: 4 }}>고객문의</strong>
              <span style={{ fontSize: 14, color: 'var(--tfp-muted)' }}>
                제품 도입 및 파트너십 문의를 남겨주세요.
              </span>
            </div>
            <ArrowRight size={20} aria-hidden="true" />
          </a>
          <a
            href={props.resourcesHref}
            className="tfp-cta-box"
            onClick={(e) => handleLinkClick(e, props.resourcesHref, '자료실')}
          >
            <div>
              <strong style={{ display: 'block', fontSize: 19, marginBottom: 4 }}>자료실</strong>
              <span style={{ fontSize: 14, color: 'var(--tfp-muted)' }}>
                제품 카탈로그 및 인증 문서를 확인하세요.
              </span>
            </div>
            <ArrowRight size={20} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 엔딩 배너 */}
      <section className="tfp-ending" aria-label="브랜드 엔딩 배너">
        <img src={props.endingImageUrl} alt={props.endingTitle} />
        <div className="tfp-container" style={{ position: 'relative', zIndex: 1, paddingBlock: 48 }}>
          <h2 style={{ margin: '0 0 10px', fontSize: 'clamp(22px, 3cqw, 34px)' }}>
            {props.endingTitle}
          </h2>
          <p style={{ margin: 0, color: 'var(--tfp-muted)', fontSize: 15 }}>{props.endingSubtitle}</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="tfp-footer">
        <div className="tfp-container tfp-footer-row">
          <div>
            <strong style={{ display: 'block', color: '#ffffff', fontSize: 16, marginBottom: 10 }}>
              {props.brandName}
            </strong>
            <p style={{ margin: '0 0 6px' }}>{props.addressLine}</p>
            <p style={{ margin: '0 0 12px' }}>{props.phoneLine}</p>
            <a
              href={props.privacyHref}
              style={{ color: '#e2e8f0', textDecoration: 'underline' }}
              onClick={(e) => handleLinkClick(e, props.privacyHref, '개인정보처리방침')}
            >
              개인정보처리방침
            </a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="tfp-family">
              <button
                type="button"
                aria-expanded={familyOpen}
                onClick={() => setFamilyOpen((v) => !v)}
              >
                <span>패밀리사이트 바로가기</span>
                <ChevronDown size={15} />
              </button>
              {familyOpen && (
                <div className="tfp-family-menu">
                  {props.familySites.map((fs) => (
                    <a
                      key={fs.label}
                      href={fs.href}
                      onClick={(e) => {
                        setFamilyOpen(false)
                        handleLinkClick(e, fs.href, fs.label)
                      }}
                    >
                      {fs.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="맨 위로 이동"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              style={{
                border: '1px solid rgba(255,255,255,0.2)',
                background: '#1e242b',
                color: '#ffffff',
                borderRadius: 8,
                padding: '9px 12px',
                cursor: 'pointer',
              }}
            >
              <ArrowUp size={15} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
