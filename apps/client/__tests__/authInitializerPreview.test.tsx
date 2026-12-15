import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const path = vi.hoisted(() => ({ current: '/test-tenant/preview' }))
vi.mock('next/navigation', () => ({ usePathname: () => path.current }))

import { AuthInitializer, isPreviewPath } from '@/components/auth/AuthInitializer'
import { useClientAuthStore } from '@/lib/authStore'

describe('미리보기에서는 로그인 확인을 하지 않는다 (T-320)', () => {
  it('미리보기 주소만 고른다', () => {
    expect(isPreviewPath('/test-tenant/preview')).toBe(true)
    expect(isPreviewPath('/test-tenant/preview/')).toBe(true)
    expect(isPreviewPath('/test-tenant')).toBe(false)
    expect(isPreviewPath('/test-tenant/previews')).toBe(false)
    expect(isPreviewPath('/test-tenant/about')).toBe(false)
    expect(isPreviewPath(null)).toBe(false)
  })

  it('미리보기면 initialize 를 부르지 않고, 일반 화면이면 부른다', () => {
    const initialize = vi.fn()
    useClientAuthStore.setState({ initialize })
    path.current = '/test-tenant/preview'
    const { unmount } = render(<AuthInitializer tenantId="t1" />)
    expect(initialize).not.toHaveBeenCalled()
    unmount()
    path.current = '/test-tenant'
    render(<AuthInitializer tenantId="t1" />)
    expect(initialize).toHaveBeenCalledTimes(1)
  })
})
