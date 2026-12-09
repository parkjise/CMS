import type { ReactNode } from 'react'
import { getJson, getString, getValueType } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { ImageEditButtons, TemplateImage } from '../../../shared/TemplateImage'
import { titleId } from '../../../shared/ids'

type Tag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div'
/** 목록 글자에 쓸 수 있는 태그 (TemplateListText) */
type ItemTag = 'span' | 'p' | 'h2' | 'h3' | 'h4'

interface TextOptions {
  multiline?: boolean
  maxLength?: number
  lang?: string
  id?: string
}

export const IMG = '/templates/restaurant-oliva/1.0.0'

/**
 * 서브 페이지 블록 도우미 (T-304) — 섹션 글자 · 목록 글자 · 사진을 짧게 쓴다.
 * 글자는 편집 모드에서 그 자리에서 고치고(TemplateText · TemplateListText), 사진은 바꾸기 버튼.
 */
export const blockParts = ({ section, editable }: CodeSectionProps, block: string) => {
  const s = (key: string) => getString(section.settings, key)
  const list = <T,>(key: string) => getJson<T[]>(section.settings, key, [])

  const text = (field: string, as: Tag, className?: string, opts: TextOptions = {}): ReactNode => (
    <TemplateText
      section={section}
      editable={editable}
      field={field}
      as={as}
      className={className}
      maxLength={opts.maxLength ?? 200}
      multiline={opts.multiline}
      lang={opts.lang}
      id={opts.id}
    />
  )

  const item = (
    field: string,
    index: number,
    key: string,
    as: ItemTag,
    className: string | undefined,
    label: string,
    opts: TextOptions = {},
  ): ReactNode => (
    <TemplateListText
      section={section}
      editable={editable}
      field={field}
      index={index}
      itemKey={key}
      as={as}
      className={className}
      lang={opts.lang}
      maxLength={opts.maxLength ?? 120}
      multiline={opts.multiline}
      label={label}
    />
  )

  /**
   * 여러 문단 — 목업처럼 문단마다 <p>. 고칠 때는 한 칸(줄바꿈 그대로), 서식 글이면 그대로 한 덩어리.
   * split: 'line' 은 줄마다, 'blank' 는 빈 줄마다 나눈다
   */
  const paras = (field: string, className: string | undefined, split: 'line' | 'blank', maxLength = 800): ReactNode => {
    const value = s(field)
    if (editable || !value || getValueType(section.settings, field) !== 'STRING') {
      return text(field, 'p', className, { multiline: true, maxLength })
    }
    return value
      .split(split === 'line' ? /\n/ : /\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => (
        <p className={className ? `${className} u-pre-line` : 'u-pre-line'} key={i}>
          {p}
        </p>
      ))
  }

  /** 섹션 사진 (image_url 등) — 값이 없으면 그리지 않는다 */
  const image = (field: string, className: string, sizes: string, alt: string): ReactNode =>
    s(field) || editable ? (
      <TemplateImage
        section={section}
        editable={editable}
        field={field}
        className={className}
        sizes={sizes}
        maxWidth={1600}
        alt={alt}
        loading="lazy"
      />
    ) : null

  /** 목록 항목 사진 — 사진은 링크 · 카드 안이라 바꾸기 버튼을 따로 둔다 */
  const itemImage = (
    field: string,
    index: number,
    className: string,
    sizes: string,
    alt: string,
    label: string,
  ): ReactNode => (
    <>
      <TemplateImage
        section={section}
        editable={false}
        item={{ field, index, key: 'image_url' }}
        className={className}
        sizes={sizes}
        maxWidth={1200}
        alt={alt}
        loading="lazy"
      />
      <ImageEditButtons section={section} editable={editable} item={{ field, index, key: 'image_url' }} label={label} />
    </>
  )

  return { s, list, text, paras, item, image, itemImage, id: titleId(block, section.id) }
}

/** '이름 †' — 목업의 제안 메뉴 표시(†)를 작은 글자로 */
export const markedName = (name: string): ReactNode => {
  const match = /^(.*?)\s*†$/.exec(name)
  if (!match) return name
  return (
    <>
      {match[1]} <span className="oliva-mark">†</span>
    </>
  )
}

/** 앵커 id — 'Pasta e risotto' → 'pasta-e-risotto' (메뉴 카테고리 바로가기) */
export const anchorOf = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** 전화 링크 */
export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`
