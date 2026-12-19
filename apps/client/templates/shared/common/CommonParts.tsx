import type { BodyNode } from '@cms/types'
import { getBoolean, getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../contracts'
import { RichBody } from '../RichBody'
import { TemplateText } from '../TemplateText'

/** 공통 블록 부품 (T-356 · T-357) — 제목 · 본문 · 버튼 · 안전한 링크 */
export const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i

export interface LinkProps {
  label: string
  url: string
  newWindow: boolean
  variant: 'primary' | 'secondary'
}

export const CommonLink = ({ label, url, newWindow, variant }: LinkProps) => {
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

export const Buttons = (props: CodeSectionProps) => {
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

export const alignClass = (props: CodeSectionProps): string => {
  const align = getString(props.section.settings, 'align')
  return align === 'center' || align === 'left' ? ` cb--align-${align}` : ''
}

export const Heading = (props: CodeSectionProps) => (
  <header className="cb-heading">
    <TemplateText section={props.section} editable={props.editable} field="eyebrow" as="p" className="cb-eyebrow" maxLength={40} />
    <TemplateText section={props.section} editable={props.editable} field="title" as="h2" className="cb-title" maxLength={120} multiline />
    <TemplateText section={props.section} editable={props.editable} field="subtitle" as="p" className="cb-subtitle" maxLength={300} multiline />
  </header>
)

/**
 * 본문 — 서식 글(노드 JSON)이면 RichBody, 콘텐츠 연결로 받은 글자면 빈 줄마다 문단 (T-367).
 */
export const Body = ({ section }: CodeSectionProps) => {
  const nodes = getJson<BodyNode[] | null>(section.settings, 'body', null)
  if (Array.isArray(nodes)) {
    return nodes.length > 0 ? (
      <div className="cb-body">
        <RichBody nodes={nodes} />
      </div>
    ) : null
  }
  const paras = getString(section.settings, 'body')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return paras.length > 0 ? (
    <div className="cb-body">
      {paras.map((p, i) => (
        <p className="cb-pre-line" key={i}>
          {p}
        </p>
      ))}
    </div>
  ) : null
}

/** 서명 줄 — 회사명 · 이름 (인사말을 공통 '사진과 글'로 옮길 때, T-367) */
export const Byline = ({ section, editable }: CodeSectionProps) => {
  const company = getString(section.settings, 'company')
  const signer = getString(section.settings, 'signer')
  if (!company && !signer) return null
  return (
    <p className="cb-byline">
      <TemplateText section={section} editable={editable} field="company" as="span" className="cb-byline__company" maxLength={40} />
      <TemplateText section={section} editable={editable} field="signer" as="span" className="cb-byline__name" maxLength={30} />
    </p>
  )
}
