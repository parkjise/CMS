'use client'
import { TemplateImage } from '../TemplateImage'
import { TemplateText } from '../TemplateText'
import { Greeting } from './Greeting'
import { resolveGreeting, type GreetingContext } from './resolve'

export type TenantGreetingProps = GreetingContext

/**
 * CMS 섹션 계약(CodeSectionProps)과 공용 인사말 렌더러를 연결한다.
 * 인라인 편집(editable)과 미리보기·커스텀 도메인 링크를 함께 처리한다.
 */
export function TenantGreeting(props: TenantGreetingProps) {
  const data = resolveGreeting(props)
  const { section, editable } = props

  return (
    <div data-tenant-greeting={data.variant}>
      <Greeting
        {...data}
        renderTitle={
          editable
            ? () => (
                <TemplateText
                  section={section}
                  field="title"
                  editable={editable}
                  as="h2"
                  className="tgr-title"
                  multiline
                  maxLength={100}
                />
              )
            : undefined
        }
        renderLead={
          editable && data.lead
            ? () => (
                <TemplateText
                  section={section}
                  field="lead"
                  editable={editable}
                  as="p"
                  className="tgr-lead"
                  multiline
                  maxLength={180}
                />
              )
            : undefined
        }
        renderMedia={
          editable && data.imageUrl
            ? () => (
                <TemplateImage
                  section={section}
                  field="image_url"
                  alt={data.imageAlt}
                  editable={editable}
                  sizes="(min-width: 900px) 480px, 100vw"
                  className="tgr-img"
                />
              )
            : undefined
        }
      />
    </div>
  )
}
