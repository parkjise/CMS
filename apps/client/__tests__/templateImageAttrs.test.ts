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
  it('사진 칸 표시 — 경로가 없으면 달지 않는다', () => {
    expect(imageWidgetAttrs(section, { field: 'slides', index: 0, key: 'image_url' })).toEqual({
      'data-section-id': 's1',
      'data-field': 'slides.0.image_url',
      'data-editable': 'image',
    })
    expect(imageWidgetAttrs(section, { field: '' })).toEqual({})
  })
})

describe('덮개 아래 사진 찾기', () => {
  it('누른 자리 아래 사진 칸을 찾는다 — 없으면 null', async () => {
    const { imageAt } = await import('@/lib/designBridge')
    document.body.innerHTML =
      '<div id="cover"></div><img id="photo" data-editable="image" data-field="slides.0.image_url" data-section-id="s1" />'
    const cover = document.getElementById('cover')!
    const photo = document.getElementById('photo')!
    const original = document.elementsFromPoint
    document.elementsFromPoint = () => [cover, photo]
    expect(imageAt(document, 10, 10)).toBe(photo)
    document.elementsFromPoint = () => [cover]
    expect(imageAt(document, 10, 10)).toBeNull()
    document.elementsFromPoint = original
  })
})
