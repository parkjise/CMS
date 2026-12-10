import { EditableText } from '@/components/edit/EditableText'
import { RICH_TEXT_VALUE_TYPE, sanitizeRichHtml } from '@/lib/richText'
import { getString, getValueType } from '@/lib/sectionSettings'
import type { PublicSection } from '@/lib/publicSite.types'
import { isBoundField } from '@/lib/boundFields'

type Tag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div'

interface Props {
  section: PublicSection
  editable: boolean
  field: string
  as?: Tag
  className?: string
  maxLength?: number
  multiline?: boolean
  lang?: string
  id?: string
  /** span 이어도 CSS 로 한 줄을 차지하는 글자 — 편집 모드 감싸개도 block 으로 (T-125-I) */
  block?: boolean
}

/**
 * 템플릿 글자 출력 — 편집 가능한 섹션이면 EditableText, 샘플 섹션이면 일반 태그.
 * 줄바꿈(\n)은 템플릿 스타일의 white-space: pre-line 으로 표시한다 (.u-pre-line).
 * 편집 모드에서는 미니 툴바로 서식을 넣을 수 있다 (T-065-A) — 템플릿 글은 링크 밖에만 쓴다.
 */
export function TemplateText({
  section,
  editable,
  field,
  as = 'span',
  className,
  maxLength,
  multiline = false,
  lang,
  id,
  block,
}: Props) {
  const value = getString(section.settings, field)
  if (!value) return null
  const valueType = getValueType(section.settings, field)

  const classes = [className, multiline ? 'u-pre-line' : null].filter(Boolean).join(' ')

  // 데이터 연결로 채운 칸은 고치지 않는다 (T-310)
  if (editable && !isBoundField(section, field)) {
    return (
      <EditableText
        as={as}
        sectionId={section.id}
        field={field}
        initialValue={value}
        maxLength={maxLength}
        multiline={multiline}
        className={classes}
        id={id}
        lang={lang}
        valueType={valueType}
        formatting
        block={block}
      />
    )
  }

  if (valueType === RICH_TEXT_VALUE_TYPE) {
    // 서식 글 (T-065-A) — 허용 태그만 다시 걸러 표시
    const Tag = as
    return (
      <Tag
        className={classes}
        lang={lang}
        id={id}
        data-rich-text=""
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }}
      />
    )
  }

  const Tag = as
  return (
    <Tag className={classes} lang={lang} id={id}>
      {value}
    </Tag>
  )
}
