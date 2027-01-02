/**
 * 섹션 디자인 → CSS (T-272, 페이지 기획서 PM-04 · E-3 `lib/widgetStyle.ts`).
 *
 * `section.style` = { pc, tablet, mobile } — PC 가 기본, 태블릿(1023px 이하) · 휴대폰(767px 이하)은
 * 바꾼 칸만 덮어쓴다. 미디어 쿼리가 차례로 겹쳐 휴대폰은 PC → 태블릿 → 휴대폰 값을 따른다.
 * 서버(`schemas/section_style.py`)가 범위 · 형식을 검사하지만, 그대로 CSS 가 되므로 여기서도
 * 모양이 맞는 값만 쓴다.
 *
 * 섹션 컴포넌트는 이 칸이 닿을 곳에 표시를 단다: 목록 `data-style-grid` · 카드 `data-style-card` ·
 * 사진+글 줄 `data-style-media-row` · 버튼 `data-style-button`(인라인 편집 버튼은 `data-editable="button"`).
 */
import { type SavedColorId, type SavedTextId, SAVED_TEXT_IDS, isSavedColorLink } from '@cms/types'
import { presetInherited, presetRules, savedColorVar, savedVar } from '@/lib/savedStyles'
import { type FieldMove, moveCss } from '@/lib/fieldMove'
import { animCss } from '@/lib/fieldAnim'
import { hoverCss } from '@/lib/fieldHover'
import { slideshowCss } from '@/lib/slideshow'
import { sceneCss } from '@/lib/scrollScene'
import { cardsCss } from '@/lib/cardGroup'
import type { Place } from '@/lib/placeBox'
import type { ElementLink } from '@/lib/elementLinks'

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
  /** 보일 개수 (T-387) — 목록 앞에서부터. 작은 화면은 큰 화면보다 적게만 (뒤 칸을 숨기는 방식) */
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
  /** 슬라이드 높이 (T-412) — 0 은 화면 가득 */
  slideHeight?: number
  mediaPosition?: 'left' | 'right'
  mediaRatio?: '1:1' | '4:3' | '3:2' | '16:9' | '3:4'
  accent?: string
  /** FAQ 아코디언 (T-273) — CSS 가 아니라 FaqWidget 이 읽는다 */
  faqSingle?: boolean
  faqFirstOpen?: boolean
}

/** 글자 스타일 (T-378b) — 글꼴 · 색 · 굵게 · 기울임은 모든 화면, 크기만 PC · 휴대폰 따로 */
export type TextFont = 'sans' | 'serif' | 'serif-en' | 'mono'
/** 바깥 · 안쪽 여백 네 방향 (T-406) — 위 · 오른쪽 · 아래 · 왼쪽 px */
export interface BoxSides {
  t?: number
  r?: number
  b?: number
  l?: number
}
/** 기기마다 다른 요소 값 (T-406) — 휴대폰을 안 정하면 PC 값 (크기만 줄여 쓴다) */
export interface ElementBox {
  size?: number
  margin?: BoxSides
  padding?: BoxSides
  w?: number
  h?: number
}
/**
 * 요소 디자인 (T-406, 스튜디오 기획 16.3) — 글 · 사진 · 버튼 칸 모양. 서버 schemas/section_style.py 와 같다.
 * 굵기 · 줄 높이 · 글자 사이 · 정렬 · 색 · 글 뒤 배경 · 둥글기 · 테두리 · 투명도 · 사진 채우기는 모든 화면.
 */
export interface ElementPcStyle extends ElementBox {
  font?: TextFont
  color?: string
  bold?: boolean
  italic?: boolean
  weight?: number
  lineHeight?: number
  letterSpacing?: number
  align?: 'left' | 'center' | 'right'
  opacity?: number
  bg?: string
  radius?: number
  border?: boolean
  fit?: 'cover' | 'contain'
  ratioLock?: boolean
  /** 저장한 글자 스타일 연결 (T-414) — lib/savedStyles.ts 의 CSS 값을 따른다 */
  preset?: SavedTextId
}
export interface TextStyleEntry {
  pc?: ElementPcStyle
  mobile?: ElementBox
}

export type SectionStyle = Partial<Record<StyleDevice, DeviceStyle>> & {
  text?: Record<string, TextStyleEntry>
  /** 옮긴 거리 (T-384a) — lib/fieldMove.ts */
  move?: Record<string, FieldMove>
  /** 자동 간격 묶음 (T-408b) — 검사는 readGroups */
  groups?: unknown
  /** 얹은 자리 (T-384b) — lib/placeBox.ts, 하위 블록만 */
  place?: Place
  /** 블록 모양 (T-387) — 템플릿 looks 의 이름, 없으면 기본 모양 (templates/shared/looks.ts) */
  look?: string
  /** 요소 링크 (T-417) — lib/elementLinks.ts, 칸 경로마다 가는 곳 */
  link?: Record<string, ElementLink>
  /** 애니메이션 (T-409) — 검사는 lib/fieldAnim.ts readAnims, "*" 는 블록 전체 */
  anim?: unknown
  /** 마우스 올렸을 때 모양 (T-410) — lib/fieldHover.ts */
  hover?: unknown
  /** 카드 묶음 효과 · 카드 하나 (T-411) — lib/cardGroup.ts */
  cards?: unknown
  card?: unknown
  /** 스크롤 장면 (T-415) — lib/scrollScene.ts readScene */
  scene?: unknown
}

/** 글꼴 — 새로 내려받지 않고 기기에 있는 글꼴로 (명조는 없으면 기본 명조) */
export const TEXT_FONTS: Record<TextFont, string> = {
  sans: "'Pretendard Variable', Pretendard, 'Noto Sans KR', system-ui, sans-serif",
  serif: "'Noto Serif KR', 'Nanum Myeongjo', AppleMyungjo, serif",
  'serif-en': "Georgia, 'Times New Roman', serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}

/** 휴대폰 크기를 따로 안 정하면 PC 크기의 이만큼 (디자인의 PC:휴대폰 글자 비율) */
export const MOBILE_TEXT_RATIO = 0.8

/** 휴대폰에서 쓸 크기 — 정한 값, 없으면 PC 크기를 줄여서 (10px 아래로는 안 줄인다) */
export const mobileTextSize = (entry: TextStyleEntry): number | null => {
  if (typeof entry.mobile?.size === 'number') return entry.mobile.size
  const pc = entry.pc?.size
  return typeof pc === 'number' ? Math.max(10, Math.round(pc * MOBILE_TEXT_RATIO)) : null
}

// 서버 schemas/section_style.py 의 칸 경로 규칙과 같다 — CSS 선택자에 그대로 들어간다
const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/

export const DEVICE_MEDIA: Record<StyleDevice, string | null> = {
  pc: null,
  tablet: '(max-width: 1023px)',
  mobile: '(max-width: 767px)',
}

/** PC 칸 수가 쓰이는 폭 — 태블릿까지, 휴대폰(767px 이하)은 템플릿 기본 (T-416 M3) */
const PC_COLUMNS_MEDIA = '(min-width: 768px)'

const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
// 요소 색 (T-406) — 투명도까지 #RRGGBBAA
const HEX_ALPHA = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const SPACE_MAX = 240
const ELEMENT_BORDER = '1px solid rgba(15,23,42,.18)'
const SIDES = [
  ['t', 'top'],
  ['r', 'right'],
  ['b', 'bottom'],
  ['l', 'left'],
] as const

/** 바깥 · 안쪽 여백 · 너비 · 높이 — 기기 한 대 값 (T-406) */
function boxRules(box: ElementBox | undefined, ratioLock: boolean): string[] {
  if (!box || typeof box !== 'object') return []
  const out: string[] = []
  for (const kind of ['margin', 'padding'] as const) {
    const sides = box[kind]
    if (!sides || typeof sides !== 'object') continue
    for (const [key, side] of SIDES) {
      const v = num(sides[key], 0, SPACE_MAX)
      if (v !== null) out.push(`${kind}-${side}:${v}px !important`)
    }
  }
  const w = num(box.w, 16, 1440)
  const h = num(box.h, 16, 4000)
  // 화면보다 넓어지지 않게
  if (w !== null) out.push(`width:${w}px !important`, 'max-width:100% !important')
  if (ratioLock && w !== null && h !== null) out.push(`aspect-ratio:${w}/${h} !important`, 'height:auto !important')
  else if (h !== null) out.push(`height:${h}px !important`)
  return out
}

const hasBox = (box: ElementBox | undefined): boolean =>
  Boolean(box && (box.margin || box.padding || box.w !== undefined || box.h !== undefined))
const IMAGE = /^(?:https?:\/\/|\/)[^\s"'()<>\\;{}]{1,499}$/
const RATIOS = new Set(['1:1', '4:3', '3:2', '16:9', '3:4'])
const SHADOWS: Record<string, string> = {
  none: 'none',
  sm: '0 1px 3px rgba(0,0,0,.12)',
  md: '0 6px 16px rgba(0,0,0,.14)',
  lg: '0 16px 40px rgba(0,0,0,.18)',
}

/** 글자 칸마다 규칙 — 템플릿 글자 규칙보다 앞서게 !important (서버가 값 모양을 검사한다) */
function textCss(sectionId: string, text: unknown): string {
  if (!text || typeof text !== 'object') return ''
  const pcRules: string[] = []
  const mobileRules: string[] = []
  for (const [path, raw] of Object.entries(text as Record<string, TextStyleEntry>)) {
    if (!FIELD_PATH.test(path) || !raw || typeof raw !== 'object') continue
    const sel = `[data-section-id="${sectionId}"][data-field="${path}"]`
    const pc = raw.pc ?? {}
    const own: string[] = []
    const inherited: string[] = []
    // 저장한 글자 스타일 (T-414) — 먼저 두어 이 칸 값이 있으면 그 값이 이긴다
    const preset = oneOf(pc.preset, SAVED_TEXT_IDS)
    if (preset) {
      own.push(...presetRules(preset))
      inherited.push(...presetInherited(preset))
    }
    const font = typeof pc.font === 'string' ? TEXT_FONTS[pc.font] : undefined
    if (font) inherited.push(`font-family:${font} !important`)
    const c = elementColor(pc.color)
    if (c) inherited.push(`color:${c} !important`, `-webkit-text-fill-color:${c} !important`)
    const size = num(pc.size, 10, 120)
    if (size !== null) own.push(`font-size:${size}px !important`)
    // 굵기(T-406)가 있으면 예전 굵게 대신
    const weight = num(pc.weight, 100, 900)
    if (weight !== null && weight % 100 === 0) own.push(`font-weight:${weight} !important`)
    else if (typeof pc.bold === 'boolean') own.push(`font-weight:${pc.bold ? 700 : 400} !important`)
    // 요소 디자인 (T-406)
    const lh = num(pc.lineHeight, 8, 240)
    if (lh !== null) own.push(`line-height:${lh}px !important`)
    const ls = num(pc.letterSpacing, -10, 40)
    if (ls !== null) own.push(`letter-spacing:${ls}px !important`)
    const align = oneOf(pc.align, ['left', 'center', 'right'] as const)
    if (align) own.push(`text-align:${align} !important`)
    const opacity = num(pc.opacity, 0, 100)
    if (opacity !== null) own.push(`opacity:${opacity / 100} !important`)
    const bg = elementColor(pc.bg)
    if (bg) own.push(`background-color:${bg} !important`)
    const radius = num(pc.radius, 0, 200)
    if (radius !== null) own.push(`border-radius:${radius}px !important`)
    if (typeof pc.border === 'boolean') own.push(`border:${pc.border ? ELEMENT_BORDER : '0'} !important`)
    const fit = oneOf(pc.fit, ['cover', 'contain'] as const)
    if (fit) own.push(`object-fit:${fit} !important`, `background-size:${fit} !important`)
    const lock = pc.ratioLock === true
    own.push(...boxRules(pc, lock))
    // 줄 안 글(span · a)은 여백 · 너비가 먹게 줄 안 상자로 — 템플릿이 정한 표시는 그대로(:where 는 앞서지 않는다)
    if (hasBox(pc) || hasBox(raw.mobile) || bg) pcRules.push(`:where(${sel}):where(span,a){display:inline-block}`)
    if (typeof pc.italic === 'boolean') inherited.push(`font-style:${pc.italic ? 'italic' : 'normal'} !important`)
    if (own.length) pcRules.push(`${sel}{${own.join(';')}}`)
    // 글꼴 · 색 · 기울임은 안의 글자(강조 · 줄 나눔 span)까지
    if (inherited.length) pcRules.push(`${sel},${sel} *{${inherited.join(';')}}`)
    const small = mobileTextSize(raw)
    const phone: string[] = []
    if (preset) phone.push(`font-size:var(${savedVar(preset, 'msize')}) !important`)
    if (small !== null && num(small, 10, 120) !== null) phone.push(`font-size:${small}px !important`)
    phone.push(...boxRules(raw.mobile, lock))
    if (phone.length) mobileRules.push(`${sel}{${phone.join(';')}}`)
  }
  const mobile = mobileRules.length ? `@media ${DEVICE_MEDIA.mobile}{${mobileRules.join('')}}` : ''
  return pcRules.join('') + mobile
}

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null
const color = (v: unknown): string | null => (typeof v === 'string' && HEX.test(v) ? v : null)
const colorA = (v: unknown): string | null => (typeof v === 'string' && HEX_ALPHA.test(v) ? v : null)
/** 요소 색 — #RRGGBB(AA) 또는 저장한 색 연결 "@c1"~"@c4" (T-414) */
const elementColor = (v: unknown): string | null =>
  isSavedColorLink(v) ? `var(${savedColorVar(v.slice(1) as SavedColorId)})` : colorA(v)
const oneOf = <T extends string>(v: unknown, values: readonly T[]): T | null =>
  typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : null

interface Target {
  /** 섹션 맨 바깥 요소 */
  root: string
  /** 숨길 요소 */
  hide: string
  /** 코드형은 템플릿 SCSS 가 더 구체적인 선택자라 값마다 !important 로 덮는다 */
  important: boolean
}

/** 한 기기 값 → 규칙들 (선택자 → 선언) */
function rules({ root, hide, important }: Target, s: DeviceStyle): string[] {
  const out: string[] = []
  const imp = important ? ' !important' : ''
  const add = (selector: string, decls: (string | null)[]) => {
    const kept = decls
      .filter((d): d is string => Boolean(d))
      .flatMap((d) => d.split(';'))
      .map((d) => `${d}${imp}`)
    if (kept.length) out.push(`${selector}{${kept.join(';')}}`)
  }

  if (s.hidden === true) add(hide, ['display:none'])
  if (s.hidden === false && !important) add(hide, ['display:block'])

  const top = num(s.paddingTop, 0, 240)
  const bottom = num(s.paddingBottom, 0, 240)
  const minHeight = num(s.minHeight, 0, 1200)
  const align = oneOf(s.textAlign, ['left', 'center', 'right'] as const)
  const bg = color(s.bgColor)
  const image = typeof s.bgImage === 'string' && IMAGE.test(s.bgImage) ? s.bgImage : null
  const overlay = num(s.overlay, 0, 90)
  add(root, [
    top !== null ? `padding-top:${top}px` : null,
    bottom !== null ? `padding-bottom:${bottom}px` : null,
    minHeight !== null ? `min-height:${minHeight}px` : null,
    align ? `text-align:${align}` : null,
    bg ? `background-color:${bg}` : null,
    image
      ? `background-image:linear-gradient(rgba(0,0,0,${(overlay ?? 0) / 100}),rgba(0,0,0,${(overlay ?? 0) / 100})),url("${image}");background-size:cover;background-position:center`
      : null,
  ])

  const text = color(s.textColor)
  if (text) add(`${root}, ${root} :is(h1,h2,h3,h4,p,li,span,label)`, [`color:${text}`])

  const size = num(s.titleSize, 12, 96)
  const weight = num(s.titleWeight, 300, 800)
  add(`${root} :is(h1,h2)`, [
    size !== null ? `font-size:${size}px` : null,
    weight !== null ? `font-weight:${weight}` : null,
  ])
  const lh = num(s.lineHeight, 1, 2.5)
  if (lh !== null) add(`${root} p`, [`line-height:${lh}`])

  // 세로 목록(T-411)은 한 줄에 하나 — 열 수보다 앞선다
  const mode = oneOf(s.listMode, ['grid', 'list', 'slide'] as const)
  const list = mode === 'list'
  const columns = list ? 1 : num(s.columns, 1, 6)
  const gap = num(s.gap, 0, 80)
  const gapY = num(s.gapY, 0, 80)
  if (mode === 'slide') {
    // 슬라이드(T-411c) — 가로 한 줄, 한 번에 보일 수 = 칸 수. 움직임은 lib/cardSlide 가 붙인다.
    // 템플릿 원래 슬라이드(data-style-slider)는 건드리지 않는다
    const per = Math.round(columns ?? 1)
    const space = gap ?? 24
    const g = `${root} [data-style-grid]:not([data-style-slider])`
    out.push(
      `${g}{--cms-slide:1;--cms-per:${per};display:flex !important;flex-wrap:nowrap !important;` +
        `grid-template-columns:none !important;gap:${space}px !important;position:relative;overflow-x:auto !important;` +
        'overflow-y:hidden !important;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}',
      `${g}::-webkit-scrollbar{display:none}`,
      `${g} > *{flex:0 0 calc((100% - ${space * (per - 1)}px) / ${per}) !important;max-width:none !important;` +
        'min-width:0 !important;scroll-snap-align:start}'
    )
  }
  // 슬라이드면 칸 수 · 간격은 위 규칙이 쓴다
  add(`${root} [data-style-grid]`, [
    // 코드형 목록은 flex 인 곳이 있어 열 수를 주면 grid 로 바꾼다
    columns !== null && important && mode !== 'slide' ? 'display:grid' : null,
    columns !== null && mode !== 'slide' ? `grid-template-columns:repeat(${Math.round(columns)},minmax(0,1fr))` : null,
    gap !== null && mode !== 'slide' ? `gap:${gap}px` : null,
    // 줄 사이만 따로 (T-411) — gap 다음이라 줄 사이는 이 값
    gapY !== null ? `row-gap:${gapY}px` : null,
  ])

  // 슬라이드 높이 (T-412) — 0 은 화면 가득, 아니면 240~1200px
  const slideHeight = num(s.slideHeight, 0, 1200)
  if (slideHeight !== null && (slideHeight === 0 || slideHeight >= 240)) {
    out.push(
      `${root} [data-style-slideshow]{height:${slideHeight === 0 ? '100svh' : `${Math.round(slideHeight)}px`} !important;` +
        'min-height:0 !important;max-height:none !important}'
    )
  }
  const limit = num(s.limit, 1, 24)
  if (limit !== null) add(`${root} [data-style-grid] > :nth-child(n+${Math.round(limit) + 1})`, ['display:none'])

  const radius = num(s.cardRadius, 0, 48)
  const pad = num(s.cardPad, 0, 64)
  const cardBg = colorA(s.cardBg)
  const shadow = oneOf(s.cardShadow, ['none', 'sm', 'md', 'lg'] as const)
  // 카드 = 표시한 카드, 또는 목록(li) 안 첫 상자(콘텐츠 · 게시판 카드형)
  add(`${root} :is([data-style-card],[data-style-grid] > li > :first-child)`, [
    s.cardBorder === true ? 'border:1px solid var(--color-border)' : null,
    s.cardBorder === false ? 'border:none' : null,
    shadow ? `box-shadow:${SHADOWS[shadow]}` : null,
    radius !== null ? `border-radius:${radius}px;overflow:hidden` : null,
    pad !== null ? `padding:${pad}px` : null,
    cardBg ? `background-color:${cardBg}` : null,
  ])

  const position = oneOf(s.mediaPosition, ['left', 'right'] as const)
  // 사진 = 테마형 소개의 사진 칸, 코드형은 `data-style-media` (T-274)
  const media = `${root} :is([data-style-media-row] > [data-editable="image"],[data-style-media])`
  if (position) add(media, [`order:${position === 'right' ? 2 : 0}`])
  const ratio = typeof s.mediaRatio === 'string' && RATIOS.has(s.mediaRatio) ? s.mediaRatio : null
  if (ratio) add(media, [`aspect-ratio:${ratio.replace(':', '/')}`])

  const accent = color(s.accent)
  if (accent) {
    add(`${root} :is([data-style-button],[data-editable="button"])`, [
      `background-color:${accent}`,
      `border-color:${accent}`,
    ])
  }
  return out
}

/**
 * 섹션 하나의 스타일시트 — 그릴 것이 없으면 ''.
 * 테마형은 감싸개(`data-section-wrapper`) 안 section, 코드형(T-274)은 감싸지 않는 템플릿이라
 * 섹션 맨 바깥 요소의 표시(`data-section-root`)를 쓴다.
 */
export function sectionStyleCss(
  sectionId: string,
  style: unknown,
  renderer: 'theme' | 'code' = 'theme',
): string {
  if (!SECTION_ID.test(sectionId) || !style || typeof style !== 'object') return ''
  const target: Target =
    renderer === 'code'
      ? {
          // 게시판 섹션은 상자 없는 감싸개(data-section-contents) — 안의 바깥 요소에 (T-274)
          root: `:is([data-section-root="${sectionId}"]:not([data-section-contents]),[data-section-root="${sectionId}"][data-section-contents] > *)`,
          hide: `[data-section-root="${sectionId}"]`,
          important: true,
        }
      : {
          root: `[data-section-wrapper="${sectionId}"] > section`,
          hide: `[data-section-wrapper="${sectionId}"]`,
          important: false,
        }
  const parts: string[] = []
  for (const device of ['pc', 'tablet', 'mobile'] as const) {
    const values = (style as SectionStyle)[device]
    if (!values || typeof values !== 'object') continue
    const media = DEVICE_MEDIA[device]
    // PC 칸 수는 휴대폰까지 물려 주지 않는다 — 휴대폰 칸 수를 안 정했으면 템플릿 기본 (T-416 M3).
    // 세로 목록 · 슬라이드는 그대로 (한 줄에 하나 · 보이는 수)
    const split = device === 'pc' && values.columns !== undefined && !['list', 'slide'].includes(String(values.listMode))
    const { columns, ...rest } = values
    const css = rules(target, split ? rest : values).join('')
    if (css) parts.push(media ? `@media ${media}{${css}}` : css)
    if (split) {
      const wide = rules(target, { columns }).join('')
      if (wide) parts.push(`@media ${PC_COLUMNS_MEDIA}{${wide}}`)
    }
  }
  parts.push(textCss(sectionId, (style as SectionStyle).text))
  // 옮긴 글 · 버튼 (T-384a) · 자동 간격 묶음 (T-408b)
  parts.push(
    moveCss(
      sectionId,
      (style as SectionStyle).move,
      target.root,
      DEVICE_MEDIA.mobile as string,
      (style as SectionStyle).groups,
    ),
  )
  // 애니메이션 (T-409)
  parts.push(animCss(sectionId, (style as SectionStyle).anim, target.root))
  // 마우스 올렸을 때 (T-410) — 스크롤 효과가 있는 칸은 그 움직임이 먼저
  parts.push(hoverCss(sectionId, (style as SectionStyle).hover, (style as SectionStyle).anim))
  // 카드 묶음 (T-411)
  parts.push(cardsCss((style as SectionStyle).cards, (style as SectionStyle).card, target.root))
  parts.push(slideshowCss(target.root, style))
  // 스크롤 장면 (T-415) — 표시만, 움직임은 ScrollScenes
  parts.push(sceneCss(sectionId, (style as SectionStyle).scene, target.root))
  return parts.join('')
}
