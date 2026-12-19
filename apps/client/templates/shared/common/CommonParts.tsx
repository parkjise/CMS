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

export const Body = ({ section }: CodeSectionProps) => {
  const nodes = getJson<BodyNode[]>(section.settings, 'body', [])
  return Array.isArray(nodes) && nodes.length > 0 ? (
    <div className="cb-body">
      <RichBody nodes={nodes} />
    </div>
  ) : null
}
