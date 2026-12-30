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

describe('요소 디자인 → CSS (T-406, 스튜디오 기획 16.3)', () => {
  const sel = (path: string) => `[data-section-id="${ID}"][data-field="${path}"]`

  it('굵기 · 줄 높이 · 글자 사이 · 정렬 · 투명 색 · 글 뒤 배경 · 둥글기 · 테두리 · 투명도', () => {
    const css = sectionStyleCss(ID, {
      text: {
        main_title: {
          pc: {
            weight: 600,
            bold: false,
            lineHeight: 40,
            letterSpacing: -0.5,
            align: 'center',
            color: '#11223380',
            bg: '#ffeeaa',
            radius: 12,
            border: true,
            opacity: 80,
          },
        },
      },
    })
    const s = sel('main_title')
    // 굵기가 예전 굵게보다 앞선다
    expect(css).toContain('font-weight:600 !important')
    expect(css).not.toContain('font-weight:400')
    for (const rule of [
      'line-height:40px',
      'letter-spacing:-0.5px',
      'text-align:center',
      'opacity:0.8',
      'background-color:#ffeeaa',
      'border-radius:12px',
      'border:1px solid',
    ])
      expect(css).toContain(rule)
    expect(css).toContain(`${s},${s} *{color:#11223380 !important`)
    // 배경이 있으면 줄 안 글은 상자로 (템플릿이 정한 표시는 :where 라 앞서지 않는다)
    expect(css).toContain(`:where(${s}):where(span,a){display:inline-block}`)
  })

  it('여백 · 너비 · 높이 — PC 는 모든 화면, 휴대폰은 따로 덮는다, 화면보다 넓어지지 않는다', () => {
    const css = sectionStyleCss(ID, {
      text: {
        sub_copy: {
          pc: { margin: { t: 8, b: 16 }, padding: { l: 12 }, w: 320, h: 80 },
          mobile: { margin: { t: 4 }, w: 200 },
        },
      },
    })
    const s = sel('sub_copy')
    expect(css).toContain(
      `${s}{margin-top:8px !important;margin-bottom:16px !important;padding-left:12px !important;width:320px !important;max-width:100% !important;height:80px !important}`,
    )
    expect(css).toContain(
      `@media (max-width: 767px){${s}{margin-top:4px !important;width:200px !important;max-width:100% !important}}`,
    )
  })

  it('사진 — 채우기 · 비율 고정이면 높이는 비율로', () => {
    const css = sectionStyleCss(ID, {
      text: { image_url: { pc: { fit: 'contain', ratioLock: true, w: 400, h: 300 } } },
    })
    expect(css).toContain('object-fit:contain !important')
    expect(css).toContain('aspect-ratio:400/300 !important;height:auto !important')
    expect(css).not.toContain('height:300px')
  })

  it('범위 밖 · 모양이 틀린 값은 쓰지 않는다', () => {
    const css = sectionStyleCss(ID, {
      text: {
        title: {
          pc: {
            weight: 450,
            bg: 'red;}body{x',
            margin: { t: 999, b: 'x' as never },
            w: 4,
            align: 'justify' as never,
            fit: 'fill' as never,
          },
        },
      },
    })
    expect(css).not.toContain('font-weight')
    expect(css).not.toContain('background-color')
    expect(css).not.toContain('margin')
    expect(css).not.toContain('width')
    expect(css).not.toContain('text-align')
    expect(css).not.toContain('object-fit')
  })
})
