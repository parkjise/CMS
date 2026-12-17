'use client'

import axios from 'axios'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authApi } from './api'
import { canEditSite, useClientAuthStore } from './authStore'

export interface PendingChange {
  section_id: string
  field: string
  original_value: string
  new_value: string
  changed_at: string
  /** 'rich' = 미니 툴바 서식 HTML (T-065-A). 없으면 일반 글자 */
  format?: TextFormat
}

export type TextFormat = 'plain' | 'rich'

export interface SaveResult {
  saved_count: number
  failed_count: number
  cache_purged: boolean
  /** 발행까지 했으면 발행한 페이지 수 (T-275) — 발행하지 않았으면 없음 */
  published?: number
  /** 저장은 됐는데 발행이 막혔을 때 그 까닭 — 발행 전 검사 오류 등 (T-276) */
  publish_error?: string
}

const PUBLISH_FAILED = '발행하지 못했습니다. 관리자 화면에서 다시 시도해 주세요.'

/** 발행 API 오류 문구 — 발행 전 검사(T-276)는 고칠 곳을 문구로 알려 준다 */
const publishErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { error?: { message?: string } } | undefined)?.error?.message
    if (message) return message
  }
  return PUBLISH_FAILED
}

interface EditStore {
  isEditMode: boolean
  pendingChanges: Record<string, PendingChange>
  /**
   * 방금 저장한 값 (T-335) — 저장하면 pendingChanges 를 비우는데, 페이지 내용(서버에서 받은 값)은
   * 다시 받아 오기 전까지 옛 값이라 화면이 잠깐 원래 글로 돌아갔다. 편집 모드 동안 이 값을 보여 준다.
   * 저장 안 됨 · 탭에만 (persist 안 함), 편집 모드를 끄면 비운다.
   */
  savedChanges: Record<string, PendingChange>
  isDirty: boolean
  /** 초안을 쓴 계정 — 다른 계정으로 로그인하면 그 초안을 묻지 않고 버린다 (T-334) */
  draftOwner: string | null
  isAiPanelOpen: boolean
  /** 미리보기 — 편집 표시를 숨기고 저장 전 내용을 방문자 화면처럼 (기획서 12.2, T-065-B) */
  isPreview: boolean

  toggleEditMode: () => void
  enterEditMode: () => void
  /** 같은 탭에서 켜 두었던 편집 모드를 페이지 이동 뒤 다시 켠다 — 로그인 확인 뒤에 부른다 (T-125-D) */
  restoreEditMode: () => void
  exitEditMode: () => void
  toggleAiPanel: () => void
  setAiPanelOpen: (open: boolean) => void
  setPreview: (preview: boolean) => void
  updateField: (
    sectionId: string,
    field: string,
    newValue: string,
    originalValue: string,
    format?: TextFormat,
  ) => void
  /** publish=true 면 저장 뒤 고친 섹션이 있는 페이지를 발행 — [저장 후 발행] (T-275) */
  saveAll: (options?: { publish?: boolean }) => Promise<SaveResult>
  discardAll: () => void
  hasPersistedDraft: () => boolean
}

const buildKey = (sectionId: string, field: string) => `${sectionId}:${field}`

/**
 * 편집 모드 켜짐을 탭에 기억 (T-125-D) — 코드형 템플릿 메뉴는 일반 링크라 페이지를 옮기면
 * 메모리 상태가 사라진다. 같은 탭에서만 유지(sessionStorage), 탭을 닫으면 끝.
 * 첫 렌더에는 쓰지 않는다 — 로그인 확인 뒤 restoreEditMode() 로 켠다 (hydration 일치)
 */
export const EDIT_MODE_SESSION_KEY = 'cms-edit-mode'

const rememberEditMode = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(EDIT_MODE_SESSION_KEY, '1')
    else sessionStorage.removeItem(EDIT_MODE_SESSION_KEY)
  } catch {
    // 저장소를 못 쓰면(사생활 보호 모드 등) 페이지를 옮길 때 편집 모드가 풀릴 뿐
  }
}

const rememberedEditMode = (): boolean => {
  try {
    return sessionStorage.getItem(EDIT_MODE_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export const useEditStore = create<EditStore>()(
  persist(
    (set, get) => ({
      isEditMode: false,
      pendingChanges: {},
      savedChanges: {},
      isDirty: false,
      draftOwner: null,
      isAiPanelOpen: false,
      isPreview: false,

      toggleEditMode: () => {
        if (!canEditSite(useClientAuthStore.getState())) return
        const next = !get().isEditMode
        rememberEditMode(next)
        set(next ? { isEditMode: true, isPreview: false } : { isEditMode: false, isPreview: false, savedChanges: {} })
      },
      enterEditMode: () => {
        if (!canEditSite(useClientAuthStore.getState())) return
        rememberEditMode(true)
        set({ isEditMode: true })
      },
      exitEditMode: () => {
        rememberEditMode(false)
        // 편집 모드 밖은 다시 받아 온 페이지 내용을 그대로 보여 준다 (T-335)
        set({ isEditMode: false, isAiPanelOpen: false, isPreview: false, savedChanges: {} })
      },
      restoreEditMode: () => {
        if (!rememberedEditMode()) return
        const auth = useClientAuthStore.getState()
        if (!auth.isInitialized) return
        if (!canEditSite(auth)) {
          // 로그아웃 · 만료 — 기억을 지운다
          rememberEditMode(false)
          return
        }
        set({ isEditMode: true, isPreview: false })
      },
      toggleAiPanel: () => set((s) => ({ isAiPanelOpen: !s.isAiPanelOpen })),
      setAiPanelOpen: (open: boolean) => set({ isAiPanelOpen: open }),
      setPreview: (preview: boolean) =>
        set((s) => ({
          isPreview: s.isEditMode && preview,
          // 미리보기 동안 AI 패널도 닫는다
          isAiPanelOpen: preview ? false : s.isAiPanelOpen,
        })),

      updateField: (sectionId, field, newValue, originalValue, format) => {
        set((state) => ({
          pendingChanges: {
            ...state.pendingChanges,
            [buildKey(sectionId, field)]: {
              section_id: sectionId,
              field,
              original_value: originalValue,
              new_value: newValue,
              changed_at: new Date().toISOString(),
              ...(format === 'rich' ? { format } : {}),
            },
          },
          isDirty: true,
          draftOwner: useClientAuthStore.getState().user?.id ?? state.draftOwner,
        }))
      },

      saveAll: async (options) => {
        const { pendingChanges } = get()
        const changes = Object.values(pendingChanges).map((c) => ({
          section_id: c.section_id,
          field: c.field,
          value: c.new_value,
          ...(c.format === 'rich' ? { format: 'rich' as const } : {}),
        }))

        if (changes.length === 0) {
          return { saved_count: 0, failed_count: 0, cache_purged: false }
        }

        const { data } = await authApi.post('/edit/batch-save', { changes })
        const result = data.data as SaveResult
        if (result.failed_count === 0) {
          // 저장한 값은 savedChanges 로 옮겨 화면에 계속 보여 준다 — 페이지를 다시 받아 오기 전 깜빡임 없게 (T-335)
          set((state) => ({
            savedChanges: { ...state.savedChanges, ...state.pendingChanges },
            pendingChanges: {},
            isDirty: false,
            draftOwner: null,
          }))
          // 저장은 초안 — [저장 후 발행]이면 고친 섹션의 페이지를 공개 화면으로 (T-275)
          if (options?.publish) {
            const sectionIds = [...new Set(changes.map((c) => c.section_id))]
            try {
              const published = await authApi.post('/pages/publish', { section_ids: sectionIds })
              result.published = (published.data.data.published as string[]).length
            } catch (error) {
              // 저장은 끝났다 — 발행만 막혔다고 알린다 (T-276)
              result.publish_error = publishErrorMessage(error)
            }
          }
        }
        return result
      },

      discardAll: () => set({ pendingChanges: {}, isDirty: false, draftOwner: null }),

      hasPersistedDraft: () => Object.keys(get().pendingChanges).length > 0,
    }),
    {
      name: 'cms-edit-draft',
      partialize: (state) => ({
        pendingChanges: state.pendingChanges,
        isDirty: state.isDirty,
        draftOwner: state.draftOwner,
      }),
    },
  ),
)

/** 칸의 저장 전 값, 없으면 방금 저장한 값 (T-335) — 편집 화면이 보여 줄 값 */
export const selectFieldDraft = (
  s: Pick<EditStore, 'pendingChanges' | 'savedChanges'>,
  key: string,
): PendingChange | undefined => s.pendingChanges[key] ?? s.savedChanges[key]

/** 편집 UI(테두리 · 컨트롤 · 팝업)를 보여 줄 때 — 편집 모드이면서 미리보기가 아닐 때 */
export const selectEditingUi = (s: Pick<EditStore, 'isEditMode' | 'isPreview'>) =>
  s.isEditMode && !s.isPreview
