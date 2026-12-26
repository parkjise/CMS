import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FloatingDrag } from '@/components/design/FloatingDrag'
import { boxesOverlap, floatingElementOf, overlapsOther, snapBox } from '@/lib/floatingDrag'

// 스튜디오 캔버스 떠 있는 요소 끌기 (T-380c, 스튜디오 기획 5.1)

afterEach(cleanup)

describe('끌기 계산', () => {
  const vp = { width: 400, height: 300 }

  it('가장자리 8px 안이면 붙고, 화면 밖은 안으로', () => {
    expect(snapBox({ left: 5, top: 100, width: 50, height: 50 }, vp)).toMatchObject({ left: 0, top: 100 })
    expect(snapBox({ left: 345, top: 245, width: 50, height: 50 }, vp)).toMatchObject({ left: 350, top: 250 })
    expect(snapBox({ left: -80, top: 900, width: 50, height: 50 }, vp)).toMatchObject({ left: 0, top: 250 })
    expect(snapBox({ left: 120.4, top: 60.6, width: 50, height: 50 }, vp)).toMatchObject({ left: 120, top: 61 })
  })

  it('겹침', () => {
    const a = { left: 0, top: 0, width: 50, height: 50 }
    expect(boxesOverlap(a, { left: 40, top: 40, width: 10, height: 10 })).toBe(true)
    expect(boxesOverlap(a, { left: 50, top: 0, width: 10, height: 10 })).toBe(false)
    expect(overlapsOther(a, [{ left: 10, top: 10, width: 0, height: 0 }])).toBe(false)
  })

  it('누른 곳에서 화면에 고정된 떠 있는 요소 — 이름 없는 편집 모드 버튼은 아님', () => {
    document.body.innerHTML = `
      <aside data-floating-key="quick_menu" style="position:fixed"><div data-floating-key="quick_menu"><button id="in">상담</button></div></aside>
      <div data-floating="fixed" style="position:fixed"><button id="edit">편집</button></div>`
    expect(floatingElementOf(document.getElementById('in'), window)?.tagName).toBe('ASIDE')
    expect(floatingElementOf(document.getElementById('edit'), window)).toBeNull()
    document.body.innerHTML = ''
  })
})

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect

function setup(editable: boolean) {
  const post = vi.fn()
  render(
    <>
      <div data-testid="btns" data-floating="" data-floating-key="buttons" style={{ position: 'fixed' }}>
        <button type="button">맨 위로</button>
      </div>
      <div data-testid="quick" data-floating="" data-floating-key="quick_menu" style={{ position: 'fixed' }} />
      <FloatingDrag editable={editable} post={post} />
    </>
  )
  const btns = screen.getByTestId('btns')
  let current = rect(300, 200, 50, 50)
  vi.spyOn(btns, 'getBoundingClientRect').mockImplementation(() => current)
  vi.spyOn(screen.getByTestId('quick'), 'getBoundingClientRect').mockReturnValue(rect(300, 40, 60, 100))
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 400 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 300 })
  return { post, btns, move: (r: DOMRect) => (current = r) }
}

describe('FloatingDrag', () => {
  it('누르고 떼면 고르기만', () => {
    const { post } = setup(true)
    fireEvent.pointerDown(screen.getByRole('button', { name: '맨 위로' }), { button: 0, clientX: 320, clientY: 220 })
    fireEvent.pointerUp(document)
    expect(post.mock.calls.at(-1)?.[0]).toMatchObject({ type: 'floating', field: 'buttons' })
    expect(post.mock.calls.at(-1)?.[0].value ?? null).toBeNull()
  })

  it('끌면 따라오고, 겹치면 빨간 테두리, 놓으면 상자를 보낸다', () => {
    const { post, btns, move } = setup(true)
    fireEvent.pointerDown(screen.getByRole('button', { name: '맨 위로' }), { button: 0, clientX: 320, clientY: 220 })
    act(() => {
      fireEvent.pointerMove(document, { clientX: 320, clientY: 100 })
    })
    expect(btns.style.translate).toBe('0px -120px')
    expect(screen.getByTestId('floating-drag-box')).toHaveAttribute('data-overlap')
    act(() => {
      fireEvent.pointerMove(document, { clientX: 100, clientY: 225 })
    })
    expect(screen.getByTestId('floating-drag-box')).not.toHaveAttribute('data-overlap')
    move(rect(80, 205, 50, 50))
    act(() => {
      fireEvent.pointerUp(document)
    })
    const sent = post.mock.calls.at(-1)?.[0]
    expect(sent).toMatchObject({ type: 'floating', field: 'buttons' })
    expect(JSON.parse(sent.value)).toEqual({ left: 80, top: 205, width: 50, height: 50, vw: 400, vh: 300 })
    expect(screen.queryByTestId('floating-drag-box')).toBeNull()
  })

  it('보기 전용이면 끌리지 않는다', () => {
    const { post, btns } = setup(false)
    fireEvent.pointerDown(screen.getByRole('button', { name: '맨 위로' }), { button: 0, clientX: 320, clientY: 220 })
    fireEvent.pointerMove(document, { clientX: 100, clientY: 100 })
    fireEvent.pointerUp(document)
    expect(btns.style.translate).toBe('')
    expect(post.mock.calls.at(-1)?.[0]).toMatchObject({ field: 'buttons' })
    expect(post.mock.calls.at(-1)?.[0].value ?? null).toBeNull()
  })
})
