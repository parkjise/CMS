import { describe, expect, it } from 'vitest'
import { KAKAO_BUTTON_TEMPLATES, snsShown } from '@/templates/shared/snsDisplay'

describe('코드형 템플릿 SNS 노출 위치 (T-331)', () => {
  it('저장한 적 없으면 둘 다 보인다 — 관리자 기본값과 같게', () => {
    expect(snsShown(null)).toEqual({ footer: true, floating: true })
  })

  it('끈 것만 숨긴다', () => {
    const base = { kakao_url: null, instagram_url: null, facebook_url: null, youtube_url: null, blog_url: null, naver_url: null }
    expect(snsShown({ ...base, show_in_footer: false })).toEqual({ footer: false, floating: true })
    expect(snsShown({ ...base, show_floating: false })).toEqual({ footer: true, floating: false })
  })

  it('빠른 메뉴가 없는 올리바만 공통 카카오톡 버튼', () => {
    expect([...KAKAO_BUTTON_TEMPLATES]).toEqual(['oliva'])
  })
})
