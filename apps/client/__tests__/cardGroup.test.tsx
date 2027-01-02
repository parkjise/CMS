import { describe, expect, it } from 'vitest'
import { cardBox, cardsCss, CARD_STAGGER_MAX } from '@/lib/cardGroup'
import { sectionStyleCss } from '@/lib/widgetStyle'

const SID = '11111111-2222-3333-4444-555555555555'
const ROOT = `[data-section-root="${SID}"]`
const G = `${ROOT} [data-style-grid]`

describe('카드 묶음 (T-411)', () => {
  it('기기별 — 줄 사이 · 카드 안 여백 · 채우기 · 세로 목록', () => {
    const css = sectionStyleCss(
      SID,
      {
        pc: { columns: 3, gap: 20, gapY: 40, cardPad: 16, cardBg: '#ffffff80' },
        mobile: { listMode: 'list' },
      },
      'code'
    )
    expect(css).toContain(
      'gap:20px !important;row-gap:40px !important'
    )
    expect(css).toMatch(
      /@media \(min-width: 768px\)\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\) !important/
    )
    expect(css).toContain('padding:16px !important;background-color:#ffffff80 !important')
    // 세로 목록은 한 줄에 하나
    expect(css).toMatch(
      /@media[^{]*\{[^}]*grid-template-columns:repeat\(1,minmax\(0,1fr\)\) !important/
    )
    expect(sectionStyleCss(SID, { pc: { cardBg: 'red', gapY: 99 } }, 'code')).not.toMatch(
      /row-gap|background-color:red/
    )
  })

  it('카드 하나 — 숨기기 · 배경 · 테두리 · 둥글기, 이상한 번호는 뺀다', () => {
    const css = cardsCss(
      null,
      {
        '0': { bg: '#f1f5f9', radius: 12, border: true },
        '3': { hidden: true },
        '01': { hidden: true },
        x: { hidden: true },
      },
      ROOT
    )
    expect(css).toContain(
      `html:not([data-design-canvas]) ${G} > :nth-child(4){display:none !important}`
    )
    expect(css).toContain(`html[data-design-canvas] ${G} > :nth-child(4){opacity:.35 !important}`)
    expect(css).toContain(
      `${cardBox(ROOT, 1)}{background-color:#f1f5f9 !important;border:1px solid var(--color-border) !important;border-radius:12px !important;overflow:hidden}`
    )
    expect(css.match(/display:none/g)).toHaveLength(1)
  })

  it('묶음 효과 — 카드마다 차례로 늦게 · 마우스 올렸을 때는 판에서 그대로', () => {
    const css = cardsCss(
      { anim: { kind: 'enter', fx: 'up', delay: 100 }, gap: 200, hover: { lift: 6 } },
      null,
      ROOT
    )
    expect(css).toContain(`${G} > :nth-child(1){--cms-anim:"enter up view 700 100 out mid once"}`)
    expect(css).toContain('cms-fx-up 700ms ease-out 100ms backwards')
    expect(css).toContain('cms-fx-up 700ms ease-out 300ms backwards')
    expect(css).toContain(`${G} > :nth-child(${CARD_STAGGER_MAX})`)
    expect(css).not.toContain(`:nth-child(${CARD_STAGGER_MAX + 1})`)
    // 늦게 시작은 4초까지
    expect(css).toContain('ease-out 4000ms backwards')
    expect(css).toContain(
      `html:not([data-design-canvas]) ${G} > *:hover{transform:translateY(-6px) !important}`
    )
    expect(css).toContain(
      `html[data-design-canvas] ${G} > .cms-hover-on{transform:translateY(-6px) !important}`
    )
    // 차례로 끄면 모두 같이
    const same = cardsCss({ anim: { kind: 'enter', fx: 'fade' }, stagger: false }, null, ROOT)
    expect(same.match(/ease-out 0ms backwards/g)).toHaveLength(CARD_STAGGER_MAX)
    // 스크롤 효과는 쓰지 않는다
    expect(cardsCss({ anim: { kind: 'scroll', sfx: 'grow' } }, null, ROOT)).toBe('')
  })

  it('섹션 디자인에 같이 나온다', () => {
    const css = sectionStyleCss(
      SID,
      { cards: { hover: { lift: 6 } }, card: { '1': { hidden: true } } },
      'code'
    )
    expect(css).toContain('[data-style-grid] > :nth-child(2){display:none !important}')
    expect(css).toContain('*:hover{transform:translateY(-6px) !important}')
  })
})
