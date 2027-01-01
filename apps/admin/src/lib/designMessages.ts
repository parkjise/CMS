/**
 * 디자인 편집기 캔버스 메시지 (T-269 · T-270) — 홈페이지 `apps/client/lib/designBridge.ts` 와 같은 모양.
 * `{ source: 'cms-design', type, sectionId, field, value, urlField, format }`
 */
export const DESIGN_SOURCE = 'cms-design'

export type DesignMessageType =
  | 'ready'
  | 'select'
  | 'expired'
  | 'edit'
  | 'image'
  | 'link'
  | 'mode'
  | 'key'
  | 'style'
  | 'insert'
  | 'locked'
  | 'flash'
  | 'palette'
  // 캔버스 → 관리자: 손잡이로 바꾼 칸 값 (field · value, T-378c) — 저장 뒤 캔버스를 다시 그린다
  | 'setting'
  // 캔버스 → 관리자: 떠 있는 요소 고르기 · 끌어 놓기 (field 가 요소 이름, value 가 놓은 상자 JSON, T-380c)
  | 'floating'
  // 관리자 → 캔버스: 스튜디오에서 고른 팝업 띄우기 (field 가 팝업 id, 없으면 닫기, T-381)
  | 'popup'
  // 글 · 버튼 옮기기 켜기 'on' · 'off' / 캔버스가 보낸 옮긴 거리 {x, y, device} (T-384a)
  | 'move'
  // 캔버스 → 관리자: 섹션 위에 얹은 요소 자리 (sectionId, value = {x, y, w?, h?, device} JSON, T-384b)
  | 'place'
  // 관리자 → 캔버스: AI 제안 글 미리 보기 (sectionId · field · value, T-393a)
  | 'text'
  // 관리자 → 캔버스: 확인 필요 블록 노란 테두리 (value = 섹션 id 목록 JSON, T-396b)
  | 'review'
  // 관리자 → 캔버스: 다시 불러오지 않고 저장된 값으로 바꾸기 (value 가 있으면 그 경로로 조용히 옮긴다 — 새 열쇠 · 모양 미리 보기)
  | 'refresh'
  // 관리자 → 캔버스: 지금 확대 비율 (value = 0.34 같은 수) — 선택 이름표 · 손잡이를 화면에서 같은 크기로
  | 'zoom'
  // 캔버스 → 관리자: 디자인 판 모드 자리 (value = BoardLayout JSON — 섹션 · 칸 · 헤더 · 푸터 · 떠 있는 요소, T-405a)
  | 'layout'
  // 관리자 → 캔버스: 판에서 슬라이드 장 바꾸기 (sectionId, value = 0부터 장 번호, T-405a)
  | 'slide'
  // 캔버스 → 관리자: 디자인 판 안에서 굴린 휠 (value = {dx, dy, x, y, zoom} JSON, T-405b) — 판 안은 스크롤이 없어 관리자가 판을 옮긴다
  | 'wheel'
  // 글 일부 링크 (T-417c) — 캔버스 → 관리자: 서식 글을 고치다 ⌘K (value = {text, href} JSON),
  // 관리자 → 캔버스: 고른 주소(value) · 빈 글자면 링크 빼기 · null 이면 그만두기
  | 'textlink'
  // 여러 개 고르기 (T-408a) — 캔버스 → 관리자: Shift 로 누른 칸 더하기 · 빼기 (sectionId · field),
  // 관리자 → 캔버스: 지금 고른 칸 목록 (sectionId, value = 칸 경로 목록 JSON, 2개 미만이면 하나 고르기)
  | 'multi'
  // 관리자 → 캔버스: 고른 여러 칸 줄 맞추기 · 같은 간격 (sectionId, value = {fields, action, gap} JSON, T-408a)
  | 'arrange'
  // 캔버스 → 관리자: 여러 칸을 한 번에 옮긴 거리 (sectionId, value = {device, action, moves: [{field, x, y}]} JSON, T-408a)
  | 'moves'
  // 관리자 → 캔버스: 판에서 마우스 올렸을 때 모습 보기 (T-410, sectionId · field, 둘 다 없으면 끄기)
  | 'hoverView'
  // 캔버스 → 관리자: 지금 글자 · 색 모양 (T-414b) · 관리자 → 캔버스: 저장한 스타일 바로 보이기
  | 'looks'
  | 'savedStyles'

export interface DesignMessage {
  source: typeof DESIGN_SOURCE
  type: DesignMessageType
  sectionId: string | null
  field: string | null
  value?: string | null
  urlField?: string | null
  format?: 'plain' | 'rich' | null
}

const TYPES: ReadonlySet<string> = new Set([
  'ready',
  'select',
  'expired',
  'edit',
  'image',
  'link',
  'mode',
  'key',
  'style',
  'insert',
  'locked',
  'flash',
  'palette',
  'setting',
  'floating',
  'popup',
  'move',
  'place',
  'text',
  'review',
  'refresh',
  'zoom',
  'layout',
  'slide',
  'wheel',
  'textlink',
  'multi',
  'arrange',
  'moves',
  'hoverView',
  'looks',
  'savedStyles',
])

export const MAX_EDIT_VALUE = 20000

/** 디자인 판 자리 메시지 최대 길이 (T-405a) — 칸 2천 개쯤 */
export const MAX_LAYOUT_VALUE = 400000

export const designMessage = (
  type: DesignMessageType,
  sectionId: string | null = null,
  field: string | null = null,
  extra: Pick<DesignMessage, 'value' | 'urlField' | 'format'> = {},
): DesignMessage => ({ source: DESIGN_SOURCE, type, sectionId, field, ...extra })

export function parseDesignMessage(data: unknown): DesignMessage | null {
  if (!data || typeof data !== 'object') return null
  const msg = data as Record<string, unknown>
  if (msg.source !== DESIGN_SOURCE || typeof msg.type !== 'string' || !TYPES.has(msg.type)) {
    return null
  }
  const text = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null)
  const extra: Pick<DesignMessage, 'value' | 'urlField' | 'format'> = {}
  // 판 자리(layout)는 칸이 많아 길다 — 그것만 더 받는다
  const limit = msg.type === 'layout' || msg.type === 'looks' ? MAX_LAYOUT_VALUE : MAX_EDIT_VALUE
  if (typeof msg.value === 'string' && msg.value.length <= limit) extra.value = msg.value
  if (text(msg.urlField)) extra.urlField = text(msg.urlField)
  if (msg.format === 'rich' || msg.format === 'plain') extra.format = msg.format
  return designMessage(msg.type as DesignMessageType, text(msg.sectionId), text(msg.field), extra)
}
