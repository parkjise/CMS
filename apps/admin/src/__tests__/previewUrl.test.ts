import { describe, expect, it } from 'vitest'
import { buildSectionDraftUrl, buildTemplatePreviewUrl, MISSING_SLUG_MESSAGE } from '@/lib/previewUrl'

describe('buildTemplatePreviewUrl (T-057)', () => {
  it('slug/preview?tpl= 형태의 URL을 만든다', () => {
    const url = buildTemplatePreviewUrl('my-shop', 'tpl-123')
    expect(url).toContain('/my-shop/preview?tpl=tpl-123')
  })

  it('slug와 templateId를 URL 인코딩한다', () => {
    const url = buildTemplatePreviewUrl('가게 이름', 'a/b?c')
    expect(url).toContain(encodeURIComponent('가게 이름'))
    expect(url).toContain(encodeURIComponent('a/b?c'))
    // 인코딩되지 않은 원본 특수문자는 쿼리/경로에 노출되지 않는다
    expect(url).not.toContain('가게 이름')
  })

  it('base URL 끝의 슬래시 중복을 제거한다', () => {
    const url = buildTemplatePreviewUrl('shop', 't1')
    expect(url).not.toContain('//shop')
  })

  it('지금 쓰는 템플릿은 내 내용으로 (content=mine, T-317)', () => {
    expect(buildTemplatePreviewUrl('shop', 'TPL_DYNA', true)).toMatch(/preview\?tpl=TPL_DYNA&content=mine$/)
    expect(buildTemplatePreviewUrl('shop', 'TPL_DYNA')).not.toContain('content=')
  })
})

describe('사업체 주소가 없을 때 (T-319a)', () => {
  it('주소 없는 미리보기(홈페이지 404)를 만들지 않고 안내 문구를 던진다', () => {
    expect(() => buildSectionDraftUrl('', 'tok', 'home')).toThrow()
    try {
      buildSectionDraftUrl('', 'tok', 'home')
    } catch (e) {
      expect(e).toBe(MISSING_SLUG_MESSAGE)
    }
  })
})
