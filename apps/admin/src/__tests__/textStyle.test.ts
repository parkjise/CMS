import { describe, expect, it } from 'vitest'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  clearText,
  isTextField,
  mobileSizeOf,
  setTextValue,
  spacingText,
  toggleTextFlag,
} from '@/lib/textStyle'

const section = (settings: [string, string][]): DraftSection =>
  ({
    id: 's',
    settings: settings.map(([field_key, field_value]) => ({ field_key, field_value, value_type: 'STRING' })),
  }) as unknown as DraftSection

describe('글자 스타일 도우미 (T-378b)', () => {
  const s = section([
    ['main_title', '안녕'],
    ['hero_image_url', 'https://a/b.webp'],
    ['cta_url', '/go'],
    ['layout', 'corp-stats'],
    ['slides', JSON.stringify([{ title: '하나', image_url: '/a.jpg' }])],
  ])

  it('글자 칸만 — 사진 · 주소 · 배치 · 목록 묶음 · 모르는 칸은 아니다', () => {
    expect(isTextField(s, 'main_title')).toBe(true)
    expect(isTextField(s, 'slides.0.title')).toBe(true)
    expect(isTextField(s, 'hero_image_url')).toBe(false)
    expect(isTextField(s, 'slides.0.image_url')).toBe(false)
    expect(isTextField(s, 'cta_url')).toBe(false)
    expect(isTextField(s, 'layout')).toBe(false)
    expect(isTextField(s, 'slides')).toBe(false)
    expect(isTextField(s, 'nope')).toBe(false)
    expect(isTextField(s, null)).toBe(false)
    expect(isTextField(undefined, 'main_title')).toBe(false)
  })

  it('값 바꾸기 · 지우기 — 빈 부분 · 칸 · text 는 남기지 않는다', () => {
    let style = setTextValue({ pc: { paddingTop: 8 } }, 'main_title', 'pc', 'size', 40)
    style = setTextValue(style, 'main_title', 'mobile', 'size', 30)
    expect(style).toEqual({ pc: { paddingTop: 8 }, text: { main_title: { pc: { size: 40 }, mobile: { size: 30 } } } })
    style = setTextValue(style, 'main_title', 'mobile', 'size', undefined)
    expect(style.text).toEqual({ main_title: { pc: { size: 40 } } })
    expect(setTextValue(style, 'main_title', 'pc', 'size', '')).toEqual({ pc: { paddingTop: 8 } })
    expect(clearText(style, 'main_title')).toEqual({ pc: { paddingTop: 8 } })
  })

  it('굵게 — 켜져 있으면 보통으로, 아니면 굵게', () => {
    const on = toggleTextFlag({}, 'main_title', 'bold')
    expect(on.text?.main_title.pc).toEqual({ bold: true })
    expect(toggleTextFlag(on, 'main_title', 'bold').text?.main_title.pc).toEqual({ bold: false })
  })

  it('휴대폰 크기 — 정한 값, 없으면 PC 의 80% (10px 아래로 안 줄임)', () => {
    expect(mobileSizeOf({ pc: { size: 50 } })).toEqual({ size: 40, auto: true })
    expect(mobileSizeOf({ pc: { size: 11 } })).toEqual({ size: 10, auto: true })
    expect(mobileSizeOf({ mobile: { size: 22 } })).toEqual({ size: 22, auto: false })
    expect(mobileSizeOf({})).toEqual({ size: null, auto: true })
  })

  it('여백 글자 — 단계 이름 · 직접 정함 · 기본', () => {
    expect(spacingText(undefined, undefined)).toBe('디자인 기본')
    expect(spacingText(80, 80)).toBe('보통 (위 80px · 아래 80px)')
    expect(spacingText(40, 100)).toBe('직접 정함 (위 40px · 아래 100px)')
    expect(spacingText(40, undefined)).toBe('직접 정함 (위 40px · 아래 기본)')
  })
})
