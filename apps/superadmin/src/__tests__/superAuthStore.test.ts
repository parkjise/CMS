import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from '@cms/types'

const tokenWithExp = (expSeconds: number) => {
  const body = btoa(JSON.stringify({ sub: 'u1', exp: expSeconds }))
  return `h.${body}.s`
}
const user = { id: 'u1', email: 'admin@cms.io' } as User

const loadStore = async () => {
  vi.resetModules()
  const mod = await import('@/stores/superAuthStore')
  return mod
}

describe('슈퍼 어드민 로그인 유지 (T-319b)', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('새로고침해도 만료 전 토큰이면 로그인 상태', async () => {
    const token = tokenWithExp(Math.floor(Date.now() / 1000) + 300)
    sessionStorage.setItem(
      'cms-super-auth',
      JSON.stringify({ state: { accessToken: token, user }, version: 0 }),
    )
    const { useSuperAuthStore } = await loadStore()
    const st = useSuperAuthStore.getState()
    expect(st.isAuthenticated).toBe(true)
    expect(st.accessToken).toBe(token)
    expect(st.user?.email).toBe('admin@cms.io')
  })

  it('만료된 토큰은 되살리지 않는다', async () => {
    const token = tokenWithExp(Math.floor(Date.now() / 1000) - 10)
    sessionStorage.setItem(
      'cms-super-auth',
      JSON.stringify({ state: { accessToken: token, user }, version: 0 }),
    )
    const { useSuperAuthStore } = await loadStore()
    expect(useSuperAuthStore.getState().isAuthenticated).toBe(false)
    expect(useSuperAuthStore.getState().accessToken).toBeNull()
  })

  it('로그인하면 토큰을 이 탭(sessionStorage)에 저장한다', async () => {
    const { useSuperAuthStore } = await loadStore()
    const token = tokenWithExp(Math.floor(Date.now() / 1000) + 300)
    useSuperAuthStore.getState().setAuth(token, user)
    expect(sessionStorage.getItem('cms-super-auth')).toContain(token)
  })

  it('토큰 만료 시각을 읽는다 — 깨진 토큰은 0', async () => {
    const { tokenExpiresAt } = await loadStore()
    expect(tokenExpiresAt(tokenWithExp(100))).toBe(100_000)
    expect(tokenExpiresAt('broken')).toBe(0)
  })
})
