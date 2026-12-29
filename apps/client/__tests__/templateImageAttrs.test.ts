import { describe, expect, it } from 'vitest'
import { imagePath, imageWidgetAttrs } from '@/templates/shared/TemplateImage'
import type { PublicSection } from '@/lib/publicSite.types'

const section = { id: 's1' } as PublicSection

describe('템플릿 사진 — 캔버스 칸 표시 (T-270)', () => {
  it('한 칸 · 목록 안 사진 경로', () => {
    expect(imagePath({ field: 'hero_image_url' })).toBe('hero_image_url')
    expect(imagePath({ field: 'slides', index: 1, key: 'image_url' })).toBe('slides.1.image_url')
    expect(imagePath({ field: 'slides', index: 1, key: '' })).toBe('')
  })
  it('고칠 수 있는 섹션의 사진만 표시', () => {
    expect(imageWidgetAttrs(section, true, { field: 'slides', index: 0, key: 'image_url' })).toEqual({
      'data-section-id': 's1',
      'data-field': 'slides.0.image_url',
      'data-editable': 'image',
    })
    expect(imageWidgetAttrs(section, false, { field: 'hero_image_url' })).toEqual({})
    expect(imageWidgetAttrs(section, true, { field: '' })).toEqual({})
  })
})
