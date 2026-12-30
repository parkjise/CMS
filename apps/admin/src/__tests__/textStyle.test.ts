import { describe, expect, it } from 'vitest'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  clearText,
  isTextField,
  mobileSizeOf,
  setTextValue,
  spacingText,
  toggleTextFlag,
  SIDES,
  deviceValue,
  elementKindOf,
  isBold,
  joinColor,
  parseHexInput,
  setSide,
  splitColor,
  textEntryOf,
  toggleBold,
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

describe('요소 디자인 도우미 (T-406b)', () => {
  const s = section([
    ['main_title', '안녕'],
    ['hero_image_url', 'https://img.test/a.webp'],
    ['button_text', '예약'],
    ['slides', JSON.stringify([{ title: '하나', image_url: '/a.webp' }])],
  ])

  it('고른 칸의 요소 종류 — 사진 · 버튼(이름 또는 판이 알려 준 종류) · 글, 목록 묶음은 아님', () => {
    expect(elementKindOf(s, 'hero_image_url')).toBe('image')
    expect(elementKindOf(s, 'slides.0.image_url')).toBe('image')
    expect(elementKindOf(s, 'button_text')).toBe('button')
    expect(elementKindOf(s, 'main_title', 'button')).toBe('button')
    expect(elementKindOf(s, 'main_title')).toBe('text')
    expect(elementKindOf(s, 'slides')).toBeNull()
    expect(elementKindOf(s, 'other_image_url')).toBeNull()
  })

  it('색 · 투명도 나누기 · 합치기', () => {
    expect(splitColor('#11223380')).toEqual({ hex: '#112233', alpha: 50 })
    expect(splitColor('#FFF')).toEqual({ hex: '#ffffff', alpha: 100 })
    expect(splitColor('red')).toBeNull()
    expect(joinColor('#112233', 50)).toBe('#11223380')
    expect(joinColor('#112233', 100)).toBe('#112233')
    expect(parseHexInput('abc')).toBe('#aabbcc')
    expect(parseHexInput('#12345g')).toBeNull()
  })

  it('여백 한 방향 · 네 방향 같이, 비우면 지운다 · 휴대폰은 PC 값을 따른다', () => {
    let style = setSide({}, 'main_title', 'pc', 'padding', SIDES, 12)
    expect(style).toEqual({ text: { main_title: { pc: { padding: { t: 12, r: 12, b: 12, l: 12 } } } } })
    style = setSide(style, 'main_title', 'pc', 'padding', ['t', 'r', 'b', 'l'], undefined)
    expect(style).toEqual({})
    style = setTextValue({}, 'main_title', 'pc', 'w', 320)
    expect(deviceValue(textEntryOf(style, 'main_title'), 'mobile', 'w')).toEqual({ value: 320, inherited: true })
    expect(deviceValue(textEntryOf(style, 'main_title'), 'pc', 'w')).toEqual({ value: 320, inherited: false })
  })

  it('굵게 — 굵기 600 이상이면 켜진 것, 누르면 굵기를 지우고 굵게 값만', () => {
    const heavy = setTextValue({}, 'main_title', 'pc', 'weight', 700)
    expect(isBold(textEntryOf(heavy, 'main_title'))).toBe(true)
    expect(toggleBold(heavy, 'main_title')).toEqual({ text: { main_title: { pc: { bold: false } } } })
    expect(toggleBold({}, 'main_title')).toEqual({ text: { main_title: { pc: { bold: true } } } })
  })
})
