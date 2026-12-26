import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FieldMoveDrag } from '@/components/design/FieldMoveDrag'
import { DESIGN_SOURCE } from '@/lib/designBridge'
import { moveCss, placeMove, readMoves } from '@/lib/fieldMove'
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
    expect(css).toContain(
      `@media (max-width: 767px){[data-section-id="${SID}"][data-field="main_title"]{translate:calc(100vw * 24 / 1440) calc(100vw * -12 / 1440) !important}`,
    )
    // 휴대폰에서 그대로 두기로 정했으면 0 · 0
    expect(css).toContain(`[data-field="slides.0.button_text"]{translate:0px 0px !important}`)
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

function setup({ on = true, editable = true, field = 'main_title' }: { on?: boolean; editable?: boolean; field?: string } = {}) {
  const post = vi.fn()
  render(
    <section data-section-root={SID} data-testid="section">
      <h2 data-section-id={SID} data-field="main_title">
        제목
      </h2>
      <div data-section-id={SID} data-field="hero_image_url" data-editable="image" aria-label="사진" />
      <p data-section-id={SID} data-field="sub_copy">
        부제
      </p>
      <FieldMoveDrag editable={editable} selected={{ sectionId: SID, field }} adminOrigin={ADMIN} post={post} />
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
  return { post, title, send, moveTo: (r: DOMRect) => (current = r) }
}

describe('FieldMoveDrag', () => {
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

  it('켜지 않은 템플릿 · 보기 전용 · 고르지 않은 글 · 사진은 끌지 않는다', () => {
    for (const opts of [{ on: false }, { editable: false }, { field: 'sub_copy' }, { field: 'hero_image_url' }]) {
      const { post, title } = setup(opts)
      const el = opts.field === 'hero_image_url' ? screen.getByLabelText('사진') : title
      fireEvent.pointerDown(el, { button: 0, clientX: 150, clientY: 120 })
      act(() => {
        fireEvent.pointerMove(document, { clientX: 200, clientY: 120 })
      })
      fireEvent.pointerUp(document)
      // 고른 글이 부제면 화살표는 부제를 옮긴다 — 나머지는 화살표도 안 된다
      if (opts.field !== 'sub_copy') fireEvent.keyDown(document, { key: 'ArrowRight' })
      expect(post).not.toHaveBeenCalled()
      cleanup()
    }
  })
})
