import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'

/**
 * 서브 페이지 머리 — 목업 .dental-sub-page-intro (T-318b, SUB_HERO)
 * 설정 키: eyebrow · title · title_em(둘째 줄 강조) · description
 */
export function SubIntro(props: CodeSectionProps) {
  const { section } = props
  const { s, text, id } = blockParts(props, 'luma-sub-intro')
  return (
    <div data-section-root={section.id} className="luma-sub-page-intro luma-container">
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      <h2 id={id}>
        {text('title', 'span', 'u-pre-line', { multiline: true, maxLength: 80 })}
        {(s('title_em') || props.editable) && (
          <>
            <br />
            <em>{text('title_em', 'span', undefined, { maxLength: 60 })}</em>
          </>
        )}
      </h2>
      {text('description', 'p', 'u-pre-line', { multiline: true, maxLength: 300 })}
    </div>
  )
}
