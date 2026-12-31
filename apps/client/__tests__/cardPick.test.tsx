import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { CardOutlines } from '@/components/design/CardOutlines'
import {
  CARDS_FIELD,
  cardField,
  cardOf,
  parseCardField,
  pickTarget,
  targetElements,
  targetKindLabel,
} from '@/lib/designBridge'

const SID = '11111111-2222-3333-4444-555555555555'

const page = () => {
  document.body.innerHTML = `
    <section data-section-root="${SID}">
      <h2 data-section-id="${SID}" data-field="title">제목</h2>
      <ul data-style-grid>
        <li><h3 data-section-id="${SID}" data-field="cards.0.title">하나</h3><p class="pad">빈 곳</p></li>
        <li><h3 data-section-id="${SID}" data-field="cards.1.title">둘</h3></li>
        <li><h3 data-section-id="${SID}" data-field="cards.2.title">셋</h3></li>
      </ul>
    </section>`
  return {
    title: document.querySelector('[data-field="title"]') as Element,
    t0: document.querySelector('[data-field="cards.0.title"]') as Element,
    pad0: document.querySelector('.pad') as Element,
    t1: document.querySelector('[data-field="cards.1.title"]') as Element,
  }
}

describe('판에서 카드 고르기 (T-411b)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('카드 칸 이름 읽기', () => {
    expect(parseCardField(CARDS_FIELD)).toBe('all')
    expect(parseCardField(cardField(2))).toBe(2)
    expect(parseCardField('cards.0.title')).toBeNull()
    expect(parseCardField('@card.x')).toBeNull()
  })

  it('처음엔 묶음 → 한 번 더 누르면 그 카드 → 또 누르면 칸, 다른 카드는 바로 카드 하나', () => {
    const { title, t0, pad0, t1 } = page()
    expect(cardOf(t0)).toMatchObject({ sectionId: SID, index: 0 })
    expect(cardOf(title)).toBeNull()
    // 카드 밖은 그대로
    expect(pickTarget(title, null)).toEqual({ sectionId: SID, field: 'title' })
    const group = pickTarget(t0, null)
    expect(group).toEqual({ sectionId: SID, field: CARDS_FIELD })
    const one = pickTarget(t0, group)
    expect(one).toEqual({ sectionId: SID, field: '@card.0' })
    expect(pickTarget(t0, one)).toEqual({ sectionId: SID, field: 'cards.0.title' })
    // 칸이 아닌 곳은 카드 그대로
    expect(pickTarget(pad0, one)).toEqual({ sectionId: SID, field: '@card.0' })
    // 그 카드 안 칸을 고른 채면 칸끼리
    expect(pickTarget(pad0, { sectionId: SID, field: 'cards.0.title' })).toEqual({
      sectionId: SID,
      field: '@card.0',
    })
    // 다른 카드는 카드 하나로
    expect(pickTarget(t1, one)).toEqual({ sectionId: SID, field: '@card.1' })
    expect(pickTarget(t1, { sectionId: SID, field: 'cards.0.title' })).toEqual({
      sectionId: SID,
      field: CARDS_FIELD,
    })
    // ⌘ · Ctrl 은 바로 칸
    expect(pickTarget(t1, null, true)).toEqual({ sectionId: SID, field: 'cards.1.title' })
  })

  it('판에서 보이는 곳 · 이름표', () => {
    page()
    const grids = targetElements(document, { sectionId: SID, field: CARDS_FIELD })
    expect(grids.map((g) => g.tagName)).toEqual(['UL'])
    const card = targetElements(document, { sectionId: SID, field: '@card.1' })
    expect(card[0].textContent).toBe('둘')
    expect(targetElements(document, { sectionId: SID, field: '@card.9' })).toEqual([])
    expect(targetKindLabel(grids[0], CARDS_FIELD)).toBe('카드 묶음 · 3개')
    expect(targetKindLabel(card[0], '@card.1')).toBe('카드 2 · 이 카드만')
  })

  it('다른 카드에 점선 — 고른 카드는 빼고', () => {
    page()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
    for (const el of Array.from(document.querySelectorAll('li'))) {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        top: 10,
        left: 10,
        width: 100,
        height: 50,
        right: 110,
        bottom: 60,
        x: 10,
        y: 10,
        toJSON: () => ({}),
      })
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const { container, rerender } = render(
      <CardOutlines selected={{ sectionId: SID, field: '@card.0' }} />,
      {
        container: host,
      }
    )
    expect(container.querySelectorAll('[data-design-card-also]')).toHaveLength(2)
    rerender(<CardOutlines selected={{ sectionId: SID, field: 'title' }} />)
    expect(container.querySelectorAll('[data-design-card-also]')).toHaveLength(0)
  })
})
