/**
 * 템플릿 안 글 · 버튼 옮기기 (T-384a, 스튜디오 기획 2장 2번).
 *
 * `sections.style.move[칸 경로] = { pc: { x, y }, mobile: { x, y } }` — 원래 자리에서 옮긴 px.
 * 서버 `schemas/section_style.py` · 관리자 `lib/fieldMove.ts` 와 같은 모양.
 * - 홈페이지는 CSS `translate` 로 그린다 — 다른 글을 밀지 않고, 템플릿 마크업을 고치지 않는다
 * - 휴대폰을 따로 안 정하면 PC 거리를 화면 폭 비율(화면 폭 / 1440)로 줄여서 따라간다
 * - 옮긴 글이 있는 섹션은 가로로 넘친 부분을 자른다 (휴대폰 가로 스크롤 막기)
 */

export interface MoveOffset {
  x: number
  y: number
}
export interface FieldMove {
  pc?: MoveOffset
  mobile?: MoveOffset
}

/** 옮길 수 있는 최대 거리(px) — 서버 MOVE_LIMIT 와 같다 */
export const MOVE_LIMIT = 1440
/** 휴대폰이 PC 거리를 줄이는 기준 폭 — PC 캔버스 폭 */
export const MOVE_BASE_WIDTH = 1440
/** 섹션 가운데 · 다른 글 줄에 이만큼 가까우면 붙는다 */
export const SNAP_PX = 6

const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/
const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/

const offsetOf = (raw: unknown): MoveOffset | null => {
  if (!raw || typeof raw !== 'object') return null
  const { x = 0, y = 0 } = raw as Record<string, unknown>
  const ok = (v: unknown): v is number =>
    typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= MOVE_LIMIT
  return ok(x) && ok(y) ? { x, y } : null
}

/** 저장된 move 를 검사해 쓸 수 있는 것만 — CSS 선택자에 그대로 들어간다 */
export function readMoves(move: unknown): Record<string, FieldMove> {
  if (!move || typeof move !== 'object') return {}
  const out: Record<string, FieldMove> = {}
  for (const [path, raw] of Object.entries(move as Record<string, unknown>)) {
    if (!FIELD_PATH.test(path) || !raw || typeof raw !== 'object') continue
    const pc = offsetOf((raw as FieldMove).pc)
    const mobile = offsetOf((raw as FieldMove).mobile)
    if (pc || mobile) out[path] = { ...(pc ? { pc } : {}), ...(mobile ? { mobile } : {}) }
  }
  return out
}

/** 휴대폰 거리 — 따로 정한 값, 없으면 PC 거리를 화면 폭 비율로 (CSS 식) */
const mobileTranslate = (entry: FieldMove): string | null => {
  if (entry.mobile) return `${entry.mobile.x}px ${entry.mobile.y}px`
  if (!entry.pc) return null
  const scaled = (v: number) => (v === 0 ? '0px' : `calc(100vw * ${v} / ${MOVE_BASE_WIDTH})`)
  return `${scaled(entry.pc.x)} ${scaled(entry.pc.y)}`
}

/**
 * 옮긴 거리 스타일시트. root 는 섹션 맨 바깥 선택자 — 가로로 넘친 부분을 자른다.
 * 템플릿 SCSS 보다 앞서게 !important (스튜디오가 끄는 동안은 요소에 직접 !important 로 덮는다)
 */
export function moveCss(sectionId: string, move: unknown, root: string, mobileMedia: string): string {
  if (!SECTION_ID.test(sectionId)) return ''
  const moves = readMoves(move)
  const pcRules: string[] = []
  const mobileRules: string[] = []
  for (const [path, entry] of Object.entries(moves)) {
    const sel = `[data-section-id="${sectionId}"][data-field="${path}"]`
    if (entry.pc) pcRules.push(`${sel}{translate:${entry.pc.x}px ${entry.pc.y}px !important}`)
    const small = mobileTranslate(entry)
    if (small) mobileRules.push(`${sel}{translate:${small} !important}`)
  }
  if (!pcRules.length && !mobileRules.length) return ''
  const clip = `${root}{overflow-x:clip !important}`
  const mobile = mobileRules.length ? `@media ${mobileMedia}{${mobileRules.join('')}}` : ''
  return clip + pcRules.join('') + mobile
}

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

export interface Guide {
  axis: 'x' | 'y'
  /** 캔버스 좌표 — x 면 세로선의 가로 위치, y 면 가로선의 세로 위치 */
  pos: number
}

/**
 * 끄는 거리 → 섹션 안에 머무는 거리 + 붙는 선.
 * base = 옮기기 전(원래 자리) 상자, section = 섹션 상자, others = 같은 섹션 다른 글 상자
 */
export function placeMove(
  base: Rect,
  section: Rect,
  others: Rect[],
  dx: number,
  dy: number,
): { x: number; y: number; guides: Guide[] } {
  const clamp = (v: number, min: number, max: number) => (min > max ? 0 : Math.min(max, Math.max(min, v)))
  let x = clamp(dx, section.left - base.left, section.left + section.width - (base.left + base.width))
  let y = clamp(dy, section.top - base.top, section.top + section.height - (base.top + base.height))
  const guides: Guide[] = []

  // 가로: 섹션 가운데, 다른 글의 왼쪽 · 가운데 · 오른쪽 줄
  const xLines = [section.left + section.width / 2, ...others.flatMap((o) => [o.left, o.left + o.width / 2, o.left + o.width])]
  const yLines = [section.top + section.height / 2, ...others.flatMap((o) => [o.top, o.top + o.height / 2, o.top + o.height])]
  const snap = (start: number, size: number, offset: number, lines: number[]) => {
    let best: { offset: number; line: number; gap: number } | null = null
    for (const edge of [start + offset, start + offset + size / 2, start + offset + size]) {
      for (const line of lines) {
        const gap = Math.abs(edge - line)
        if (gap <= SNAP_PX && (!best || gap < best.gap)) best = { offset: offset + line - edge, line, gap }
      }
    }
    return best
  }
  const sx = snap(base.left, base.width, x, xLines)
  if (sx) {
    x = clamp(Math.round(sx.offset), section.left - base.left, section.left + section.width - (base.left + base.width))
    guides.push({ axis: 'x', pos: sx.line })
  }
  const sy = snap(base.top, base.height, y, yLines)
  if (sy) {
    y = clamp(Math.round(sy.offset), section.top - base.top, section.top + section.height - (base.top + base.height))
    guides.push({ axis: 'y', pos: sy.line })
  }
  return { x: Math.round(x), y: Math.round(y), guides }
}

/** 지금 화면이 휴대폰 폭인지 — 홈페이지 휴대폰 미디어 쿼리(767px)와 같다 */
export const isMobileWidth = (width: number): boolean => width <= 767
