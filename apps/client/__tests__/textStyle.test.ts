import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOBILE_TEXT_RATIO, TEXT_FONTS, mobileTextSize, sectionStyleCss } from '@/lib/widgetStyle'
import { templatePalette } from '@/lib/designBridge'

const ID = '11111111-2222-3333-4444-555555555555'

describe('글자 스타일 → CSS (T-378b)', () => {
  it('칸마다 글꼴 · 크기 · 색 · 굵게 · 기울임, 템플릿보다 앞서게', () => {
    const css = sectionStyleCss(ID, {
      text: {
        main_title: { pc: { font: 'serif', size: 48, color: '#112233', bold: false, italic: true } },
      },
    })
    const sel = `[data-section-id="${ID}"][data-field="main_title"]`
    expect(css).toContain(`${sel}{font-size:48px !important;font-weight:400 !important}`)
    expect(css).toContain(`${sel},${sel} *{font-family:${TEXT_FONTS.serif} !important;color:#112233 !important`)
    expect(css).toContain('font-style:italic !important')
  })

  it('휴대폰 크기 — 정한 값, 없으면 PC 크기를 비율대로 (10px 아래로는 안 줄임)', () => {
    expect(mobileTextSize({ pc: { size: 50 } })).toBe(Math.round(50 * MOBILE_TEXT_RATIO))
    expect(mobileTextSize({ pc: { size: 50 }, mobile: { size: 22 } })).toBe(22)
    expect(mobileTextSize({ pc: { size: 11 } })).toBe(10)
    expect(mobileTextSize({ pc: { bold: true } })).toBeNull()
    const css = sectionStyleCss(ID, { text: { 'slides.0.title': { pc: { size: 50 } } } }, 'code')
    expect(css).toContain(
      `@media (max-width: 767px){[data-section-id="${ID}"][data-field="slides.0.title"]{font-size:40px !important}}`,
    )
  })

  it('섹션 디자인과 함께, 모양이 틀린 칸 경로 · 값은 쓰지 않는다', () => {
    const css = sectionStyleCss(ID, {
      pc: { paddingTop: 40 },
      text: {
        'a"]{x}': { pc: { bold: true } },
        title: { pc: { color: 'red;}body{x', size: 999, font: 'comic' as never } },
      },
    })
    expect(css).toContain('padding-top')
    expect(css).not.toContain('a"]')
    expect(css).not.toContain('red')
    expect(css).not.toContain('999')
    expect(css).not.toContain('data-field="title"')
  })
})

describe('템플릿 색 견본 (T-378b)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('정의된 색만, 겹치지 않게 #RRGGBB 로 (투명은 뺀다)', () => {
    document.body.innerHTML = '<div data-template="dyna"></div>'
    const colors: Record<string, string> = {
      '--cb-primary': 'rgb(0, 102, 255)',
      '--cb-text': 'rgb(17, 17, 17)',
      '--color-primary': 'rgb(0, 102, 255)',
    }
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const name = (el as HTMLElement).style.color.match(/var\((--[\w-]+)/)?.[1] ?? ''
      return { color: colors[name] ?? 'rgba(0, 0, 0, 0)' } as CSSStyleDeclaration
    })
    expect(templatePalette(document)).toEqual(['#0066ff', '#111111'])
    // 재 본 span 은 남기지 않는다
    expect(document.querySelector('[data-template] span')).toBeNull()
  })
})
