import { describe, expect, it } from 'vitest'
import { getFormForType } from '@/components/content/forms'
import { GenericForm } from '@/components/content/forms/GenericForm'
import { IntroForm } from '@/components/content/forms/IntroForm'
import { MapForm } from '@/components/content/forms/MapForm'
import { ServicesForm } from '@/components/content/forms/ServicesForm'

// 코드형 템플릿 섹션은 실제 칸을 보여 주는 기본 폼 (T-350, 고객 QA 2026-12-18 —
// 올리바 소개를 고쳐도 홈페이지가 그대로이던 것: 폼은 intro_text, 화면은 description)
const keys = (...k: string[]) => k.map((field_key) => ({ field_key }))

describe('getFormForType', () => {
  it('테마형 칸이면 전용 폼', () => {
    expect(getFormForType('INTRO', keys('intro_text', 'intro_image_url'))).toBe(IntroForm)
    expect(getFormForType('SERVICES', keys('section_title', 'services_list'))).toBe(ServicesForm)
    expect(getFormForType('MAP', keys('address', 'latitude', 'longitude'))).toBe(MapForm)
    // 칸이 아직 없는 새 섹션도 전용 폼
    expect(getFormForType('INTRO')).toBe(IntroForm)
  })

  it('코드형 칸(올리바 · 다이나 · 루마)이면 기본 폼', () => {
    expect(getFormForType('INTRO', keys('eyebrow', 'title', 'description'))).toBe(GenericForm)
    // 예전 폼이 잘못 저장한 intro_text 가 섞여 있어도
    expect(getFormForType('INTRO', keys('title', 'description', 'intro_text'))).toBe(GenericForm)
    expect(getFormForType('SERVICES', keys('eyebrow', 'title', 'cards'))).toBe(GenericForm)
    expect(getFormForType('MAP', keys('address', 'directions', 'parking'))).toBe(GenericForm)
  })

  it('전용 폼이 없는 종류는 기본 폼', () => {
    expect(getFormForType('SUB_HERO', keys('title'))).toBe(GenericForm)
  })
})
