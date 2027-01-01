/**
 * 디자인 편집기 캔버스 연결 (T-269, 페이지 기획서 PM-03) — 관리자 편집기 iframe 안 미리보기와
 * 관리자 화면이 postMessage 로 선택을 맞춘다.
 *
 * 메시지는 `{ source: 'cms-design', type, sectionId, field, value, urlField, format }` 하나의 모양이다.
 * - 캔버스 → 관리자: ready(그릴 준비 끝) · select(클릭한 섹션 · 위젯) · expired(미리보기 시간 지남) ·
 *   edit(글자를 캔버스에서 고침 — value · format) · image(사진 바꾸기) · link(버튼 · 링크 고치기 — urlField) (T-270)
 * - 관리자 → 캔버스: select(트리에서 고른 섹션 · 위젯 — 테두리 · 스크롤) ·
 *   mode(value 'edit' 면 캔버스에서 고칠 수 있다 — 보기 전용 계정은 'view') (T-270)
 * - 관리자 → 캔버스: style(value = 섹션 디자인 JSON — 저장 전에 바로 보이게, T-272)
 * - 캔버스 → 관리자: key(value = 'undo' · 'redo' · 'up' · 'down' · 'delete' · 'escape' · 'bold' · 'italic' — 캔버스 안에서 누른 단축키, T-271 · T-378b)
 * - 캔버스 → 관리자: insert(블록 사이 ＋ — sectionId = 바로 위 섹션, 맨 위면 null) ·
 *   locked(value 'header' · 'footer' — 고칠 수 없는 고정 영역을 누름) (T-378a)
 * - 관리자 → 캔버스: flash(새로 넣은 섹션 — 보이게 내리고 잠깐 깜빡임) (T-378a)
 * - 캔버스 → 관리자: palette(value = 이 템플릿 색 JSON 배열 — 글자색 견본, T-378b)
 * - 관리자 → 캔버스: move(value 'on' · 'off' — 이 템플릿은 글 · 버튼을 끌어 옮긴다, T-384a)
 * - 캔버스 → 관리자: move(sectionId · field, value = {x, y, device} JSON — 옮긴 거리, T-384a)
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
  // 글 · 버튼 옮기기 켜기 / 옮긴 거리 (T-384a)
  | 'move'
  // 캔버스 → 관리자: 섹션 위에 얹은 요소 자리 (sectionId, value = {x, y, w?, h?, device} JSON, T-384b)
  | 'place'
  // 관리자 → 캔버스: AI 제안 글 미리 보기 (sectionId · field · value, T-393a) — 저장 전 글자만 바꿔 보인다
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
  // 캔버스 → 관리자: 지금 글자 · 색 모양 (value = BoardLooks JSON, T-414b) — 저장한 스타일을 처음 뽑는다
  | 'looks'
  // 관리자 → 캔버스: 저장한 스타일 바로 보이기 (value = SavedStyles JSON, T-414b) — 저장 전에도 판에 그 값으로
  | 'savedStyles'

export interface DesignMessage {
  source: typeof DESIGN_SOURCE
  type: DesignMessageType
  sectionId: string | null
  field: string | null
  /** edit 의 새 값 · mode 의 'edit' | 'view' */
  value?: string | null
  /** link — 버튼 주소 칸 (없으면 관리자가 같은 항목의 주소 칸을 찾는다) */
  urlField?: string | null
  /** edit — 서식 글이면 'rich'(HTML) */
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

/** 고친 글자 최대 길이 — 서버 목록 칸 한도(20000)와 같게, 넘으면 받지 않는다 */
export const MAX_EDIT_VALUE = 20000

/** 디자인 판 자리 메시지 최대 길이 (T-405a) — 칸 2천 개쯤 */
export const MAX_LAYOUT_VALUE = 400000

export const designMessage = (
  type: DesignMessageType,
  sectionId: string | null = null,
  field: string | null = null,
  extra: Pick<DesignMessage, 'value' | 'urlField' | 'format'> = {},
): DesignMessage => ({ source: DESIGN_SOURCE, type, sectionId, field, ...extra })

/** 받은 데이터가 편집기 메시지인지 — 다른 스크립트(확장 프로그램 등)의 메시지는 무시한다 */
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

/** 주소의 origin — 잘못된 주소면 null (메시지를 아무 곳에나 보내지 않는다) */
export function originOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

export interface DesignTarget {
  sectionId: string
  field: string | null
}

/**
 * 누른 요소가 속한 섹션 · 위젯.
 * 위젯 = 글자 · 사진 칸(`data-field` + `data-section-id`), 섹션 = 테마형 감싸개(`data-section-wrapper`)
 * 또는 코드형 섹션 요소(`data-section-id`). 어느 섹션에도 없으면(머리글 · 바닥글) null.
 */
export function resolveTarget(el: Element | null): DesignTarget | null {
  const widget = el?.closest('[data-field][data-section-id]')
  if (widget) {
    return {
      sectionId: widget.getAttribute('data-section-id') ?? '',
      field: widget.getAttribute('data-field'),
    }
  }
  const wrapper = el?.closest('[data-section-wrapper]')
  if (wrapper) return { sectionId: wrapper.getAttribute('data-section-wrapper') ?? '', field: null }
  // 코드형 섹션 맨 바깥 (T-274)
  const root = el?.closest('[data-section-root]')
  if (root) return { sectionId: root.getAttribute('data-section-root') ?? '', field: null }
  const coded = el?.closest('[data-section-id]')
  if (coded) return { sectionId: coded.getAttribute('data-section-id') ?? '', field: null }
  return null
}

// ── 카드 묶음 (T-411b, 스튜디오 기획 16.3) ─────────────────────────────────
// 목록(`data-style-grid`) 의 카드는 칸 이름 대신 '@cards'(묶음 전체) · '@card.N'(N 번째, 0부터)로 고른다.
// 영문 소문자로 시작하는 칸 이름과 겹치지 않는다.
export const CARDS_FIELD = '@cards'
export const cardField = (index: number) => `@card.${index}`

/** '@cards' → 'all', '@card.2' → 2, 아니면 null */
export function parseCardField(field: string | null | undefined): 'all' | number | null {
  if (field === CARDS_FIELD) return 'all'
  const m = /^@card\.(\d{1,2})$/.exec(field ?? '')
  return m ? Number(m[1]) : null
}

export interface CardHit {
  sectionId: string
  index: number
  /** 카드 (목록 바로 아래 요소) */
  el: Element
}

/** 누른 곳이 든 카드 — 목록 바로 아래 요소까지 올라간다 */
export function cardOf(el: Element | null): CardHit | null {
  let node: Element | null = el
  while (node && node.parentElement && !node.parentElement.hasAttribute('data-style-grid')) node = node.parentElement
  const grid = node?.parentElement
  if (!node || !grid?.hasAttribute('data-style-grid')) return null
  const section = resolveTarget(grid)
  if (!section?.sectionId) return null
  return { sectionId: section.sectionId, index: Array.from(grid.children).indexOf(node), el: node }
}

/**
 * 판에서 누른 것 (T-411b) — 카드 안을 처음 누르면 카드 묶음, 묶음 · 다른 카드를 고른 채 누르면 그 카드 하나,
 * 그 카드를 고른 채(또는 그 카드 안 칸을 고른 채) 누르면 누른 칸. ⌘ · Ctrl 을 누르고 누르면 바로 칸.
 */
/**
 * 템플릿 원래 슬라이드 (T-411c) — `data-style-slider="auto arrows …"` 가 고칠 수 있는 넘기기 값.
 * 카드 묶음처럼 처음 누르면 묶음(그 슬라이드 설정만), 묶음을 고른 채 누르면 칸.
 */
export function sliderOf(
  el: Element | null,
): { sectionId: string; el: Element; can: string[]; off: string[] } | null {
  const slider = el?.closest('[data-style-slider]')
  if (!slider) return null
  // 슬라이드 안 카드 묶음 목록이 더 가까우면 그쪽
  const grid = el?.closest('[data-style-grid]')
  if (grid && slider.contains(grid)) return null
  const section = resolveTarget(slider)
  if (!section?.sectionId) return null
  const keys = (name: string) => (slider.getAttribute(name) ?? '').split(/\s+/).filter((x) => SLIDER_KEYS.has(x))
  // data-slider-off = 템플릿 처음 값이 꺼진 것 (둘러보기는 끝나면 처음으로가 꺼져 있다)
  return { sectionId: section.sectionId, el: slider, can: keys('data-style-slider'), off: keys('data-slider-off') }
}
const SLIDER_KEYS = new Set(['auto', 'arrows', 'dots', 'loop', 'drag'])

export function pickTarget(el: Element | null, selected: DesignTarget | null, deep = false): DesignTarget | null {
  const plain = resolveTarget(el)
  const slider = deep ? null : sliderOf(el)
  if (slider) {
    const already = selected?.sectionId === slider.sectionId && (selected.field === CARDS_FIELD || !!selected.field)
    return already ? plain : { sectionId: slider.sectionId, field: CARDS_FIELD }
  }
  const card = deep ? null : cardOf(el)
  if (!card) return plain
  const same = selected?.sectionId === card.sectionId
  const picked = same ? parseCardField(selected?.field) : null
  const insideThisCard =
    same && !!selected?.field && picked === null && targetElements(el?.ownerDocument ?? document, selected).some((x) => card.el.contains(x))
  if (picked === card.index || insideThisCard) return plain?.field ? plain : { sectionId: card.sectionId, field: cardField(card.index) }
  if (picked !== null) return { sectionId: card.sectionId, field: cardField(card.index) }
  return { sectionId: card.sectionId, field: CARDS_FIELD }
}

const css = (value: string) =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&')

/** 섹션 · 위젯의 화면 요소들 — 코드형은 한 섹션이 여러 요소로 나뉘어 있을 수 있다 */
export function targetElements(doc: Document, target: DesignTarget): Element[] {
  const id = css(target.sectionId)
  // 카드 묶음 · 카드 하나 (T-411b) — 섹션 안 목록(들) · 그 N 번째
  const cardPick = parseCardField(target.field)
  if (cardPick !== null) {
    const grids = targetElements(doc, { sectionId: target.sectionId, field: null }).flatMap((root) =>
      root.matches('[data-style-grid]') ? [root] : Array.from(root.querySelectorAll('[data-style-grid]')),
    )
    // 템플릿 원래 슬라이드 (T-411c) 도 묶음으로
    const sliders = targetElements(doc, { sectionId: target.sectionId, field: null }).flatMap((root) =>
      root.matches('[data-style-slider]') ? [root] : Array.from(root.querySelectorAll('[data-style-slider]')),
    )
    if (cardPick === 'all') return [...grids, ...sliders]
    return grids.map((g) => g.children[cardPick]).filter((x): x is Element => !!x)
  }
  if (target.field) {
    // 목록 위젯(slides)이면 그 안 칸(slides.0.title …)까지
    const field = css(target.field)
    return Array.from(
      doc.querySelectorAll(
        `[data-section-id="${id}"][data-field="${field}"], [data-section-id="${id}"][data-field^="${field}."]`,
      ),
    )
  }
  const wrapper = doc.querySelector(`[data-section-wrapper="${id}"]`)
  if (wrapper) return [wrapper]
  const root = doc.querySelector(`[data-section-root="${id}"]`)
  // 상자 없는 감싸개(게시판)는 크기가 없다 — 안의 요소로
  if (root) return root.hasAttribute('data-section-contents') ? Array.from(root.children) : [root]
  return Array.from(doc.querySelectorAll(`[data-section-id="${id}"]`))
}

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** 거리 선 하나 (T-407) — 가로(h)면 from~to 가 x, at 이 y. 세로(v)면 반대 */
export interface DistanceLine {
  dir: 'h' | 'v'
  from: number
  to: number
  at: number
  /** 판 픽셀 — 화면 확대와 관계없는 실제 크기 */
  length: number
}

/**
 * Option 거리 (T-407, 목업 distHtml) — 고른 것(a)과 다른 것(o) 사이.
 * o 가 a 를 감싸면 네 방향 안쪽 거리, 떨어져 있으면 그 사이 가로 · 세로 거리.
 * 판 안 좌표가 곧 판 픽셀이라 확대 비율과 관계없다 (줄여 보는 건 관리자 쪽).
 */
export function distanceLines(a: Box, o: Box): DistanceLine[] {
  const ar = a.left + a.width
  const ab = a.top + a.height
  const or = o.left + o.width
  const ob = o.top + o.height
  const cy = a.top + a.height / 2
  const cx = a.left + a.width / 2
  const raw: [DistanceLine['dir'], number, number, number][] = []
  const inside = a.left >= o.left && ar <= or && a.top >= o.top && ab <= ob
  if (inside) {
    raw.push(['h', o.left, a.left, cy], ['h', ar, or, cy], ['v', o.top, a.top, cx], ['v', ab, ob, cx])
  } else {
    if (o.left >= ar) raw.push(['h', ar, o.left, cy])
    else if (a.left >= or) raw.push(['h', or, a.left, cy])
    if (o.top >= ab) raw.push(['v', ab, o.top, cx])
    else if (a.top >= ob) raw.push(['v', ob, a.top, cx])
  }
  return raw
    .map(([dir, from, to, at]) => ({ dir, from, to, at, length: Math.round(to - from) }))
    .filter((line) => line.length > 0)
}

/** 요소들을 모두 감싸는 상자 (화면 기준) — 크기 없는 요소(숨김)는 빼고, 없으면 null */
export function unionBox(rects: Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>[]): Box | null {
  const shown = rects.filter((r) => r.right > r.left || r.bottom > r.top)
  if (shown.length === 0) return null
  const top = Math.min(...shown.map((r) => r.top))
  const left = Math.min(...shown.map((r) => r.left))
  const right = Math.max(...shown.map((r) => r.right))
  const bottom = Math.max(...shown.map((r) => r.bottom))
  return { top, left, width: right - left, height: bottom - top }
}

export const sameTarget = (a: DesignTarget | null, b: DesignTarget | null): boolean =>
  a?.sectionId === b?.sectionId && (a?.field ?? null) === (b?.field ?? null)

/**
 * 캔버스를 품을 수 있는 곳 (CSP frame-ancestors) — 자기 자신과 관리자 주소만.
 * next.config 의 미리보기 `design=1` 응답 헤더에 쓴다.
 */
export function designFrameAncestors(
  adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL,
  extra = process.env.NEXT_PUBLIC_DESIGN_ADMIN_ORIGINS,
): string {
  const admins = designAdminOrigins(adminUrl, extra)
  return `frame-ancestors 'self'${admins.map((a) => ` ${a}`).join('')}`
}

/**
 * 캔버스와 신호를 주고받아도 되는 관리자 주소들 — 기본 관리자 주소 + 쉼표로 적은 추가 주소.
 * 내 컴퓨터 관리자와 배포한 관리자(깃허브 페이지)를 함께 쓸 때 둘 다 넣는다.
 */
export function designAdminOrigins(
  adminUrl: string | undefined = process.env.NEXT_PUBLIC_ADMIN_URL,
  extra: string | undefined = process.env.NEXT_PUBLIC_DESIGN_ADMIN_ORIGINS,
): string[] {
  const all = [adminUrl, ...(extra ?? '').split(',')].map((u) => originOf(u?.trim()))
  return [...new Set(all.filter((o): o is string => o !== null))]
}

/**
 * 이 캔버스를 품은 관리자 주소 — 허용 목록에 있을 때만 그 주소, 아니면 기본 관리자 주소.
 * 목록 밖 주소로는 신호를 보내지도 받지도 않는다.
 */
export function pickAdminOrigin(allowed: string[], parent: string | null): string | null {
  if (parent && allowed.includes(parent)) return parent
  return allowed[0] ?? null
}

/** 부모 창(관리자)의 주소 — 크롬 · 사파리는 ancestorOrigins, 그 밖은 referrer */
export function parentOrigin(): string | null {
  if (typeof window === 'undefined') return null
  const ancestors = window.location.ancestorOrigins
  if (ancestors && ancestors.length > 0) return ancestors[0]
  return originOf(document.referrer)
}

export type CanvasEditKind = 'text' | 'image' | 'link'

/**
 * 누른 자리 아래에 깔린 사진 칸 — 메인 슬라이드처럼 사진 위에 덮개 · 글이 얹혀 있어
 * 두 번 눌러도 사진까지 닿지 않을 때 (글 칸을 누른 경우는 쓰지 않는다)
 */
export function imageAt(doc: Document, x: number, y: number): Element | null {
  if (typeof doc.elementsFromPoint !== 'function') return null
  return (
    doc
      .elementsFromPoint(x, y)
      .find((el) => el.matches('[data-editable="image"][data-field][data-section-id]')) ?? null
  )
}

/**
 * 두 번 눌렀을 때 고칠 것 (T-270) — 사진 칸은 사진 바꾸기, 버튼 · 링크 안은 링크 고치기,
 * 나머지 글자 칸은 그 자리에서 고치기. 위젯이 아니면 null.
 */
export function editKindOf(el: Element | null): { kind: CanvasEditKind; widget: Element } | null {
  const widget = el?.closest('[data-field][data-section-id]')
  if (!widget) return null
  if (widget.getAttribute('data-editable') === 'image' || widget.tagName === 'IMG') {
    return { kind: 'image', widget }
  }
  if (widget.getAttribute('data-editable') === 'button' || widget.closest('a[href]')) {
    return { kind: 'link', widget }
  }
  // 안에 다른 칸이 있으면(카드 묶음 등) 글자 칸이 아니다
  if (widget.querySelector('[data-field]')) return null
  return { kind: 'text', widget }
}

/** 고친 글자 — 서식 글은 HTML 그대로(서버가 허용 태그만 남김), 나머지는 글자만 · 앞뒤 공백 없이 */
/** 홈페이지가 바꿔 단 링크(data-cms-href, T-417b)는 저장할 때 원래 값(page: · post:)으로 */
export function withStoredHrefs(root: Element): Element {
  const copy = root.cloneNode(true) as Element
  copy.querySelectorAll('a[data-cms-href]').forEach((a) => {
    a.setAttribute('href', a.getAttribute('data-cms-href') ?? '')
    a.removeAttribute('data-cms-href')
  })
  return copy
}

export function editedValue(widget: Element): { value: string; format: 'plain' | 'rich' } {
  if (widget.hasAttribute('data-rich-text')) return { value: withStoredHrefs(widget).innerHTML.trim(), format: 'rich' }
  const text = (widget as HTMLElement).innerText ?? widget.textContent ?? ''
  return { value: text.replace(/\u00a0/g, ' ').trim(), format: 'plain' }
}

export type DesignKey =
  | 'undo'
  | 'redo'
  | 'up'
  | 'down'
  | 'delete'
  | 'escape'
  | 'bold'
  | 'italic'
  | 'copyDesign'
  | 'pasteDesign'
  | 'shortcuts'

/** 키 → 편집기 명령 (T-271) — 관리자 `useDesignKeyboard` 와 같은 규칙 */
export function designKeyOf(
  e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'> & { code?: string },
): DesignKey | null {
  const mod = e.metaKey || e.ctrlKey
  const key = e.key.toLowerCase()
  // 디자인만 복사 · 붙이기 (T-407) — 맥은 Option 이 글자를 바꿔서(ç · √) 자판 자리로
  if (mod && e.altKey && !e.shiftKey && (e.code === 'KeyC' || key === 'c')) return 'copyDesign'
  if (mod && e.altKey && !e.shiftKey && (e.code === 'KeyV' || key === 'v')) return 'pasteDesign'
  // 단축키 모음 (T-407)
  if (mod && !e.altKey && (key === '/' || e.code === 'Slash')) return 'shortcuts'
  if (mod && key === 'z') return e.shiftKey ? 'redo' : 'undo'
  if (e.ctrlKey && !e.metaKey && key === 'y') return 'redo'
  // 고른 글 굵게 · 기울임 (T-378b)
  if (mod && !e.shiftKey && !e.altKey && key === 'b') return 'bold'
  if (mod && !e.shiftKey && !e.altKey && key === 'i') return 'italic'
  if (e.altKey && e.key === 'ArrowUp') return 'up'
  if (e.altKey && e.key === 'ArrowDown') return 'down'
  if (!mod && !e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) return 'delete'
  if (e.key === 'Escape') return 'escape'
  return null
}

/** 섹션 디자인을 캔버스에 바로 — 그 섹션의 스타일시트 태그를 새 값으로 (T-272) */
export function applyLiveStyle(doc: Document, sectionId: string, css: string): void {
  const id = sectionId.replace(/["\\]/g, '')
  let tag = doc.querySelector<HTMLStyleElement>(`style[data-section-style="${id}"]`)
  if (!tag) {
    // 테마형은 섹션 감싸개 안, 코드형은 본문(main) 맨 앞 — 섹션 사이에 끼우지 않는다 (T-274)
    const wrapper = doc.querySelector(`[data-section-wrapper="${id}"]`)
    const root = doc.querySelector(`[data-section-root="${id}"]`)
    if (!wrapper && !root) return
    tag = doc.createElement('style')
    tag.setAttribute('data-section-style', id)
    if (wrapper) wrapper.prepend(tag)
    else (doc.querySelector('main') ?? doc.head).prepend(tag)
  }
  tag.textContent = css
}

/** 이 화면이 코드형 템플릿인지 — 섹션 감싸개가 없고 맨 바깥 표시가 있으면 */
export const rendererOf = (doc: Document, sectionId: string): 'theme' | 'code' =>
  doc.querySelector(`[data-section-root="${sectionId.replace(/["\\]/g, '')}"]`) &&
  !doc.querySelector(`[data-section-wrapper="${sectionId.replace(/["\\]/g, '')}"]`)
    ? 'code'
    : 'theme'

/** 맨 바깥 섹션 요소들 (화면 순서) — 테마형 감싸개 · 코드형 맨 바깥, 다른 섹션 안의 하위 섹션은 뺀다 */
export function topSections(doc: Document): { id: string; el: Element }[] {
  const all = Array.from(doc.querySelectorAll('[data-section-wrapper], [data-section-root]'))
  const out: { id: string; el: Element }[] = []
  for (const el of all) {
    if (el.parentElement?.closest('[data-section-wrapper], [data-section-root]')) continue
    const id = el.getAttribute('data-section-wrapper') ?? el.getAttribute('data-section-root') ?? ''
    if (id && !out.some((s) => s.id === id)) out.push({ id, el })
  }
  return out
}

export interface InsertSlot {
  /** 바로 위 섹션 — 맨 위 자리면 null */
  after: string | null
  y: number
  left: number
  width: number
}

/**
 * 블록 사이 ＋ 자리 (T-378a) — 맨 위 · 섹션 사이(가운데) · 맨 아래.
 * 상자가 없는 섹션(숨김 · 크기 없음)은 건너뛴다.
 */
export function insertSlots(
  sections: { id: string; box: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'> | null }[],
): InsertSlot[] {
  const shown = sections.filter(
    (s): s is { id: string; box: Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'> } =>
      !!s.box && s.box.bottom > s.box.top,
  )
  if (shown.length === 0) return []
  const left = Math.min(...shown.map((s) => s.box.left))
  const width = Math.max(...shown.map((s) => s.box.right)) - left
  const slots: InsertSlot[] = [{ after: null, y: shown[0].box.top, left, width }]
  shown.forEach((s, i) => {
    const next = shown[i + 1]
    // 겹치면(위 섹션이 고정 · 붙어 있고 다음 섹션이 그 위로 올라옴) 다음 섹션이 시작하는 곳
    const y = !next ? s.box.bottom : s.box.bottom <= next.box.top ? (s.box.bottom + next.box.top) / 2 : next.box.top
    slots.push({ after: s.id, y, left, width })
  })
  return slots
}

/** 마우스 높이에서 가까운 ＋ 자리 — range(px) 안에 없으면 null */
export function nearestSlot(slots: InsertSlot[], y: number, range = 14): InsertSlot | null {
  let best: InsertSlot | null = null
  for (const slot of slots) {
    const d = Math.abs(slot.y - y)
    if (d <= range && (!best || d < Math.abs(best.y - y))) best = slot
  }
  return best
}

export type LockedArea = 'header' | 'footer'

/** 고정 영역 (T-378a, 스튜디오 4장 잠긴 영역) — 섹션 밖의 머리글 · 바닥글. 섹션 안 header 태그는 아니다 */
export function lockedAreaOf(el: Element | null): { kind: LockedArea; el: Element } | null {
  const area = el?.closest('header, footer')
  if (!area) return null
  if (area.closest('[data-section-id], [data-section-wrapper], [data-section-root]')) return null
  return { kind: area.tagName === 'FOOTER' ? 'footer' : 'header', el: area }
}

/** 캔버스에서 고른 고정 영역 이름표 (목업의 '잠김') */
export const LOCKED_NAME: Record<LockedArea, string> = {
  header: '상단 메뉴(GNB) · 잠김',
  footer: '하단 정보 · 잠김',
}

/**
 * 조용히 옮길 경로 — 같은 홈페이지 안 경로만 (/slug?draft=… ). 다른 사이트 주소 · // 로 시작하는 주소는 받지 않는다
 */
export function safeCanvasPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2000) return null
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  return value
}

/** 고른 요소 이름표 — 목업처럼 '텍스트 · 이미지 · 버튼 · 섹션' */
export function targetKindLabel(el: Element | null, field: string | null): string {
  if (!field) return '섹션'
  const card = parseCardField(field)
  if (card === 'all' && el?.hasAttribute('data-style-slider')) return '템플릿 슬라이드'
  if (card === 'all') return `카드 묶음 · ${el?.children.length ?? 0}개`
  if (card !== null) return `카드 ${card + 1} · 이 카드만`
  if (!el) return '요소'
  if (el.matches('[data-editable="image"], img')) return '이미지'
  if (el.matches('[data-editable="link"], a, button') || el.closest('a, button')) return '버튼'
  if (el.getAttribute('data-field') !== field) return '목록'
  if (/^H[1-6]$/.test(el.tagName)) return '제목'
  return '텍스트'
}

export const LOCKED_LABEL: Record<LockedArea, string> = {
  header: '머리글 — 모든 페이지에 같이 보여요. 메뉴는 [페이지], 로고 · 연락처는 사이트 설정에서 바꿔요',
  footer: '바닥글 — 모든 페이지에 같이 보여요. 회사 정보 · 연락처는 사이트 설정에서 바꿔요',
}

/** 견본으로 보낼 템플릿 색 (T-378b) — 공통 블록 변수(템플릿 토큰을 따른다)와 테마 색 */
const PALETTE_VARS = [
  '--cb-primary',
  '--cb-text',
  '--cb-text-muted',
  '--cb-background',
  '--color-primary',
  '--color-secondary',
  '--color-accent',
  '--color-text-primary',
]

export const toHex = (rgb: string): string | null => {
  const m = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/)
  if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`
}

/** 이 화면의 템플릿 색 — 정의되지 않은 변수 · 투명은 빼고, 겹치지 않게 (최대 8개) */
export function templatePalette(doc: Document): string[] {
  const host = doc.querySelector('[data-template]') ?? doc.body
  if (!host || typeof getComputedStyle === 'undefined') return []
  const probe = doc.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  host.appendChild(probe)
  const out: string[] = []
  for (const name of PALETTE_VARS) {
    probe.style.color = `var(${name}, rgba(0, 0, 0, 0))`
    const hex = toHex(getComputedStyle(probe).color)
    if (hex && !out.includes(hex)) out.push(hex)
  }
  probe.remove()
  return out.slice(0, 8)
}

/** 확인 필요 id 목록 — 관리자가 보낸 JSON, 틀리면 빈 목록 */
export const reviewIdsOf = (value: string | null | undefined): string[] => {
  try {
    const ids: unknown = JSON.parse(value ?? '[]')
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string').slice(0, 200) : []
  } catch {
    return []
  }
}
