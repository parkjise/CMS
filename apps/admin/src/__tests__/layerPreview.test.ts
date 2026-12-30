import { afterEach, describe, expect, it } from 'vitest'
import { widgetPreview } from '@/lib/designTree'
import { fieldLabel } from '@/lib/fieldLabels'
import { startView, WIDE_START } from '@/stores/designStore'

describe('레이어 한 줄 내용 (T-375 목업)', () => {
  it('글은 앞부분 · 태그 빼고, 길면 줄인다', () => {
    expect(widgetPreview('main_title', '<b>데이터와</b>  기술')).toEqual({ preview: '데이터와 기술', type: 'text' })
    // 글 안 링크는 붙이고 줄바꿈은 띄운다 (T-417c)
    expect(widgetPreview('title', '<a href="page:about">Pre</a>cision<br>Next')).toEqual({ preview: 'Precision Next', type: 'text' })
    expect(widgetPreview('main_title', '가'.repeat(40)).preview).toBe(`${'가'.repeat(28)}…`)
  })
  it('글 편집기 노드 JSON 은 글자만', () => {
    const doc = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '안녕' }] }] })
    expect(widgetPreview('body', doc).preview).toBe('안녕')
  })
  it('사진은 파일 이름, 목록은 개수, 주소는 그대로', () => {
    expect(widgetPreview('hero_image_url', '/templates/dyna/1.0.0/head_slide3.jpg?v=1')).toEqual({ preview: 'head_slide3.jpg', type: 'image' })
    expect(widgetPreview('slides', '[{"a":1},{"a":2}]')).toEqual({ preview: '2개', type: 'list' })
    expect(widgetPreview('cta_url', '#reservation')).toEqual({ preview: '#reservation', type: 'link' })
    expect(widgetPreview('main_title', null)).toEqual({ preview: '', type: 'text' })
  })
})

describe('이름표 없는 칸 이름', () => {
  it('영어 칸 이름 대신 비슷한 우리말', () => {
    expect(fieldLabel('background_image_url')).toBe('배경 사진')
    expect(fieldLabel('card_thumbnail')).toBe('사진')
    expect(fieldLabel('promo_link')).toBe('링크 주소')
    expect(fieldLabel('zzz')).toBe('zzz')
  })
})

describe('처음 보기', () => {
  const width = window.innerWidth
  afterEach(() => Object.defineProperty(window, 'innerWidth', { configurable: true, value: width }))
  it('넓으면 PC · 휴대폰 나란히, 좁으면 PC', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: WIDE_START })
    expect(startView()).toBe('both')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: WIDE_START - 1 })
    expect(startView()).toBe('pc')
  })
})
