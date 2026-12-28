import { TemplateText } from '../TemplateText'
import { SharedSection } from './Sections'
import { resolveSharedSection, type SharedSectionContext } from './resolve'

export type TenantSectionProps = SharedSectionContext

/**
 * CMS 섹션 계약(CodeSectionProps)과 메인 콘텐츠 공용 섹션 렌더러를 연결한다.
 */
export function TenantSection(props: TenantSectionProps) {
  const data = resolveSharedSection(props)
  const { section, editable } = props

  return (
    <div data-tenant-section={data.variant}>
      <SharedSection
        {...data}
        titleSlot={
          editable ? (
            <TemplateText
              section={section}
              field="title"
              editable={editable}
              as="h2"
              className="tsc-title"
              multiline
              maxLength={100}
            />
          ) : undefined
        }
        subtitleSlot={
          editable && data.subtitle ? (
            <TemplateText
              section={section}
              field="subtitle"
              editable={editable}
              as="p"
              className="tsc-sub"
              multiline
              maxLength={200}
            />
          ) : undefined
        }
      />
    </div>
  )
}
