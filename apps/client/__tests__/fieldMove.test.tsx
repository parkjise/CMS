import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FieldMoveDrag } from '@/components/design/FieldMoveDrag'
import { DESIGN_SOURCE } from '@/lib/designBridge'
import {
  arrangeMoves,
  fitOffset,
  groupFits,
  moveCss,
  parseGroupMark,
  parseTranslate,
  placeMove,
  readGroups,
  readMoves,
} from '@/lib/fieldMove'
import { fitGroups, fitMoves } from '@/components/design/MoveFit'
import { sectionStyleCss } from '@/lib/widgetStyle'

// 템플릿 안 글 · 버튼 옮기기 (T-384a, 스튜디오 기획 2장 2번)

afterEach(() => {
  cleanup()
  document.documentElement.style.removeProperty('user-select')
})

const SID = '11111111-1111-1111-1111-111111111111'
const ROOT = `[data-section-root="${SID}"]`

describe('옮긴 거리 CSS', () => {
  it('PC 는 그 거리, 휴대폰은 따로 정한 값 또는 화면 폭 비율로 줄여서', () => {
    const css = moveCss(
      SID,
      { main_title: { pc: { x: 24, y: -12 } }, 'slides.0.button_text': { pc: { x: 10, y: 0 }, mobile: { x: 0, y: 0 } } },
      ROOT,
      '(max-width: 767px)',
    )
    expect(css).toContain(`${ROOT}{overflow-x:clip !important}`)
    expect(css).toContain(`[data-section-id="${SID}"][data-field="main_title"]{translate:24px -12px !important}`)
    // 휴대폰 자동 — 화면 폭 비율 + 화면 맞춤 보정, 겹치면 피해도 된다는 표시
    expect(css).toContain(
      `@media (max-width: 767px){[data-section-id="${SID}"][data-field="main_title"]{translate:calc(100vw * 24 / 1440 + var(--move-fit-x, 0px)) calc(100vw * -12 / 1440 + var(--move-fit-y, 0px)) !important;--move-auto:1}`,
    )
    // 휴대폰에서 그대로 두기로 정했으면 0 · 0 (보정은 받고, 겹침 피하기 표시는 없다)
    expect(css).toContain(
      `[data-field="slides.0.button_text"]{translate:calc(0px + var(--move-fit-x, 0px)) calc(0px + var(--move-fit-y, 0px)) !important}`,
    )
  })

  it('모양이 틀린 값 · 칸 경로는 쓰지 않는다 — CSS 선택자에 들어가서', () => {
    expect(
      readMoves({
        'a"]{x}': { pc: { x: 1, y: 1 } },
        Title: { pc: { x: 1, y: 1 } },
        title: { pc: { x: 1.5, y: 0 } },
        big: { pc: { x: 1441, y: 0 } },
        ok: { pc: { x: 3 } },
      }),
    ).toEqual({ ok: { pc: { x: 3, y: 0 } } })
    expect(moveCss(SID, {}, ROOT, 'm')).toBe('')
    expect(moveCss('bad id', { ok: { pc: { x: 1, y: 1 } } }, ROOT, 'm')).toBe('')
  })

  it('섹션 디자인 CSS 에 함께 들어간다 (코드형 섹션 바깥 요소를 자른다)', () => {
    const css = sectionStyleCss(SID, { move: { main_title: { pc: { x: 5, y: 5 } } } }, 'code')
    expect(css).toContain('overflow-x:clip')
    expect(css).toContain('translate:5px 5px !important')
  })
})

describe('휴대폰 화면 맞춤 (2026-12-26 사용자 결정)', () => {
  const base = { left: 300, top: 100, width: 80, height: 30 }

  it('화면 밖으로 나가면 나간 만큼 안으로 — 왼쪽 · 오른쪽 · 화면보다 넓은 글', () => {
    // 300+20+80 = 400 → 390 화면에서 10 넘침
    expect(fitOffset({ x: 20, y: 5 }, base, 390, [], false)).toEqual({ x: -10, y: 0 })
    expect(fitOffset({ x: -320, y: 0 }, base, 390, [], false)).toEqual({ x: 20, y: 0 })
    expect(fitOffset({ x: 10, y: 0 }, { ...base, left: 0, width: 500 }, 390, [], false)).toEqual({ x: -10, y: 0 })
    expect(fitOffset({ x: 5, y: 5 }, base, 390, [], false)).toEqual({ x: 0, y: 0 })
  })

  it('자동으로 따라간 글이 겹치면 원래 자리 쪽으로 되돌려 빈자리를 찾는다', () => {
    const other = { left: 300, top: 150, width: 80, height: 30 }
    // 아래로 40 → 140~170 이 다른 글(150~180)과 겹침, 50% 되돌린 20 이면 120~150 → 안 겹침
    expect(fitOffset({ x: 0, y: 40 }, base, 390, [other], true)).toEqual({ x: 0, y: -20 })
    // 휴대폰에서 직접 옮긴 글은 고객이 본 자리라 겹쳐도 그대로
    expect(fitOffset({ x: 0, y: 40 }, base, 390, [other], false)).toEqual({ x: 0, y: 0 })
  })

  it('계산된 translate 읽기', () => {
    expect(parseTranslate('28.17px 9.4px')).toEqual({ x: 28, y: 9 })
    expect(parseTranslate('none')).toEqual({ x: 0, y: 0 })
    expect(parseTranslate('5px')).toEqual({ x: 5, y: 0 })
  })

  it('fitMoves — 휴대폰 폭에서 넘친 글에 보정을 달고, PC 폭이면 뗀다', () => {
    document.body.innerHTML = `
      <section data-section-root="${SID}">
        <h2 data-section-id="${SID}" data-field="title" style="translate: 20px 0px">제목</h2>
        <p data-section-id="${SID}" data-field="sub">부제</p>
      </section>`
    const title = document.querySelector<HTMLElement>('[data-field="title"]')!
    vi.spyOn(title, 'getBoundingClientRect').mockReturnValue(rect(320, 100, 80, 30))
    vi.spyOn(document.querySelector('[data-field="sub"]')!, 'getBoundingClientRect').mockReturnValue(rect(0, 300, 100, 20))
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 390 })
    fitMoves(document)
    // 글자 칸에 직접 달지 않고 머리의 스타일시트로 (하이드레이션과 안 부딪치게)
    const tag = document.getElementById('cms-move-fit')
    expect(tag?.textContent).toBe(`[data-section-id="${SID}"][data-field="title"]{--move-fit-x:-10px;--move-fit-y:0px}`)
    expect(title.getAttribute('style')).toBe('translate: 20px 0px')
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1440 })
    fitMoves(document)
    expect(tag?.textContent).toBe('')
    document.body.innerHTML = ''
  })
})

describe('끌기 계산', () => {
  const section = { left: 0, top: 0, width: 1000, height: 400 }
  const base = { left: 100, top: 100, width: 200, height: 40 }

  it('섹션 밖으로는 못 나간다', () => {
    expect(placeMove(base, section, [], -500, 0)).toMatchObject({ x: -100, y: 0 })
    expect(placeMove(base, section, [], 0, 900)).toMatchObject({ y: 260 })
  })

  it('섹션 가운데에 오면 붙고 빨간 선', () => {
    // 가운데(500)와 글 가운데(100+200/2+x) 차이가 4px
    const out = placeMove(base, section, [], 296, 33)
    expect(out.x).toBe(300)
    expect(out.guides).toContainEqual({ axis: 'x', pos: 500 })
  })

  it('다른 글 줄에 붙는다', () => {
    const other = { left: 420, top: 300, width: 100, height: 30 }
    const out = placeMove(base, section, [other], 0, 158)
    // 글 위쪽(100+158=258)… 다른 글 위(300)와 멀고, 아래(298)가 다른 글 위(300)에 붙는다
    expect(out.y).toBe(160)
    expect(out.guides).toContainEqual({ axis: 'y', pos: 300 })
  })

  it('글이 섹션보다 크면 움직이지 않는다', () => {
    expect(placeMove({ ...base, width: 2000 }, section, [], 50, 0).x).toBe(0)
  })
})

const ADMIN = 'http://admin.test'

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

function setup({
  on = true,
  editable = true,
  field = 'main_title',
  multi = null,
}: { on?: boolean; editable?: boolean; field?: string; multi?: string[] | null } = {}) {
  const post = vi.fn()
  const onSelect = vi.fn()
  render(
    <section data-section-root={SID} data-testid="section">
      <h2 data-section-id={SID} data-field="main_title">
        제목
      </h2>
      <div data-section-id={SID} data-field="hero_image_url" data-editable="image" aria-label="사진" />
      <p data-section-id={SID} data-field="sub_copy">
        부제
      </p>
      <FieldMoveDrag
        editable={editable}
        selected={{ sectionId: SID, field }}
        adminOrigin={ADMIN}
        post={post}
        onSelect={onSelect}
        multi={multi ? { sectionId: SID, fields: multi } : null}
      />
    </section>,
  )
  const title = screen.getByText('제목')
  let current = rect(100, 100, 200, 40)
  vi.spyOn(title, 'getBoundingClientRect').mockImplementation(() => current)
  vi.spyOn(screen.getByTestId('section'), 'getBoundingClientRect').mockReturnValue(rect(0, 0, 1000, 400))
  vi.spyOn(screen.getByText('부제'), 'getBoundingClientRect').mockReturnValue(rect(700, 300, 100, 30))
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1440 })
  const send = (value: string, type = 'move', sectionId: string | null = null) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: ADMIN, data: { source: DESIGN_SOURCE, type, sectionId, field: null, value } }),
      )
    })
  if (on) send('on')
  return { post, onSelect, title, send, moveTo: (r: DOMRect) => (current = r) }
}

describe('FieldMoveDrag', () => {
  it('고른 버튼 글은 브라우저 링크 끌기를 막는다 (T-384c)', () => {
    const { title } = setup()
    const drag = new Event('dragstart', { bubbles: true, cancelable: true })
    title.dispatchEvent(drag)
    expect(drag.defaultPrevented).toBe(true)
  })

  it('끌면 따라오고 거리를 보여 주며, 놓으면 옮긴 거리를 보낸다', () => {
    const { post, title } = setup()
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 180, clientY: 110 })
    })
    expect(title.style.getPropertyValue('translate')).toBe('30px -10px')
    expect(title.style.getPropertyPriority('translate')).toBe('important')
    expect(screen.getByTestId('move-readout')).toHaveTextContent('X 30 · Y -10')
    expect(screen.queryByTestId('move-overlap')).toBeNull()
    // 부제(700, 300) 쪽으로 끌면 빨갛게 — 놓는 것은 막지 않는다
    act(() => {
      fireEvent.pointerMove(document, { clientX: 680, clientY: 330 })
    })
    expect(screen.getByTestId('move-overlap')).toBeInTheDocument()
    expect(screen.getByTestId('move-readout')).toHaveTextContent('다른 글과 겹쳐요')
    act(() => {
      fireEvent.pointerMove(document, { clientX: 180, clientY: 110 })
    })
    fireEvent.pointerUp(document)
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'move', sectionId: SID, field: 'main_title', value: JSON.stringify({ x: 30, y: -10, device: 'pc' }) }),
    )
    expect(screen.queryByTestId('move-readout')).not.toBeInTheDocument()
  })

  it('저장된 모양이 오면 끄는 동안 붙인 자리를 뗀다', () => {
    const { title, send } = setup()
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 180, clientY: 120 })
    })
    fireEvent.pointerUp(document)
    send('{}', 'style', SID)
    expect(title.style.getPropertyValue('translate')).toBe('')
    expect(title).not.toHaveAttribute('data-design-moving')
  })

  it('조금 움직인 누르기는 고르기 — 거리를 보내지 않는다', () => {
    const { post, title } = setup()
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    fireEvent.pointerMove(document, { clientX: 151, clientY: 121 })
    fireEvent.pointerUp(document)
    expect(post).not.toHaveBeenCalled()
  })

  it('화살표 1px · Shift 10px', () => {
    const { post } = setup()
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(post.mock.calls.at(-1)?.[0].value).toBe(JSON.stringify({ x: 1, y: 0, device: 'pc' }))
    // 붙여 둔 자리에서 이어서
    fireEvent.keyDown(document, { key: 'ArrowDown', shiftKey: true })
    expect(post.mock.calls.at(-1)?.[0].value).toBe(JSON.stringify({ x: 1, y: 10, device: 'pc' }))
    // ⌥↑ 은 블록 순서 — 여기서 쓰지 않는다
    post.mockClear()
    fireEvent.keyDown(document, { key: 'ArrowUp', altKey: true })
    expect(post).not.toHaveBeenCalled()
  })

  it('휴대폰 화면에서 끌면 휴대폰 거리로', () => {
    const { post, title } = setup()
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 390 })
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 160, clientY: 120 })
    })
    fireEvent.pointerUp(document)
    expect(JSON.parse(post.mock.calls.at(-1)?.[0].value)).toEqual({ x: 10, y: 0, device: 'mobile' })
  })

  it('고르지 않은 글도 바로 잡아 끈다 — 끈 글을 고르고, 손 뗀 뒤 click 은 아래를 고르지 않는다', () => {
    const { post, onSelect, title } = setup({ field: 'sub_copy' })
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 200, clientY: 120 })
    })
    fireEvent.pointerUp(document)
    expect(onSelect).toHaveBeenCalledWith({ sectionId: SID, field: 'main_title' })
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'move', sectionId: SID, field: 'main_title' }),
    )
    const below = vi.fn()
    document.addEventListener('click', below)
    fireEvent.click(screen.getByTestId('section'))
    expect(below).not.toHaveBeenCalled()
    document.removeEventListener('click', below)
  })

  it('켜지 않은 템플릿 · 보기 전용 · 사진은 끌지 않는다', () => {
    for (const opts of [{ on: false }, { editable: false }, { field: 'hero_image_url' }]) {
      const { post, title } = setup(opts)
      const el = opts.field === 'hero_image_url' ? screen.getByLabelText('사진') : title
      fireEvent.pointerDown(el, { button: 0, clientX: 150, clientY: 120 })
      act(() => {
        fireEvent.pointerMove(document, { clientX: 200, clientY: 120 })
      })
      fireEvent.pointerUp(document)
      fireEvent.keyDown(document, { key: 'ArrowRight' })
      expect(post).not.toHaveBeenCalled()
      cleanup()
    }
  })
})

describe('여러 개 줄 맞추기 · 같은 간격 · 함께 끌기 (T-408a)', () => {
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })
  const items = [
    { field: 'a', rect: box(100, 100, 200, 40), offset: { x: 0, y: 0 } },
    { field: 'b', rect: box(150, 200, 100, 30), offset: { x: 10, y: 5 } },
  ]

  it('줄 맞추기는 고른 것 전체 틀의 그 줄로, 지금 거리에 더해서', () => {
    expect(arrangeMoves(items, 'l')).toEqual([
      { field: 'a', x: 0, y: 0 },
      { field: 'b', x: -40, y: 5 },
    ])
    expect(arrangeMoves(items, 'r').map((m) => m.x)).toEqual([0, 60])
    expect(arrangeMoves(items, 'c').map((m) => m.x)).toEqual([0, 10])
    expect(arrangeMoves(items, 't').map((m) => m.y)).toEqual([0, -95])
    expect(arrangeMoves(items, 'b').map((m) => m.y)).toEqual([90, 5])
    expect(arrangeMoves(items.slice(0, 1), 'l')).toEqual([])
  })

  it('같은 간격 — 맨 위(왼쪽) 칸은 제자리, 다음 칸을 앞 칸 끝 + 간격에', () => {
    expect(arrangeMoves(items, 'v', 24)).toEqual([
      { field: 'a', x: 0, y: 0 },
      { field: 'b', x: 10, y: 5 + (164 - 200) },
    ])
    // 가로 — 왼쪽부터, 간격은 0~400
    expect(arrangeMoves(items, 'h', 9999)).toEqual([
      { field: 'a', x: 0, y: 0 },
      { field: 'b', x: 10 + (700 - 150), y: 5 },
    ])
  })

  it('고른 것 중 하나를 끌면 다 같이 (사진은 빼고), 놓으면 한 번에 보낸다 · 화살표도', () => {
    const { post, title } = setup({ multi: ['main_title', 'sub_copy', 'hero_image_url'] })
    const sub = screen.getByText('부제')
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 130, clientY: 80 })
    })
    expect(title.style.getPropertyValue('translate')).toBe('-20px -40px')
    expect(sub.style.getPropertyValue('translate')).toBe('-20px -40px')
    fireEvent.pointerUp(document)
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'moves',
        sectionId: SID,
        value: JSON.stringify({
          device: 'pc',
          action: 'drag',
          moves: [
            { field: 'main_title', x: -20, y: -40 },
            { field: 'sub_copy', x: -20, y: -40 },
          ],
        }),
      }),
    )
    // 화살표 — Shift 10px
    fireEvent.keyDown(document, { key: 'ArrowRight', shiftKey: true })
    expect(JSON.parse(post.mock.calls.at(-1)![0].value).moves.map((m: { x: number }) => m.x)).toEqual([-10, -10])
  })

  it('관리자가 줄 맞추기를 보내면 재서 옮기고 거리를 돌려준다', () => {
    const { post, send, title } = setup()
    send(JSON.stringify({ fields: ['main_title', 'sub_copy', 'hero_image_url'], action: 'l' }), 'arrange', SID)
    expect(screen.getByText('부제').style.getPropertyValue('translate')).toBe('-600px 0px')
    expect(title.style.getPropertyValue('translate')).toBe('0px 0px')
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'moves',
        value: JSON.stringify({
          device: 'pc',
          action: 'l',
          moves: [
            { field: 'main_title', x: 0, y: 0 },
            { field: 'sub_copy', x: -600, y: 0 },
          ],
        }),
      }),
    )
    // 모르는 동작은 무시
    post.mockClear()
    send(JSON.stringify({ fields: ['main_title', 'sub_copy'], action: 'spin' }), 'arrange', SID)
    expect(post).not.toHaveBeenCalled()
  })
})

describe('자동 간격 묶음 (T-408b)', () => {
  const g = { id: 'g1', dir: 'v', gap: 24, fields: ['main_title', 'sub_copy'] }

  it('저장 값 검사 — 모양이 틀린 묶음 · 칸은 빼고, 칸 하나는 묶음 하나에만', () => {
    expect(readGroups([g])).toEqual([g])
    expect(
      readGroups([
        g,
        { id: 'g2', dir: 'h', gap: 0, fields: ['main_title', 'cta', 'x"]{}'] },
        { id: 'BAD', dir: 'v', gap: 1, fields: ['a', 'b'] },
        { id: 'g3', dir: 'v', gap: 401, fields: ['a', 'b'] },
      ]),
    ).toEqual([g])
    expect(readGroups('nope')).toEqual([])
  })

  it('CSS — 묶인 칸에 표시와 보정 자리, 옮긴 거리와 더해진다 (휴대폰도)', () => {
    const css = moveCss(SID, { main_title: { pc: { x: 10, y: 0 } } }, ROOT, '(max-width: 767px)', [g])
    expect(css).toContain(
      `[data-section-id="${SID}"][data-field="main_title"]{--cms-group:"g1:0:v:24";translate:calc(10px + var(--group-x, 0px)) calc(0px + var(--group-y, 0px)) !important}`,
    )
    expect(css).toContain(`[data-field="sub_copy"]{--cms-group:"g1:1:v:24";translate:calc(0px + var(--group-x, 0px))`)
    expect(css).toContain('calc(100vw * 10 / 1440 + var(--move-fit-x, 0px) + var(--group-x, 0px))')
    // 묶음 없으면 예전 그대로
    expect(moveCss(SID, { main_title: { pc: { x: 10, y: 0 } } }, ROOT, '(max-width: 767px)')).toContain(
      '[data-field="main_title"]{translate:10px 0px !important}',
    )
    expect(parseGroupMark('"g1:1:v:24"')).toEqual({ id: 'g1', index: 1, dir: 'v', gap: 24 })
    expect(parseGroupMark('"g1:1:v:999"')).toBeNull()
  })

  it('계산 — 맨 앞 칸은 제자리, 다음 칸을 앞 칸 끝 + 간격에, 숨긴 칸은 건너뛴다', () => {
    const r = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })
    expect(
      groupFits(
        [
          { index: 2, rect: r(0, 300, 100, 20) },
          { index: 0, rect: r(0, 100, 100, 40) },
          { index: 1, rect: r(0, 0, 0, 0) },
        ],
        'v',
        24,
      ),
    ).toEqual([
      { index: 0, x: 0, y: 0 },
      { index: 2, x: 0, y: 140 + 24 - 300 },
    ])
    expect(groupFits([{ index: 0, rect: r(0, 0, 50, 10) }, { index: 1, rect: r(90, 0, 50, 10) }], 'h', 10)).toEqual([
      { index: 0, x: 0, y: 0 },
      { index: 1, x: -30, y: 0 },
    ])
  })

  it('홈페이지가 그린 뒤 재서 보정 스타일시트를 단다 — 글이 길어지면 다시 맞춘다', () => {
    document.body.innerHTML = `
      <h2 data-section-id="${SID}" data-field="main_title" style='--cms-group:"g1:0:v:20"'>제목</h2>
      <p data-section-id="${SID}" data-field="sub_copy" style='--cms-group:"g1:1:v:20"'>부제</p>`
    const [title, sub] = Array.from(document.querySelectorAll<HTMLElement>('[data-field]'))
    let titleHeight = 40
    title.getBoundingClientRect = () => rect(0, 100, 200, titleHeight)
    sub.getBoundingClientRect = () => rect(0, 200, 200, 30)
    fitGroups(document)
    const tag = () => document.getElementById('cms-group-fit')?.textContent
    expect(tag()).toBe(`[data-section-id="${SID}"][data-field="sub_copy"]{--group-x:0px;--group-y:-40px}`)
    titleHeight = 120
    fitGroups(document)
    expect(tag()).toBe(`[data-section-id="${SID}"][data-field="sub_copy"]{--group-x:0px;--group-y:40px}`)
    document.getElementById('cms-group-fit')?.remove()
    document.body.innerHTML = ''
  })
})

describe('묶인 칸 끌기 (T-408b)', () => {
  it('하나를 끌면 묶음 전체가 같이, 보낼 거리에서는 간격 보정을 뺀다', () => {
    const { post, title } = setup()
    const sub = screen.getByText('부제')
    title.style.setProperty('--cms-group', '"g1:0:v:20"')
    sub.style.setProperty('--cms-group', '"g1:1:v:20"')
    sub.style.setProperty('--group-y', '-30px')
    sub.style.setProperty('translate', '0px -30px')
    fireEvent.pointerDown(title, { button: 0, clientX: 150, clientY: 120 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 130, clientY: 80 })
    })
    expect(sub.style.getPropertyValue('translate')).toBe('-20px -70px')
    fireEvent.pointerUp(document)
    expect(JSON.parse(post.mock.calls.at(-1)![0].value)).toEqual({
      device: 'pc',
      action: 'drag',
      moves: [
        { field: 'main_title', x: -20, y: -40 },
        { field: 'sub_copy', x: -20, y: -40 },
      ],
    })
  })
})
