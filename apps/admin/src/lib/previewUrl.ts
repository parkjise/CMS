/**
 * 템플릿 미리보기 URL 빌더 (T-057).
 * 관리자 페이지에서 고객 홈페이지의 미리보기 페이지를 새 탭으로 열 때 사용한다.
 */
const CLIENT_BASE_URL =
  import.meta.env.VITE_CLIENT_BASE_URL ?? 'http://localhost:3000'

export function buildTemplatePreviewUrl(
  tenantSlug: string,
  templateId: string,
  mine = false,
): string {
  const base = CLIENT_BASE_URL.replace(/\/$/, '')
  const slug = encodeURIComponent(tenantSlug)
  const tpl = encodeURIComponent(templateId)
  // 지금 쓰는 템플릿은 내 내용으로 — 실제 홈페이지와 같은 모습 (T-317)
  return `${base}/${slug}/preview?tpl=${tpl}${mine ? '&content=mine' : ''}`
}

/**
 * 미리보기에 넘길 템플릿 식별자 — 코드형은 템플릿 코드('TPL_DYNA'),
 * 테마형은 템플릿 ID. 홈페이지 미리보기가 코드로 코드형 화면을 고른다 (T-125).
 */
export function previewTemplateRef(template: { id: string; code?: string | null }): string {
  return template.code ?? template.id
}

/** 사업체 주소를 모를 때 — 주소 없이 열면 홈페이지 404 가 뜬다 (T-319a) */
export const MISSING_SLUG_MESSAGE = '홈페이지 주소를 확인하지 못했습니다. 새로고침하거나 다시 로그인해 주세요.'

/** 저장 전 미리보기 주소 (T-206) — 섹션이 있는 페이지를 연다. 사업체 주소가 없으면 안내 문구를 던진다 */
export function buildSectionDraftUrl(
  tenantSlug: string,
  token: string,
  pageKey: string,
): string {
  // 문자열로 던져 호출하는 곳의 pickErrorMessage 가 그대로 보여 준다
  if (!tenantSlug) throw MISSING_SLUG_MESSAGE
  const base = CLIENT_BASE_URL.replace(/\/$/, '')
  const page = pageKey && pageKey !== 'home' ? `&page=${encodeURIComponent(pageKey)}` : ''
  return `${base}/${encodeURIComponent(tenantSlug)}/preview?draft=${encodeURIComponent(token)}${page}`
}

/** 디자인 편집기 캔버스 주소 (T-269, PM-03) — 저장 전 미리보기를 배너 없이 선택 연결과 함께 */
export function buildDesignCanvasUrl(tenantSlug: string, token: string, pageKey: string, board = false): string {
  // 디자인 판 (T-405b) — 홈페이지가 판 모드로(멈춘 그림 · 칸 자리 보내기, T-405a)
  return `${buildSectionDraftUrl(tenantSlug, token, pageKey)}&design=1${board ? '&board=1' : ''}`
}

/** 캔버스 메시지를 주고받을 홈페이지 origin — 다른 곳의 메시지는 받지 않는다 */
export function clientOrigin(): string {
  try {
    return new URL(CLIENT_BASE_URL).origin
  } catch {
    return ''
  }
}

/** 공개 홈페이지의 페이지 주소 (T-244) — 로그인돼 있으면 거기서 편집 모드 */
export function buildSitePageUrl(tenantSlug: string, pageKey: string): string {
  const base = CLIENT_BASE_URL.replace(/\/$/, '')
  const page = pageKey && pageKey !== 'home' ? `/${encodeURIComponent(pageKey)}` : ''
  return `${base}/${encodeURIComponent(tenantSlug)}${page}`
}

/** 미리보기 URL을 새 탭에서 연다 (noopener). */
export function openTemplatePreview(
  tenantSlug: string,
  templateId: string,
  mine = false,
): void {
  const url = buildTemplatePreviewUrl(tenantSlug, templateId, mine)
  window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * 템플릿 썸네일 등 클라이언트 앱(public/)이 서빙하는 정적 자산 경로를 절대 URL로 변환.
 * 이미 절대 URL이면 그대로 반환한다.
 */
export function resolveClientAssetUrl(path: string | null | undefined): string {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  const base = CLIENT_BASE_URL.replace(/\/$/, '')
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

/** 템플릿 전환안 미리보기 주소 (T-361) — 전환안대로 바꾼 내 홈페이지, 토큰은 10분 */
export function buildTransitionPreviewUrl(
  tenantSlug: string,
  token: string,
  version: number,
  pageKey: string,
): string {
  const base = CLIENT_BASE_URL.replace(/\/$/, '')
  const page = pageKey && pageKey !== 'home' ? `&page=${encodeURIComponent(pageKey)}` : ''
  return `${base}/${encodeURIComponent(tenantSlug)}/preview?plan=${encodeURIComponent(token)}&v=${version}${page}`
}
