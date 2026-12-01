import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DesignBridge } from '@/components/design/DesignBridge'
import {
  designFrameAncestors,
  designMessage,
  originOf,
  parseDesignMessage,
  resolveTarget,
  targetElements,
  unionBox,
} from '@/lib/designBridge'

const ADMIN = 'http://admin.test:3001'

function page() {
  document.body.innerHTML = `
    <header><a href="/x" id="menu">메뉴</a></header>
    <div data-section-wrapper="s1">
      <h2 data-editable="text" data-field="main_title" data-section-id="s1">제목</h2>
      <a href="/go" id="cta"><span>버튼</span></a>
    </div>
    <section>
      <p data-field="title" data-section-id="s2">코드형 제목</p>
      <p data-field="copy" data-section-id="s2">코드형 설명</p>
      <p data-field="slides.0.title" data-section-id="s2">슬라이드 1</p>
      <p data-field="slides.1.title" data-section-id="s2">슬라이드 2</p>
      <p data-field="slidesx" data-section-id="s2">다른 칸</p>
    </section>
    <form id="f"><button id="send">보내기</button></form>`
}

describe('designBridge 도우미 (T-269)', () => {
  beforeEach(page)

  it('위젯 · 테마 섹션 · 코드형 섹션을 찾고, 머리글은 null', () => {
    expect(resolveTarget(document.querySelector('h2'))).toEqual({ sectionId: 's1', field: 'main_title' })
    expect(resolveTarget(document.querySelector('#cta span'))).toEqual({ sectionId: 's1', field: null })
    expect(resolveTarget(document.querySelector('[data-field="copy"]'))).toEqual({
      sectionId: 's2',
      field: 'copy',
    })
    expect(resolveTarget(document.querySelector('#menu'))).toBeNull()
    expect(resolveTarget(null)).toBeNull()
  })

  it('섹션 요소 — 테마형은 감싸개, 코드형은 그 섹션 요소 전부', () => {
    expect(targetElements(document, { sectionId: 's1', field: null })).toHaveLength(1)
    expect(targetElements(document, { sectionId: 's2', field: null })).toHaveLength(5)
    // 목록 위젯은 그 안 칸 전부, 이름이 비슷한 다른 칸은 아니다
    expect(targetElements(document, { sectionId: 's2', field: 'slides' })).toHaveLength(2)
    expect(targetElements(document, { sectionId: 's2', field: 'copy' })).toHaveLength(1)
    expect(targetElements(document, { sectionId: 'none', field: null })).toHaveLength(0)
  })

  it('여러 요소를 감싸는 상자, 크기 없는 요소는 뺀다', () => {
    expect(
      unionBox([
        { top: 10, left: 20, right: 120, bottom: 40 },
        { top: 50, left: 0, right: 60, bottom: 90 },
        { top: 0, left: 0, right: 0, bottom: 0 },
      ]),
    ).toEqual({ top: 10, left: 0, width: 120, height: 80 })
    expect(unionBox([{ top: 0, left: 0, right: 0, bottom: 0 }])).toBeNull()
  })

  it('편집기 메시지만 받는다', () => {
    expect(parseDesignMessage(designMessage('select', 's1', 'main_title'))).toEqual(
      designMessage('select', 's1', 'main_title'),
    )
    expect(parseDesignMessage({ source: 'other', type: 'select' })).toBeNull()
    expect(parseDesignMessage({ source: 'cms-design', type: 'hack' })).toBeNull()
    expect(parseDesignMessage('text')).toBeNull()
    expect(parseDesignMessage({ source: 'cms-design', type: 'select', sectionId: 3 })).toEqual(
      designMessage('select', null, null),
    )
  })

  it('관리자 주소만 캔버스를 품을 수 있다', () => {
    expect(originOf('http://admin.test:3001/admin')).toBe(ADMIN)
    expect(originOf('nope')).toBeNull()
    expect(designFrameAncestors(`${ADMIN}/x`)).toBe(`frame-ancestors 'self' ${ADMIN}`)
    expect(designFrameAncestors('')).toBe("frame-ancestors 'self'")
  })
})

describe('DesignBridge 캔버스 (T-269)', () => {
  const postMessage = vi.fn()
  const realParent = window.parent

  beforeEach(() => {
    page()
    postMessage.mockClear()
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
  })
  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
  })

  it('준비되면 관리자에게 알리고, 누른 위젯을 보내며 링크는 열지 않는다', () => {
    render(<DesignBridge adminUrl={`${ADMIN}/admin`} />)
    expect(postMessage).toHaveBeenCalledWith(designMessage('ready'), ADMIN)

    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    act(() => {
      document.querySelector('#cta span')!.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(true)
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('select', 's1', null), ADMIN)

    act(() => {
      document.querySelector('h2')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('select', 's1', 'main_title'), ADMIN)
  })

  it('폼 제출도 막는다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    document.querySelector('#f')!.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)
  })

  it('관리자 주소에서 온 선택만 따르고 그 요소로 스크롤', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    render(<DesignBridge adminUrl={ADMIN} />)
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: 'http://evil.test', data: designMessage('select', 's2') }),
      )
    })
    expect(scroll).not.toHaveBeenCalled()
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: ADMIN, data: designMessage('select', 's2', 'copy') }),
      )
    })
    expect(scroll).toHaveBeenCalledTimes(1)
  })

  it('시간이 지난 미리보기는 expired 를 보낸다', () => {
    render(<DesignBridge adminUrl={ADMIN} expired />)
    expect(postMessage).toHaveBeenCalledWith(designMessage('expired'), ADMIN)
  })

  it('iframe 밖(그냥 연 미리보기)에서는 아무것도 하지 않는다', () => {
    Object.defineProperty(window, 'parent', { value: window, configurable: true })
    const { container } = render(<DesignBridge adminUrl={ADMIN} />)
    expect(container.innerHTML).toBe('')
    expect(screen.queryByText('제목')).not.toBeNull()
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.querySelector('h2')!.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(postMessage).not.toHaveBeenCalled()
  })
})
