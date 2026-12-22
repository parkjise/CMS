import type { AxiosInstance } from 'axios'

/**
 * 미리보기에서는 실제로 보내지 않는다 (T-361, 전환 기획서 — 미리보기에서 실제 신청 · 결제 없음).
 * `/{slug}/preview` 주소에서 문의 · 예약 · 회원 가입 · 결제처럼 무언가를 보내는 요청(GET 말고)을
 * 서버에 닿기 전에 막는다.
 */
export const PREVIEW_BLOCKED = '미리보기에서는 실제로 보내지 않아요.'

export class PreviewBlockedError extends Error {
  constructor() {
    super(PREVIEW_BLOCKED)
    this.name = 'PreviewBlockedError'
  }
}

const PREVIEW_PATH = /^\/[^/]+\/preview(\/|$)/

export const onPreviewPage = (): boolean =>
  typeof window !== 'undefined' && PREVIEW_PATH.test(window.location.pathname)

export const isPreviewBlocked = (error: unknown): boolean => error instanceof PreviewBlockedError

/** 보내는 요청을 미리보기에서 막는다 — 요청 클라이언트마다 한 번 */
export function guardPreviewSends(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    const method = (config.method ?? 'get').toLowerCase()
    if (method !== 'get' && method !== 'head' && onPreviewPage()) {
      return Promise.reject(new PreviewBlockedError())
    }
    return config
  })
}
