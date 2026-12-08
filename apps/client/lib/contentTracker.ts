import { browserApiBase } from './apiBase'

/**
 * 콘텐츠 성과 이벤트 (T-290, CM-09 ①) — 페이지 · 콘텐츠 조회, CTA · 콘텐츠 클릭, 문의 전환.
 *
 * 개인정보: 쿠키 · 로컬 저장소를 쓰지 않고 식별자도 만들지 않는다. 보내는 것은 이벤트
 * 종류 · 대상 · 유입 주소(서버가 naver · google 같은 분류만 남기고 버림)뿐.
 * 브라우저가 추적 거부(Do Not Track · GPC)면 아예 보내지 않는다.
 */

export type EventType = 'view' | 'click' | 'conversion'
/** site — 테마형 게시판 · 공지처럼 페이지가 아닌 화면, 사이트 전체 방문 숫자에만 (T-297) */
export type TargetKind = 'page' | 'content_item' | 'site'

export interface ContentEvent {
  type: EventType
  kind: TargetKind
  key: string
}

const BATCH_MAX = 20
const FLUSH_MS = 2000

let slug: string | null = null
let pageKey: string | null = null
let queue: ContentEvent[] = []
let timer: ReturnType<typeof setTimeout> | null = null
let enabled = true

/** 추적 거부 — navigator.doNotTrack · globalPrivacyControl */
export function optedOut(
  nav: Partial<Navigator> & { globalPrivacyControl?: boolean } = navigator
): boolean {
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true
}

/** 지금 페이지 — 문의 폼처럼 페이지를 모르는 곳이 전환을 보낼 때 쓴다 */
export function setTrackingPage(nextSlug: string, nextPageKey: string, on = true): void {
  slug = nextSlug
  pageKey = nextPageKey
  enabled = on
}

/** 페이지가 아닌 화면(게시판 · 공지) — 전환이 그 화면의 페이지로 잘못 붙지 않게 페이지는 비운다 */
export function setTrackingSite(nextSlug: string, on = true): void {
  slug = nextSlug
  pageKey = null
  enabled = on
}

export function currentPageKey(): string | null {
  return pageKey
}

export function flushEvents(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (!slug || queue.length === 0) return
  const events = queue.slice(0, BATCH_MAX)
  queue = queue.slice(BATCH_MAX)
  const url = `${browserApiBase()}/public/analytics/site/${encodeURIComponent(slug)}/events`
  const body = JSON.stringify({ events, referrer: document.referrer.slice(0, 500) })
  try {
    const sent =
      typeof navigator.sendBeacon === 'function' &&
      navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))
    if (!sent) {
      void fetch(url, {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        credentials: 'omit',
      }).catch(() => undefined)
    }
  } catch {
    // 수집 실패는 방문자에게 보이지 않는다
  }
  if (queue.length) flushEvents()
}

export function track(event: ContentEvent): void {
  if (!enabled || !slug || typeof window === 'undefined' || optedOut()) return
  if (queue.some((e) => e.type === event.type && e.kind === event.kind && e.key === event.key))
    return
  queue.push(event)
  if (queue.length >= BATCH_MAX) flushEvents()
  else if (!timer) timer = setTimeout(flushEvents, FLUSH_MS)
}

/** 문의 접수 성공 등 — 지금 페이지의 전환 */
export function trackConversion(): void {
  if (pageKey) track({ type: 'conversion', kind: 'page', key: pageKey })
}

/** 클릭한 곳 → 이벤트 (CTA 버튼 · 콘텐츠 항목 링크) */
export function clickEvent(target: Element | null, page: string): ContentEvent | null {
  if (!target) return null
  const link = target.closest('a, button')
  const item = target.closest('[data-content-item]')
  if (item && link && item.contains(link)) {
    const id = item.getAttribute('data-content-item')
    if (id) return { type: 'click', kind: 'content_item', key: id }
  }
  if (target.closest('[data-cta]')) return { type: 'click', kind: 'page', key: page }
  return null
}

/** 테스트용 — 대기 중인 이벤트 비우기 */
export function resetTracker(): void {
  queue = []
  if (timer) clearTimeout(timer)
  timer = null
  slug = null
  pageKey = null
  enabled = true
}
