import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DesignBridge } from '@/components/design/DesignBridge'
import {
  designAdminOrigins,
  designFrameAncestors,
  pickAdminOrigin,
  designKeyOf,
  distanceLines,
  designMessage,
  editKindOf,
  editedValue,
  insertSlots,
  lockedAreaOf,
  nearestSlot,
  originOf,
  parseDesignMessage,
  resolveTarget,
  targetElements,
  topSections,
  unionBox,
  reviewIdsOf,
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

  it('관리자 주소 여러 개 — 내 컴퓨터 · 배포 관리자 둘 다 허용, 목록 밖은 기본 주소로', () => {
    const extra = ' https://owner.github.io/CMS/admin/ , nope, http://admin.test:3001'
    const all = designAdminOrigins(`${ADMIN}/x`, extra)
    expect(all).toEqual([ADMIN, 'https://owner.github.io'])
    expect(designFrameAncestors(`${ADMIN}/x`, extra)).toBe(
      `frame-ancestors 'self' ${ADMIN} https://owner.github.io`,
    )
    expect(pickAdminOrigin(all, 'https://owner.github.io')).toBe('https://owner.github.io')
    expect(pickAdminOrigin(all, 'https://evil.test')).toBe(ADMIN)
    expect(pickAdminOrigin(all, null)).toBe(ADMIN)
    expect(pickAdminOrigin([], 'https://owner.github.io')).toBeNull()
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

  it('배포 관리자 주소도 — 허용한 주소마다 보내고, 목록 밖 주소의 신호는 무시한다', () => {
    vi.stubEnv('NEXT_PUBLIC_DESIGN_ADMIN_ORIGINS', 'https://owner.github.io')
    render(<DesignBridge adminUrl={`${ADMIN}/admin`} />)
    expect(postMessage).toHaveBeenCalledWith(designMessage('ready'), ADMIN)
    expect(postMessage).toHaveBeenCalledWith(designMessage('ready'), 'https://owner.github.io')

    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const select = (origin: string) =>
      act(() => {
        window.dispatchEvent(new MessageEvent('message', { origin, data: designMessage('select', 's2') }))
      })
    select('https://evil.test')
    expect(scroll).not.toHaveBeenCalled()
    select('https://owner.github.io')
    expect(scroll).toHaveBeenCalled()
    vi.unstubAllEnvs()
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

  it('AI 제안 글 미리 보기 (T-393a) — 관리자 주소에서 온 것만, 그 칸 글자만 바꾼다(목록 안 칸은 그대로)', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    const text = (sectionId: string, field: string, value: string) =>
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            origin: ADMIN,
            data: designMessage('text', sectionId, field, { value }),
          }),
        )
      })
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'http://evil.test',
          data: designMessage('text', 's1', 'main_title', { value: '해킹' }),
        }),
      )
    })
    expect(document.querySelector('h2')!.textContent).toBe('제목')
    text('s1', 'main_title', '<b>새 제목</b>')
    // HTML 로 읽지 않고 글자 그대로
    expect(document.querySelector('h2')!.textContent).toBe('<b>새 제목</b>')
    expect(document.querySelector('h2 b')).toBeNull()
    text('s2', 'slides', '바뀜')
    expect(document.querySelector('[data-field="slides.0.title"]')!.textContent).toBe('슬라이드 1')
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

describe('캔버스에서 바로 고치기 (T-270)', () => {
  const postMessage = vi.fn()
  const realParent = window.parent

  const edits = () => {
    document.body.innerHTML = `
      <div data-section-wrapper="s1">
        <h2 data-editable="text" data-field="main_title" data-section-id="s1">제목</h2>
        <p data-editable="text" data-field="body" data-section-id="s1" data-rich-text=""><b>굵게</b> 글</p>
        <img data-editable="image" data-field="bg_image_url" data-section-id="s1" src="/a.png" alt="" />
        <a href="/go" data-editable="button" data-field="cta_text" data-url-field="cta_url" data-section-id="s1">버튼</a>
        <a href="/card"><span data-field="cards.0.title" data-section-id="s1">카드</span></a>
        <div data-field="cards" data-section-id="s1"><span data-field="cards.1.title" data-section-id="s1">둘</span></div>
      </div>`
  }
  const dbl = (selector: string) =>
    act(() => {
      document.querySelector(selector)!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    })
  const fromAdmin = (data: unknown) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: ADMIN, data }))
    })
  const key = (el: Element, k: string, shiftKey = false) =>
    act(() => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true }))
    })

  beforeEach(() => {
    edits()
    postMessage.mockClear()
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
  })
  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
  })

  it('두 번 누른 곳의 종류 — 사진 · 버튼 · 링크 안 글자 · 글자, 묶음은 아님', () => {
    expect(editKindOf(document.querySelector('img'))?.kind).toBe('image')
    expect(editKindOf(document.querySelector('[data-editable=button]'))?.kind).toBe('link')
    expect(editKindOf(document.querySelector('[data-field="cards.0.title"]'))?.kind).toBe('link')
    expect(editKindOf(document.querySelector('h2'))?.kind).toBe('text')
    expect(editKindOf(document.querySelector('[data-field="cards.1.title"]'))?.kind).toBe('text')
    expect(editKindOf(document.querySelector('[data-field="cards"]'))).toBeNull()
    expect(editKindOf(document.querySelector('[data-section-wrapper]'))).toBeNull()
  })

  it('고친 값 — 서식 글은 HTML, 나머지는 글자만', () => {
    expect(editedValue(document.querySelector('p')!)).toEqual({ value: '<b>굵게</b> 글', format: 'rich' })
    // 홈페이지가 바꿔 단 링크는 원래 값으로 (T-417c)
    const rich = document.querySelector('p')!
    rich.innerHTML = '<a href="/s/preview?page=about" data-cms-href="page:about">가</a>'
    expect(editedValue(rich)).toEqual({ value: '<a href="page:about">가</a>', format: 'rich' })
    rich.innerHTML = '<b>굵게</b> 글'
    const h2 = document.querySelector('h2')!
    h2.textContent = '  새\u00a0제목 '
    expect(editedValue(h2)).toEqual({ value: '새 제목', format: 'plain' })
  })

  it('관리자가 고칠 수 있다고 알리기 전(보기 전용)에는 두 번 눌러도 고치지 않는다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    dbl('h2')
    expect(document.querySelector('h2')!.hasAttribute('data-design-editing')).toBe(false)
    fromAdmin(designMessage('mode', null, null, { value: 'view' }))
    dbl('img')
    expect(postMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'image' }), ADMIN)
  })

  it('글자: Enter 면 바뀐 값만 보내고, 안 바뀌면 보내지 않는다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    const h2 = document.querySelector('h2')!
    dbl('h2')
    expect(h2.hasAttribute('data-design-editing')).toBe(true)
    h2.textContent = '새 제목'
    key(h2, 'Enter')
    expect(h2.hasAttribute('data-design-editing')).toBe(false)
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('edit', 's1', 'main_title', { value: '새 제목', format: 'plain' }),
      ADMIN,
    )
    postMessage.mockClear()
    dbl('h2')
    key(h2, 'Enter')
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('서식 글 일부 링크 (T-417c) — 골라 ⌘K 면 관리자에게 묻고, 고르는 동안 blur 해도 끝내지 않고, 답으로 걸고 저장', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    const p = document.querySelector('p')!
    dbl('p')
    const pick = (node: Node, start: number, end: number) => {
      const range = document.createRange()
      range.setStart(node, start)
      range.setEnd(node, end)
      window.getSelection()!.removeAllRanges()
      window.getSelection()!.addRange(range)
    }
    const cmdK = () =>
      act(() => {
        p.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true }))
      })
    pick(p.lastChild!, 1, 2) // ' 글' 의 '글'
    cmdK()
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('textlink', 's1', 'body', { value: JSON.stringify({ text: '글', href: null }) }),
      ADMIN,
    )
    act(() => {
      p.dispatchEvent(new FocusEvent('blur'))
    })
    expect(p.hasAttribute('data-design-editing')).toBe(true)
    fromAdmin(designMessage('textlink', null, null, { value: 'page:about' }))
    expect(p.hasAttribute('data-design-editing')).toBe(false)
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('edit', 's1', 'body', { value: '<b>굵게</b> <a href="page:about">글</a>', format: 'rich' }),
      ADMIN,
    )

    // 링크 안을 고르면 지금 주소를 알려 주고, 빈 답이면 링크를 푼다
    dbl('p')
    pick(p.querySelector('a')!.firstChild!, 0, 1)
    cmdK()
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('textlink', 's1', 'body', { value: JSON.stringify({ text: '글', href: 'page:about' }) }),
      ADMIN,
    )
    fromAdmin(designMessage('textlink', null, null, { value: '' }))
    expect(p.innerHTML).toBe('<b>굵게</b> 글')

    // 그만두면 고치기는 이어진다 · 글자 칸(서식 아님)은 ⌘K 를 쓰지 않는다
    dbl('p')
    pick(p.lastChild!, 1, 2)
    cmdK()
    fromAdmin(designMessage('textlink', null, null, { value: null }))
    expect(p.hasAttribute('data-design-editing')).toBe(true)
    key(p, 'Escape')
    postMessage.mockClear()
    const h2 = document.querySelector('h2')!
    dbl('h2')
    pick(h2.firstChild!, 0, 1)
    act(() => {
      h2.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true }))
    })
    expect(postMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'textlink' }), ADMIN)
  })

  it('글 일부 링크 막대 (T-417c) — 몇 글자를 고르면 [🔗 링크], 누르면 ⌘K 와 같다 · 전체를 고르면 숨김', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    const p = document.querySelector('p')!
    dbl('p')
    const bar = () => document.querySelector<HTMLElement>('[data-design-linkbar]')
    expect(bar()?.style.display).toBe('none')
    const range = document.createRange()
    range.setStart(p.lastChild!, 1)
    range.setEnd(p.lastChild!, 2)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
    act(() => {
      document.dispatchEvent(new Event('selectionchange'))
    })
    expect(bar()?.style.display).toBe('flex')
    expect(bar()).toHaveTextContent('🔗 링크“글”')
    act(() => {
      bar()!.querySelector('button')!.click()
    })
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('textlink', 's1', 'body', { value: JSON.stringify({ text: '글', href: null }) }),
      ADMIN,
    )
    fromAdmin(designMessage('textlink', null, null, { value: 'page:about' }))
    // 고치기가 끝나면 막대도 없어진다
    expect(bar()).toBeNull()
  })

  it('서식을 받는 글자 칸 (T-417c) — 처음 링크를 걸면 줄바꿈을 지킨 서식 글로 보낸다', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<p data-editable="text" data-field="intro" data-section-id="s1" data-formatting="">첫 줄\n둘째 줄</p>',
    )
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    const p = document.querySelector<HTMLElement>('[data-field="intro"]')!
    dbl('[data-field="intro"]')
    const range = document.createRange()
    range.setStart(p.firstChild!, 0)
    range.setEnd(p.firstChild!, 1)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
    act(() => {
      p.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }))
    })
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('textlink', 's1', 'intro', { value: JSON.stringify({ text: '첫', href: null }) }),
      ADMIN,
    )
    fromAdmin(designMessage('textlink', null, null, { value: '#consult' }))
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('edit', 's1', 'intro', { value: '<a href="#consult">첫</a> 줄<br>둘째 줄', format: 'rich' }),
      ADMIN,
    )
    expect(p.hasAttribute('data-rich-text')).toBe(true)
    expect(p.hasAttribute('data-design-editing')).toBe(false)
  })

  it('글자: Esc 는 되돌리고, 바깥을 누르면(blur) 저장 · 서식 글은 rich', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    const h2 = document.querySelector('h2')!
    dbl('h2')
    h2.textContent = '버릴 글'
    key(h2, 'Escape')
    expect(h2.textContent).toBe('제목')
    expect(postMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'edit' }), ADMIN)

    const p = document.querySelector('p')!
    dbl('p')
    p.innerHTML = '<b>굵게</b> 새 글'
    act(() => {
      p.dispatchEvent(new FocusEvent('blur'))
    })
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('edit', 's1', 'body', { value: '<b>굵게</b> 새 글', format: 'rich' }),
      ADMIN,
    )
  })

  it('사진 · 버튼 · 링크는 관리자에게 바꾸기 창을 부탁한다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    dbl('img')
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('image', 's1', 'bg_image_url'), ADMIN)
    dbl('[data-editable=button]')
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('link', 's1', 'cta_text', { urlField: 'cta_url' }),
      ADMIN,
    )
    dbl('[data-field="cards.0.title"]')
    expect(postMessage).toHaveBeenLastCalledWith(
      designMessage('link', 's1', 'cards.0.title', { urlField: null }),
      ADMIN,
    )
  })

  it('메시지 덧붙임 값은 모양이 맞을 때만', () => {
    expect(
      parseDesignMessage({ source: 'cms-design', type: 'edit', sectionId: 's', field: 'f', value: 'v', format: 'rich' }),
    ).toEqual(designMessage('edit', 's', 'f', { value: 'v', format: 'rich' }))
    expect(
      parseDesignMessage({ source: 'cms-design', type: 'edit', value: 'x'.repeat(20001), format: 'html', urlField: 3 }),
    ).toEqual(designMessage('edit', null, null))
  })
})

describe('캔버스 단축키 (T-271)', () => {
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
  const press = (init: KeyboardEventInit, target: Element = document.body) => {
    const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    act(() => {
      target.dispatchEvent(e)
    })
    return e
  }

  it('키 → 명령', () => {
    const k = (init: Partial<KeyboardEvent>) =>
      designKeyOf({ key: '', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...init })
    expect(k({ key: 'z', metaKey: true })).toBe('undo')
    expect(k({ key: 'Z', ctrlKey: true, shiftKey: true })).toBe('redo')
    expect(k({ key: 'y', ctrlKey: true })).toBe('redo')
    expect(k({ key: 'ArrowUp', altKey: true })).toBe('up')
    expect(k({ key: 'ArrowDown', altKey: true })).toBe('down')
    expect(k({ key: 'Delete' })).toBe('delete')
    expect(k({ key: 'Escape' })).toBe('escape')
    expect(k({ key: 'a' })).toBeNull()
    expect(k({ key: 'b', metaKey: true })).toBe('bold')
    expect(k({ key: 'I', ctrlKey: true })).toBe('italic')
    expect(k({ key: 'b', metaKey: true, shiftKey: true })).toBeNull()
    expect(k({ key: 'ArrowUp' })).toBeNull()
  })

  it('캔버스에서 누른 단축키를 관리자에게 보내고 브라우저 동작은 막는다, 글자 고치는 중은 제외', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    const e = press({ key: 'z', ctrlKey: true })
    expect(e.defaultPrevented).toBe(true)
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('key', null, null, { value: 'undo' }), ADMIN)
    press({ key: 'b' })
    expect(postMessage).toHaveBeenCalledTimes(3) // ready + palette + undo
    press({ key: 'b', metaKey: true })
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('key', null, null, { value: 'bold' }), ADMIN)

    const h2 = document.querySelector('h2')!
    h2.setAttribute('data-design-editing', '')
    const inEdit = press({ key: 'Backspace' }, h2)
    expect(inEdit.defaultPrevented).toBe(false)
    // 글자를 고치는 중 ⌘B 는 그 글의 굵게(브라우저)로
    press({ key: 'b', metaKey: true }, h2)
    expect(postMessage).toHaveBeenCalledTimes(4)
  })
})

describe('블록 사이 ＋ · 잠긴 영역 · 깜빡임 (T-378a)', () => {
  const postMessage = vi.fn()
  const realParent = window.parent
  const rect = (top: number, bottom: number) =>
    ({ top, bottom, left: 0, right: 800, width: 800, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect

  const layout = () => {
    document.body.innerHTML = `
      <header id="gnb"><a href="/x">메뉴</a></header>
      <main>
        <div data-section-wrapper="a"><h2 data-field="t" data-section-id="a">A</h2>
          <div data-section-wrapper="a1">하위</div></div>
        <section data-section-root="b"><header id="inner">섹션 안 머리</header></section>
      </main>
      <footer id="foot">바닥</footer>`
    const boxes: Record<string, DOMRect> = {
      a: rect(0, 300),
      a1: rect(100, 200),
      b: rect(320, 600),
      gnb: rect(-60, 0),
      foot: rect(600, 700),
    }
    for (const el of Array.from(document.querySelectorAll('[data-section-wrapper], [data-section-root], #gnb, #foot'))) {
      const id = el.getAttribute('data-section-wrapper') ?? el.getAttribute('data-section-root') ?? el.id
      el.getBoundingClientRect = () => boxes[id]
    }
  }
  const fromAdmin = (data: unknown) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: ADMIN, data }))
    })
  const move = (y: number, target: Element = document.body) =>
    act(() => {
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY: y }))
    })

  beforeEach(() => {
    layout()
    postMessage.mockClear()
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
  })
  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
  })

  it('맨 바깥 섹션만 화면 순서로, 자리는 맨 위 · 사이 가운데 · 맨 아래', () => {
    expect(topSections(document).map((s) => s.id)).toEqual(['a', 'b'])
    const slots = insertSlots(topSections(document).map(({ id, el }) => ({ id, box: el.getBoundingClientRect() })))
    expect(slots.map((s) => [s.after, s.y])).toEqual([
      [null, 0],
      ['a', 310],
      ['b', 600],
    ])
    expect(nearestSlot(slots, 305)?.after).toBe('a')
    expect(nearestSlot(slots, 150)).toBeNull()
    expect(insertSlots([{ id: 'x', box: null }])).toEqual([])
    // 고정된 위 섹션 위로 다음 섹션이 올라오면 다음 섹션 시작점
    const overlap = insertSlots([
      { id: 'hero', box: rect(0, 900) },
      { id: 'next', box: rect(400, 1300) },
    ])
    expect(overlap[1]).toMatchObject({ after: 'hero', y: 400 })
  })

  it('섹션 밖 머리글 · 바닥글만 잠긴 영역', () => {
    expect(lockedAreaOf(document.querySelector('#gnb a'))?.kind).toBe('header')
    expect(lockedAreaOf(document.querySelector('#foot'))?.kind).toBe('footer')
    expect(lockedAreaOf(document.querySelector('#inner'))).toBeNull()
    expect(lockedAreaOf(document.querySelector('h2'))).toBeNull()
  })

  it('고칠 수 있을 때만 섹션 사이에 ＋ — 누르면 바로 위 섹션을 보낸다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    move(310)
    expect(screen.queryByRole('button', { name: '여기에 블록 넣기' })).toBeNull()
    fromAdmin(designMessage('mode', null, null, { value: 'edit' }))
    move(310)
    const plus = screen.getByRole('button', { name: '여기에 블록 넣기' })
    act(() => {
      plus.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('insert', 'a'), ADMIN)

    move(2)
    act(() => {
      screen
        .getByRole('button', { name: '맨 위에 블록 넣기' })
        .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('insert', null), ADMIN)

    // 섹션 한가운데에서는 없다
    move(450)
    expect(screen.queryByRole('button', { name: /블록 넣기/ })).toBeNull()
    // 머리글 위에서는 ＋ 가 아니라 🔒
    move(310, document.querySelector('#gnb a')!)
    expect(screen.queryByRole('button', { name: /블록 넣기/ })).toBeNull()
  })

  it('머리글에 올리면 🔒 이유, 누르면 선택을 풀고 locked 를 보낸다', () => {
    render(<DesignBridge adminUrl={ADMIN} />)
    act(() => {
      document.querySelector('#gnb a')!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    })
    expect(document.querySelector('[data-design-locked="header"]')?.textContent).toContain('🔒 머리글')
    act(() => {
      document.querySelector('#gnb a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(postMessage).toHaveBeenCalledWith(designMessage('select'), ADMIN)
    expect(postMessage).toHaveBeenLastCalledWith(designMessage('locked', null, null, { value: 'header' }), ADMIN)
  })

  it('flash — 그 섹션으로 내리고 잠깐 깜빡인 뒤 사라진다', () => {
    vi.useFakeTimers()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('flash', 'b'))
    expect(scroll).toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(50)
    })
    expect(document.querySelector('[data-design-flash="b"]')).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(document.querySelector('[data-design-flash="b"]')).toBeNull()
    vi.useRealTimers()
  })

  it('review — 확인 필요 블록에 노란 테두리, 풀리면 사라진다 (T-396b)', () => {
    vi.useFakeTimers()
    render(<DesignBridge adminUrl={ADMIN} />)
    fromAdmin(designMessage('review', null, null, { value: JSON.stringify(['a', 'b', 'none']) }))
    act(() => {
      vi.advanceTimersByTime(50)
    })
    const outlines = document.querySelectorAll('[data-design-review]')
    expect(outlines).toHaveLength(2)
    expect(outlines[0].textContent).toBe('확인 필요')
    fromAdmin(designMessage('review', null, null, { value: '[]' }))
    act(() => {
      vi.advanceTimersByTime(50)
    })
    expect(document.querySelector('[data-design-review]')).toBeNull()
    vi.useRealTimers()
    expect(reviewIdsOf('틀린 값')).toEqual([])
    expect(reviewIdsOf(JSON.stringify(['a', 3]))).toEqual(['a'])
  })

  it('새 메시지 종류도 받는다', () => {
    expect(parseDesignMessage(designMessage('insert', 'a'))?.type).toBe('insert')
    expect(parseDesignMessage(designMessage('locked', null, null, { value: 'footer' }))?.value).toBe('footer')
    expect(parseDesignMessage(designMessage('flash', 'b'))?.sectionId).toBe('b')
  })
})

describe('Option 거리 (T-407, 목업 distHtml)', () => {
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height })

  it('감싸면 네 방향 안쪽 거리, 떨어져 있으면 그 사이, 붙어 있으면 없음', () => {
    expect(distanceLines(box(100, 50, 200, 40), box(0, 0, 1440, 600)).map((l) => [l.dir, l.length])).toEqual([
      ['h', 100],
      ['h', 1140],
      ['v', 50],
      ['v', 510],
    ])
    // 오른쪽 아래로 떨어진 것
    expect(distanceLines(box(0, 0, 100, 100), box(150, 130, 50, 50)).map((l) => [l.dir, l.length])).toEqual([
      ['h', 50],
      ['v', 30],
    ])
    expect(distanceLines(box(0, 0, 100, 100), box(100, 0, 50, 100))).toEqual([])
  })

  it('키 — 판 안에서 누른 ⌘⌥C · ⌘⌥V · ⌘ / 도 관리자 명령', () => {
    const base = { metaKey: true, ctrlKey: false, shiftKey: false, altKey: true }
    expect(designKeyOf({ ...base, key: 'ç', code: 'KeyC' })).toBe('copyDesign')
    expect(designKeyOf({ ...base, key: '√', code: 'KeyV' })).toBe('pasteDesign')
    expect(designKeyOf({ ...base, altKey: false, key: '/' })).toBe('shortcuts')
  })

  it('고른 것이 있을 때 Option 을 누르는 동안만 빨간 선 · 숫자 — 마우스 밑이 없으면 섹션 기준', async () => {
    const postMessage = vi.fn()
    const realParent = window.parent
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
    document.body.innerHTML = `
      <div data-section-wrapper="s1">
        <h2 data-editable="text" data-field="main_title" data-section-id="s1">제목</h2>
      </div>`
    const wrapper = document.querySelector<HTMLElement>('[data-section-wrapper]')!
    const title = document.querySelector<HTMLElement>('h2')!
    const rect = (l: number, t: number, w: number, h: number) =>
      ({ ...box(l, t, w, h), right: l + w, bottom: t + h }) as DOMRect
    wrapper.getBoundingClientRect = () => rect(0, 0, 1440, 600)
    title.getBoundingClientRect = () => rect(100, 50, 200, 40)
    title.scrollIntoView = () => {}
    // 테두리 · 거리 자리는 매 화면 그릴 때 잰다
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 5))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id))
    try {
      render(<DesignBridge adminUrl={ADMIN} />)
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', { origin: ADMIN, data: designMessage('select', 's1', 'main_title') }),
        )
      })
      const lines = () => Array.from(document.querySelectorAll('[data-design-distance-line]')).map((el) => el.textContent)
      expect(lines()).toEqual([])
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }))
      })
      await vi.waitFor(() => expect(lines()).toEqual(['100', '1140', '50', '510']))
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }))
      })
      expect(lines()).toEqual([])
    } finally {
      vi.unstubAllGlobals()
      Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
    }
  })
})

describe('여러 개 고르기 (T-408a)', () => {
  it('Shift 로 누르면 관리자에게 더하기 · 빼기만 알리고, 관리자가 보낸 목록대로 칸마다 테두리 · "N개 고름"', async () => {
    const postMessage = vi.fn()
    const realParent = window.parent
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
    document.body.innerHTML = `
      <div data-section-wrapper="s1">
        <h2 data-editable="text" data-field="main_title" data-section-id="s1">제목</h2>
        <p data-editable="text" data-field="sub_copy" data-section-id="s1">부제</p>
      </div>`
    const rect = (l: number, t: number, w: number, h: number) =>
      ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }) as DOMRect
    const [title, sub] = Array.from(document.querySelectorAll<HTMLElement>('[data-field]'))
    title.getBoundingClientRect = () => rect(100, 50, 200, 40)
    sub.getBoundingClientRect = () => rect(100, 120, 300, 30)
    document.querySelector<HTMLElement>('[data-section-wrapper]')!.getBoundingClientRect = () => rect(0, 0, 1440, 600)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 5))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id))
    try {
      render(<DesignBridge adminUrl={ADMIN} />)
      act(() => {
        sub.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))
      })
      expect(postMessage).toHaveBeenLastCalledWith(designMessage('multi', 's1', 'sub_copy'), ADMIN)
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            origin: ADMIN,
            data: designMessage('multi', 's1', null, { value: JSON.stringify(['main_title', 'sub_copy']) }),
          }),
        )
      })
      await vi.waitFor(() => expect(document.querySelectorAll('[data-design-multi]')).toHaveLength(3))
      expect(document.querySelector('[data-design-outline-label]')?.textContent).toContain('2개 고름')
      expect(document.querySelector('[data-design-outline-label]')?.textContent).toContain('300 × 100')
      // 하나로 줄면 그 칸 하나만
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            origin: ADMIN,
            data: designMessage('multi', 's1', 'sub_copy', { value: '[]' }),
          }),
        )
      })
      await vi.waitFor(() => expect(document.querySelectorAll('[data-design-multi]')).toHaveLength(0))
      expect(document.querySelectorAll('[data-design-outline="selected"]')).toHaveLength(1)
    } finally {
      vi.unstubAllGlobals()
      Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
    }
  })
})

describe('자동 간격 묶음 틀 (T-408b)', () => {
  it('묶인 칸을 고르면 묶음 전체에 보라색 점선', async () => {
    const realParent = window.parent
    Object.defineProperty(window, 'parent', { value: { postMessage: vi.fn() }, configurable: true })
    document.body.innerHTML = `
      <div data-section-wrapper="s1">
        <h2 data-editable="text" data-field="main_title" data-section-id="s1" style='--cms-group:"g1:0:v:20"'>제목</h2>
        <p data-editable="text" data-field="sub_copy" data-section-id="s1" style='--cms-group:"g1:1:v:20"'>부제</p>
        <p data-editable="text" data-field="other" data-section-id="s1">다른 글</p>
      </div>`
    const rect = (l: number, t: number, w: number, h: number) =>
      ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }) as DOMRect
    const [title, sub, other] = Array.from(document.querySelectorAll<HTMLElement>('[data-field]'))
    title.getBoundingClientRect = () => rect(100, 50, 200, 40)
    sub.getBoundingClientRect = () => rect(100, 110, 300, 30)
    other.getBoundingClientRect = () => rect(100, 300, 100, 30)
    title.scrollIntoView = () => {}
    other.scrollIntoView = () => {}
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 5))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id))
    const select = (field: string) =>
      act(() => {
        window.dispatchEvent(new MessageEvent('message', { origin: ADMIN, data: designMessage('select', 's1', field) }))
      })
    try {
      render(<DesignBridge adminUrl={ADMIN} />)
      select('main_title')
      await vi.waitFor(() => expect(document.querySelector('[data-design-group]')).not.toBeNull())
      const frame = document.querySelector<HTMLElement>('[data-design-group]')!
      expect(frame.textContent).toBe('자동 간격 묶음')
      expect(frame.style.height).toBe(`${90 + 8}px`)
      select('other')
      await vi.waitFor(() => expect(document.querySelector('[data-design-group]')).toBeNull())
    } finally {
      vi.unstubAllGlobals()
      Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
    }
  })
})
