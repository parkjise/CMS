import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DesignBridge } from '@/components/design/DesignBridge'
import { applyLiveStyle, designMessage } from '@/lib/designBridge'
import { sectionStyleCss } from '@/lib/widgetStyle'

// 섹션 디자인 → CSS · 기기별 (T-272, PM-04)

const ID = '11111111-2222-3333-4444-555555555555'
const S = `[data-section-wrapper="${ID}"]`

describe('sectionStyleCss', () => {
  it('PC 기본 + 태블릿 · 휴대폰 미디어 쿼리 덮어쓰기', () => {
    const css = sectionStyleCss(ID, {
      pc: { paddingTop: 40, paddingBottom: 8, textAlign: 'center', bgColor: '#112233', minHeight: 300 },
      tablet: { paddingTop: 24 },
      mobile: { hidden: true },
    })
    expect(css).toBe(
      `${S} > section{padding-top:40px;padding-bottom:8px;min-height:300px;text-align:center;background-color:#112233}` +
        `@media (max-width: 1023px){${S} > section{padding-top:24px}}` +
        `@media (max-width: 767px){${S}{display:none}}`,
    )
  })

  it('글자 · 목록 · 카드 · 사진 배치 · 버튼 색', () => {
    const css = sectionStyleCss(ID, {
      pc: {
        titleSize: 40,
        titleWeight: 800,
        lineHeight: 1.8,
        textColor: '#fff',
        columns: 2,
        gap: 12,
        cardBorder: false,
        cardShadow: 'md',
        cardRadius: 16,
        mediaPosition: 'right',
        mediaRatio: '16:9',
        accent: '#ff0000',
      },
    })
    expect(css).toContain(`${S} > section :is(h1,h2){font-size:40px;font-weight:800}`)
    expect(css).toContain(`${S} > section p{line-height:1.8}`)
    expect(css).toContain('color:#fff')
    expect(css).toContain(`${S} > section [data-style-grid]{gap:12px}`)
    // PC 칸 수는 태블릿까지 — 휴대폰은 템플릿 기본 (T-416 M3)
    expect(css).toContain(`@media (min-width: 768px){${S} > section [data-style-grid]{grid-template-columns:repeat(2,minmax(0,1fr))}}`)
    expect(css).toContain('border:none;box-shadow:0 6px 16px rgba(0,0,0,.14);border-radius:16px;overflow:hidden')
    expect(css).toContain(':is([data-style-media-row] > [data-editable="image"],[data-style-media]){order:2}')
    expect(css).toContain('aspect-ratio:16/9')
    expect(css).toContain(':is([data-style-button],[data-editable="button"]){background-color:#ff0000;border-color:#ff0000}')
  })

  it('배경 사진 + 어둡게', () => {
    expect(sectionStyleCss(ID, { pc: { bgImage: '/media/a.png', overlay: 40 } })).toContain(
      'background-image:linear-gradient(rgba(0,0,0,0.4),rgba(0,0,0,0.4)),url("/media/a.png")',
    )
  })

  it('모양이 틀린 값 · CSS 를 깨는 값은 버린다', () => {
    expect(
      sectionStyleCss(ID, {
        pc: {
          bgColor: 'red;}body{display:none',
          bgImage: 'x");}body{',
          paddingTop: 9999,
          textAlign: 'justify',
          columns: 'all',
          cardShadow: 'huge',
        } as never,
      }),
    ).toBe('')
    expect(sectionStyleCss('"]{}body{', { pc: { paddingTop: 1 } })).toBe('')
    expect(sectionStyleCss(ID, null)).toBe('')
    expect(sectionStyleCss(ID, { desktop: { paddingTop: 1 } })).toBe('')
  })
})

describe('코드형 템플릿 (T-274, G-2)', () => {
  const R = `:is([data-section-root="${ID}"]:not([data-section-contents]),[data-section-root="${ID}"][data-section-contents] > *)`
  const H = `[data-section-root="${ID}"]`
  it('섹션 맨 바깥 요소를 직접 — 템플릿 SCSS 보다 앞서게 !important', () => {
    const css = sectionStyleCss(ID, { pc: { paddingTop: 10, columns: 3 }, mobile: { hidden: true } }, 'code')
    expect(css).toContain(`${R}{padding-top:10px !important}`)
    expect(css).toContain(`${R} [data-style-grid]{display:grid !important;grid-template-columns:repeat(3,minmax(0,1fr)) !important}`)
    expect(css).toContain(`@media (max-width: 767px){${H}{display:none !important}}`)
  })
  it('PC 칸 수만 정하면 휴대폰은 템플릿 기본, 휴대폰 칸 수를 정하면 그 값 (T-416 M3)', () => {
    const pcOnly = sectionStyleCss(ID, { pc: { columns: 4 } }, 'code')
    expect(pcOnly).toBe(
      `@media (min-width: 768px){${R} [data-style-grid]{display:grid !important;grid-template-columns:repeat(4,minmax(0,1fr)) !important}}`,
    )
    const both = sectionStyleCss(ID, { pc: { columns: 4 }, mobile: { columns: 1 } }, 'code')
    expect(both).toContain(
      `@media (max-width: 767px){${R} [data-style-grid]{display:grid !important;grid-template-columns:repeat(1,minmax(0,1fr)) !important}}`,
    )
    // 세로 목록 · 슬라이드는 휴대폰에도 (한 줄에 하나 · 보이는 수)
    expect(sectionStyleCss(ID, { pc: { columns: 3, listMode: 'slide' } }, 'code')).not.toContain('min-width: 768px')
  })
  it('배경 사진의 여러 선언에도 각각 !important', () => {
    const css = sectionStyleCss(ID, { pc: { bgImage: '/a.png' } }, 'code')
    expect(css).toContain('url("/a.png") !important;background-size:cover !important;background-position:center !important')
  })
  it('세미콜론 · 중괄호가 든 사진 주소는 버린다', () => {
    expect(sectionStyleCss(ID, { pc: { bgImage: '/a;b' } }, 'code')).toBe('')
    expect(sectionStyleCss(ID, { pc: { bgImage: '/a}b' } })).toBe('')
    expect(sectionStyleCss(ID, { pc: { bgImage: '/a\\b' } })).toBe('')
  })
})

describe('캔버스 디자인 바로 보기 (T-272)', () => {
  const postMessage = vi.fn()
  const realParent = window.parent
  beforeEach(() => {
    document.body.innerHTML = `<div data-section-wrapper="${ID}"><section>본문</section></div>`
    Object.defineProperty(window, 'parent', { value: { postMessage }, configurable: true })
  })
  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: realParent, configurable: true })
  })

  it('섹션 스타일 태그를 만들고 바꾼다', () => {
    applyLiveStyle(document, ID, 'a{b:c}')
    applyLiveStyle(document, ID, 'x{y:z}')
    const tags = document.querySelectorAll(`[data-section-style="${ID}"]`)
    expect(tags).toHaveLength(1)
    expect(tags[0].textContent).toBe('x{y:z}')
    applyLiveStyle(document, 'none', 'q{}')
    expect(document.querySelectorAll('style')).toHaveLength(1)
  })

  it('관리자가 보낸 style 메시지로 바로 바뀐다', () => {
    render(<DesignBridge adminUrl="http://admin.test" />)
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'http://admin.test',
          data: designMessage('style', ID, null, { value: JSON.stringify({ pc: { paddingTop: 12 } }) }),
        }),
      )
    })
    expect(document.querySelector(`[data-section-style="${ID}"]`)?.textContent).toBe(
      `${S} > section{padding-top:12px}`,
    )
  })
})

describe('SectionRenderer 디자인 적용 (T-272)', () => {
  it('섹션 감싸개 안에 그 섹션 스타일시트, 디자인이 없으면 태그 없음', async () => {
    const { SectionRenderer } = await import('@/components/sections/SectionRenderer')
    const base = { id: ID, section_type: 'INTRO', label: '소개', display_order: 0, is_active: true, settings: [] }
    const { container, rerender } = render(
      <SectionRenderer section={{ ...base, style: { pc: { paddingTop: 10 } } }} tenantSlug="demo" />,
    )
    expect(container.querySelector(`${S} > style[data-section-style="${ID}"]`)?.textContent).toBe(
      `${S} > section{padding-top:10px}`,
    )
    rerender(<SectionRenderer section={base} tenantSlug="demo" />)
    expect(container.querySelector('style')).toBeNull()
  })
})
