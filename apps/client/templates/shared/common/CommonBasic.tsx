import { getBoolean, getString } from '@/lib/sectionSettings'
import {
  BUTTON_SHAPES,
  BUTTON_SIZES,
  BUTTON_WIDTHS,
  DIVIDER_LENGTHS,
  DIVIDER_WEIGHTS,
  PHOTO_FOCUSES,
  PHOTO_RATIOS,
  PHOTO_WIDTHS,
  pick,
  SPACER_HEIGHTS,
  radiusOf,
} from '@/lib/basicBlock'
import type { CodeSectionProps } from '../contracts'
import { TemplateImage } from '../TemplateImage'
import { TemplateText } from '../TemplateText'
import { CommonLink, SAFE_LINK } from './CommonParts'

/**
 * 기본 블록 (T-378c, 스튜디오 기획 4장) — 코드형 템플릿 모든 페이지에 넣는 버튼 · 구분선 · 이미지.
 * 크기 · 폭 · 비율은 data-* 로 두어 캔버스 손잡이가 끄는 동안 미리 바꿔 볼 수 있게 한다.
 */

/** 버튼 한 줄 (1~2개) — 크기 · 폭 · 모양, 휴대폰에서는 세로로 꽉 차게 */
export const CommonButtonRow = ({ section }: CodeSectionProps) => {
  const s = section.settings
  const shape = pick(BUTTON_SHAPES, getString(s, 'button_shape'), 'fill')
  const buttons = [
    {
      label: getString(s, 'button_label'),
      url: getString(s, 'button_url'),
      newWindow: getBoolean(s, 'button_new_window'),
      variant: shape === 'outline' ? ('secondary' as const) : ('primary' as const),
      key: 'primary',
    },
    {
      label: getString(s, 'secondary_label'),
      url: getString(s, 'secondary_url'),
      newWindow: getBoolean(s, 'secondary_new_window'),
      variant: 'secondary' as const,
      key: 'secondary',
    },
  ].filter((b) => b.label && SAFE_LINK.test(b.url))
  if (buttons.length === 0) return null
  return (
    <div
      className="cb-buttons cb-button-row"
      data-basic-button=""
      data-size={pick(BUTTON_SIZES, getString(s, 'button_size'), 'md')}
      data-width={pick(BUTTON_WIDTHS, getString(s, 'button_width'), 'auto')}
    >
      {buttons.map(({ key, ...b }) => (
        <CommonLink key={key} {...b} />
      ))}
    </div>
  )
}

/** 구분선 — 블록 사이 가로선, 두께 · 길이 */
export const CommonDivider = ({ section }: CodeSectionProps) => {
  const s = section.settings
  return (
    <hr
      className="cb-divider"
      data-weight={pick(DIVIDER_WEIGHTS, getString(s, 'divider_weight'), 'thin')}
      data-length={pick(DIVIDER_LENGTHS, getString(s, 'divider_length'), 'full')}
    />
  )
}

/** 빈 섹션 (T-384b) — 높이만 있는 빈 자리. 섹션 위에 요소를 얹는 바탕이 된다 */
export const CommonSpacer = ({ section }: CodeSectionProps) => (
  <div className="cb-spacer" data-height={pick(SPACER_HEIGHTS, getString(section.settings, 'spacer_height'), 'md')} />
)

/** 이미지 — 사진 한 장, 비율 · 폭 · 보일 부분 · 모서리 · 사진 설명. 휴대폰은 같은 비율로 줄어든다 */
export const CommonImage = (props: CodeSectionProps) => {
  const { section, editable } = props
  const s = section.settings
  const url = getString(s, 'image_url')
  const ratio = pick(PHOTO_RATIOS, getString(s, 'photo_ratio'), '4:3')
  const radius = radiusOf(getString(s, 'photo_radius'))
  return (
    <figure
      className="cb-image"
      data-width={pick(PHOTO_WIDTHS, getString(s, 'photo_width'), 'full')}
    >
      <div
        className={`cb-image__frame${url ? '' : ' is-empty'}`}
        data-basic-image=""
        data-ratio={ratio}
        data-focus={pick(PHOTO_FOCUSES, getString(s, 'photo_focus'), 'center')}
        // 스튜디오가 사진 칸으로 고르고 두 번 눌러 바꾼다
        data-field="image_url"
        data-section-id={section.id}
        data-editable="image"
        // 모서리는 고객이 정한 px 그대로
        style={radius ? { borderRadius: radius } : undefined}
      >
        <TemplateImage
          section={section}
          editable={editable}
          field="image_url"
          alt={getString(s, 'image_alt')}
          sizes="(max-width: 768px) 100vw, 960px"
          className="cb-image__img"
          loading="lazy"
        />
        {!url && editable && <span className="cb-image__empty">사진을 넣어 주세요</span>}
      </div>
      {(editable || getString(s, 'caption')) && (
        <figcaption className="cb-image__caption">
          <TemplateText
            section={section}
            editable={editable}
            field="caption"
            as="span"
            maxLength={200}
          />
        </figcaption>
      )}
    </figure>
  )
}
