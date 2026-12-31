import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { AnimBadges } from '@/components/design/AnimBadges'
import {
  CANVAS_ATTR,
  HOVER_ON,
  HOVER_SHADOW,
  hoverCss,
  hoverDecl,
  readHover,
  readHovers,
} from '@/lib/fieldHover'
import { sectionStyleCss } from '@/lib/widgetStyle'

const SID = '11111111-2222-3333-4444-555555555555'
const SEL = `[data-section-id="${SID}"][data-field="title"]`

describe('마우스 올렸을 때 값 (T-410)', () => {
  it('범위 밖은 끝값, 바뀌는 게 없으면 없음, 이상한 칸 경로는 뺀다', () => {
    expect(readHover({ lift: 90, scale: 99, shadow: true, darken: -3 })).toEqual({
      lift: 40,
      scale: 100,
      shadow: true,
      darken: 0,
    })
    expect(readHover({ lift: 0, scale: 100 })).toBeNull()
    expect(readHover('x')).toBeNull()
    expect(
      Object.keys(
        readHovers({ title: { lift: 6 }, 'x"]{}': { lift: 6 }, 'items.0.image': { scale: 110 } })
      )
    ).toEqual(['title', 'items.0.image'])
  })

  it('바뀐 모습 — 떠오르기 · 커지기 · 그림자 · 진하게', () => {
    expect(hoverDecl({ lift: 6, scale: 102, shadow: true, darken: 8 })).toBe(
      `transform:translateY(-6px) scale(1.02) !important;box-shadow:${HOVER_SHADOW} !important;filter:brightness(0.92) !important`
    )
    expect(hoverDecl({ lift: 0, scale: 110, shadow: false, darken: 0 })).toBe(
      'transform:scale(1.1) !important'
    )
  })

  it('홈페이지는 마우스 기기에서만 · 판은 올려도 그대로, [올렸을 때 보기]만', () => {
    const css = hoverCss(SID, { title: { lift: 6, scale: 100, shadow: false, darken: 0 } })
    expect(css).toContain(`${SEL}{--cms-hover:"1"}`)
    expect(css).toContain(
      `@media (hover:hover){html:not([${CANVAS_ATTR}]) ${SEL}{transition:transform .25s ease,box-shadow .25s ease,filter .25s ease}` +
        `html:not([${CANVAS_ATTR}]) ${SEL}:hover{transform:translateY(-6px) !important}}`
    )
    expect(css).toContain(
      `@media (prefers-reduced-motion:reduce){${SEL}{transition:none !important}}`
    )
    expect(css).toContain(
      `html[${CANVAS_ATTR}] ${SEL}.${HOVER_ON}{transform:translateY(-6px) !important}`
    )
    expect(hoverCss('bad id', { title: { lift: 6 } })).toBe('')
    // 스크롤 효과가 있는 칸은 떠오르기 · 커지기를 빼고 그림자 · 진하게만
    const both = hoverCss(
      SID,
      {
        title: { lift: 6, scale: 102, shadow: true, darken: 0 },
        desc: { lift: 6, scale: 100, shadow: false, darken: 0 },
      },
      { title: { kind: 'scroll', sfx: 'parallax' }, desc: { kind: 'scroll', sfx: 'grow' } }
    )
    expect(both).toContain(`${SEL}:hover{box-shadow:${HOVER_SHADOW} !important}}`)
    expect(both).not.toContain('data-field="desc"')
    expect(sectionStyleCss(SID, { hover: { title: { lift: 6 } } })).toContain(
      ':hover{transform:translateY(-6px) !important}'
    )
  })
})

describe('판 "↖ 올리면 바뀜" 표시 (T-410)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('표시를 직접 단 칸 아래에만', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
    document.body.innerHTML = `
      <a data-section-id="${SID}" data-field="cta" style='--cms-hover:"1"'>버튼</a>
      <p data-section-id="${SID}" data-field="desc">설명</p>`
    for (const el of Array.from(document.querySelectorAll('[data-field]'))) {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        top: 100,
        left: 20,
        width: 300,
        height: 40,
        right: 320,
        bottom: 140,
        x: 20,
        y: 100,
        toJSON: () => ({}),
      })
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const { container } = render(<AnimBadges />, { container: host })
    const marks = Array.from(container.querySelectorAll('[data-design-hover]'))
    expect(marks.map((x) => x.textContent)).toEqual(['↖ 올리면 바뀜'])
    expect((marks[0] as HTMLElement).style.top).toBe('142px')
  })
})
