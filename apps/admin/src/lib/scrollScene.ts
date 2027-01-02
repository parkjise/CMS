/**
 * 스크롤 장면 · 페이지 전체 움직임 (T-415, 스튜디오 기획 16.5) — 홈페이지 `apps/client/lib/scrollScene.ts` 와 같은 값.
 * 섹션 장면은 `style.scene`(블록 디자인과 같이 저장 · 발행), 페이지 전체는 `/pages/{id}/motion`(그 페이지 [발행] 때 공개).
 */
import type { SectionStyle } from '@/lib/styleSchema'

export const SCENE_KINDS = ['pin', 'horizontal', 'zoomout', 'bgchange', 'reveal', 'count'] as const
export type SceneKind = (typeof SCENE_KINDS)[number]
export const PINNED_SCENES: readonly SceneKind[] = ['pin', 'horizontal', 'zoomout']
export const SCENE_LEN = { min: 1, max: 5, default: 2 } as const
export const SCENE_TO_DEFAULT = '#0f172a'
export const MOTION_TRANS = ['none', 'fade', 'stack', 'scale'] as const
export type MotionTrans = (typeof MOTION_TRANS)[number]
export const SMOOTH_AMT = { min: 10, max: 100, default: 50 } as const
export const PROGRESS_COLOR_DEFAULT = '#2563eb'

export interface SectionScene {
  kind: SceneKind
  len: number
  to: string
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

/** 장면 이름 · 표시 · 설명 (목업) */
export const SCENE_LABEL: Record<SceneKind | 'none', string> = {
  none: '없음',
  pin: '화면에 고정하고 안의 것 차례로',
  horizontal: '가로로 흘러가기',
  zoomout: '커지며 다음 섹션으로',
  bgchange: '배경색 바뀌기',
  reveal: '글이 한 줄씩',
  count: '숫자가 올라가기',
}
export const SCENE_ICON: Record<SceneKind, string> = {
  pin: '📌',
  horizontal: '⇆',
  zoomout: '⤢',
  bgchange: '◐',
  reveal: '☰',
  count: '#',
}
export const SCENE_NOTE: Record<SceneKind | 'none', string> = {
  none: '스크롤해도 그냥 지나가요.',
  pin: '섹션이 화면에 멈춰 있는 동안 안의 글 · 카드가 하나씩 나타나요.',
  horizontal:
    '아래로 스크롤하면 카드 · 사진이 옆으로 흘러가요. 한 화면에 다 들어오면 서서히 나타나요.',
  zoomout: '섹션이 커지며 사라지고 다음 섹션이 나와요.',
  bgchange: '이 섹션에 들어오면 배경색이 부드럽게 바뀌어요.',
  reveal: '글이 아래에서 한 줄씩 올라와요.',
  count: '글 안의 숫자가 0 에서 그 숫자까지 올라가요.',
}
export const TRANS_LABEL: Record<MotionTrans, string> = {
  none: '그냥',
  fade: '서서히',
  stack: '겹쳐 올라오기',
  scale: '작아지며',
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const isKind = (v: unknown): v is SceneKind =>
  typeof v === 'string' && (SCENE_KINDS as readonly string[]).includes(v)
const intIn = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback
const hexOr = (v: unknown, fallback: string): string =>
  typeof v === 'string' && HEX.test(v) ? v : fallback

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

export const sceneOf = (style: SectionStyle): SectionScene | null => readScene(style.scene)

/** 서버 `SectionScene.stored` 와 같게 — 안 쓰는 값은 뺀다 */
export function storedScene(scene: SectionScene): NonNullable<SectionStyle['scene']> {
  const out: NonNullable<SectionStyle['scene']> = { kind: scene.kind }
  if (PINNED_SCENES.includes(scene.kind)) out.len = scene.len
  if (scene.kind === 'bgchange') out.to = scene.to
  if (scene.mobile) out.mobile = true
  return out
}

/** 장면을 바꾼 디자인 — null 이면 장면을 뺀다 */
export function setScene(style: SectionStyle, scene: SectionScene | null): SectionStyle {
  const { scene: _drop, ...rest } = style
  return scene ? { ...rest, scene: storedScene(scene) } : rest
}

/** 장면 종류를 고를 때 — 고르던 길이 · 색 · 휴대폰은 남긴다 */
export function pickScene(cur: SectionScene | null, kind: SceneKind | 'none'): SectionScene | null {
  if (kind === 'none') return null
  return {
    kind,
    len: cur?.len ?? SCENE_LEN.default,
    to: cur?.to ?? SCENE_TO_DEFAULT,
    mobile: cur?.mobile ?? false,
  }
}

export function readMotion(value: unknown): PageMotion {
  const v = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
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

/** 서버 `PageMotion.stored` 와 같게 — 꺼진 값 · 안 쓰는 값은 뺀다 */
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

export const sameMotion = (a: PageMotion, b: PageMotion): boolean =>
  JSON.stringify(storedMotion(a)) === JSON.stringify(storedMotion(b))

/** 편집기 미리 보기 — 홈페이지 미리보기 창에 보내는 스크롤 위치(0~1) */
export const SCENE_SCROLL_MESSAGE = 'cms-scene-scroll'
export const sceneScrollMessage = (p: number) => ({
  type: SCENE_SCROLL_MESSAGE,
  p: Math.min(1, Math.max(0, p)),
})
