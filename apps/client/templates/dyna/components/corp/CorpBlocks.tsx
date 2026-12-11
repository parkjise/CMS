import type { ReactNode } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { CommonSettingsHint } from '../../../shared/CommonSettingsHint'
import { CorpFilter } from './CorpFilter'
import { CorpSearch } from './CorpSearch'
import { CorpInquiryForm } from './CorpInquiryForm'

/**
 * 기업형 회사 페이지 블록 — 목업 components/sub/corp-*.html (T-314b, CONTENT_BLOCK layout=corp-*)
 *
 * 공통 설정 키
 * - eyebrow · title · description: 블록 머리 (.section-head)
 * - head_style: 'sub' 면 왼쪽 정렬 작은 머리 (.section-head--sub)
 * - tone: 'alt' 면 회색 바탕 (.corp-section--alt) — 이어지는 회색 블록은 한 영역처럼 붙는다
 *
 * 목업은 PC(1024px 이상)와 휴대폰 문구를 따로 두었지만 CMS 는 문구 하나(PC 문구)를 쓴다.
 * 목업이 JS 로 바꾸던 모양(표 → 카드 등)은 마크업을 둘 다 그리고 화면 폭으로 고른다.
 */

const partsOf = (props: CodeSectionProps, block: string) => ({
  ...blockParts(props, block),
  editable: props.editable,
})
type Parts = ReturnType<typeof partsOf>

/** 블록 바깥 — 섹션 · 가운데 상자 */
function CorpSection({
  props,
  block,
  parts,
  children,
}: {
  props: CodeSectionProps
  block: string
  parts: Parts
  children: ReactNode
}) {
  const alt = parts.s('tone') === 'alt'
  return (
    <section
      data-section-root={props.section.id}
      className={`corp-section ${block}${alt ? ' corp-section--alt' : ''}`}
      aria-labelledby={parts.id}
    >
      <div className="page-container">{children}</div>
    </section>
  )
}

/** 블록 머리 — eyebrow · title · description (목업 .section-head) */
function CorpHead({ parts, level = 'h2' }: { parts: Parts; level?: 'h2' | 'h3' }) {
  const { s, text, id } = parts
  if (!s('eyebrow') && !s('title') && !s('description') && !parts.editable) return null
  const sub = s('head_style') === 'sub'
  return (
    <header className={`section-head${sub ? ' section-head--left section-head--sub' : ''}`}>
      {text('eyebrow', 'p', 'section-head__eyebrow', { lang: 'en', maxLength: 60 })}
      {text('title', sub ? 'h3' : level, 'section-head__title', { id, multiline: true, maxLength: 80 })}
      {text('description', 'p', 'section-head__desc', { multiline: true, maxLength: 300 })}
    </header>
  )
}

/** 아이콘 (Remix Icon 이름, 예: ri-award-line) — 이름이 아니면 그리지 않는다 */
const Icon = ({ name, className }: { name?: string; className: string }) =>
  name && /^ri-[a-z0-9-]+$/.test(name) ? <i className={`${name} ${className}`} aria-hidden="true" /> : null

/** 카드 수에 맞는 격자 — 2 · 3 · 4칸 */
const gridOf = (count: number) => (count >= 4 ? 'corp-grid-4' : count === 3 ? 'corp-grid-3' : 'corp-grid-2')

interface Stat {
  icon_class?: string
  number: string
  unit?: string
  label: string
  text?: string
}

/**
 * 핵심 수치 카드 (layout: corp-stats) — 목업 회사개요 · 조직도 인력 구성
 * 설정 키: 공통 + stats [{ icon_class, number, unit, label, text }]
 */
export function CorpStats(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-stats')
  const { list, item } = parts
  const stats = list<Stat>('stats')
  return (
    <CorpSection props={props} block="corp-stats" parts={parts}>
      <CorpHead parts={parts} />
      <div data-style-grid className={gridOf(stats.length)}>
        {stats.map((stat, i) => (
          <div data-style-card className="corp-stat-card" key={`${stat.label}-${i}`}>
            <Icon name={stat.icon_class} className="corp-stat-card__icon" />
            <span className="corp-stat-card__num">
              {item('stats', i, 'number', 'span', undefined, `${i + 1}번 숫자`, { maxLength: 12 })}
              {(stat.unit || props.editable) && (
                <small>{item('stats', i, 'unit', 'span', undefined, `${i + 1}번 단위`, { maxLength: 6 })}</small>
              )}
            </span>
            {item('stats', i, 'label', 'span', 'corp-stat-card__label', `${i + 1}번 이름`, { maxLength: 30 })}
            {(stat.text || props.editable) &&
              item('stats', i, 'text', 'p', 'corp-stat-card__text', `${i + 1}번 설명`, { maxLength: 60 })}
          </div>
        ))}
      </div>
    </CorpSection>
  )
}

interface ProfileRow {
  label: string
  value: string
  /** 한 줄 전체 (표에서 칸 3개를 합친다) */
  wide?: boolean
}

/**
 * 기업 개요 표 (layout: corp-profile) — 휴대폰은 표, 넓은 화면은 카드 (목업 desktop-corporate.js)
 * 설정 키: 공통 + rows [{ label, value, wide }]
 */
export function CorpProfile(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-profile')
  const { list, item, s } = parts
  const rows = list<ProfileRow>('rows')
  // 짧은 항목은 두 개씩 한 줄, 긴 항목(wide)은 한 줄 전체
  const lines: { row: ProfileRow; index: number }[][] = []
  rows.forEach((row, index) => {
    const last = lines.at(-1)
    if (!row.wide && last && last.length === 1 && !last[0].row.wide) last.push({ row, index })
    else lines.push([{ row, index }])
  })
  const label = (i: number) => item('rows', i, 'label', 'span', undefined, `${i + 1}번 항목`, { maxLength: 20 })
  const value = (i: number) => item('rows', i, 'value', 'span', undefined, `${i + 1}번 내용`, { maxLength: 200 })
  return (
    <CorpSection props={props} block="corp-profile corp-overview" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-table-wrap corp-table-wrap--desktop-cards">
        <table className="corp-table">
          <caption className="sr-only">{s('title') || '기업 정보'}</caption>
          <tbody>
            {lines.map((line) => (
              <tr key={line[0].index}>
                {line.map(({ row, index }) => (
                  <ProfileCells key={index} wide={row.wide || line.length === 1}>
                    {[label(index), value(index)]}
                  </ProfileCells>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* 넓은 화면 — 같은 내용을 카드로 (화면 폭에 따라 표와 카드 중 하나만 보인다).
          편집 모드는 고칠 수 있는 표만 */}
      {!props.editable && (
        <div className="corp-info-cards corp-info-cards--profile">
          {rows.map((row, i) => (
            <dl className={`corp-info-card${row.wide ? ' corp-info-card--wide' : ''}`} key={`${row.label}-${i}`}>
              <div>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            </dl>
          ))}
        </div>
      )}
    </CorpSection>
  )
}

function ProfileCells({ wide, children }: { wide: boolean; children: [ReactNode, ReactNode] }) {
  return (
    <>
      <th scope="row">{children[0]}</th>
      <td colSpan={wide ? 3 : undefined}>{children[1]}</td>
    </>
  )
}

interface Spec {
  label: string
  value: string
}

interface Card {
  image_url?: string
  tag?: string
  title: string
  description?: string
  /** 점 목록 (사업 분야 · 핵심 기술) */
  points?: string[]
  /** 사양 상자 (제품) */
  specs?: Spec[]
  meta_left?: string
  meta_right?: string
  /** 아래 링크 — 있으면 아래 글(meta) 대신 */
  link_label?: string
  link_url?: string
  link2_label?: string
  link2_url?: string
  /** 진행 상태 (✓ 양산 완료 등) — 꼬리표 오른쪽 */
  status?: string
  /** 사례 줄 [도전 과제] · [솔루션] · [성과] */
  story?: Spec[]
}

/**
 * 사진 카드 (layout: corp-cards) — 목업 회사개요 거점 · 사업 분야 · 제품 · 핵심 기술
 * 설정 키: 공통 + card_style('wide' = 2칸 큰 카드) · filter(true = 꼬리표로 거르는 탭) ·
 *          cards [{ image_url, tag, title, description, points[], specs [{ label, value }],
 *                   meta_left, meta_right, link_label, link_url, link2_label, link2_url }]
 */
export function CorpCards(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-cards')
  const { list, item, itemImage, s } = parts
  const cards = list<Card>('cards')
  const wide = s('card_style') === 'wide'
  // 꼬리표 탭 — 편집 중에는 모든 카드를 보여 준다
  const categories = s('filter') === 'true' && !props.editable ? [...new Set(cards.map((c) => c.tag).filter(Boolean) as string[])] : []
  const grid = (
    <div
      data-style-grid
      className={wide ? 'corp-grid-2 corp-tech__group' : gridOf(Math.min(cards.length, 3))}
    >
      {cards.map((card, i) => {
        const links = [
          card.link_label && card.link_url ? { label: card.link_label, url: card.link_url, primary: true } : null,
          card.link2_label && card.link2_url ? { label: card.link2_label, url: card.link2_url, primary: false } : null,
        ].filter(Boolean) as { label: string; url: string; primary: boolean }[]
        return (
          <div
            data-style-card
            data-category={card.tag || undefined}
            className={`corp-card${wide ? ' corp-tech__layout' : ''}`}
            key={`${card.title}-${i}`}
          >
            {(card.image_url || props.editable) && (
              <div data-style-media className={`corp-card__media${wide ? ' corp-tech__group--2' : ''}`}>
                {itemImage('cards', i, 'corp-card__image', wide ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 33vw, 100vw', card.title, `${i + 1}번 카드 사진`)}
              </div>
            )}
            <div className={`corp-card__body${wide ? ' corp-tech__group--3' : ''}`}>
              {card.status ? (
                <div className="corp-projects__layout">
                  {item('cards', i, 'tag', 'span', 'corp-card__tag', `${i + 1}번 꼬리표`, { maxLength: 20 })}
                  <span className="corp-projects__label">
                    <i className="ri-check-line" aria-hidden="true" /> {card.status}
                  </span>
                </div>
              ) : (
                (card.tag || props.editable) && item('cards', i, 'tag', 'span', 'corp-card__tag', `${i + 1}번 꼬리표`, { maxLength: 20 })
              )}
              {item('cards', i, 'title', 'h4', 'corp-card__title', `${i + 1}번 제목`, { maxLength: 80 })}
              {(card.story ?? []).length > 0 && (
                <div className="corp-projects__layout--2">
                  {(card.story ?? []).map((row, j) => (
                    <div key={`${row.label}-${j}`}>
                      <strong className="corp-projects__group">[{row.label}]</strong> {row.value}
                    </div>
                  ))}
                </div>
              )}
              {(card.description || props.editable) &&
                item('cards', i, 'description', 'p', 'corp-card__desc', `${i + 1}번 설명`, { maxLength: 240, multiline: true })}
              {(card.specs ?? []).length > 0 && (
                <div className="corp-products__panel">
                  {(card.specs ?? []).map((spec, j) => (
                    <div key={`${spec.label}-${j}`}>
                      <strong>{spec.label}:</strong> {spec.value}
                    </div>
                  ))}
                </div>
              )}
              {(card.points ?? []).length > 0 && (
                <ul className={wide ? 'corp-tech__list' : 'corp-business__list'}>
                  {(card.points ?? []).map((point, j) => (
                    <li key={`${point}-${j}`}>{point}</li>
                  ))}
                </ul>
              )}
              {links.length > 0 ? (
                <div className="corp-card__footer">
                  {links.map((link) => (
                    <a
                      key={link.url + link.label}
                      className={link.primary ? 'corp-products__link' : 'corp-products__link--2'}
                      href={link.url}
                    >
                      {!link.primary && <i className="ri-file-pdf-line" aria-hidden="true" />} {link.label}
                    </a>
                  ))}
                </div>
              ) : (
                (card.meta_left || card.meta_right || (props.editable && !wide)) && (
                  <div className="corp-card__footer">
                    {item('cards', i, 'meta_left', 'span', undefined, `${i + 1}번 아래 왼쪽`, { maxLength: 30 })}
                    {item('cards', i, 'meta_right', 'span', undefined, `${i + 1}번 아래 오른쪽`, { maxLength: 30 })}
                  </div>
                )
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
  return (
    <CorpSection props={props} block="corp-cards" parts={parts}>
      <CorpHead parts={parts} />
      {categories.length > 1 ? <CorpFilter categories={categories}>{grid}</CorpFilter> : grid}
    </CorpSection>
  )
}

/**
 * 안내 배너 (layout: corp-cta) — 남색 배너 + 버튼 두 개
 * 설정 키: title · description · primary_label · primary_url · secondary_label · secondary_url · tone
 */
export function CorpCta(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-cta-block')
  const { s, text, id } = parts
  const button = (key: 'primary' | 'secondary', icon: string) =>
    s(`${key}_label`) && s(`${key}_url`) ? (
      <a href={s(`${key}_url`)} className={`corp-cta__btn corp-cta__btn--${key === 'primary' ? 'primary' : 'outline'}`}>
        <i className={icon} aria-hidden="true" /> {s(`${key}_label`)}
      </a>
    ) : null
  return (
    <CorpSection props={props} block="corp-cta-block" parts={parts}>
      <div className="corp-cta">
        {text('title', 'h2', 'corp-cta__title', { id, maxLength: 60 })}
        {text('description', 'p', 'corp-cta__desc', { multiline: true, maxLength: 200 })}
        <div className="corp-cta__actions">
          {button('primary', 'ri-mail-send-line')}
          {button('secondary', 'ri-arrow-right-line')}
        </div>
      </div>
    </CorpSection>
  )
}

/**
 * CEO 인사말 (layout: corp-greeting) — 사진 | 제목 · 본문 · 서명
 * 설정 키: image_url · image_caption · image_name · kicker · title · body(빈 줄로 문단) · company · signer · signature · tone
 */
export function CorpGreeting(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-greeting')
  const { s, text, paras, image, id } = parts
  return (
    <CorpSection props={props} block="corp-greeting" parts={parts}>
      <div className="corp-grid-2 corp-greeting__group">
        <div>
          <div data-style-media className="corp-greeting__panel">
            {image('image_url', 'corp-greeting__image', '(min-width: 1024px) 380px, 100vw', s('image_name') || s('signer'))}
            <div className="corp-greeting__overlay">
              {text('image_caption', 'p', 'corp-greeting__text', { lang: 'en', maxLength: 40 })}
              {text('image_name', 'p', 'corp-greeting__title', { maxLength: 30 })}
            </div>
          </div>
        </div>
        <div>
          {text('kicker', 'span', 'corp-kicker corp-section__kicker', { lang: 'en', maxLength: 40 })}
          {text('title', 'h2', 'corp-section__title corp-greeting__heading', { id, multiline: true, maxLength: 80 })}
          <div className="corp-greeting__group--2">{paras('body', 'corp-greeting__text--2', 'blank', 2000)}</div>
          <div className="corp-greeting__layout">
            <div>
              {text('company', 'p', 'corp-greeting__text--4', { maxLength: 40 })}
              {text('signer', 'p', 'corp-greeting__text--5', { maxLength: 30 })}
            </div>
            {text('signature', 'span', 'corp-greeting__signature', { lang: 'en', maxLength: 30 })}
          </div>
        </div>
      </div>
    </CorpSection>
  )
}

interface Value {
  icon_class?: string
  /** 작은 글 (STEP 01 등) */
  label?: string
  title: string
  description?: string
}

/**
 * 아이콘 카드 (layout: corp-values) — 목업 경영 원칙 · 핵심가치 · 사업 진행 단계
 * 설정 키: 공통 + card_style('steps' = 단계 카드) · values [{ icon_class, label, title, description }]
 */
export function CorpValues(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-values')
  const { list, item, s } = parts
  const values = list<Value>('values')
  const steps = s('card_style') === 'steps'
  const cls = steps
    ? { card: 'corp-business__group', label: 'corp-business__label', title: 'corp-business__title', text: 'corp-business__text' }
    : { card: 'corp-vision__group--2', label: 'corp-business__label', title: 'corp-vision__title--3', text: 'corp-vision__text--3' }
  return (
    <CorpSection props={props} block={`corp-values ${steps ? 'corp-business' : 'corp-vision'}`} parts={parts}>
      <CorpHead parts={parts} />
      <div data-style-grid className={`${gridOf(values.length)}${steps ? ' corp-business__layout' : ''}`}>
        {values.map((value, i) => (
          <div data-style-card className={`corp-stat-card ${cls.card}`} key={`${value.title}-${i}`}>
            {value.icon_class && (
              <div className="corp-vision__icon-box">
                <Icon name={value.icon_class} className="corp-vision__value-icon corp-vision__icon" />
              </div>
            )}
            {(value.label || (props.editable && steps)) &&
              item('values', i, 'label', 'span', cls.label, `${i + 1}번 작은 글`, { lang: 'en', maxLength: 20 })}
            {item('values', i, 'title', 'h4', cls.title, `${i + 1}번 제목`, { maxLength: 40 })}
            {(value.description || props.editable) &&
              item('values', i, 'description', 'p', cls.text, `${i + 1}번 설명`, { maxLength: 160, multiline: true })}
          </div>
        ))}
      </div>
    </CorpSection>
  )
}

interface TableRow {
  title: string
  c1?: string
  c2?: string
  c3?: string
}

/**
 * 사양 표 (layout: corp-table) — 목업 연구 설비 표. 휴대폰은 표, 넓은 화면은 번호 카드
 * 설정 키: 공통 + columns(칸 이름 4개: 첫 칸 · c1 · c2 · c3) · rows [{ title, c1, c2, c3 }]
 */
export function CorpTable(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-table-block')
  const { list, item, s } = parts
  const columns = list<string>('columns')
  const rows = list<TableRow>('rows')
  const keys = ['c1', 'c2', 'c3'] as const
  const used = keys.filter((_, i) => columns[i + 1])
  return (
    <CorpSection props={props} block="corp-table-block corp-tech" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-table-wrap corp-table-wrap--desktop-cards">
        <table className="corp-table">
          <caption className="sr-only">{s('title') || '표'}</caption>
          <thead>
            <tr>
              {columns.slice(0, used.length + 1).map((col, i) => (
                <th scope="col" key={`${col}-${i}`}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`${row.title}-${i}`}>
                <th scope="row">{item('rows', i, 'title', 'span', undefined, `${i + 1}번 줄 이름`, { maxLength: 40 })}</th>
                {used.map((key, j) => (
                  <td key={key}>{item('rows', i, key, 'span', undefined, `${i + 1}번 줄 ${columns[j + 1]}`, { maxLength: 120 })}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!props.editable && (
        <div className="corp-info-cards corp-info-cards--equipment">
          {rows.map((row, i) => (
            <article className="corp-info-card" key={`${row.title}-${i}`}>
              <span className="corp-info-card__index">{String(i + 1).padStart(2, '0')}</span>
              <h4>{row.title}</h4>
              <dl>
                {used.map((key, j) =>
                  row[key] ? (
                    <div key={key}>
                      <dt>{columns[j + 1]}</dt>
                      <dd>{row[key]}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
            </article>
          ))}
        </div>
      )}
    </CorpSection>
  )
}

interface Badge {
  icon_class?: string
  tag?: string
  title: string
  text?: string
  issuer?: string
}

/**
 * 인증 · 특허 카드 (layout: corp-badges) — 둥근 아이콘 + 꼬리표 + 이름 + 설명 + 발급처
 * 설정 키: 공통 + badges [{ icon_class, tag, title, text, issuer }]
 */
export function CorpBadges(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-badges')
  const { list, item } = parts
  const badges = list<Badge>('badges')
  return (
    <CorpSection props={props} block="corp-badges corp-cert" parts={parts}>
      <CorpHead parts={parts} />
      <div data-style-grid className={gridOf(badges.length)}>
        {badges.map((badge, i) => (
          <div data-style-card className="corp-card corp-cert__group--2" key={`${badge.title}-${i}`}>
            {badge.icon_class && (
              <div className="corp-cert__icon-box">
                <Icon name={badge.icon_class} className="corp-cert__icon" />
              </div>
            )}
            {(badge.tag || props.editable) && item('badges', i, 'tag', 'span', 'corp-card__tag', `${i + 1}번 꼬리표`, { maxLength: 20 })}
            {item('badges', i, 'title', 'h4', 'corp-cert__title', `${i + 1}번 이름`, { maxLength: 40 })}
            {(badge.text || props.editable) && item('badges', i, 'text', 'p', 'corp-cert__text', `${i + 1}번 설명`, { maxLength: 60 })}
            {(badge.issuer || props.editable) && item('badges', i, 'issuer', 'span', 'corp-cert__label', `${i + 1}번 발급처`, { maxLength: 40 })}
          </div>
        ))}
      </div>
    </CorpSection>
  )
}

/**
 * 미션 · 비전 (layout: corp-statements) — 남색 패널 | 테두리 패널
 * 설정 키: 공통 + mission_label · mission_title · mission_text · vision_label · vision_title · vision_text
 */
export function CorpStatements(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-statements')
  const { text } = parts
  return (
    <CorpSection props={props} block="corp-statements corp-vision" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-grid-2 corp-vision__statements corp-vision__group">
        <div className="corp-vision__mission corp-vision__panel">
          {text('mission_label', 'span', 'corp-vision__label', { lang: 'en', maxLength: 20 })}
          {text('mission_title', 'h4', 'corp-vision__title', { maxLength: 40 })}
          {text('mission_text', 'p', 'corp-vision__text', { multiline: true, maxLength: 200 })}
        </div>
        <div className="corp-vision__vision corp-vision__panel--2">
          {text('vision_label', 'span', 'corp-vision__label--2', { lang: 'en', maxLength: 20 })}
          {text('vision_title', 'h4', 'corp-vision__title--2', { maxLength: 40 })}
          {text('vision_text', 'p', 'corp-vision__text--2', { multiline: true, maxLength: 200 })}
        </div>
      </div>
    </CorpSection>
  )
}

interface Branch {
  icon_class?: string
  title: string
  text?: string
  /** 강조 칸 (하늘색 윗선) */
  highlight?: boolean
}

/**
 * 조직도 (layout: corp-org) — 맨 위 칸 + 부서 칸들
 * 설정 키: 공통 + root_label · root_title · root_text · branches [{ icon_class, title, text(줄바꿈), highlight }]
 */
export function CorpOrg(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-org-block')
  const { list, text, item } = parts
  const branches = list<Branch>('branches')
  return (
    <CorpSection props={props} block="corp-org-block corp-organization" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-org">
        <div className="corp-org__root">
          {text('root_label', 'span', 'corp-organization__label', { lang: 'en', maxLength: 30 })}
          {text('root_title', 'h4', undefined, { maxLength: 30 })}
          {text('root_text', 'p', undefined, { maxLength: 60 })}
        </div>
        <div className="corp-org__line" />
        <div data-style-grid className="corp-org__branches">
          {branches.map((branch, i) => (
            <div data-style-card className={`corp-org__node${branch.highlight ? ' corp-organization__group' : ''}`} key={`${branch.title}-${i}`}>
              {branch.icon_class && (
                <div className={branch.highlight ? 'corp-organization__icon-box--2' : 'corp-organization__icon-box'}>
                  <Icon name={branch.icon_class} className="corp-organization__icon" />
                </div>
              )}
              {item('branches', i, 'title', 'h3', 'corp-org__title', `${i + 1}번 부서`, { maxLength: 30 })}
              {(branch.text || props.editable) &&
                item('branches', i, 'text', 'p', 'u-pre-line', `${i + 1}번 설명`, { maxLength: 160, multiline: true })}
            </div>
          ))}
        </div>
      </div>
    </CorpSection>
  )
}

interface SiteLine {
  label: string
  value: string
}

interface Site {
  tag?: string
  title: string
  description?: string
  lines?: SiteLine[]
  kakao_url?: string
  naver_url?: string
}

interface LocationProps extends CodeSectionProps {
  /** 사이트 공통 정보 (resolveSiteInfo) — 첫 거점의 주소 · 대표전화 · 주차는 여기서 (T-125-F 와 같게) */
  business?: Record<string, string>
}

/** 첫 거점 줄 중 공통 설정에서 가져오는 칸 — 줄 이름 → 공통 정보 키 · 숨김 묶음 */
const COMMON_LINES: Record<string, { key: string; group: string }> = {
  주소: { key: 'address', group: 'address' },
  대표전화: { key: 'phone', group: 'phone' },
  '주차 안내': { key: 'parking', group: 'parking' },
  주차: { key: 'parking', group: 'parking' },
}

/**
 * 첫 거점 줄 — 공통 설정 값이 있으면 그 값, 관리자가 숨긴 항목은 줄을 뺀다.
 * 공통 설정이 비어 있으면 섹션 값(템플릿 샘플) 그대로
 */
const withCommon = (lines: SiteLine[], business: Record<string, string>): SiteLine[] => {
  const hidden = (business.hidden_fields ?? '').split(',')
  return lines.flatMap((line) => {
    const common = COMMON_LINES[line.label]
    if (!common) return [line]
    if (hidden.includes(common.group)) return []
    const value = business[common.key]
    if (!value) return [line]
    return [{ ...line, value: common.key === 'phone' && business.fax ? `${value} | 팩스 ${business.fax}` : value }]
  })
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const

/**
 * 거점 안내 · 지도 (layout: corp-location) — 목업 오시는 길
 * 설정 키: 공통 + sites [{ tag, title, description, lines [{ label, value }], kakao_url, naver_url }] · map_embed_url
 */
export function CorpLocation({ business = {}, ...props }: LocationProps) {
  const parts = partsOf(props, 'corp-location')
  const { list, item, s } = parts
  const sites = list<Site>('sites')
  const hidden = (business.hidden_fields ?? '').split(',').includes('address')
  const mapUrl = hidden ? '' : s('map_embed_url')
  return (
    <CorpSection props={props} block="corp-location" parts={parts}>
      <CorpHead parts={parts} />
      <div data-style-grid className="corp-grid-2 corp-location__group">
        {sites.map((site, i) => (
          <div data-style-card className="corp-card" key={`${site.title}-${i}`}>
            <div className="corp-card__body">
              {(site.tag || props.editable) &&
                item('sites', i, 'tag', 'span', `corp-card__tag${i % 2 ? ' corp-location__label' : ''}`, `${i + 1}번 꼬리표`, { lang: 'en', maxLength: 30 })}
              {item('sites', i, 'title', 'h3', 'corp-card__title', `${i + 1}번 거점`, { maxLength: 40 })}
              {(site.description || props.editable) &&
                item('sites', i, 'description', 'p', 'corp-card__desc', `${i + 1}번 설명`, { maxLength: 120 })}
              {(site.lines ?? []).length > 0 && (
                <div className="corp-location__group--2">
                  {(i === 0 ? withCommon(site.lines ?? [], business) : (site.lines ?? [])).map((line, j) => (
                    <p className="corp-location__text" key={`${line.label}-${j}`}>
                      <strong>{line.label}:</strong> {line.value}
                    </p>
                  ))}
                </div>
              )}
              {(site.kakao_url || site.naver_url) && (
                <div className="corp-location__layout">
                  {site.kakao_url && (
                    <a href={site.kakao_url} {...external} className="corp-cta__btn corp-cta__btn--primary corp-location__link">
                      <i className="ri-map-pin-2-line" aria-hidden="true" /> 카카오맵 길찾기
                      <span className="sr-only">(새 창)</span>
                    </a>
                  )}
                  {site.naver_url && (
                    <a href={site.naver_url} {...external} className="corp-cta__btn corp-cta__btn--outline corp-location__link--2">
                      <i className="ri-navigation-line" aria-hidden="true" /> 네이버지도 길찾기
                      <span className="sr-only">(새 창)</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {mapUrl && (
        <div className="corp-location__panel">
          <iframe
            className="corp-location__group--3"
            src={mapUrl}
            width="100%"
            height="450"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`${s('title') || '위치'} 지도`}
          />
        </div>
      )}
      <CommonSettingsHint what="첫 거점의 주소 · 대표전화 · 주차" editable={props.editable} />
    </CorpSection>
  )
}

interface MixItem {
  category_en?: string
  title: string
  /** 비중 0~100 */
  percent: number | string
}

/** 비중 색 — 목업 세 가지(모빌리티 · 반도체 · 로봇)를 차례로 */
const MIX_TONES = ['mobility', 'semiconductor', 'robotics'] as const

/**
 * 사업 비중 · 레퍼런스 (layout: corp-mix) — 목업 주요 실적 '포트폴리오 구성'.
 * 넓은 화면은 도넛 카드, 휴대폰은 막대. 레퍼런스는 넓은 화면 번호 카드 · 휴대폰 목록
 * 설정 키: kicker · title · description · items [{ category_en, title, percent }] · references_title · references[] · tone
 */
export function CorpMix(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-mix')
  const { list, text, item, id } = parts
  const items = list<MixItem>('items')
  const references = list<string>('references')
  const pct = (value: MixItem['percent']) => Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <CorpSection props={props} block="corp-mix corp-achievements" parts={parts}>
      <div className="corp-grid-2 corp-achievements__portfolio corp-achievements__group--2">
        <div className="corp-achievements__mix">
          {text('kicker', 'span', 'corp-kicker corp-section__kicker', { lang: 'en', maxLength: 40 })}
          {text('title', 'h2', 'corp-achievements__mix-title corp-achievements__title', { id, multiline: true, maxLength: 80 })}
          {text('description', 'p', 'corp-achievements__mix-desc corp-achievements__text', { multiline: true, maxLength: 300 })}
          <div className="corp-achievements__chart" role="group" aria-label="분야별 비중">
            {items.map((mix, i) => {
              const p = pct(mix.percent)
              return (
                <figure
                  className={`corp-achievements__chart-card corp-achievements__chart-card--${MIX_TONES[i % MIX_TONES.length]}`}
                  key={`${mix.title}-${i}`}
                >
                  <div className="corp-achievements__donut">
                    <svg className="corp-achievements__donut-svg" viewBox="0 0 120 120" role="img" aria-label={`${mix.title}: ${p}%`}>
                      <circle className="corp-achievements__donut-track" cx="60" cy="60" r="48" />
                      <circle className="corp-achievements__donut-segment" cx="60" cy="60" r="48" pathLength="100" strokeDasharray={`${p} ${100 - p}`} />
                    </svg>
                    <div className="corp-achievements__donut-center" aria-hidden="true">
                      <strong>
                        {p}
                        <small>%</small>
                      </strong>
                      <span>비중</span>
                    </div>
                  </div>
                  <figcaption className="corp-achievements__chart-caption">
                    {mix.category_en && (
                      <span className="corp-achievements__chart-category" lang="en">
                        {mix.category_en}
                      </span>
                    )}
                    {item('items', i, 'title', 'h3', 'corp-achievements__chart-title', `${i + 1}번 분야`, { maxLength: 40 })}
                  </figcaption>
                </figure>
              )
            })}
          </div>
          <div className="corp-achievements__bars corp-achievements__layout" aria-hidden="true">
            {items.map((mix, i) => {
              const p = pct(mix.percent)
              const tone = MIX_TONES[i % MIX_TONES.length]
              return (
                <div className={`corp-achievements__chart-card--${tone}`} key={`${mix.title}-${i}`}>
                  <div className="corp-achievements__layout--2">
                    <span>{mix.title}</span>
                    <span className="corp-mix__percent">{p}%</span>
                  </div>
                  <svg className="corp-mix__bar" viewBox="0 0 100 10" preserveAspectRatio="none">
                    <rect className="corp-mix__bar-track" width="100" height="10" rx="5" />
                    <rect className="corp-mix__bar-fill" width={p} height="10" rx="5" />
                  </svg>
                </div>
              )
            })}
          </div>
        </div>
        {references.length > 0 && (
          <div className="corp-achievements__references corp-achievements__panel">
            {text('references_title', 'h3', 'corp-achievements__reference-title corp-achievements__subtitle', { maxLength: 40 })}
            <ul className="corp-achievements__list">
              {references.map((ref, i) => (
                <li className="corp-achievements__reference-card" key={`${ref}-${i}`}>
                  {ref}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CorpSection>
  )
}

interface PartnerGroup {
  icon_class?: string
  title: string
  partners: { name: string; logo_url?: string }[]
}

/**
 * 고객사 · 파트너 (layout: corp-partners) — 묶음마다 제목 + 이름(또는 로고) 카드
 * 설정 키: 공통 + groups [{ icon_class, title, partners [{ name, logo_url }] }]
 */
export function CorpPartners(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-partners')
  const { list } = parts
  const groups = list<PartnerGroup>('groups')
  return (
    <CorpSection props={props} block="corp-partners" parts={parts}>
      <CorpHead parts={parts} />
      {groups.map((group, i) => (
        <div className="corp-partners__group" key={`${group.title}-${i}`}>
          <h3 className="corp-partners__title">
            <Icon name={group.icon_class} className="corp-partners__icon" /> {group.title}
          </h3>
          <div data-style-grid className="corp-grid-4">
            {(group.partners ?? []).map((partner, j) => (
              <div data-style-card className="corp-card corp-partners__layout" key={`${partner.name}-${j}`}>
                {partner.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 고객이 올린 로고 (크기 제각각)
                  <img className="corp-partner-logo" src={partner.logo_url} alt={partner.name} loading="lazy" />
                ) : (
                  <span className="corp-partners__label">{partner.name}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </CorpSection>
  )
}

interface Download {
  icon_class?: string
  tag?: string
  title: string
  text?: string
  file_url?: string
}

/**
 * 자료실 목록 (layout: corp-downloads) — 총 건수 · 자료명 거르기 · 내려받기 버튼
 * 설정 키: 공통 + files [{ icon_class, tag, title, text, file_url }]
 */
export function CorpDownloads(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-downloads')
  const { list, item } = parts
  const files = list<Download>('files')
  const panels = ['corp-downloads__panel', 'corp-downloads__panel--2', 'corp-downloads__panel--3']
  const rows = (
    <div className="corp-downloads__layout--3">
      {files.map((file, i) => (
        <div data-style-card data-search={file.title} className="corp-card corp-downloads__layout--4" key={`${file.title}-${i}`}>
          <div className="corp-downloads__layout--5">
            <div className={panels[i % panels.length]}>
              <i className={/^ri-[a-z0-9-]+$/.test(file.icon_class ?? '') ? file.icon_class : 'ri-file-pdf-2-line'} aria-hidden="true" />
            </div>
            <div>
              {(file.tag || props.editable) && item('files', i, 'tag', 'span', 'corp-card__tag corp-downloads__label', `${i + 1}번 분류`, { maxLength: 20 })}
              {item('files', i, 'title', 'h3', 'corp-downloads__title', `${i + 1}번 자료명`, { maxLength: 80 })}
              {(file.text || props.editable) && item('files', i, 'text', 'p', 'corp-downloads__text', `${i + 1}번 설명`, { maxLength: 160 })}
            </div>
          </div>
          {file.file_url && (
            <a href={file.file_url} className="corp-cta__btn corp-cta__btn--primary corp-downloads__link" download>
              <i className="ri-download-2-line" aria-hidden="true" /> 다운로드
              <span className="sr-only">: {file.title}</span>
            </a>
          )}
        </div>
      ))}
    </div>
  )
  return (
    <CorpSection props={props} block="corp-downloads" parts={parts}>
      <CorpHead parts={parts} />
      {props.editable ? rows : <CorpSearch total={files.length}>{rows}</CorpSearch>}
    </CorpSection>
  )
}

interface Faq {
  question: string
  answer: string
}

/**
 * 자주 묻는 질문 (layout: corp-faq) — 누르면 답이 펼쳐진다 (details · summary, 자바스크립트 없이도 동작)
 * 설정 키: 공통 + faqs [{ question, answer }] · open_first(true = 첫 질문을 펼쳐 둠)
 */
export function CorpFaq(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-faq')
  const { list, item, s } = parts
  const faqs = list<Faq>('faqs')
  return (
    <CorpSection props={props} block="corp-faq" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-accordion">
        {faqs.map((faq, i) =>
          props.editable ? (
            // 편집 모드 — 질문 · 답을 모두 펼쳐 고친다
            <div className="corp-accordion__item is-open" key={`${faq.question}-${i}`}>
              <div className="corp-accordion__header">
                <span className="corp-accordion__question">
                  <span className="corp-accordion__q-badge">Q.</span>
                  {item('faqs', i, 'question', 'span', undefined, `${i + 1}번 질문`, { maxLength: 120 })}
                </span>
              </div>
              {item('faqs', i, 'answer', 'p', 'corp-accordion__body', `${i + 1}번 답`, { maxLength: 800, multiline: true })}
            </div>
          ) : (
            <details className="corp-accordion__item" key={`${faq.question}-${i}`} open={i === 0 && s('open_first') === 'true'}>
              <summary className="corp-accordion__header">
                <span className="corp-accordion__question">
                  <span className="corp-accordion__q-badge" aria-hidden="true">
                    Q.
                  </span>
                  {faq.question}
                </span>
                <i className="ri-arrow-down-s-line corp-accordion__icon" aria-hidden="true" />
              </summary>
              <p className="corp-accordion__body u-pre-line">{faq.answer}</p>
            </details>
          ),
        )}
      </div>
    </CorpSection>
  )
}

interface Job {
  tags?: string[]
  title: string
  text?: string
  apply_label?: string
  apply_url?: string
}

const JOB_TAG_TONES = ['corp-recruit__label', 'corp-recruit__label--2', 'corp-recruit__label--3']

/**
 * 채용 공고 (layout: corp-jobs) — 꼬리표 · 공고 이름 · 근무지 · 지원 버튼
 * 설정 키: 공통 + jobs [{ tags[], title, text, apply_label, apply_url }]
 */
export function CorpJobs(props: CodeSectionProps) {
  const parts = partsOf(props, 'corp-jobs')
  const { list, item } = parts
  const jobs = list<Job>('jobs')
  return (
    <CorpSection props={props} block="corp-jobs corp-recruit" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-recruit__layout">
        {jobs.map((job, i) => (
          <div data-style-card className="corp-card corp-recruit__layout--2" key={`${job.title}-${i}`}>
            <div>
              {(job.tags ?? []).length > 0 && (
                <div className="corp-recruit__layout--3">
                  {(job.tags ?? []).map((tag, j) => (
                    <span className={`corp-card__tag ${JOB_TAG_TONES[Math.min(j, 2)]}`} key={`${tag}-${j}`}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {item('jobs', i, 'title', 'h3', 'corp-recruit__subtitle--3', `${i + 1}번 공고`, { maxLength: 80 })}
              {(job.text || props.editable) && item('jobs', i, 'text', 'p', 'corp-recruit__text--3', `${i + 1}번 설명`, { maxLength: 200 })}
            </div>
            {job.apply_url && (
              <a href={job.apply_url} className="corp-cta__btn corp-cta__btn--primary corp-recruit__link">
                {job.apply_label || '지원하기 →'}
              </a>
            )}
          </div>
        ))}
      </div>
    </CorpSection>
  )
}

interface InquiryProps extends CodeSectionProps {
  /** 사이트 공통 정보 — 상담 카드의 대표전화는 여기서 */
  business?: Record<string, string>
}

/**
 * 기업 문의 (layout: corp-inquiry) — 문의 폼(방문자 문의로 접수) | 상담 안내 · 보안 안내 카드
 * 설정 키: 공통 + types[] · privacy_text · submit_label · contact_title · contact_text · contact_lines [{ label, value }] ·
 *          note_title · note_text
 */
export function CorpInquiry({ business = {}, ...props }: InquiryProps) {
  const parts = partsOf(props, 'corp-inquiry')
  const { list, text, s } = parts
  const lines = withCommon(list<SiteLine>('contact_lines'), business)
  return (
    <CorpSection props={props} block="corp-inquiry" parts={parts}>
      <CorpHead parts={parts} />
      <div className="corp-inquiry-layout">
        {props.editable ? (
          <p className="corp-form corp-inquiry__group">문의 폼은 방문자 화면에서 보입니다 — 접수된 문의는 관리자 [문의 관리]에서 확인해요.</p>
        ) : (
          <CorpInquiryForm
            tenantSlug={props.tenantSlug}
            types={list<string>('types')}
            privacyText={s('privacy_text')}
            submitLabel={s('submit_label') || '문의 접수하기'}
          />
        )}
        <div>
          <div className="corp-stat-card corp-inquiry__group--2">
            <div className="corp-inquiry__icon-box">
              <i className="ri-customer-service-2-line" aria-hidden="true" />
            </div>
            {text('contact_title', 'h3', 'corp-inquiry__title', { maxLength: 40 })}
            {text('contact_text', 'p', 'corp-inquiry__text--3', { multiline: true, maxLength: 200 })}
            {lines.length > 0 && (
              <div className="corp-inquiry__group--3">
                {lines.map((line, j) => (
                  <p className="corp-inquiry__text--4" key={`${line.label}-${j}`}>
                    <strong>{line.label}:</strong> {line.value}
                  </p>
                ))}
              </div>
            )}
          </div>
          {(s('note_title') || props.editable) && (
            <div className="corp-stat-card corp-inquiry__panel">
              <div className="corp-inquiry__icon-box--2">
                <i className="ri-lock-password-line" aria-hidden="true" />
              </div>
              {text('note_title', 'h3', 'corp-inquiry__title', { maxLength: 40 })}
              {text('note_text', 'p', 'corp-inquiry__text--5', { multiline: true, maxLength: 300 })}
            </div>
          )}
        </div>
      </div>
      <CommonSettingsHint what="상담 카드의 대표전화" editable={props.editable} />
    </CorpSection>
  )
}
