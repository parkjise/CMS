/**
 * 템플릿 안 글 · 버튼 옮기기 (T-384a, 스튜디오 기획 2장 2번).
 *
 * `sections.style.move[칸 경로] = { pc: { x, y }, mobile: { x, y } }` — 원래 자리에서 옮긴 px.
 * 서버 `schemas/section_style.py` · 관리자 `lib/fieldMove.ts` 와 같은 모양.
 * - 홈페이지는 CSS `translate` 로 그린다 — 다른 글을 밀지 않고, 템플릿 마크업을 고치지 않는다
 * - 휴대폰을 따로 안 정하면 PC 거리를 화면 폭 비율(화면 폭 / 1440)로 줄여서 따라간다
 * - 옮긴 글이 있는 섹션은 가로로 넘친 부분을 자른다 (휴대폰 가로 스크롤 막기)
 * - 휴대폰은 그린 뒤 화면 밖으로 나간 글을 안으로 당기고, PC 를 따라 자동으로 줄어든 글이 다른 글과
 *   겹치면 원래 자리 쪽으로 되돌려 빈자리를 찾는다 (`MoveFit`, 2026-12-26 사용자 결정). 저장 값은 그대로,
 *   보정은 `--move-fit-x` · `--move-fit-y` 로만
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

const FIT_X = 'var(--move-fit-x, 0px)'
const FIT_Y = 'var(--move-fit-y, 0px)'

/** 자동 간격 묶음 보정 (T-408b) — 홈페이지가 재서 머리 스타일시트로 준다 (`GroupFit`) */
const GROUP_X = 'var(--group-x, 0px)'
const GROUP_Y = 'var(--group-y, 0px)'
/** 휴대폰 거리 — 따로 정한 값, 없으면 PC 거리를 화면 폭 비율로 (CSS 식). 화면에 맞춘 보정을 더한다 */
const mobileRule = (entry: FieldMove, grouped = false): string | null => {
  const gx = grouped ? ` + ${GROUP_X}` : ''
  const gy = grouped ? ` + ${GROUP_Y}` : ''
  if (entry.mobile)
    return `translate:calc(${entry.mobile.x}px + ${FIT_X}${gx}) calc(${entry.mobile.y}px + ${FIT_Y}${gy}) !important`
  if (!entry.pc) return null
  const scaled = (v: number, fit: string) => `calc(100vw * ${v} / ${MOVE_BASE_WIDTH} + ${fit}${fit === FIT_X ? gx : gy})`
  // PC 를 따라 자동으로 줄어든 글 — 겹치면 피해도 된다는 표시
  return `translate:${scaled(entry.pc.x, FIT_X)} ${scaled(entry.pc.y, FIT_Y)} !important;--move-auto:1`
}

/**
 * 옮긴 거리 스타일시트. root 는 섹션 맨 바깥 선택자 — 가로로 넘친 부분을 자른다.
 * 템플릿 SCSS 보다 앞서게 !important (스튜디오가 끄는 동안은 요소에 직접 !important 로 덮는다)
 */
export function moveCss(sectionId: string, move: unknown, root: string, mobileMedia: string, groups?: unknown): string {
  if (!SECTION_ID.test(sectionId)) return ''
  const moves = readMoves(move)
  // 자동 간격 묶음 (T-408b) — 칸마다 묶음 표시(--cms-group)와 보정 자리(--group-x · y)를 단다
  const marks = groupMarks(readGroups(groups))
  const pcRules: string[] = []
  const mobileRules: string[] = []
  for (const path of new Set([...Object.keys(moves), ...marks.keys()])) {
    const entry = moves[path] ?? {}
    const mark = marks.get(path)
    const sel = `[data-section-id="${sectionId}"][data-field="${path}"]`
    if (mark) {
      const x = entry.pc?.x ?? 0
      const y = entry.pc?.y ?? 0
      pcRules.push(`${sel}{--cms-group:"${mark}";translate:calc(${x}px + ${GROUP_X}) calc(${y}px + ${GROUP_Y}) !important}`)
    } else if (entry.pc) pcRules.push(`${sel}{translate:${entry.pc.x}px ${entry.pc.y}px !important}`)
    const small = mobileRule(entry, Boolean(mark))
    if (small) mobileRules.push(`${sel}{${small}}`)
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

/** 이 간격(원래 거리의 10%)씩 원래 자리 쪽으로 되돌려 보며 빈자리를 찾는다 */
const BACK_STEPS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0]

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

/**
 * 휴대폰 화면 맞춤 (2026-12-26 사용자 결정) — 보정 거리를 돌려준다.
 * - 화면 밖으로 나가면 나간 만큼 안으로 (글이 화면보다 넓으면 왼쪽에 맞춘다)
 * - auto(PC 를 따라 자동으로 줄어든 글)면 다른 글과 안 겹치는 자리까지 원래 자리 쪽으로 되돌린다.
 *   원래 자리는 템플릿이 정한 자리라 겹치지 않는다. 휴대폰에서 직접 옮긴 글은 고객이 본 자리라 그대로
 * offset = 지금 옮겨진 거리, base = 원래 자리 상자, width = 화면 폭
 */
export function fitOffset(
  offset: MoveOffset,
  base: Rect,
  width: number,
  others: Rect[],
  auto: boolean,
): MoveOffset {
  const steps = auto ? BACK_STEPS : [1]
  let chosen: MoveOffset = offset
  for (const t of steps) {
    let x = offset.x * t
    const y = offset.y * t
    const left = base.left + x
    if (base.width >= width) x -= left
    else if (left < 0) x -= left
    else if (left + base.width > width) x -= left + base.width - width
    chosen = { x, y }
    const box = { ...base, left: base.left + x, top: base.top + y }
    if (!auto || !others.some((o) => overlaps(box, o))) break
  }
  return { x: Math.round(chosen.x - offset.x), y: Math.round(chosen.y - offset.y) }
}

/** 계산된 translate 글 → 거리 ('none' · 빈 값은 0) */
export function parseTranslate(raw: string | null | undefined): MoveOffset {
  if (!raw || raw === 'none') return { x: 0, y: 0 }
  const [x = '0', y = '0'] = raw.trim().split(/\s+/)
  const px = (v: string) => (Number.isFinite(parseFloat(v)) ? Math.round(parseFloat(v)) : 0)
  return { x: px(x), y: px(y) }
}

/** 여러 칸 줄 맞추기 · 같은 간격 (T-408a) — 왼 · 가운데 · 오른 · 위 · 가운데 · 아래, 세로로 · 가로로 같은 간격 */
export type ArrangeAction = 'l' | 'c' | 'r' | 't' | 'm' | 'b' | 'v' | 'h'
export const ARRANGE_ACTIONS: ReadonlySet<string> = new Set(['l', 'c', 'r', 't', 'm', 'b', 'v', 'h'])
/** 같은 간격 최대(px) — 관리자 입력칸과 같다 */
export const ARRANGE_GAP_MAX = 400

export interface ArrangeItem {
  field: string
  /** 지금 상자 (옮긴 거리 포함) */
  rect: Rect
  /** 지금 옮긴 거리 */
  offset: MoveOffset
}

/**
 * 여러 칸을 맞춘 뒤의 옮긴 거리 — 상자를 바꾼 만큼 지금 거리에 더한다.
 * 줄 맞추기는 고른 칸 전체 틀의 그 줄로, 같은 간격은 위(왼쪽)에 있는 칸부터 차례로 —
 * 맨 앞 칸은 그 자리에 두고 다음 칸을 앞 칸 끝 + 간격에 놓는다
 */
export function arrangeMoves(items: ArrangeItem[], action: ArrangeAction, gap = 24): { field: string; x: number; y: number }[] {
  if (items.length < 2) return []
  const L = Math.min(...items.map((i) => i.rect.left))
  const R = Math.max(...items.map((i) => i.rect.left + i.rect.width))
  const T = Math.min(...items.map((i) => i.rect.top))
  const B = Math.max(...items.map((i) => i.rect.top + i.rect.height))
  const limit = (v: number) => Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, Math.round(v)))
  const shift = (i: ArrangeItem, dx: number, dy: number) => ({ field: i.field, x: limit(i.offset.x + dx), y: limit(i.offset.y + dy) })
  if (action === 'v' || action === 'h') {
    const vertical = action === 'v'
    const space = Math.max(0, Math.min(ARRANGE_GAP_MAX, Math.round(gap)))
    const sorted = [...items].sort((a, b) => (vertical ? a.rect.top - b.rect.top : a.rect.left - b.rect.left))
    let cur = vertical ? sorted[0].rect.top : sorted[0].rect.left
    return sorted.map((i) => {
      const at = vertical ? i.rect.top : i.rect.left
      const out = vertical ? shift(i, 0, cur - at) : shift(i, cur - at, 0)
      cur += (vertical ? i.rect.height : i.rect.width) + space
      return out
    })
  }
  return items.map((i) => {
    const { left, top, width, height } = i.rect
    if (action === 'l') return shift(i, L - left, 0)
    if (action === 'r') return shift(i, R - (left + width), 0)
    if (action === 'c') return shift(i, (L + R) / 2 - (left + width / 2), 0)
    if (action === 't') return shift(i, 0, T - top)
    if (action === 'b') return shift(i, 0, B - (top + height))
    return shift(i, 0, (T + B) / 2 - (top + height / 2))
  })
}

/**
 * 자동 간격 묶음 (T-408b, 스튜디오 기획 16.3) — `style.groups = [{ id, dir, gap, fields }]`.
 * 서버 `schemas/section_style.py` FieldGroup · 관리자 `lib/fieldGroup.ts` 와 같은 모양.
 * 그린 뒤 `GroupFit` 이 재서 fields 순서대로 앞 칸 끝 + gap 에 다음 칸을 놓는다 — 숨긴 칸은 건너뛰고,
 * 글이 길어져도 다음 칸이 따라 내려간다. 저장 값은 그대로, 보정은 `--group-x` · `--group-y` 로만
 */
export interface FieldGroup {
  id: string
  dir: 'v' | 'h'
  gap: number
  fields: string[]
}
const GROUP_ID = /^[a-z0-9]{1,24}$/
export const GROUP_GAP_MAX = 400

/** 저장된 묶음을 검사해 쓸 수 있는 것만 — 칸 이름이 CSS 선택자 · 표시 글에 그대로 들어간다 */
export function readGroups(raw: unknown): FieldGroup[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: FieldGroup[] = []
  for (const g of raw.slice(0, 20)) {
    if (!g || typeof g !== 'object') continue
    const { id, dir, gap, fields } = g as Record<string, unknown>
    if (typeof id !== 'string' || !GROUP_ID.test(id) || (dir !== 'v' && dir !== 'h')) continue
    if (typeof gap !== 'number' || !Number.isInteger(gap) || gap < 0 || gap > GROUP_GAP_MAX || !Array.isArray(fields)) continue
    const ok = fields.filter((f): f is string => typeof f === 'string' && FIELD_PATH.test(f) && !seen.has(f)).slice(0, 20)
    if (ok.length < 2) continue
    ok.forEach((f) => seen.add(f))
    out.push({ id, dir, gap, fields: ok })
  }
  return out
}

/** 칸 → 묶음 표시 "id:차례:방향:간격" */
function groupMarks(groups: FieldGroup[]): Map<string, string> {
  const marks = new Map<string, string>()
  for (const g of groups) g.fields.forEach((f, i) => marks.set(f, `${g.id}:${i}:${g.dir}:${g.gap}`))
  return marks
}

/** 표시 글 → 묶음 자리 — 모양이 틀리면 null */
export function parseGroupMark(raw: string): { id: string; index: number; dir: 'v' | 'h'; gap: number } | null {
  const m = /^"?([a-z0-9]{1,24}):(\d{1,2}):([vh]):(\d{1,3})"?$/.exec(raw.trim())
  if (!m) return null
  const gap = Number(m[4])
  return gap > GROUP_GAP_MAX ? null : { id: m[1], index: Number(m[2]), dir: m[3] as 'v' | 'h', gap }
}

/**
 * 묶음 보정 계산 — 칸마다 지금 상자(보정 뺀 자리). 맨 앞 보이는 칸은 제자리, 다음 칸은 앞 칸 끝 + gap
 * 이 되도록 옮길 거리. 크기가 0 인 칸(숨김)은 건너뛴다
 */
export function groupFits(
  members: { index: number; rect: Rect }[],
  dir: 'v' | 'h',
  gap: number,
): { index: number; x: number; y: number }[] {
  const shown = members.filter((m) => m.rect.width > 0 && m.rect.height > 0).sort((a, b) => a.index - b.index)
  const out: { index: number; x: number; y: number }[] = []
  let end: number | null = null
  for (const m of shown) {
    const start = dir === 'v' ? m.rect.top : m.rect.left
    const size = dir === 'v' ? m.rect.height : m.rect.width
    const shift: number = end === null ? 0 : Math.round(end + gap - start)
    out.push({ index: m.index, x: dir === 'h' ? shift : 0, y: dir === 'v' ? shift : 0 })
    end = start + shift + size
  }
  return out
}

/** 그 칸이 든 자동 간격 묶음의 칸들 (T-408b) — 묶인 칸을 끌면 묶음 전체가 같이 */
export function groupFieldsOf(doc: Document, el: HTMLElement, sectionId: string): string[] {
  const mark = parseGroupMark(getComputedStyle(el).getPropertyValue('--cms-group'))
  if (!mark) return []
  return Array.from(doc.querySelectorAll<HTMLElement>(`[data-section-id="${sectionId.replace(/["\\]/g, '')}"][data-field]`))
    .filter((o) => parseGroupMark(getComputedStyle(o).getPropertyValue('--cms-group'))?.id === mark.id)
    .map((o) => o.getAttribute('data-field') ?? '')
    .filter((f, i, all) => f && all.indexOf(f) === i)
}
