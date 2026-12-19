import type { ReactNode } from 'react'
import type { BodyNode } from '@cms/types'
import { getBoolean, getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../contracts'
import { RichBody } from '../RichBody'
import { TemplateImage } from '../TemplateImage'
import { TemplateText } from '../TemplateText'
import { type CommonLayout, isCommonLayout } from './layouts'
import './common.scss'

/**
 * 공통 블록 (T-356, 전환 기획서 4.3) — 어느 코드형 템플릿에서든 `--cb-*` 변수(템플릿 스타일
 * 선언)로 그린다. 템플릿 전용 블록이 없는 콘텐츠를 담는 자리라, 고객이 쓴 순서 · 강조 · 링크 ·
 * 새 창 · 대체 텍스트를 그대로 살린다.
 *
 * - common-heading: 작은 제목 · 제목 · 부제목
 * - common-richtext: 제목 · 서식 본문(글 본문과 같은 노드 JSON — RichBody)
 * - common-media: 사진 · 대체 텍스트 · 제목 · 본문 · 사진 위치 · 버튼
 * - common-button: 주 버튼 · 보조 버튼
 */
const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i

interface LinkProps {
  label: string
  url: string
  newWindow: boolean
  variant: 'primary' | 'secondary'
}

const CommonLink = ({ label, url, newWindow, variant }: LinkProps) => {
  if (!label || !SAFE_LINK.test(url)) return null
  return (
    <a
      className={`cb-button cb-button--${variant}`}
      href={url}
      {...(newWindow ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {label}
      {newWindow && <span className="cb-sr-only"> (새 창)</span>}
    </a>
  )
}

const buttonsOf = (props: CodeSectionProps) => {
  const s = props.section.settings
  return [
    {
      label: getString(s, 'button_label'),
      url: getString(s, 'button_url'),
      newWindow: getBoolean(s, 'button_new_window'),
      variant: 'primary' as const,
    },
    {
      label: getString(s, 'secondary_label'),
      url: getString(s, 'secondary_url'),
      newWindow: getBoolean(s, 'secondary_new_window'),
      variant: 'secondary' as const,
    },
  ].filter((b) => b.label && SAFE_LINK.test(b.url))
}

const Buttons = (props: CodeSectionProps) => {
  const buttons = buttonsOf(props)
  if (buttons.length === 0) return null
  return (
    <div className="cb-buttons">
      {buttons.map((b) => (
        <CommonLink key={b.variant} {...b} />
      ))}
    </div>
  )
}

const alignClass = (props: CodeSectionProps): string => {
  const align = getString(props.section.settings, 'align')
  return align === 'center' || align === 'left' ? ` cb--align-${align}` : ''
}

const Heading = (props: CodeSectionProps) => (
  <header className="cb-heading">
    <TemplateText section={props.section} editable={props.editable} field="eyebrow" as="p" className="cb-eyebrow" maxLength={40} />
    <TemplateText section={props.section} editable={props.editable} field="title" as="h2" className="cb-title" maxLength={120} multiline />
    <TemplateText section={props.section} editable={props.editable} field="subtitle" as="p" className="cb-subtitle" maxLength={300} multiline />
  </header>
)

const Body = ({ section }: CodeSectionProps) => {
  const nodes = getJson<BodyNode[]>(section.settings, 'body', [])
  return Array.isArray(nodes) && nodes.length > 0 ? (
    <div className="cb-body">
      <RichBody nodes={nodes} />
    </div>
  ) : null
}

const Media = (props: CodeSectionProps) => {
  const s = props.section.settings
  const reverse = getString(s, 'image_side') === 'right'
  return (
    <div className={`cb-media${reverse ? ' cb-media--reverse' : ''}`}>
      <figure className="cb-media__figure">
        <TemplateImage
          section={props.section}
          editable={props.editable}
          field="image_url"
          alt={getString(s, 'image_alt')}
          sizes="(max-width: 768px) 100vw, 50vw"
          className="cb-media__image"
          loading="lazy"
        />
      </figure>
      <div className="cb-media__text">
        <Heading {...props} />
        <Body {...props} />
        <Buttons {...props} />
      </div>
    </div>
  )
}

const RENDER: Record<CommonLayout, (props: CodeSectionProps) => ReactNode> = {
  'common-heading': (props) => <Heading {...props} />,
  'common-richtext': (props) => (
    <div className="cb-prose">
      <Heading {...props} />
      <Body {...props} />
    </div>
  ),
  'common-media': (props) => <Media {...props} />,
  'common-button': (props) => <Buttons {...props} />,
}

export const CommonBlock = (props: CodeSectionProps) => {
  const layout = getString(props.section.settings, 'layout')
  if (!isCommonLayout(layout)) return null
  return (
    <section
      className={`cb cb--${layout.replace('common-', '')}${alignClass(props)}`}
      data-common-block={layout}
    >
      <div className="cb-inner">{RENDER[layout](props)}</div>
    </section>
  )
}
