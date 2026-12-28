import { describe, expect, it } from 'vitest'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  basicLayoutOf,
  basicValue,
  BASIC_FIELDS,
  handleValue,
  linkFrom,
  linkKindOf,
} from '@/lib/basicBlock'
import { sectionTileInfo } from '@/lib/sectionTiles'

const block = (layout: string, extra: [string, string][] = []): DraftSection =>
  ({
    id: 'b',
    section_type: 'CONTENT_BLOCK',
    settings: [['layout', layout], ...extra].map(([field_key, field_value]) => ({
      field_key,
      field_value,
    })),
  }) as unknown as DraftSection

describe('기본 블록 도우미 (T-378c)', () => {
  it('기본 블록인지 · 지금 값(모르는 값은 처음 값)', () => {
    expect(basicLayoutOf(block('common-image'))).toBe('common-image')
    expect(basicLayoutOf(block('common-heading'))).toBeNull()
    expect(basicLayoutOf(undefined)).toBeNull()
    const size = BASIC_FIELDS['common-button'][0]
    expect(basicValue(block('common-button', [['button_size', 'xl']]), size)).toBe('xl')
    expect(basicValue(block('common-button', [['button_size', 'huge']]), size)).toBe('md')
    expect(basicValue(block('common-button'), size)).toBe('md')
  })

  it('손잡이 값 — 버튼 크기 · 사진 비율 중 맞는 값만', () => {
    expect(handleValue(block('common-button'), 'button_size', 'lg')).toBe('lg')
    expect(handleValue(block('common-button'), 'button_width', 'full')).toBeNull()
    expect(handleValue(block('common-image'), 'photo_ratio', '3:4')).toBe('3:4')
    expect(handleValue(block('common-image'), 'photo_ratio', 7)).toBeNull()
    expect(handleValue(block('common-heading'), 'photo_ratio', '1:1')).toBeNull()
  })

  it('누르면 — 종류 알아보기와 주소 만들기', () => {
    expect(linkKindOf('tel:0212345678')).toBe('tel')
    expect(linkKindOf('https://pf.kakao.com/_abc')).toBe('kakao')
    expect(linkKindOf('/about')).toBe('page')
    expect(linkKindOf('https://a.com')).toBe('url')
    expect(linkKindOf('//evil.com')).toBe('url')
    expect(linkFrom('tel', '010-1234-5678')).toEqual({ url: 'tel:01012345678' })
    expect(linkFrom('tel', 'abc')).toHaveProperty('error')
    expect(linkFrom('kakao', 'https://pf.kakao.com/_x')).toEqual({ url: 'https://pf.kakao.com/_x' })
    expect(linkFrom('kakao', 'https://a.com')).toHaveProperty('error')
    expect(linkFrom('page', '//evil.com')).toHaveProperty('error')
    expect(linkFrom('url', 'javascript:alert(1)')).toHaveProperty('error')
    expect(linkFrom('url', 'https://a.com/x')).toEqual({ url: 'https://a.com/x' })
  })

  it('블록 고르기 타일 — 버튼 · 구분선 · 이미지 그림과 설명', () => {
    expect(sectionTileInfo('CONTENT_BLOCK', 'common-button').shape).toBe('button')
    expect(sectionTileInfo('CONTENT_BLOCK', 'common-divider').description).toBe('블록 사이 가로선')
    expect(sectionTileInfo('CONTENT_BLOCK', 'common-image').shape).toBe('image')
  })
})
