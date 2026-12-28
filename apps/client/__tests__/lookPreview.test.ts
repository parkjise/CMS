import { describe, expect, it } from 'vitest'
import { parseLookPreview, parseLookPreviews, withLookPreview, withLookPreviews } from '@/lib/lookPreview'
import type { PublicSite } from '@/lib/publicSite.types'

// T-388b 스튜디오 모양 미리 보기 — 캔버스 주소 look=대상:모양 을 이번 그림에만 덮는다

const site = {
  sections: [
    { id: 'a', section_type: 'CONTENT_BLOCK', style: { pc: { gap: 8 }, look: 'cards' } },
    { id: 'b', section_type: 'INTRO' },
  ],
  site_settings: { floating_layout: { grouped: true, items: {}, chrome: { footer: 'simple' } } },
} as unknown as PublicSite

describe('모양 미리 보기', () => {
  it('주소 값 읽기 — 블록 id · header · footer, 틀린 값은 무시', () => {
    expect(parseLookPreview('a:list')).toEqual({ target: 'a', look: 'list' })
    expect(parseLookPreview('header:bar')).toEqual({ target: 'header', look: 'bar' })
    expect(parseLookPreview(undefined)).toBeNull()
    expect(parseLookPreview('list')).toBeNull()
    expect(parseLookPreview('a:<b>')).toBeNull()
  })

  it('블록 모양만 바꾸고 다른 디자인 · 블록은 그대로', () => {
    const out = withLookPreview(site, { target: 'a', look: 'list' })
    expect(out.sections[0].style).toEqual({ pc: { gap: 8 }, look: 'list' })
    expect(out.sections[1]).toBe(site.sections[1])
    // 원본은 그대로
    expect(site.sections[0].style).toEqual({ pc: { gap: 8 }, look: 'cards' })
    expect(withLookPreview(site, { target: 'zzz', look: 'list' })).toBe(site)
  })

  it('헤더 · 푸터는 떠 있는 요소 설정 chrome 에, 다른 쪽은 그대로', () => {
    const out = withLookPreview(site, { target: 'header', look: 'center' })
    expect(out.site_settings?.floating_layout?.chrome).toEqual({ footer: 'simple', header: 'center' })
    const bare = withLookPreview({ ...site, site_settings: null }, { target: 'footer', look: 'simple' })
    expect(bare.site_settings?.floating_layout?.chrome).toEqual({ footer: 'simple' })
  })

  it('여러 개 (T-393a AI 제안) — 쉼표로, 틀린 것만 빼고 차례로 덮는다', () => {
    expect(parseLookPreviews('a:list,header:center,bad')).toEqual([
      { target: 'a', look: 'list' },
      { target: 'header', look: 'center' },
    ])
    expect(parseLookPreviews(undefined)).toEqual([])
    const out = withLookPreviews(site, parseLookPreviews('a:list,header:center'))
    expect(out.sections[0].style).toEqual({ pc: { gap: 8 }, look: 'list' })
    expect(out.site_settings?.floating_layout?.chrome).toEqual({ footer: 'simple', header: 'center' })
    expect(withLookPreviews(site, [])).toBe(site)
  })
})
