/**
 * 애니메이션 (T-409, 스튜디오 기획 16.2 애니메이션 설정 창) — `sections.style.anim`
 *
 * `anim` = {칸 경로 또는 "*"(블록 전체): 나타날 때(enter) | 스크롤에 맞춰(scroll)}.
 * 서버 `ElementAnim` 과 같은 값 · 범위. 홈페이지는
 * - CSS 로 칸마다 표시(`--cms-anim`)와 움직임을 단다 — `html.cms-anim-on` 일 때만 (`ANIM_BOOT_JS` 가 그리기 전에 켬)
 * - `FieldAnim` 이 화면에 들어올 때 `cms-in` 을 달고, 스크롤 효과는 `--cms-sx` 같은 값을 매 화면 그린다
 * 움직임 줄이기 · 스튜디오 캔버스 · 편집 모드 · 화면 그리기가 꺼진 방문자(검색 로봇)는 처음부터 다 보인다.
 * 움직임은 transform · filter 로만 — 옮긴 거리(translate) · 요소 투명도(opacity)와 겹치지 않는다.
 */

export const ANIM_ALL = '*'
export const ANIM_FX = [
  'fade',
  'up',
  'down',
  'left',
  'right',
  'zoom',
  'blur',
  'flip',
  'type',
  'pop',
] as const
export const ANIM_SFX = ['parallax', 'fadein', 'grow', 'slide', 'rotate', 'stick'] as const
export const ANIM_TRIGGERS = ['view', 'load', 'hover'] as const
export const ANIM_EASES = ['out', 'inout', 'linear', 'bounce'] as const
export const ANIM_DISTS = ['short', 'mid', 'long'] as const
export const ANIM_DIRS = ['up', 'down', 'left', 'right'] as const
export const ANIM_TIME_MAX = 2000

export type AnimFx = (typeof ANIM_FX)[number]
export type AnimSfx = (typeof ANIM_SFX)[number]
export type AnimTrigger = (typeof ANIM_TRIGGERS)[number]
export type AnimEase = (typeof ANIM_EASES)[number]
export type AnimDist = (typeof ANIM_DISTS)[number]
export type AnimDir = (typeof ANIM_DIRS)[number]

export interface EnterAnim {
  kind: 'enter'
  fx: AnimFx
  trigger: AnimTrigger
  dur: number
  delay: number
  ease: AnimEase
  dist: AnimDist
  repeat: 'once' | 'every'
}

export interface ScrollAnim {
  kind: 'scroll'
  sfx: AnimSfx
  amt: number
  sdir: AnimDir
  smooth: boolean
}

export type ElementAnim = EnterAnim | ScrollAnim

/** 움직임 곡선 — 이름만 저장한다 (CSS 값을 그대로 받지 않는다) */
export const ANIM_EASE_CSS: Record<AnimEase, string> = {
  out: 'ease-out',
  inout: 'ease-in-out',
  linear: 'linear',
  bounce: 'cubic-bezier(.34,1.56,.64,1)',
}
export const ANIM_DIST_SCALE: Record<AnimDist, number> = { short: 0.5, mid: 1, long: 1.8 }
/** 휴대폰에서는 스크롤 효과 세기를 절반으로 (기획 16.2) */
export const MOBILE_SCROLL_RATIO = 0.5

const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/
const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/
const ANIM_MAX = 60

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback
const intIn = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback

/** 저장 값 하나 → 애니메이션 (모르는 효과면 null) */
export function readAnim(raw: unknown): ElementAnim | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>
  if (a.kind === 'enter') {
    if (!(ANIM_FX as readonly unknown[]).includes(a.fx)) return null
    return {
      kind: 'enter',
      fx: a.fx as AnimFx,
      trigger: oneOf(a.trigger, ANIM_TRIGGERS, 'view'),
      dur: intIn(a.dur, 200, ANIM_TIME_MAX, 700),
      delay: intIn(a.delay, 0, ANIM_TIME_MAX, 0),
      ease: oneOf(a.ease, ANIM_EASES, 'out'),
      dist: oneOf(a.dist, ANIM_DISTS, 'mid'),
      repeat: a.repeat === 'every' ? 'every' : 'once',
    }
  }
  if (a.kind === 'scroll') {
    if (!(ANIM_SFX as readonly unknown[]).includes(a.sfx)) return null
    return {
      kind: 'scroll',
      sfx: a.sfx as AnimSfx,
      amt: intIn(a.amt, 10, 100, 40),
      sdir: oneOf(a.sdir, ANIM_DIRS, 'up'),
      smooth: a.smooth !== false,
    }
  }
  return null
}

/** `style.anim` → 칸 경로(또는 "*")마다 애니메이션 — 이상한 칸은 뺀다 */
export function readAnims(raw: unknown): Record<string, ElementAnim> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, ElementAnim> = {}
  for (const [path, value] of Object.entries(raw as Record<string, unknown>).slice(
    0,
    ANIM_MAX + 1
  )) {
    if (path !== ANIM_ALL && !FIELD_PATH.test(path)) continue
    const anim = readAnim(value)
    if (anim) out[path] = anim
  }
  return out
}

/** 홈페이지가 칸에서 읽는 표시 — CSS 값 `--cms-anim:"enter up view 700 0 out mid once"` */
export function animMark(a: ElementAnim): string {
  return a.kind === 'enter'
    ? ['enter', a.fx, a.trigger, a.dur, a.delay, a.ease, a.dist, a.repeat].join(' ')
    : ['scroll', a.sfx, a.amt, a.sdir, a.smooth ? 1 : 0].join(' ')
}

export function parseAnimMark(raw: string | null | undefined): ElementAnim | null {
  const parts = (raw ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .split(' ')
  if (parts[0] === 'enter' && parts.length === 8) {
    const [, fx, trigger, dur, delay, ease, dist, repeat] = parts
    return readAnim({
      kind: 'enter',
      fx,
      trigger,
      dur: Number(dur),
      delay: Number(delay),
      ease,
      dist,
      repeat,
    })
  }
  if (parts[0] === 'scroll' && parts.length === 5) {
    const [, sfx, amt, sdir, smooth] = parts
    return readAnim({ kind: 'scroll', sfx, amt: Number(amt), sdir, smooth: smooth === '1' })
  }
  return null
}

const ON = 'html.cms-anim-on'
const MOTION = '@media (prefers-reduced-motion:no-preference)'

/** 효과 이름 → 전체 스타일시트(globals.css)의 움직임 이름 */
export const fxKeyframes = (fx: AnimFx): string => `cms-fx-${fx}`

function enterCss(sel: string, a: EnterAnim): string {
  // backwards — 기다리는 동안 첫 장면, 끝나면 효과를 놓아 마우스 올렸을 때 모양(T-410)이 부드럽게 바뀐다
  const run = `${fxKeyframes(a.fx)} ${a.dur}ms ${ANIM_EASE_CSS[a.ease]} ${a.delay}ms backwards`
  const dist = `--cms-d:${ANIM_DIST_SCALE[a.dist]}`
  if (a.trigger === 'hover') {
    // 마우스를 올릴 때마다 — 평소에는 그대로 보인다
    return `${MOTION}{${ON} ${sel}{${dist}}${ON} ${sel}:hover{animation:${run} !important}}`
  }
  // 화면에 들어오기 전(또는 페이지 열리기 전)에는 첫 장면에 멈춰 있다가 cms-in 이 붙으면 움직인다.
  // 템플릿이 정한 움직임보다 고객이 고른 효과를 쓴다 (2026-12-31 사용자 결정)
  return (
    `${MOTION}{${ON} ${sel}{${dist};animation:${run} !important;animation-play-state:paused !important}` +
    `${ON} ${sel}.cms-in{animation-play-state:running !important}` +
    `${ON} ${sel}.cms-reset{animation:none !important}}`
  )
}

/** 선택자 하나에 나타나기 효과 (카드 묶음 T-411 — 카드마다 늦게 시작) */
export function enterRuleCss(sel: string, a: EnterAnim, delay = a.delay): string {
  return `${sel}{--cms-anim:"${animMark(a)}"}` + enterCss(sel, { ...a, delay })
}

function scrollCss(sel: string, a: ScrollAnim): string {
  // 값(--cms-sx …)은 FieldAnim 이 스크롤할 때마다 칸에 단다
  const own =
    a.sfx === 'fadein'
      ? 'filter:opacity(var(--cms-so,1)) !important'
      : 'transform:translate(var(--cms-sx,0px),var(--cms-sy,0px)) scale(var(--cms-ss,1)) rotate(var(--cms-sr,0deg)) !important;will-change:transform'
  return `${MOTION}{${ON} ${sel}{${own}}}`
}

/**
 * 블록 하나의 애니메이션 스타일시트. root 는 블록 맨 바깥 선택자("*" 에 쓴다 — widgetStyle 과 같다)
 */
export function animCss(sectionId: string, anim: unknown, root: string): string {
  if (!SECTION_ID.test(sectionId)) return ''
  const parts: string[] = []
  for (const [path, a] of Object.entries(readAnims(anim))) {
    const sel = path === ANIM_ALL ? root : `[data-section-id="${sectionId}"][data-field="${path}"]`
    parts.push(`${sel}{--cms-anim:"${animMark(a)}"}`)
    parts.push(a.kind === 'enter' ? enterCss(sel, a) : scrollCss(sel, a))
  }
  return parts.join('')
}

/**
 * 그리기 전에 켠다 — 머리 바로 다음 작은 스크립트. 화면 그리기가 꺼진 방문자 · 움직임 줄이기는 켜지 않아
 * 처음부터 다 보인다. 4초 안에 FieldAnim 이 준비 표시(cms-anim-ready)를 못 달면(스크립트 오류) 끈다
 */
export const ANIM_BOOT_JS =
  "(function(){var h=document.documentElement;if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;h.classList.add('cms-anim-on');setTimeout(function(){if(!h.classList.contains('cms-anim-ready'))h.classList.remove('cms-anim-on')},4000)})()"

/** 스크롤 효과 한 장면 — p: 칸이 화면 아래에서 들어와(0) 위로 나갈 때(1)까지, k: 세기(0.1~1) */
export interface ScrollFrame {
  x: number
  y: number
  s: number
  r: number
  o: number
}

export function scrollFrame(a: ScrollAnim, p: number, k: number, travel: number): ScrollFrame {
  const t = Math.min(1, Math.max(0, p))
  const dx = a.sdir === 'left' ? -1 : a.sdir === 'right' ? 1 : 0
  const dy = a.sdir === 'up' ? -1 : a.sdir === 'down' ? 1 : 0
  const f: ScrollFrame = { x: 0, y: 0, s: 1, r: 0, o: 1 }
  const centered = (t - 0.5) * 2 // -1 ~ 1
  const enter = Math.min(1, t * 2) // 들어와 가운데까지 0 → 1
  if (a.sfx === 'parallax') {
    // 고른 방향으로 천천히 — 가운데에서 원래 자리
    f.x = dx * centered * 120 * k
    f.y = dy * centered * 120 * k
  } else if (a.sfx === 'fadein') {
    f.o = 1 - 0.9 * k * (1 - enter)
  } else if (a.sfx === 'grow') {
    f.s = 1 - 0.35 * k * (1 - enter)
  } else if (a.sfx === 'slide') {
    // 옆으로 — 위 · 아래 방향이면 오른쪽으로 흘러간다
    f.x = (dx || 1) * centered * 80 * k
  } else if (a.sfx === 'rotate') {
    f.r = (dx < 0 || dy > 0 ? -1 : 1) * centered * 12 * k
  } else if (a.sfx === 'stick') {
    // 가운데쯤에서 잠깐 화면에 붙어 있다가(0.4~0.6) 따라 올라간다(0.6~0.8)
    const hold = Math.min(t, 0.6) - 0.4
    const back = Math.min(1, Math.max(0, (t - 0.6) / 0.2))
    f.y = t < 0.4 ? 0 : (hold - 0.2 * back) * travel * k
  }
  // -0 은 0 으로 (CSS 값 · 비교가 깔끔하게)
  return { x: f.x || 0, y: f.y || 0, s: f.s, r: f.r || 0, o: f.o }
}

/** 칸이 화면을 지나가는 정도 — 들어올 때 0, 나갈 때 1 (top · height 는 움직임을 뺀 원래 자리) */
export const scrollProgress = (top: number, height: number, viewport: number): number =>
  (viewport - top) / Math.max(1, viewport + height)

/**
 * 이 요소에 직접 단 표시 — CSS 변수는 안쪽 요소로 물려 내려가서(블록 전체 "*" 면 안의 글 · 사진 모두),
 * 부모와 같은 값이면 물려받은 것으로 본다. 물려받지 않게 등록(globals.css @property)한 브라우저에서는
 * 값이 부모에서 내려오지 않으니 그대로 쓴다
 */
export function ownAnimMark(el: Element): string {
  return ownMark(el, '--cms-anim')
}

/** 표시 CSS 변수를 직접 단 값만 (애니메이션 · 마우스 올렸을 때 T-410 이 같이 쓴다) */
export function ownMark(el: Element, prop: string): string {
  const view = el.ownerDocument.defaultView
  if (!view) return ''
  const own = view.getComputedStyle(el).getPropertyValue(prop).trim()
  if (!own) return ''
  const parent = el.parentElement
  if (
    parent &&
    !inheritsOff(view) &&
    view.getComputedStyle(parent).getPropertyValue(prop).trim() === own
  )
    return ''
  return own
}

/** @property 를 아는 브라우저 — globals.css 등록으로 값이 물려 내려가지 않는다 */
const inheritsOff = (view: Window): boolean => {
  const css = (view as Window & { CSS?: { registerProperty?: unknown } }).CSS
  return typeof css?.registerProperty === 'function'
}

export interface LayoutRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * 애니메이션을 뺀 자리 — 나타나기 전(멈춘 첫 장면) · 스크롤 효과 중에도 원래 자리를 잰다.
 * 자동 간격 묶음 · 휴대폰 맞춤(MoveFit)이 움직이는 중에 재도 어긋나지 않게. 효과가 없는 칸은 그대로.
 * 크기는 움직임과 상관없는 offset 크기, 가운데는 transform 의 이동만큼 되돌린다 (돌리기 · 기울기는 무시)
 */
export function layoutRect(el: Element): LayoutRect {
  const r = el.getBoundingClientRect()
  const plain = { left: r.left, top: r.top, width: r.width, height: r.height }
  const view = el.ownerDocument.defaultView
  if (!view || !(el instanceof view.HTMLElement)) return plain
  const cs = view.getComputedStyle(el)
  if (!ownAnimMark(el) || !cs.transform || cs.transform === 'none') return plain
  let tx = 0
  let ty = 0
  try {
    const m = new view.DOMMatrixReadOnly(cs.transform)
    tx = m.m41
    ty = m.m42
  } catch {
    return plain
  }
  const width = el.offsetWidth || r.width
  const height = el.offsetHeight || r.height
  const cx = r.left + r.width / 2 - tx
  const cy = r.top + r.height / 2 - ty
  return { left: cx - width / 2, top: cy - height / 2, width, height }
}
