import type { PublicSite, PublicSnsSettings } from '@/lib/publicSite.types'

/**
 * 예시 미리보기의 SNS 주소 (T-321) — 고객이 템플릿을 고를 때 바닥글 · 빠른 메뉴 · 오시는 길이
 * 목업처럼 채워져 보이게. 각 서비스 첫 화면이라 눌러도 다른 사업체로 가지 않는다.
 * 실제 홈페이지 · 내 내용 미리보기에는 쓰지 않는다 — 입력하지 않은 SNS 는 계속 숨긴다.
 */
export const SAMPLE_SNS: PublicSnsSettings = {
  kakao_url: 'https://pf.kakao.com',
  instagram_url: 'https://www.instagram.com',
  facebook_url: 'https://www.facebook.com',
  youtube_url: 'https://www.youtube.com',
  blog_url: 'https://blog.naver.com',
  naver_url: 'https://www.naver.com',
  show_in_footer: true,
  show_floating: false,
}

/**
 * 예시 미리보기용 사이트 — 고객이 입력한 SNS · 요일별 운영시간 대신 예시 값.
 * 운영시간은 비워 두면 템플릿이 샘플 시간을 쓴다.
 */
export function sampleSiteView(site: PublicSite): PublicSite {
  return {
    ...site,
    sns_settings: SAMPLE_SNS,
    site_settings: site.site_settings ? { ...site.site_settings, weekly_hours: null } : site.site_settings,
  }
}

/** 예시 미리보기의 사이트 공통 정보 — 템플릿 샘플 + 예시 카카오 링크 */
export function sampleSiteInfo(sample: Record<string, string>): Record<string, string> {
  return { ...sample, kakao_url: SAMPLE_SNS.kakao_url ?? '' }
}
