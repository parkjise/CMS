import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from './parts'

interface Category {
  label: string
  href: string
}

interface Props extends CodeSectionProps {
  homeHref: string
  /** 현재 위치(브레드크럼) 마지막 칸 — 페이지 이름 */
  pageTitle: string
}

/**
 * 서브 페이지 상단 — 목업 components/sub/*-content.html 의 oliva-sub-hero (T-304, SUB_HERO)
 * 설정 키 variant 로 배치를 고른다:
 *   (없음) 이야기 · 오시는 길 — 제목 + 안내 글 + 큰 사진 + 사진 설명
 *   menu        메뉴 — 왼쪽 글 · 오른쪽 사진 + 카테고리 바로가기(categories [{ label, href }])
 *   panorama    공간 — 넓은 사진 + 둘러보기 안내(hint)
 *   reservation 예약 — 왼쪽 글 · 오른쪽 사진
 *   plain       회원 · 약관 · 새 게시판 — 제목만 (사진 없음)
 * 공통 키: eyebrow · title_it · title · note · meta · description · signature · image_url · image_alt ·
 *          caption_it · caption · hint
 */
export function SubHero({ homeHref, pageTitle, ...props }: Props) {
  const { section } = props
  const { s, list, text, paras, image, id } = blockParts(props, 'oliva-sub-hero')
  const variant = s('variant')
  const alt = s('image_alt') || s('caption')
  // 이탈리아어 제목이 없으면 국문 제목이 h1 (기본형과 같게) — 제목 크기 · 굵기도 여기에 걸린다 (T-373)
  const krTag = s('title_it') ? 'p' : 'h1'
  const krId = s('title_it') ? undefined : id

  const breadcrumb = (
    <nav className="oliva-breadcrumb" aria-label="현재 위치">
      <ol className="oliva-breadcrumb__list">
        <li className="oliva-breadcrumb__item">
          <a href={homeHref} className="oliva-breadcrumb__link">
            홈
          </a>
        </li>
        <li className="oliva-breadcrumb__sep" aria-hidden="true">
          /
        </li>
        <li className="oliva-breadcrumb__item" aria-current="page">
          {pageTitle}
        </li>
      </ol>
    </nav>
  )

  if (variant === 'menu') {
    const categories = list<Category>('categories')
    return (
      <section data-section-root={section.id} className="oliva-sub-hero oliva-sub-hero--split" aria-labelledby={id}>
        <div className="oliva-sub-hero__inner">
          {breadcrumb}
          <div className="oliva-menu-intro">
            <div className="oliva-menu-intro__lead">
              {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
              {text('title_it', 'h1', 'oliva-menu-intro__it-title', { multiline: true, lang: 'it', id, maxLength: 60 })}
              {text('title', krTag, 'oliva-menu-intro__kr-title', { multiline: true, id: krId, maxLength: 60 })}
              <div className="oliva-menu-intro__desc">{paras('description', undefined, 'line', 300)}</div>
              {text('signature', 'p', 'oliva-menu-intro__sig', { lang: 'it', maxLength: 60 })}
            </div>
            <div className="oliva-menu-intro__visual">
              <div className="oliva-menu-intro__img-wrap">
                {image('image_url', 'oliva-menu-intro__img', '(min-width: 821px) 50vw, 100vw', alt)}
              </div>
              <div className="oliva-menu-intro__caption">
                {text('caption_it', 'span', 'oliva-menu-intro__caption-it', { lang: 'it', maxLength: 60 })}
                {text('caption', 'span', 'oliva-menu-intro__caption-kr', { maxLength: 60 })}
              </div>
            </div>
          </div>
        </div>
        {categories.length > 0 && (
          <nav className="oliva-menu-cat-bar" aria-label="메뉴 카테고리 바로가기">
            <div className="oliva-menu-cat-bar__inner">
              {text('categories_label', 'span', 'oliva-eyebrow', { maxLength: 30 })}
              <ul className="oliva-menu-cat-list">
                {categories.map((c, i) => (
                  <li key={`${c.href}-${i}`}>
                    <a href={c.href} className="oliva-menu-cat-link">
                      <span>{c.label}</span>{' '}
                      <span className="oliva-menu-cat-link__arrow" aria-hidden="true">
                        ↓
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}
      </section>
    )
  }

  if (variant === 'reservation') {
    return (
      <section data-section-root={section.id} className="oliva-sub-hero oliva-sub-hero--res" aria-labelledby={id}>
        <div className="oliva-sub-hero__inner">
          {breadcrumb}
          <div className="oliva-res-hero">
            <div className="oliva-res-hero__lead">
              {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
              {text('title_it', 'h1', 'oliva-res-hero__it-title', { lang: 'it', id, maxLength: 60 })}
              {text('title', krTag, 'oliva-res-hero__kr-title', { id: krId, maxLength: 60 })}
              <div className="oliva-res-hero__desc">{paras('description', undefined, 'line', 300)}</div>
            </div>
            <div className="oliva-res-hero__visual">
              <div className="oliva-res-hero__img-wrap">
                {image('image_url', 'oliva-res-hero__img', '(min-width: 821px) 50vw, 100vw', alt)}
              </div>
              <div className="oliva-res-hero__caption">
                {text('caption_it', 'span', 'oliva-res-hero__caption-it', { lang: 'it', maxLength: 60 })}
                {text('caption', 'span', 'oliva-res-hero__caption-kr', { maxLength: 60 })}
              </div>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const panorama = variant === 'panorama'
  const plain = variant === 'plain'
  const caption = (
    <div className="oliva-sub-hero__caption">
      {text('caption_it', 'span', 'oliva-sub-hero__caption-it', { lang: 'it', maxLength: 60 })}
      {text('caption', 'span', 'oliva-sub-hero__caption-kr', { maxLength: 60 })}
      {text('hint', 'span', 'oliva-sub-hero__caption-hint', { maxLength: 40 })}
    </div>
  )
  return (
    <section
      data-section-root={section.id}
      className={`oliva-sub-hero${panorama ? ' oliva-sub-hero--space' : ''}${plain ? ' oliva-sub-hero--plain' : ''}`}
      aria-labelledby={id}
    >
      <div className="oliva-sub-hero__inner">
        {breadcrumb}
        <div className="oliva-sub-hero__header">
          <div className="oliva-sub-hero__titles">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title_it', 'h1', 'oliva-sub-hero__it-title', { lang: 'it', id, maxLength: 60 })}
            {/* 회원 · 약관처럼 이탈리아어 제목이 없으면 국문 제목이 h1 */}
            {s('title_it')
              ? !panorama && text('title', 'p', 'oliva-sub-hero__kr-title', { maxLength: 60 })
              : text('title', 'h1', 'oliva-sub-hero__it-title', { id, maxLength: 60 })}
          </div>
          {(panorama || s('note') || s('meta')) && (
            <div className="oliva-sub-hero__note">
              {panorama && text('title', 'p', 'oliva-sub-hero__kr-title', { maxLength: 60 })}
              {text('note', 'p', 'oliva-sub-hero__note-text', { multiline: true, maxLength: 300 })}
              {text('meta', 'p', 'oliva-sub-hero__meta', { maxLength: 60 })}
            </div>
          )}
        </div>
        {panorama ? (
          <div className="oliva-sub-hero__panorama">
            <div className="oliva-sub-hero__panorama-wrap">
              {image('image_url', 'oliva-sub-hero__img', '100vw', alt)}
            </div>
            {caption}
          </div>
        ) : (
          !plain && (
            <>
              <div className="oliva-sub-hero__visual">{image('image_url', 'oliva-sub-hero__img', '100vw', alt)}</div>
              {caption}
            </>
          )
        )}
      </div>
    </section>
  )
}
