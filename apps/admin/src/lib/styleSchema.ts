/**
 * 섹션 디자인 칸 (T-272, 페이지 기획서 PM-04) — 서버 `schemas/section_style.py` ·
 * 홈페이지 `lib/widgetStyle.ts` 와 같은 칸 · 범위.
 * 값은 { pc, tablet, mobile } — PC 가 기본, 태블릿 · 휴대폰은 바꾼 칸만(나머지는 위 기기 값을 따른다).
 */
export type StyleDevice = 'pc' | 'tablet' | 'mobile'

export interface DeviceStyle {
  paddingTop?: number
  paddingBottom?: number
  bgColor?: string
  bgImage?: string
  overlay?: number
  textAlign?: 'left' | 'center' | 'right'
  minHeight?: number
  hidden?: boolean
  textColor?: string
  titleSize?: number
  titleWeight?: number
  lineHeight?: number
  columns?: number
  /** 보일 개수 (T-387a · T-388) — 목록 앞에서부터 */
  limit?: number
  gap?: number
  cardBorder?: boolean
  cardShadow?: 'none' | 'sm' | 'md' | 'lg'
  cardRadius?: number
  /** 카드 묶음 (T-411) — 줄 사이(세로) · 카드 안 여백 · 카드 채우기 · 격자 / 세로 목록 */
  gapY?: number
  cardPad?: number
  cardBg?: string
  listMode?: 'grid' | 'list' | 'slide'
  /** 슬라이드 높이 (T-412) — 0 은 화면 가득, 240~1200px */
  slideHeight?: number
  mediaPosition?: 'left' | 'right'
  mediaRatio?: '1:1' | '4:3' | '3:2' | '16:9' | '3:4'
  accent?: string
  faqSingle?: boolean
  faqFirstOpen?: boolean
}

/** 기기별 섹션 디자인 + 글자마다 스타일(T-378b, `lib/textStyle.ts`) */
export type SectionStyle = Partial<Record<StyleDevice, DeviceStyle>> & {
  text?: Record<string, import('@/lib/textStyle').TextStyleEntry>
  /** 옮긴 거리 (T-384a) — lib/fieldMove.ts */
  move?: Record<string, import('@/lib/fieldMove').FieldMove>
  /** 자동 간격 묶음 (T-408b) */
  groups?: import('@/lib/fieldGroup').FieldGroup[]
  /** 얹은 자리 (T-384b) — lib/placeBox.ts, 하위 블록만 */
  place?: import('@/lib/placeBox').Place
  /** 블록 모양 (T-387 · T-388) — 바꾸기는 [디자인 교체](PUT /sections/{id}/look) */
  look?: string
  /** 요소 링크 (T-417) — lib/elementLink.ts, 칸 경로마다 가는 곳 */
  link?: Record<string, import('@/lib/elementLink').ElementLink>
  /** 애니메이션 (T-409) — 칸 경로 또는 '*'(블록 전체), 창은 T-409b */
  anim?: Record<string, Record<string, unknown>>
  /** 마우스 올렸을 때 (T-410) — lib/fieldHover.ts */
  hover?: Record<string, import('@/lib/fieldHover').ElementHover>
  /** 카드 묶음 효과 · 카드 하나 (T-411) — lib/cardGroup.ts */
  cards?: import('@/lib/cardGroup').CardsStyle
  card?: Record<string, import('@/lib/cardGroup').CardStyle>
  /** 섹션 슬라이드 설정 (T-412) — lib/slideshow.ts */
  slideshow?: import('@/lib/slideshow').Slideshow
  /** 스크롤 장면 (T-415) — lib/scrollScene.ts */
  scene?: { kind: import('@/lib/scrollScene').SceneKind; len?: number; to?: string; mobile?: boolean }
}
export type StyleKey = keyof DeviceStyle
type StyleValue = DeviceStyle[StyleKey]

export const DEVICE_LABEL: Record<StyleDevice, string> = { pc: 'PC', tablet: '태블릿', mobile: '휴대폰' }
const FALLBACK: Record<StyleDevice, StyleDevice[]> = {
  pc: ['pc'],
  tablet: ['tablet', 'pc'],
  mobile: ['mobile', 'tablet', 'pc'],
}

// 칸이 닿는 섹션 종류 (테마형) — 없으면 모든 섹션
const GRID = ['SERVICES', 'GALLERY', 'CONTENT_LIST', 'BOARD_LATEST', 'CARD_GRID']
const CARD = ['SERVICES', 'CONTENT_LIST', 'BOARD_LATEST', 'CARD_GRID']
const MEDIA = ['INTRO']
const BUTTON = ['HERO_BANNER', 'CONTACT', 'CTA']
const FAQ = ['FAQ']

export interface StyleField {
  key: StyleKey
  label: string
  group: string
  kind: 'number' | 'color' | 'select' | 'toggle' | 'image'
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: { value: string; label: string }[]
  appliesTo?: string[]
  /** 기기별로 다르지 않은 칸 — PC 에서만 고친다 */
  pcOnly?: boolean
  /** 쉬운 버튼 (T-388) — columns: [1칸]…[4칸] · 더 보기, count: − 개수 ＋ */
  easy?: 'columns' | 'count'
}

export const STYLE_FIELDS: StyleField[] = [
  { key: 'paddingTop', label: '위 여백', group: '여백 · 높이', kind: 'number', min: 0, max: 240, unit: 'px' },
  { key: 'paddingBottom', label: '아래 여백', group: '여백 · 높이', kind: 'number', min: 0, max: 240, unit: 'px' },
  { key: 'minHeight', label: '최소 높이', group: '여백 · 높이', kind: 'number', min: 0, max: 1200, unit: 'px' },
  { key: 'bgColor', label: '배경색', group: '배경', kind: 'color' },
  { key: 'bgImage', label: '배경 사진', group: '배경', kind: 'image' },
  { key: 'overlay', label: '사진 어둡게', group: '배경', kind: 'number', min: 0, max: 90, unit: '%' },
  {
    key: 'textAlign',
    label: '정렬',
    group: '글자',
    kind: 'select',
    options: [
      { value: 'left', label: '왼쪽' },
      { value: 'center', label: '가운데' },
      { value: 'right', label: '오른쪽' },
    ],
  },
  { key: 'textColor', label: '글자색', group: '글자', kind: 'color' },
  { key: 'titleSize', label: '제목 크기', group: '글자', kind: 'number', min: 12, max: 96, unit: 'px' },
  {
    key: 'titleWeight',
    label: '제목 굵기',
    group: '글자',
    kind: 'select',
    options: [300, 400, 500, 600, 700, 800].map((w) => ({ value: String(w), label: String(w) })),
  },
  { key: 'lineHeight', label: '줄 간격', group: '글자', kind: 'number', min: 1, max: 2.5, step: 0.1 },
  { key: 'columns', label: '칸 수', group: '목록 · 카드', kind: 'number', min: 1, max: 6, appliesTo: GRID, easy: 'columns' },
  { key: 'limit', label: '보일 개수', group: '목록 · 카드', kind: 'number', min: 1, max: 24, appliesTo: GRID, easy: 'count' },
  { key: 'gap', label: '간격', group: '목록 · 카드', kind: 'number', min: 0, max: 80, unit: 'px', appliesTo: GRID },
  { key: 'gapY', label: '줄 사이 간격', group: '목록 · 카드', kind: 'number', min: 0, max: 80, unit: 'px', appliesTo: GRID },
  {
    key: 'listMode',
    label: '배치',
    group: '목록 · 카드',
    kind: 'select',
    appliesTo: GRID,
    options: [
      { value: 'grid', label: '격자' },
      { value: 'slide', label: '슬라이드' },
      { value: 'list', label: '세로 목록' },
    ],
  },
  { key: 'cardPad', label: '카드 안 여백', group: '목록 · 카드', kind: 'number', min: 0, max: 64, unit: 'px', appliesTo: CARD },
  { key: 'cardBg', label: '카드 채우기', group: '목록 · 카드', kind: 'color', appliesTo: CARD },
  { key: 'cardBorder', label: '카드 테두리', group: '목록 · 카드', kind: 'toggle', appliesTo: CARD },
  {
    key: 'cardShadow',
    label: '카드 그림자',
    group: '목록 · 카드',
    kind: 'select',
    appliesTo: CARD,
    options: [
      { value: 'none', label: '없음' },
      { value: 'sm', label: '약하게' },
      { value: 'md', label: '보통' },
      { value: 'lg', label: '강하게' },
    ],
  },
  { key: 'cardRadius', label: '카드 모서리', group: '목록 · 카드', kind: 'number', min: 0, max: 48, unit: 'px', appliesTo: CARD },
  {
    key: 'mediaPosition',
    label: '사진 위치',
    group: '사진 배치',
    kind: 'select',
    appliesTo: MEDIA,
    options: [
      { value: 'left', label: '왼쪽(먼저)' },
      { value: 'right', label: '오른쪽(나중)' },
    ],
  },
  {
    key: 'mediaRatio',
    label: '사진 비율',
    group: '사진 배치',
    kind: 'select',
    appliesTo: MEDIA,
    options: ['1:1', '4:3', '3:2', '16:9', '3:4'].map((r) => ({ value: r, label: r })),
  },
  { key: 'accent', label: '버튼 색', group: '버튼', kind: 'color', appliesTo: BUTTON },
  // FAQ 아코디언 (T-273) — 기기와 상관없이 PC 값을 쓴다
  { key: 'faqSingle', label: '하나만 열기', group: '아코디언', kind: 'toggle', appliesTo: FAQ, pcOnly: true },
  { key: 'faqFirstOpen', label: '첫 항목 열어 두기', group: '아코디언', kind: 'toggle', appliesTo: FAQ, pcOnly: true },
  { key: 'hidden', label: '이 기기에서 숨기기', group: '보이기', kind: 'toggle' },
]

// 코드형 템플릿(T-274) — 섹션 종류 이름이 테마형과 달라, 목록 · 카드 · 사진 칸은 모두 보이고
// 그 섹션에 해당 요소가 있을 때만 적용된다. 버튼 색 · FAQ 아코디언은 테마형 위젯 전용
const CODE_EXCLUDED = new Set<StyleKey>(['accent', 'faqSingle', 'faqFirstOpen'])

export const fieldsFor = (
  sectionType: string,
  device: StyleDevice = 'pc',
  renderer: 'theme' | 'code' = 'theme',
): StyleField[] =>
  STYLE_FIELDS.filter((f) => {
    if (f.pcOnly && device !== 'pc') return false
    if (renderer === 'code') return !CODE_EXCLUDED.has(f.key)
    return !f.appliesTo || f.appliesTo.includes(sectionType)
  })

/** 지금 기기에서 보이는 값과 어느 기기 값인지 — 태블릿은 PC, 휴대폰은 태블릿 → PC 를 따른다 */
export function effectiveValue(
  style: SectionStyle | undefined,
  device: StyleDevice,
  key: StyleKey,
): { value: StyleValue; from: StyleDevice | null } {
  for (const d of FALLBACK[device]) {
    const v = style?.[d]?.[key]
    if (v !== undefined) return { value: v, from: d }
  }
  return { value: undefined, from: null }
}

/** 한 기기의 한 칸을 바꾼 새 디자인 — undefined 면 그 기기 값을 지운다(위 기기 값을 따름). 빈 기기는 뺀다 */
export function setStyleValue(
  style: SectionStyle | undefined,
  device: StyleDevice,
  key: StyleKey,
  value: StyleValue,
): SectionStyle {
  const next: SectionStyle = { ...style }
  const values: DeviceStyle = { ...next[device] }
  if (value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value))) {
    delete values[key]
  } else {
    ;(values as Record<string, unknown>)[key] = value
  }
  if (Object.keys(values).length) next[device] = values
  else delete next[device]
  return next
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const IMAGE = /^(?:https?:\/\/|\/)[^\s"'()<>\\;{}]{1,499}$/

/** 입력 값 문제 — 서버와 같은 범위 · 형식. 괜찮으면 undefined */
export function styleValueError(field: StyleField, value: unknown): string | undefined {
  if (value === undefined || value === '') return undefined
  if (field.kind === 'number') {
    const n = Number(value)
    if (!Number.isFinite(n) || n < (field.min ?? -Infinity) || n > (field.max ?? Infinity)) {
      return `${field.min}~${field.max}${field.unit ?? ''} 사이로 넣어 주세요.`
    }
  }
  if (field.kind === 'color' && !HEX.test(String(value))) return '#RRGGBB 형식으로 넣어 주세요.'
  if (field.kind === 'image' && !IMAGE.test(String(value))) return 'https:// 또는 / 로 시작하는 사진 주소를 넣어 주세요.'
  return undefined
}
