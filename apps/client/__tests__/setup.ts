import { vi } from 'vitest'
import { configure } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

// findBy* · waitFor 기본 대기 1초 → 3초 — CI · 바쁜 컴퓨터에서 회원 화면 테스트가 가끔 넘기던 문제 (T-114-A)
configure({ asyncUtilTimeout: 3000 })

// jsdom 환경에서 localStorage stub (zustand persist 사용)
const createStorageMock = () => {
  let store: Record<string, string> = {}
  return {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = String(v)
    },
    removeItem: (k: string) => {
      delete store[k]
    },
    clear: () => {
      store = {}
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length
    },
  }
}

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: createStorageMock(),
})

// jsdom 에 없는 레이아웃 API — 편집 모드 글자 끝 위치 재기 (T-125-H)
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)
Range.prototype.getBoundingClientRect = () => new DOMRect()

// 편집 툴바가 발행 뒤 router.refresh() 를 부른다 (T-335) — 앱 라우터 밖(jsdom)에서도 렌더되게 기본 라우터를 둔다.
// 파일에서 next/navigation 을 따로 mock 하면 그쪽이 이긴다.
export const routerRefresh = vi.fn()
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({
    refresh: routerRefresh,
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}))
