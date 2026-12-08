import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import ContentTracker from '@/components/analytics/ContentTracker'
import SiteVisitTracker from '@/components/analytics/SiteVisitTracker'
import { useClientAuthStore } from '@/lib/authStore'
import {
  clickEvent,
  flushEvents,
  optedOut,
  resetTracker,
  currentPageKey,
  setTrackingPage,
  track,
  trackConversion,
} from '@/lib/contentTracker'

// 콘텐츠 성과 이벤트 (T-290, CM-09 ①) — 쿠키 · 식별자 없이 숫자만

const beacon = vi.fn()

const sentBodies = async () =>
  Promise.all(beacon.mock.calls.map(async (call) => JSON.parse(await (call[1] as Blob).text())))

let observed: Element[] = []
let fire: ((entries: { target: Element; isIntersecting: boolean }[]) => void) | null = null

beforeEach(() => {
  resetTracker()
  beacon.mockReset().mockReturnValue(true)
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true })
  Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true })
  observed = []
  fire = null
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof fire) {
        fire = cb
      }
      observe(el: Element) {
        observed.push(el)
      }
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('contentTracker', () => {
  it('추적 거부면 보내지 않는다', () => {
    expect(optedOut({ doNotTrack: '1' })).toBe(true)
    expect(optedOut({ globalPrivacyControl: true })).toBe(true)
    expect(optedOut({ doNotTrack: '0' })).toBe(false)
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    setTrackingPage('clinic', 'home')
    track({ type: 'view', kind: 'page', key: 'home' })
    flushEvents()
    expect(beacon).not.toHaveBeenCalled()
  })

  it('모아서 한 번에 · 같은 것은 한 번 · 페이지 전환', async () => {
    setTrackingPage('clinic', 'about')
    track({ type: 'view', kind: 'page', key: 'about' })
    track({ type: 'view', kind: 'page', key: 'about' })
    trackConversion()
    flushEvents()
    expect(beacon).toHaveBeenCalledTimes(1)
    expect(beacon.mock.calls[0][0]).toMatch(/\/public\/analytics\/site\/clinic\/events$/)
    const [body] = await sentBodies()
    expect(body.events).toEqual([
      { type: 'view', kind: 'page', key: 'about' },
      { type: 'conversion', kind: 'page', key: 'about' },
    ])
    expect(Object.keys(body)).toEqual(['events', 'referrer'])
  })

  it('끈 상태(로그인한 관리자)면 보내지 않는다', () => {
    setTrackingPage('clinic', 'home', false)
    track({ type: 'view', kind: 'page', key: 'home' })
    flushEvents()
    expect(beacon).not.toHaveBeenCalled()
  })

  it('클릭한 곳 → CTA · 콘텐츠 항목', () => {
    document.body.innerHTML = `
      <a data-cta href="/x"><span id="cta">상담</span></a>
      <ul><li data-content-item="i1"><a href="/y"><b id="item">제목</b></a></li>
      <li data-content-item="i2"><p id="plain">링크 없음</p></li></ul>
      <a id="other" href="/z">그냥 링크</a>`
    expect(clickEvent(document.getElementById('cta'), 'home')).toEqual({
      type: 'click',
      kind: 'page',
      key: 'home',
    })
    expect(clickEvent(document.getElementById('item'), 'home')).toEqual({
      type: 'click',
      kind: 'content_item',
      key: 'i1',
    })
    expect(clickEvent(document.getElementById('plain'), 'home')).toBeNull()
    expect(clickEvent(document.getElementById('other'), 'home')).toBeNull()
  })
})

describe('ContentTracker', () => {
  it('방문자: 페이지 조회 · 보인 콘텐츠 · CTA 클릭', async () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: false })
    document.body.innerHTML =
      '<div data-content-item="i9"><a href="#">항목</a></div><a data-cta id="go">상담</a>'
    render(<ContentTracker slug="clinic" pageKey="home" />)
    expect(observed.map((el) => el.getAttribute('data-content-item'))).toContain('i9')
    act(() => fire?.([{ target: observed[0], isIntersecting: true }]))
    act(() => {
      document.getElementById('go')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    const bodies = await sentBodies()
    expect(bodies.flatMap((b) => b.events)).toEqual([
      { type: 'view', kind: 'page', key: 'home' },
      { type: 'view', kind: 'content_item', key: 'i9' },
      { type: 'click', kind: 'page', key: 'home' },
    ])
  })

  it('사업체 계정으로 로그인했으면 세지 않는다', () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: true })
    const view = render(<ContentTracker slug="clinic" pageKey="home" />)
    view.unmount()
    expect(beacon).not.toHaveBeenCalled()
  })
})

describe('SiteVisitTracker (T-297)', () => {
  it('게시판 · 공지 화면 — 사이트 방문으로만 보내고, 전환이 붙을 페이지는 비운다', async () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: false })
    setTrackingPage('clinic', 'about')
    const view = render(<SiteVisitTracker slug="clinic" siteKey="b/free" />)
    expect(currentPageKey()).toBeNull()
    trackConversion()
    view.unmount()
    const bodies = await sentBodies()
    expect(bodies.flatMap((b) => b.events)).toEqual([{ type: 'view', kind: 'site', key: 'b/free' }])
    expect(beacon.mock.calls[0][0]).toContain('/public/analytics/site/clinic/events')
  })

  it('사업체 계정으로 로그인했으면 세지 않는다', () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: true })
    const view = render(<SiteVisitTracker slug="clinic" siteKey="notice" />)
    view.unmount()
    expect(beacon).not.toHaveBeenCalled()
  })
})
