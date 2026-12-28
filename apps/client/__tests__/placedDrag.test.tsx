import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlacedDrag } from '@/components/design/PlacedDrag'
import { FieldMoveDrag } from '@/components/design/FieldMoveDrag'
import { DESIGN_SOURCE } from '@/lib/designBridge'
import { clampPlace, livePlaceCss, toPlaceBox } from '@/lib/placeBox'
import { CommonSpacer } from '@/templates/shared/common/CommonBasic'

// 섹션 위에 얹은 요소 끌기 · 폭 바꾸기 (T-384b, 스튜디오 기획 2장 2번)

const PARENT = '11111111-1111-4111-8111-111111111111'
const CHILD = '22222222-2222-4222-8222-222222222222'
const ADMIN = 'http://localhost:3001'

afterEach(() => {
  cleanup()
  document.documentElement.style.removeProperty('user-select')
})

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

const box = (el: HTMLElement, left: number, top: number, width: number, height: number) => {
  for (const [k, v] of Object.entries({ offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height })) {
    Object.defineProperty(el, k, { configurable: true, get: () => v })
  }
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect(left, top + 100, width, height))
}

function setup(image = false) {
  const post = vi.fn()
  render(
    <section data-section-root={PARENT} data-testid="host">
      <div data-placed={CHILD} data-placed-parent={PARENT} data-testid="placed">
        <section data-section-root={CHILD}>
          <h2 data-section-id={CHILD} data-field="title">
            얹은 제목
          </h2>
          {image && <div data-basic-image="" />}
        </section>
      </div>
      <PlacedDrag editable selected={{ sectionId: CHILD, field: 'title' }} adminOrigin={ADMIN} post={post} />
      <FieldMoveDrag editable selected={{ sectionId: CHILD, field: 'title' }} adminOrigin={ADMIN} post={post} />
    </section>,
  )
  const host = screen.getByTestId('host')
  Object.defineProperty(host, 'clientWidth', { configurable: true, get: () => 1440 })
  vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(rect(0, 100, 1440, 600))
  const placed = screen.getByTestId('placed')
  box(placed, 480, 40, 480, 60)
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1440 })
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', { origin: ADMIN, data: { source: DESIGN_SOURCE, type: 'move', sectionId: null, field: null, value: 'on' } }),
    )
  })
  return { post, placed, title: screen.getByText('얹은 제목') }
}

const sent = (post: ReturnType<typeof vi.fn>) => {
  const calls = post.mock.calls.map(([m]) => m).filter((m) => m.type === 'place')
  return calls.length ? JSON.parse(calls.at(-1).value) : null
}

describe('PlacedDrag', () => {
  it('얹은 요소 안 글을 눌러 끌어도 상자째 옮기고, 놓으면 자리를 보낸다 (글 옮기기는 안 한다)', () => {
    const { post, title, placed } = setup()
    fireEvent.pointerDown(title, { button: 0, clientX: 600, clientY: 160 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 700, clientY: 200 })
    })
    expect(placed.style.left).toBe('580px')
    expect(placed.style.top).toBe('80px')
    expect(title.style.getPropertyValue('translate')).toBe('')
    expect(screen.getByTestId('placed-readout').textContent).toBe('X 580 · Y 80 · W 480')
    act(() => {
      fireEvent.pointerUp(document)
    })
    expect(sent(post)).toEqual({ x: 580, y: 80, w: 480, device: 'pc' })
    expect(post.mock.calls.some(([m]) => m.type === 'move')).toBe(false)
  })

  it('섹션 가운데에 붙고, 섹션 밖으로는 못 나간다', () => {
    const { post, title } = setup()
    fireEvent.pointerDown(title, { button: 0, clientX: 600, clientY: 160 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 602, clientY: 100 })
    })
    expect(screen.getByTestId('placed-guide-x')).toBeInTheDocument()
    act(() => {
      fireEvent.pointerMove(document, { clientX: 2000, clientY: 0 })
      fireEvent.pointerUp(document)
    })
    expect(sent(post)).toEqual({ x: 960, y: 0, w: 480, device: 'pc' })
  })

  it('오른쪽 손잡이로 폭, 이미지는 아래 손잡이로 높이', () => {
    const { post } = setup(true)
    fireEvent.pointerDown(screen.getByTestId('placed-handle-width'), { button: 0, clientX: 960, clientY: 170 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 1060, clientY: 170 })
      fireEvent.pointerUp(document)
    })
    expect(sent(post)).toMatchObject({ x: 480, y: 40, w: 580 })
    fireEvent.pointerDown(screen.getByTestId('placed-handle-height'), { button: 0, clientX: 720, clientY: 200 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 720, clientY: 260 })
      fireEvent.pointerUp(document)
    })
    expect(sent(post)).toMatchObject({ h: 120 })
  })

  it('화살표 1px · Shift 10px, 저장된 모양이 오면 붙인 값을 뗀다', () => {
    const { post, placed } = setup()
    fireEvent.keyDown(document, { key: 'ArrowRight', shiftKey: true })
    expect(sent(post)).toEqual({ x: 490, y: 40, w: 480, device: 'pc' })
    expect(placed.style.left).toBe('490px')
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: ADMIN, data: { source: DESIGN_SOURCE, type: 'style', sectionId: CHILD, field: null, value: '{}' } }),
      )
    })
    expect(placed.style.left).toBe('')
  })

  it('얹은 버튼 · 이미지는 브라우저 링크 끌기를 막고, 포인터가 끊겨도 놓은 자리까지 보낸다 (T-384c)', () => {
    const { post, title } = setup()
    const drag = new Event('dragstart', { bubbles: true, cancelable: true })
    title.dispatchEvent(drag)
    expect(drag.defaultPrevented).toBe(true)
    fireEvent.pointerDown(title, { button: 0, clientX: 600, clientY: 160 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 640, clientY: 160 })
      fireEvent.pointerCancel(document)
    })
    expect(sent(post)).toEqual({ x: 520, y: 40, w: 480, device: 'pc' })
  })

  it('끄기 전에는 끌리지 않는다', () => {
    const post = vi.fn()
    render(<PlacedDrag editable={false} selected={{ sectionId: CHILD, field: null }} adminOrigin={ADMIN} post={post} />)
    expect(screen.queryByTestId('placed-frame')).toBeNull()
  })
})

describe('얹은 자리 계산', () => {
  it('섹션 안으로 맞추고 다른 요소 끝 · 위에 붙는다', () => {
    const others = [{ left: 100, top: 300, width: 50, height: 50 }]
    expect(clampPlace({ left: -20, top: -5, width: 200, height: 40 }, 1000, []).box).toMatchObject({ left: 0, top: 0 })
    expect(clampPlace({ left: 104, top: 296, width: 200, height: 40 }, 1000, others)).toMatchObject({
      box: { left: 100, top: 300 },
      guides: [
        { axis: 'x', pos: 100 },
        { axis: 'y', pos: 300 },
      ],
    })
  })

  it('PC 는 1440 기준으로, 휴대폰은 px 그대로', () => {
    const d = { left: 195, top: 40, width: 120, height: 30 }
    expect(toPlaceBox(d, 390, 'pc', { w: true, h: false })).toEqual({ x: 720, y: 40, w: 120 })
    expect(toPlaceBox(d, 390, 'mobile', { w: true, h: true })).toEqual({ x: 195, y: 40, w: 120, h: 30 })
  })

  it('스튜디오 바로 보기 — 얹은 요소면 새 자리 CSS 도', () => {
    document.body.innerHTML = `<div data-placed="${CHILD}" data-placed-parent="${PARENT}"></div>`
    expect(livePlaceCss(document, CHILD, { place: { pc: { x: 720, y: 10 } } })).toContain('left:50%')
    expect(livePlaceCss(document, PARENT, { place: { pc: { x: 720, y: 10 } } })).toBe('')
    document.body.innerHTML = ''
  })
})

describe('빈 섹션 (T-384b)', () => {
  it('높이만 — 모르는 값은 보통', () => {
    const section = (h: string) => ({
      id: CHILD,
      section_type: 'CONTENT_BLOCK',
      label: '빈 섹션',
      display_order: 0,
      is_active: true,
      settings: [{ field_key: 'spacer_height', field_value: h, value_type: 'STRING' }],
    })
    const { container, rerender } = render(<CommonSpacer section={section('lg')} editable tenantSlug="t" />)
    expect(container.querySelector('.cb-spacer')?.getAttribute('data-height')).toBe('lg')
    rerender(<CommonSpacer section={section('huge')} editable tenantSlug="t" />)
    expect(container.querySelector('.cb-spacer')?.getAttribute('data-height')).toBe('md')
  })
})
