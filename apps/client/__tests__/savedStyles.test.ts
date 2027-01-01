import { describe, expect, it } from 'vitest'
import type { SavedStyles } from '@cms/types'
import { savedStylesCss } from '@/lib/savedStyles'
import { sectionStyleCss } from '@/lib/widgetStyle'

// 저장한 스타일 (T-414, 스튜디오 기획 16.3)
const ID = '0b6f6d6e-4d55-4a8e-9a8f-1c2b3d4e5f60'

const STYLES: SavedStyles = {
  colors: [
    { id: 'c1', name: '주 색', value: '#1d4ed8' },
    { id: 'c2', name: '보조 색', value: '#0f172a' },
    { id: 'c3', name: '바탕', value: '#ffffff' },
    { id: 'c4', name: '강조', value: '#f59e0b' },
  ],
  texts: [
    {
      id: 'title',
      name: '큰 제목',
      font: 'serif',
      size: 56,
      mobileSize: 32,
      weight: 700,
      lineHeight: 68,
      letterSpacing: -1,
      color: '@c2',
    },
    {
      id: 'heading',
      name: '중간 제목',
      font: 'sans',
      size: 36,
      mobileSize: 24,
      weight: 700,
      lineHeight: 46,
      letterSpacing: -0.5,
      color: '#111111',
    },
    {
      id: 'body',
      name: '본문',
      font: 'sans',
      size: 16,
      mobileSize: 15,
      weight: 400,
      lineHeight: 26,
      letterSpacing: 0,
      color: '#333333',
    },
    {
      id: 'small',
      name: '작은 글',
      font: 'mono',
      size: 13,
      mobileSize: 12,
      weight: 400,
      lineHeight: 20,
      letterSpacing: 0,
      color: '#666666',
    },
  ],
}

describe('사이트 전체 값', () => {
  it('색 · 글자 스타일을 템플릿 바깥 CSS 값으로', () => {
    const css = savedStylesCss(STYLES)
    expect(css.startsWith('[data-template]{')).toBe(true)
    expect(css).toContain('--cms-c1:#1d4ed8')
    expect(css).toContain('--cms-t-title-size:56px')
    expect(css).toContain('--cms-t-title-msize:32px')
    expect(css).toContain('--cms-t-title-ls:-1px')
    expect(css).toContain('--cms-t-heading-weight:700')
    // 글자 스타일 색이 저장한 색을 따른다
    expect(css).toContain('--cms-t-title-color:var(--cms-c2)')
    expect(css).toContain("--cms-t-title-font:'Noto Serif KR'")
  })

  it('없거나 모양이 틀린 값은 버린다', () => {
    expect(savedStylesCss(null)).toBe('')
    expect(savedStylesCss(undefined)).toBe('')
    const bad = {
      colors: [
        { id: 'c1', name: 'x', value: 'red;}body{display:none' },
        { id: 'c9', name: 'x', value: '#000000' },
      ],
      texts: [{ ...STYLES.texts[0], size: 999, color: 'url(x)', font: 'comic' }],
    } as unknown as SavedStyles
    const css = savedStylesCss(bad)
    expect(css).not.toContain('red')
    expect(css).not.toContain('c9')
    expect(css).not.toContain('title-size')
    expect(css).not.toContain('title-color')
    expect(css).not.toContain('title-font')
    expect(css).toContain('--cms-t-title-weight:700')
  })
})

describe('연결한 글 · 버튼', () => {
  it('색 · 배경 "@c1" 은 저장한 색을 따른다', () => {
    const css = sectionStyleCss(ID, { text: { title: { pc: { color: '@c1', bg: '@c4' } } } })
    expect(css).toContain('color:var(--cms-c1) !important')
    expect(css).toContain('background-color:var(--cms-c4) !important')
  })

  it('글자 스타일 — 크기 · 굵기 · 줄 높이 · 글자 사이 · 글꼴 · 색 · 휴대폰 크기', () => {
    const css = sectionStyleCss(ID, { text: { title: { pc: { preset: 'heading' } } } })
    const sel = `[data-section-id="${ID}"][data-field="title"]`
    expect(css).toContain(`${sel}{font-size:var(--cms-t-heading-size) !important`)
    expect(css).toContain('font-weight:var(--cms-t-heading-weight) !important')
    expect(css).toContain('line-height:var(--cms-t-heading-lh) !important')
    expect(css).toContain('letter-spacing:var(--cms-t-heading-ls) !important')
    expect(css).toContain('font-family:var(--cms-t-heading-font) !important')
    expect(css).toContain('color:var(--cms-t-heading-color) !important')
    expect(css).toContain(
      `@media (max-width: 767px){${sel}{font-size:var(--cms-t-heading-msize) !important}}`
    )
  })

  it('이 칸에 따로 준 값이 글자 스타일보다 뒤에 와서 이긴다', () => {
    const css = sectionStyleCss(ID, {
      text: { title: { pc: { preset: 'body', size: 20, color: '#ff0000' } } },
    })
    expect(css.indexOf('font-size:20px')).toBeGreaterThan(
      css.indexOf('font-size:var(--cms-t-body-size)')
    )
    expect(css.indexOf('color:#ff0000')).toBeGreaterThan(
      css.indexOf('color:var(--cms-t-body-color)')
    )
  })

  it('모르는 연결은 버린다', () => {
    const css = sectionStyleCss(ID, {
      text: { title: { pc: { preset: 'huge', color: '@c7', bg: '@title' } } },
    } as never)
    expect(css).not.toContain('var(--cms')
  })
})

describe('판 — 지금 모양 재기 · 바로 보이기 (T-414b)', () => {
  it('글 · 버튼 칸 모양을 잰다 — 사진 · 빈 칸은 뺀다', async () => {
    const { measureLooks } = await import('@/lib/boardLooks')
    document.body.innerHTML = `
      <div data-template="dyna">
        <h2 data-section-id="${ID}" data-field="title" style="font-size:40px;font-weight:700;line-height:48px;letter-spacing:-1px;color:rgb(17, 17, 17)">큰 제목</h2>
        <a data-section-id="${ID}" data-field="cta" data-editable="button" style="background-color:rgb(29, 78, 216)">문의하기</a>
        <img data-section-id="${ID}" data-field="image" alt="" />
        <p data-section-id="${ID}" data-field="empty"></p>
      </div>`
    // jsdom 은 자리를 계산하지 않는다 — 보이는 것으로
    const rect = { width: 100, height: 20, top: 0, left: 0, right: 100, bottom: 20, x: 0, y: 0, toJSON: () => ({}) }
    for (const el of Array.from(document.querySelectorAll('[data-field]'))) el.getBoundingClientRect = () => rect as DOMRect
    const looks = measureLooks(document)
    expect(looks.texts).toHaveLength(2)
    expect(looks.texts[0]).toMatchObject({ kind: 'text', tag: 'h2', size: 40, weight: 700, lh: 48, ls: -1, color: '#111111' })
    expect(looks.texts[1]).toMatchObject({ kind: 'button', bg: '#1d4ed8' })
  })

  it('저장한 스타일 태그를 만들고, 바꾸고, 틀린 값이면 비운다', async () => {
    const { applySavedStyles } = await import('@/lib/boardLooks')
    document.body.innerHTML = '<div data-template="dyna"><main></main></div>'
    applySavedStyles(document, JSON.stringify(STYLES))
    const tag = document.querySelector('style[data-saved-styles]')
    expect(tag?.parentElement?.getAttribute('data-template')).toBe('dyna')
    expect(tag?.textContent).toContain('--cms-c1:#1d4ed8')
    applySavedStyles(document, JSON.stringify({ ...STYLES, colors: [{ ...STYLES.colors[0], value: '#000000' }] }))
    expect(document.querySelectorAll('style[data-saved-styles]')).toHaveLength(1)
    expect(tag?.textContent).toContain('--cms-c1:#000000')
    applySavedStyles(document, '{not json')
    expect(tag?.textContent).toBe('')
  })
})
