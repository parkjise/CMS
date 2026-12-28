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
import { type FieldMove, moveCss } from '@/lib/fieldMove'
import type { Place } from '@/lib/placeBox'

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
  mediaPosition?: 'left' | 'right'
  mediaRatio?: '1:1' | '4:3' | '3:2' | '16:9' | '3:4'
  accent?: string
  /** FAQ 아코디언 (T-273) — CSS 가 아니라 FaqWidget 이 읽는다 */
  faqSingle?: boolean
  faqFirstOpen?: boolean
}

/** 글자 스타일 (T-378b) — 글꼴 · 색 · 굵게 · 기울임은 모든 화면, 크기만 PC · 휴대폰 따로 */
export type TextFont = 'sans' | 'serif' | 'serif-en' | 'mono'
export interface TextStyleEntry {
  pc?: { font?: TextFont; size?: number; color?: string; bold?: boolean; italic?: boolean }
  mobile?: { size?: number }
}

export type SectionStyle = Partial<Record<StyleDevice, DeviceStyle>> & {
  text?: Record<string, TextStyleEntry>
  /** 옮긴 거리 (T-384a) — lib/fieldMove.ts */
  move?: Record<string, FieldMove>
  /** 얹은 자리 (T-384b) — lib/placeBox.ts, 하위 블록만 */
  place?: Place
  /** 블록 모양 (T-387) — 템플릿 looks 의 이름, 없으면 기본 모양 (templates/shared/looks.ts) */
  look?: string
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

const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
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
    const font = typeof pc.font === 'string' ? TEXT_FONTS[pc.font] : undefined
    if (font) inherited.push(`font-family:${font} !important`)
    const c = color(pc.color)
    if (c) inherited.push(`color:${c} !important`, `-webkit-text-fill-color:${c} !important`)
    const size = num(pc.size, 10, 120)
    if (size !== null) own.push(`font-size:${size}px !important`)
    if (typeof pc.bold === 'boolean') own.push(`font-weight:${pc.bold ? 700 : 400} !important`)
    if (typeof pc.italic === 'boolean') inherited.push(`font-style:${pc.italic ? 'italic' : 'normal'} !important`)
    if (own.length) pcRules.push(`${sel}{${own.join(';')}}`)
    // 글꼴 · 색 · 기울임은 안의 글자(강조 · 줄 나눔 span)까지
    if (inherited.length) pcRules.push(`${sel},${sel} *{${inherited.join(';')}}`)
    const small = mobileTextSize(raw)
    if (small !== null && num(small, 10, 120) !== null) mobileRules.push(`${sel}{font-size:${small}px !important}`)
  }
  const mobile = mobileRules.length ? `@media ${DEVICE_MEDIA.mobile}{${mobileRules.join('')}}` : ''
  return pcRules.join('') + mobile
}

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null
const color = (v: unknown): string | null => (typeof v === 'string' && HEX.test(v) ? v : null)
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

  const columns = num(s.columns, 1, 6)
  const gap = num(s.gap, 0, 80)
  add(`${root} [data-style-grid]`, [
    // 코드형 목록은 flex 인 곳이 있어 열 수를 주면 grid 로 바꾼다
    columns !== null && important ? 'display:grid' : null,
    columns !== null ? `grid-template-columns:repeat(${Math.round(columns)},minmax(0,1fr))` : null,
    gap !== null ? `gap:${gap}px` : null,
  ])

  const limit = num(s.limit, 1, 24)
  if (limit !== null) add(`${root} [data-style-grid] > :nth-child(n+${Math.round(limit) + 1})`, ['display:none'])

  const radius = num(s.cardRadius, 0, 48)
  const shadow = oneOf(s.cardShadow, ['none', 'sm', 'md', 'lg'] as const)
  // 카드 = 표시한 카드, 또는 목록(li) 안 첫 상자(콘텐츠 · 게시판 카드형)
  add(`${root} :is([data-style-card],[data-style-grid] > li > :first-child)`, [
    s.cardBorder === true ? 'border:1px solid var(--color-border)' : null,
    s.cardBorder === false ? 'border:none' : null,
    shadow ? `box-shadow:${SHADOWS[shadow]}` : null,
    radius !== null ? `border-radius:${radius}px;overflow:hidden` : null,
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
    const css = rules(target, values).join('')
    if (!css) continue
    const media = DEVICE_MEDIA[device]
    parts.push(media ? `@media ${media}{${css}}` : css)
  }
  parts.push(textCss(sectionId, (style as SectionStyle).text))
  // 옮긴 글 · 버튼 (T-384a)
  parts.push(moveCss(sectionId, (style as SectionStyle).move, target.root, DEVICE_MEDIA.mobile as string))
  return parts.join('')
}
