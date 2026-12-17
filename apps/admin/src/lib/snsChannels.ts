/**
 * SNS 설정 화면 (AD-03, T-331 — SNS 기획서 v1.0) — 채널 목록 · 주소 형식 · 템플릿별 노출 위치.
 */

export const SNS_CHANNEL_KEYS = [
  'instagram_url',
  'facebook_url',
  'youtube_url',
  'blog_url',
  'naver_url',
  'kakao_url',
] as const

export type SnsChannelKey = (typeof SNS_CHANNEL_KEYS)[number]
export type SnsChannelValues = Record<SnsChannelKey, string>

export const EMPTY_CHANNELS: SnsChannelValues = {
  instagram_url: '',
  facebook_url: '',
  youtube_url: '',
  blog_url: '',
  naver_url: '',
  kakao_url: '',
}

export const SNS_CHANNEL_LABEL: Record<SnsChannelKey, string> = {
  instagram_url: '인스타그램',
  facebook_url: '페이스북',
  youtube_url: '유튜브',
  blog_url: '네이버 블로그',
  naver_url: '네이버 플레이스',
  kakao_url: '카카오톡 채널',
}

/** 빈 칸에 흐리게 보이는 예시 — 저장하지 않는다 */
export const SNS_CHANNEL_EXAMPLE: Record<SnsChannelKey, string> = {
  instagram_url: 'https://www.instagram.com/…',
  facebook_url: 'https://www.facebook.com/…',
  youtube_url: 'https://www.youtube.com/@…',
  blog_url: 'https://blog.naver.com/…',
  naver_url: 'https://map.naver.com/…',
  kakao_url: 'https://pf.kakao.com/…',
}

export const URL_FORMAT_ERROR = 'https://를 포함한 전체 주소를 입력해 주세요.'

/** http · https 주소인지, 호스트가 있는지 — 서버도 같은 규칙으로 다시 확인한다 */
export function isValidSnsUrl(value: string): boolean {
  const v = value.trim()
  if (!/^https?:\/\//i.test(v) || /\s/.test(v)) return false
  try {
    return new URL(v).hostname.length > 0
  } catch {
    return false
  }
}

/** 저장 후 주소가 남는 채널 수 */
export const countChannels = (values: SnsChannelValues): number =>
  SNS_CHANNEL_KEYS.filter((k) => values[k].trim()).length

export interface TemplateSnsPlaces {
  /** 푸터 노출을 켜면 보이는 곳 */
  footer: string
  /** 카카오톡 플로팅을 켜면 보이는 곳 */
  floating: string
  /** 좌 · 우 하단을 고를 수 있는지 */
  position: boolean
  /** 푸터에 그리는 채널 — 템플릿 푸터가 지원하는 것만 (T-336, QA 2026-12-17). 없으면 6개 모두 */
  footerChannels?: SnsChannelKey[]
  /** 노출 위치와 관계없이 늘 보이는 곳 (T-343 — 루마 빠른 메뉴) */
  always?: string
}

/**
 * 템플릿별로 노출 위치가 실제 어디에 적용되는지 (홈페이지 templates/shared/snsDisplay.ts 와 짝).
 * 섹션(오시는 길 · 예약 안내 등) 안의 링크는 노출 위치와 관계없이 보인다.
 */
const CODE_TEMPLATE_PLACES: Record<string, TemplateSnsPlaces> = {
  TPL_DYNA: {
    footer: '푸터의 카카오톡 상담 버튼',
    floating: '오른쪽 빠른 메뉴의 카카오톡 상담',
    position: false,
    footerChannels: ['kakao_url'],
  },
  TPL_LUMA: {
    footer: '푸터 SNS 아이콘',
    floating: '오른쪽 빠른 메뉴의 카톡상담',
    position: false,
    footerChannels: ['kakao_url', 'blog_url', 'youtube_url', 'instagram_url'],
    always: '빠른 메뉴의 네이버 · 인스타 · 유튜브 · 블로그 링크는 노출 위치와 관계없이 보여요.',
  },
  TPL_OLIVA: {
    footer: '푸터 SNS 아이콘 (카카오톡 · 인스타그램 · 페이스북 · 유튜브)',
    floating: '화면 하단 카카오톡 상담 버튼',
    position: true,
    footerChannels: ['kakao_url', 'instagram_url', 'facebook_url', 'youtube_url'],
  },
}

const THEME_PLACES: TemplateSnsPlaces = {
  footer: '푸터 SNS 아이콘',
  floating: '화면 하단 카카오톡 상담 버튼',
  position: true,
}

/** 지금 템플릿의 노출 위치 — 모르면 null (확정해서 보여 주지 않는다) */
export function templateSnsPlaces(
  template: { code?: string | null; renderer?: string } | null | undefined
): TemplateSnsPlaces | null {
  if (!template) return null
  if (template.renderer === 'code') return CODE_TEMPLATE_PLACES[template.code ?? ''] ?? null
  return THEME_PLACES
}
