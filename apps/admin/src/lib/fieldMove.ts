import type { DraftSection } from '@/hooks/usePageDraft'
import type { SectionStyle } from '@/lib/styleSchema'
import { isTextField } from '@/lib/textStyle'

/**
 * 템플릿 안 글 · 버튼 옮기기 (T-384a, 스튜디오 기획 2장 2번) — 서버 `schemas/section_style.py` ·
 * 홈페이지 `lib/fieldMove.ts` 와 같은 모양.
 * `style.move[칸 경로] = { pc: { x, y }, mobile: { x, y } }` — 원래 자리에서 옮긴 px.
 * 휴대폰을 따로 안 정하면 홈페이지가 PC 거리를 화면 폭 비율로 줄여서 따라간다.
 */
export interface MoveOffset {
  x: number
  y: number
}
export interface FieldMove {
  pc?: MoveOffset
  mobile?: MoveOffset
}
export type MoveDevice = 'pc' | 'mobile'

/** 서버 MOVE_LIMIT 와 같다 */
export const MOVE_LIMIT = 1440

/**
 * 끌어 옮기기 · 얹기를 켠 템플릿 — 올리바로 먼저 시험하고(T-384a · b) 다이나 · 루마로 넓혔다
 * (T-384c, 2026-12-26 사용자 결정). 새 코드형 템플릿은 화면 확인 뒤 여기에 넣는다
 */
const FREE_MOVE_TEMPLATES = new Set(['TPL_OLIVA', 'TPL_DYNA', 'TPL_LUMA'])
export const canFreeMove = (templateCode: string | null | undefined): boolean =>
  Boolean(templateCode && FREE_MOVE_TEMPLATES.has(templateCode))

/**
 * 옮길 수 있는 칸 — 글자 칸(버튼 글자 포함). 연결한 콘텐츠 · 게시판에서 오는 목록 칸은 옮기지 않는다
 * (데이터가 바뀌면 줄 수가 달라져서, 기획 2장 2번)
 */
export function isMovableField(section: DraftSection | undefined, field: string | null): field is string {
  if (!isTextField(section, field)) return false
  return !(section?.data_source && /\.\d+/.test(field))
}

export const moveOf = (style: SectionStyle | undefined, field: string): FieldMove => style?.move?.[field] ?? {}

const offsetOk = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= MOVE_LIMIT

/** 캔버스가 보낸 거리 — 모양이 틀리면 null */
export function parseMove(value: string | null | undefined): (MoveOffset & { device: MoveDevice }) | null {
  try {
    const raw = JSON.parse(value ?? '') as Record<string, unknown>
    if (!offsetOk(raw.x) || !offsetOk(raw.y)) return null
    return { x: raw.x, y: raw.y, device: raw.device === 'mobile' ? 'mobile' : 'pc' }
  } catch {
    return null
  }
}

/** 여러 칸 줄 맞추기 · 같은 간격 · 함께 끌기 이름 (T-408a) — 캔버스가 돌려준 action */
export type MovesAction = 'drag' | 'l' | 'c' | 'r' | 't' | 'm' | 'b' | 'v' | 'h'
const MOVES_ACTIONS = new Set(['drag', 'l', 'c', 'r', 't', 'm', 'b', 'v', 'h'])
const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/

/** 캔버스가 보낸 여러 칸 거리 (T-408a) — 모양이 틀린 칸은 빼고, 하나도 없으면 null */
export function parseMoves(
  value: string | null | undefined
): { device: MoveDevice; action: MovesAction; moves: (MoveOffset & { field: string })[] } | null {
  try {
    const raw = JSON.parse(value ?? '') as Record<string, unknown>
    if (typeof raw.action !== 'string' || !MOVES_ACTIONS.has(raw.action) || !Array.isArray(raw.moves)) return null
    const moves = raw.moves
      .slice(0, 50)
      .filter(
        (m): m is MoveOffset & { field: string } =>
          Boolean(m) &&
          typeof m.field === 'string' &&
          FIELD_PATH.test(m.field) &&
          offsetOk(m.x) &&
          offsetOk(m.y)
      )
      .map((m) => ({ field: m.field, x: m.x, y: m.y }))
    if (moves.length === 0) return null
    return { device: raw.device === 'mobile' ? 'mobile' : 'pc', action: raw.action as MovesAction, moves }
  } catch {
    return null
  }
}

/** 여러 칸 이름 — 되돌리기 기록 · 알림에 */
export const MOVES_LABEL: Record<MovesAction, string> = {
  drag: '옮김',
  l: '왼쪽 맞춤',
  c: '가운데 맞춤',
  r: '오른쪽 맞춤',
  t: '위 맞춤',
  m: '가운데 줄 맞춤',
  b: '아래 맞춤',
  v: '세로 같은 간격',
  h: '가로 같은 간격',
}

/**
 * 한 칸 한 기기 거리를 바꾼 새 디자인 — null 이면 그 기기 거리를 지운다
 * (PC 는 원래 자리, 휴대폰은 PC 거리를 줄여서 따라가기). 빈 칸 · 빈 move 는 뺀다
 */
export function setMove(
  style: SectionStyle | undefined,
  field: string,
  device: MoveDevice,
  offset: MoveOffset | null
): SectionStyle {
  const next: SectionStyle = { ...style }
  const move = { ...(next.move ?? {}) }
  const entry: FieldMove = { ...(move[field] ?? {}) }
  // PC 0 · 0 은 원래 자리 — 저장하지 않는다
  if (offset === null || (device === 'pc' && offset.x === 0 && offset.y === 0)) delete entry[device]
  else entry[device] = { x: offset.x, y: offset.y }
  if (entry.pc || entry.mobile) move[field] = entry
  else delete move[field]
  if (Object.keys(move).length) next.move = move
  else delete next.move
  return next
}

/** 그 칸을 모든 화면에서 원래 자리로 */
export function clearMove(style: SectionStyle | undefined, field: string): SectionStyle {
  return setMove(setMove(style, field, 'pc', null), field, 'mobile', null)
}
