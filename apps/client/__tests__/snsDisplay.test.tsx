import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { Footer } from '@/components/layout/Footer'
import { FloatingButtons } from '@/components/layout/FloatingButtons'
import { useClientAuthStore } from '@/lib/authStore'
import { useEditStore } from '@/lib/editStore'
import type { PublicSnsSettings } from '@/lib/publicSite.types'

// SNS 노출 위치 (T-038-A, 기획서 AD-03) — 푸터 아이콘 · 카카오톡 플로팅

const sns = (over: Partial<PublicSnsSettings> = {}): PublicSnsSettings => ({
  kakao_url: 'https://pf.kakao.com/_a',
  instagram_url: 'https://instagram.com/a',
  facebook_url: null,
  youtube_url: null,
  blog_url: null,
  naver_url: null,
  ...over,
})

beforeEach(() => {
  useClientAuthStore.setState({ isLoggedIn: false, isInitialized: true })
  useEditStore.setState({ isEditMode: false })
})
afterEach(cleanup)

describe('Footer SNS 아이콘', () => {
  it('기본(예전 응답 · 켜짐)은 아이콘 노출', () => {
    render(<Footer tenantName="가게" sns={sns()} />)
    expect(screen.getByRole('link', { name: '인스타그램' })).toBeInTheDocument()
    cleanup()
    render(<Footer tenantName="가게" sns={sns({ show_in_footer: true })} />)
    expect(screen.getByRole('link', { name: '인스타그램' })).toBeInTheDocument()
  })

  it('푸터 노출을 끄면 아이콘이 없다', () => {
    render(<Footer tenantName="가게" sns={sns({ show_in_footer: false })} />)
    expect(screen.queryByRole('link', { name: '인스타그램' })).toBeNull()
    expect(screen.getByText('가게')).toBeInTheDocument()
  })
})

describe('카카오톡 플로팅 버튼', () => {
  it('기본은 우측 하단에 보인다', () => {
    render(<FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" />)
    expect(screen.getByRole('link', { name: '카카오톡 채널' })).toBeInTheDocument()
    expect(screen.queryByTestId('kakao-left')).toBeNull()
  })

  it('플로팅 노출을 끄면 카카오톡 버튼만 사라진다', () => {
    render(
      <FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" showKakao={false} />,
    )
    expect(screen.queryByRole('link', { name: '카카오톡 채널' })).toBeNull()
    // 방문자에게는 관리자 로그인 버튼도 없다 (T-332)
    expect(screen.queryByRole('button', { name: /관리자 로그인/ })).toBeNull()
  })

  it('좌측 하단을 고르면 왼쪽에 따로 띄운다', () => {
    render(
      <FloatingButtons
        tenantSlug="shop"
        kakaoUrl="https://pf.kakao.com/_a"
        kakaoPosition="BOTTOM_LEFT"
      />,
    )
    const left = screen.getByTestId('kakao-left')
    expect(left.className).toContain('left-6')
    expect(left).toContainElement(screen.getByRole('link', { name: '카카오톡 채널' }))
  })

  it('카카오톡 주소가 없으면 설정과 상관없이 없다', () => {
    render(<FloatingButtons tenantSlug="shop" kakaoUrl={null} kakaoPosition="BOTTOM_LEFT" />)
    expect(screen.queryByRole('link', { name: '카카오톡 채널' })).toBeNull()
  })
})

describe('코드형 템플릿 카카오톡 버튼 위치 (T-331)', () => {
  it('버튼 묶음이 왼쪽인데 우측 하단을 고르면 카카오톡만 오른쪽에 따로', () => {
    render(<FloatingButtons tenantSlug="clinic" kakaoUrl="https://pf.kakao.com/_a" withScrollTop={false} side="left" />)
    expect(screen.getByTestId('kakao-right')).toContainElement(screen.getByRole('link', { name: '카카오톡 채널' }))
  })

  it('왼쪽을 고르면 왼쪽 묶음 안에', () => {
    render(
      <FloatingButtons
        tenantSlug="clinic"
        kakaoUrl="https://pf.kakao.com/_a"
        kakaoPosition="BOTTOM_LEFT"
        withScrollTop={false}
        side="left"
      />,
    )
    expect(screen.queryByTestId('kakao-left')).toBeNull()
    expect(screen.getByTestId('floating-buttons')).toContainElement(screen.getByRole('link', { name: '카카오톡 채널' }))
  })
})

describe('코드형 템플릿용 편집 입구 (T-125-A)', () => {
  it('맨 위로 · 카카오 없이, 방문자에게는 관리자 로그인도 없다 (T-332)', () => {
    render(<FloatingButtons tenantSlug="clinic" kakaoUrl={null} withScrollTop={false} side="left" />)
    window.scrollY = 999
    window.dispatchEvent(new Event('scroll'))
    const box = screen.getByTestId('floating-buttons')
    expect(box.className).toContain('left-6')
    expect(screen.queryByRole('button', { name: '맨 위로' })).toBeNull()
    expect(screen.queryByRole('link', { name: '카카오톡 채널' })).toBeNull()
    expect(screen.queryByRole('button', { name: /관리자 로그인|편집 모드/ })).toBeNull()
  })

  it('로그인 상태면 편집 모드 버튼', () => {
    useClientAuthStore.setState({ isLoggedIn: true, isInitialized: true })
    render(<FloatingButtons tenantSlug="clinic" kakaoUrl={null} withScrollTop={false} side="left" />)
    expect(screen.getByRole('button', { name: '편집 모드' })).toBeInTheDocument()
  })
})

// 로그인 확인 전에는 [관리자 로그인]을 먼저 그렸다가 바꾸지 않는다 — 깜빡임 (T-332)
describe('FloatingButtons 로그인 확인 전', () => {
  afterEach(() =>
    useClientAuthStore.setState({ user: null, isLoggedIn: false, isInitialized: true, siteTenantId: null }),
  )

  it('확인이 끝나기 전에는 버튼이 없다', () => {
    useClientAuthStore.setState({ isLoggedIn: false, isInitialized: false })
    render(<FloatingButtons tenantSlug="clinic" kakaoUrl={null} withScrollTop={false} side="left" />)
    expect(screen.queryByRole('button', { name: /관리자 로그인|편집 모드|로딩 중/ })).toBeNull()
  })

  it('다른 사업체 계정이면 확인 뒤에도 보이지 않는다 — 먼저 보였다 사라지지 않게', () => {
    useClientAuthStore.setState({
      isInitialized: false,
      isLoggedIn: false,
      user: null,
      siteTenantId: 'site-a',
    })
    render(<FloatingButtons tenantSlug="clinic" kakaoUrl={null} withScrollTop={false} side="left" />)
    expect(screen.queryByRole('button', { name: /관리자 로그인/ })).toBeNull()
    act(() => {
      useClientAuthStore.setState({
        isInitialized: true,
        isLoggedIn: true,
        user: { role: 'TENANT_ADMIN', tenant_id: 'other' } as never,
      })
    })
    expect(screen.queryByRole('button', { name: /관리자 로그인|편집 모드/ })).toBeNull()
  })
})

// 보기 전용 계정에게는 편집 모드 버튼이 없다 (T-130)
describe('FloatingButtons 계정 종류', () => {
  afterEach(() => useClientAuthStore.setState({ user: null, isLoggedIn: false }))

  it('뷰어 — 편집 모드 · 로그인 버튼 없음', () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: true, user: { role: 'TENANT_VIEWER' } as never })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl={null} />)
    expect(screen.queryByRole('button', { name: '편집 모드' })).toBeNull()
    expect(screen.queryByRole('button', { name: '관리자 로그인' })).toBeNull()
  })

  it('관리자 — 편집 모드 버튼', () => {
    useClientAuthStore.setState({ isInitialized: true, isLoggedIn: true, user: { role: 'TENANT_ADMIN' } as never })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl={null} />)
    expect(screen.getByRole('button', { name: '편집 모드' })).toBeInTheDocument()
  })
})
