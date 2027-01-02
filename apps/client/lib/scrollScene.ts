/**
 * 스크롤 장면 · 페이지 전체 움직임 (T-415, 스튜디오 기획 16.5)
 *
 * - 섹션 장면 `sections.style.scene` = {kind, len, to, mobile} — 서버 `SectionScene` 과 같은 값 · 범위.
 *   CSS 로 섹션 맨 바깥에 표시(`--cms-scene`)만 단다. 움직임은 `ScrollScenes` 가 스크롤 움직임 도구(GSAP)로.
 * - 페이지 전체 `pages.motion` = {smooth, smoothAmt, snap, progress, pcolor, trans} — 페이지 루트에
 *   `data-page-motion` 으로 단다 (코드형 템플릿).
 * 휴대폰은 고정형(화면에 고정 · 가로 흐름 · 커지며 넘어가기)을 '서서히 나타나기' 로 바꾼다 — 장면에서 휴대폰도
 * 켜면 그대로 (기획 16.8 의 6). 움직임 줄이기 · 스튜디오 판 · 편집 모드 · 화면 그리기가 꺼진 방문자는 움직이지 않는다.
 */

export const SCENE_KINDS = ['pin', 'horizontal', 'zoomout', 'bgchange', 'reveal', 'count'] as const
export type SceneKind = (typeof SCENE_KINDS)[number]
/** 머무는 길이(화면 수)를 쓰는 장면 — 화면에 고정한다 */
export const PINNED_SCENES: readonly SceneKind[] = ['pin', 'horizontal', 'zoomout']
export const SCENE_LEN = { min: 1, max: 5, default: 2 } as const
export const SCENE_TO_DEFAULT = '#0f172a'
export const MOTION_TRANS = ['none', 'fade', 'stack', 'scale'] as const
export type MotionTrans = (typeof MOTION_TRANS)[number]
export const SMOOTH_AMT = { min: 10, max: 100, default: 50 } as const
export const PROGRESS_COLOR_DEFAULT = '#2563eb'

export interface SectionScene {
  kind: SceneKind
  /** 머무는 길이 1~5화면 (고정형만) */
  len: number
  /** 바뀔 배경색 (배경색 바뀌기만) */
  to: string
  /** 휴대폰에서도 그대로 */
  mobile: boolean
}

export interface PageMotion {
  smooth: boolean
  smoothAmt: number
  snap: boolean
  progress: boolean
  pcolor: string
  trans: MotionTrans
}

/** 휴대폰에서 바꿔 보여 주는 장면 — 서서히 나타나기 */
export type ShownScene = SceneKind | 'fade'

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/
const SCENE_MARK =
  /^(pin|horizontal|zoomout|bgchange|reveal|count) ([1-5]) ([01]) (#[0-9a-fA-F]{3,8})$/

const isKind = (v: unknown): v is SceneKind =>
  typeof v === 'string' && (SCENE_KINDS as readonly string[]).includes(v)
const intIn = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback
const hexOr = (v: unknown, fallback: string): string =>
  typeof v === 'string' && HEX.test(v) ? v : fallback

/** 저장된 값 → 장면 (모르는 값이면 null) */
export function readScene(value: unknown): SectionScene | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (!isKind(v.kind)) return null
  return {
    kind: v.kind,
    len: intIn(v.len, SCENE_LEN.min, SCENE_LEN.max, SCENE_LEN.default),
    to: hexOr(v.to, SCENE_TO_DEFAULT),
    mobile: v.mobile === true,
  }
}

/** 저장할 값 — 서버 `SectionScene.stored` 와 같게 안 쓰는 값은 뺀다 */
export function storedScene(scene: SectionScene): Record<string, unknown> {
  const out: Record<string, unknown> = { kind: scene.kind }
  if (PINNED_SCENES.includes(scene.kind)) out.len = scene.len
  if (scene.kind === 'bgchange') out.to = scene.to
  if (scene.mobile) out.mobile = true
  return out
}

export const sceneMark = (s: SectionScene): string =>
  `${s.kind} ${s.len} ${s.mobile ? 1 : 0} ${s.to}`

export function parseSceneMark(mark: string): SectionScene | null {
  const m = SCENE_MARK.exec(mark.trim().replace(/^"|"$/g, ''))
  if (!m) return null
  return readScene({ kind: m[1], len: Number(m[2]), mobile: m[3] === '1', to: m[4] })
}

/** 섹션 맨 바깥(root)에 표시만 — widgetStyle.sectionStyleCss 가 부른다 */
export function sceneCss(sectionId: string, scene: unknown, root: string): string {
  if (!SECTION_ID.test(sectionId)) return ''
  const s = readScene(scene)
  return s ? `${root}{--cms-scene:"${sceneMark(s)}"}` : ''
}

/** 이 화면에서 보여 줄 장면 — 휴대폰은 고정형을 서서히 나타나기로 (휴대폰도 켜면 그대로) */
export function shownScene(scene: SectionScene, mobile: boolean): ShownScene {
  if (mobile && !scene.mobile && PINNED_SCENES.includes(scene.kind)) return 'fade'
  return scene.kind
}

const OFF: PageMotion = {
  smooth: false,
  smoothAmt: SMOOTH_AMT.default,
  snap: false,
  progress: false,
  pcolor: PROGRESS_COLOR_DEFAULT,
  trans: 'none',
}

/** 저장된 값 → 페이지 전체 움직임 (없으면 모두 꺼짐) */
export function readMotion(value: unknown): PageMotion {
  if (!value || typeof value !== 'object') return { ...OFF }
  const v = value as Record<string, unknown>
  return {
    smooth: v.smooth === true,
    smoothAmt: intIn(v.smoothAmt, SMOOTH_AMT.min, SMOOTH_AMT.max, SMOOTH_AMT.default),
    snap: v.snap === true,
    progress: v.progress === true,
    pcolor: hexOr(v.pcolor, PROGRESS_COLOR_DEFAULT),
    trans: (MOTION_TRANS as readonly string[]).includes(v.trans as string)
      ? (v.trans as MotionTrans)
      : 'none',
  }
}

/** 저장할 값 — 서버 `PageMotion.stored` 와 같게 꺼진 값 · 안 쓰는 값은 뺀다 */
export function storedMotion(m: PageMotion): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (m.smooth) {
    out.smooth = true
    out.smoothAmt = m.smoothAmt
  }
  if (m.snap) out.snap = true
  if (m.progress) {
    out.progress = true
    out.pcolor = m.pcolor
  }
  if (m.trans !== 'none') out.trans = m.trans
  return out
}

export const hasMotion = (m: PageMotion): boolean => Object.keys(storedMotion(m)).length > 0

/** 페이지 루트 표시 값 — 없으면 undefined (달지 않는다) */
export function pageMotionAttr(value: unknown): string | undefined {
  const m = readMotion(value)
  return hasMotion(m) ? JSON.stringify(storedMotion(m)) : undefined
}

/** 지금 페이지의 움직임 — site.pages 에서 그 page_key */
export function pageMotionOf(
  pages: readonly { page_key: string; motion?: unknown }[] | undefined,
  pageKey: string
): unknown {
  return pages?.find((p) => p.page_key === pageKey)?.motion
}

/**
 * 부드러운 스크롤 세기(%) → 따라오는 정도 — 세기가 셀수록 천천히 따라온다 (레니스 lerp).
 * 10% 는 0.2(거의 그대로), 100% 는 0.04(많이 미끄러짐)
 */
export const smoothLerp = (amt: number): number => {
  const t =
    (intIn(amt, SMOOTH_AMT.min, SMOOTH_AMT.max, SMOOTH_AMT.default) - SMOOTH_AMT.min) /
    (SMOOTH_AMT.max - SMOOTH_AMT.min)
  return Math.round((0.2 - t * 0.16) * 1000) / 1000
}

/** 숫자가 올라가기 — 글 안 숫자 하나를 찾아 앞 · 숫자 · 뒤로 ("1,200+" → 1200 · 쉼표 있음) */
export interface CountParts {
  before: string
  value: number
  after: string
  decimals: number
  comma: boolean
}

const NUMBER_IN = /^(\D*?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(.*)$/s

export function countParts(text: string): CountParts | null {
  const m = NUMBER_IN.exec(text)
  if (!m) return null
  const whole = m[2]
  const decimals = m[3]?.length ?? 0
  const value = Number(`${whole.replace(/,/g, '')}${decimals ? `.${m[3]}` : ''}`)
  if (!Number.isFinite(value) || value === 0) return null
  return { before: m[1], value, after: m[4], decimals, comma: whole.includes(',') }
}

export function countText(p: CountParts, t: number): string {
  const n = p.value * Math.min(1, Math.max(0, t))
  const fixed = n.toFixed(p.decimals)
  const shown = p.comma
    ? Number(fixed).toLocaleString('en-US', {
        minimumFractionDigits: p.decimals,
        maximumFractionDigits: p.decimals,
      })
    : fixed
  return `${p.before}${shown}${p.after}`
}

/** 스튜디오 스크롤 장면 편집기의 미리 보기 위치 (T-415b) — 관리자 `sceneScrollMessage` 와 같은 모양 */
export const SCENE_SCROLL_MESSAGE = 'cms-scene-scroll'

export function readSceneScroll(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null
  const v = data as { type?: unknown; p?: unknown }
  if (v.type !== SCENE_SCROLL_MESSAGE || typeof v.p !== 'number' || !Number.isFinite(v.p))
    return null
  return Math.min(1, Math.max(0, v.p))
}
