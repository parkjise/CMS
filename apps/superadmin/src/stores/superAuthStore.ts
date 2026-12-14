import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { User } from '@cms/types'

interface SuperAuthState {
  accessToken: string | null
  user: User | null
  isAuthenticated: boolean
  setAuth: (token: string, user: User) => void
  clearAuth: () => void
  updateToken: (token: string) => void
}

/** 토큰 만료 시각(ms) — 읽지 못하면 0 (만료로 본다) */
export const tokenExpiresAt = (token: string): number => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload)) as { exp?: number }
    return typeof exp === 'number' ? exp * 1000 : 0
  } catch {
    return 0
  }
}

// 예전엔 사용자 정보를 localStorage 에 두었다 — 남은 것을 지운다 (T-319b)
try {
  globalThis.localStorage?.removeItem?.('cms-super-auth')
} catch {
  // 저장소를 쓸 수 없는 환경이면 지울 것도 없다
}

type Persisted = Pick<SuperAuthState, 'accessToken' | 'user'>

/**
 * 새로고침(F5)에도 로그인 유지 (T-319b) — 토큰은 이 탭의 sessionStorage 에만 둔다
 * (탭을 닫으면 사라진다). 만료 시간(5분)은 그대로이고, 만료된 토큰은 되살리지 않는다.
 */
export const useSuperAuthStore = create<SuperAuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      setAuth: (token, user) => set({ accessToken: token, user, isAuthenticated: true }),
      clearAuth: () => set({ accessToken: null, user: null, isAuthenticated: false }),
      updateToken: (token) => set({ accessToken: token }),
    }),
    {
      name: 'cms-super-auth',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state): Persisted => ({ accessToken: state.accessToken, user: state.user }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Persisted>
        const token = saved.accessToken ?? null
        if (!token || tokenExpiresAt(token) <= Date.now()) {
          return { ...current, accessToken: null, user: null, isAuthenticated: false }
        }
        return { ...current, accessToken: token, user: saved.user ?? null, isAuthenticated: true }
      },
    },
  ),
)
