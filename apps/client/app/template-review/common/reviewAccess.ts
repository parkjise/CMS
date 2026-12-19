/**
 * 검수 화면을 열어도 되는지 (T-358) — 개발 서버는 늘, 운영 빌드는 TEMPLATE_REVIEW=1 일 때만.
 * 고객 · 방문자에게는 보이지 않는다.
 */
export const isReviewOpen = (env: Record<string, string | undefined> = process.env): boolean =>
  env.NODE_ENV !== 'production' || env.TEMPLATE_REVIEW === '1'
