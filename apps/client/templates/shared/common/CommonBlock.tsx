import type { ReactNode } from 'react'
import { getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../contracts'
import { TemplateImage } from '../TemplateImage'
import { Body, Buttons, Byline, Heading, alignClass } from './CommonParts'
import { CommonCards, CommonFaq, CommonGallery, CommonList, CommonTimeline } from './CommonList'
import { CommonForm } from './CommonForm'
import { CommonMap, CommonOrg, CommonTable, CommonTeam } from './CommonMore'
import { CommonButtonRow, CommonDivider, CommonImage, CommonSpacer } from './CommonBasic'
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
 * - common-button: 주 버튼 · 보조 버튼 — 크기 · 폭 · 모양 (T-378c, CommonBasic.tsx)
 * - common-divider · image: 구분선 · 이미지 (T-378c, CommonBasic.tsx)
 * - common-spacer: 빈 섹션 — 높이만 (T-384b, CommonBasic.tsx)
 * - common-cards · list · gallery · timeline · faq: 반복 블록 (T-357, CommonList.tsx)
 * - common-table · map · form · org · team: 표 · 지도 · 문의 폼 · 조직도 · 직원 소개 (T-358, CommonMore.tsx)
 */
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
        <Byline {...props} />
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
  'common-button': (props) => <CommonButtonRow {...props} />,
  'common-cards': (props) => <CommonCards {...props} />,
  'common-list': (props) => <CommonList {...props} />,
  'common-gallery': (props) => <CommonGallery {...props} />,
  'common-timeline': (props) => <CommonTimeline {...props} />,
  'common-faq': (props) => <CommonFaq {...props} />,
  'common-table': (props) => <CommonTable {...props} />,
  'common-map': (props) => <CommonMap {...props} />,
  'common-form': (props) => <CommonForm {...props} />,
  'common-org': (props) => <CommonOrg {...props} />,
  'common-team': (props) => <CommonTeam {...props} />,
  'common-divider': (props) => <CommonDivider {...props} />,
  'common-image': (props) => <CommonImage {...props} />,
  'common-spacer': (props) => <CommonSpacer {...props} />,
}

export const CommonBlock = (props: CodeSectionProps) => {
  const layout = getString(props.section.settings, 'layout')
  if (!isCommonLayout(layout)) return null
  return (
    <section
      className={`cb cb--${layout.replace('common-', '')}${alignClass(props)}`}
      data-common-block={layout}
      // 스튜디오 캔버스가 이 섹션으로 고르고 ＋ 삽입선을 단다 (T-378c — 전에는 없어 고를 수 없었다)
      data-section-root={props.section.id}
    >
      <div className="cb-inner">{RENDER[layout](props)}</div>
    </section>
  )
}
