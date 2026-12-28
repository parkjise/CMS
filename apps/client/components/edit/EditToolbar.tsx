'use client'

import { useEffect, useState } from 'react'
import {
  Eye,
  ExternalLink,
  LayoutGrid,
  Loader2,
  Save,
  Sparkles,
  X,
} from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { featureOn, useClientAuthStore } from '@/lib/authStore'
import { useEditStore } from '@/lib/editStore'
import { AiEditPanel } from '@/components/ai/AiEditPanel'
import { ExitConfirmDialog } from '@/components/layout/ExitConfirmDialog'
import { PreviewBarHeight } from '@/components/preview/PreviewBarHeight'

/** 편집 띠 — 높이를 --preview-bar-h 로 알려 템플릿 고정 헤더가 그 아래로 내려온다 (T-328) */
const EDIT_BAR_ID = 'edit-bar'

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3001'

/**
 * 스튜디오에서 열기 (T-383, 스튜디오 기획 6장) — 지금 보는 홈페이지 주소를 페이지 주소로 넘긴다.
 * 관리자 쪽이 페이지가 아닌 주소(글 상세 등)는 홈으로 연다.
 */
export const studioUrl = (path: string[] | string | undefined): string => {
  const parts = (Array.isArray(path) ? path : path ? [path] : []).map((s) => decodeURIComponent(s))
  const key = parts.length ? parts.join('/') : 'home'
  return `${ADMIN_URL}/admin/pages/_design?page=${encodeURIComponent(key)}`
}

interface EditToolbarProps {
  /** 아직 바꾸지 않은 템플릿 샘플 값 개수 — 0 이면 표시 안 함 (기획서 11.8) */
  sampleCount?: number
}

export function EditToolbar({ sampleCount = 0 }: EditToolbarProps = {}) {
  const isEditMode = useEditStore((s) => s.isEditMode)
  const canAiChat = useClientAuthStore(featureOn('AI_CHAT_EDIT'))
  const pendingChanges = useEditStore((s) => s.pendingChanges)
  const isDirty = useEditStore((s) => s.isDirty)
  const saveAll = useEditStore((s) => s.saveAll)
  const router = useRouter()
  const params = useParams<{ page_path?: string[]; path?: string[] }>()
  const exitEditMode = useEditStore((s) => s.exitEditMode)
  const isAiPanelOpen = useEditStore((s) => s.isAiPanelOpen)
  const toggleAiPanel = useEditStore((s) => s.toggleAiPanel)
  const isPreview = useEditStore((s) => s.isPreview)
  const setPreview = useEditStore((s) => s.setPreview)

  const restoreEditMode = useEditStore((s) => s.restoreEditMode)
  const authReady = useClientAuthStore((s) => s.isInitialized)
  const isLoggedIn = useClientAuthStore((s) => s.isLoggedIn)

  // 메뉴로 페이지를 옮겨도 편집 모드 유지 — 로그인 확인이 끝난 뒤 다시 켠다 (T-125-D)
  useEffect(() => {
    if (authReady) restoreEditMode()
  }, [authReady, isLoggedIn, restoreEditMode])

  const [saving, setSaving] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)

  const changeCount = Object.keys(pendingChanges).length

  // body 클래스 토글 (T-063+ 인라인 편집 UI 스타일 제어용) — 미리보기 중에는 편집 표시를 끈다
  const editingUi = isEditMode && !isPreview
  useEffect(() => {
    if (typeof document === 'undefined') return
    document.body.classList.toggle('edit-mode', editingUi)
    return () => {
      document.body.classList.remove('edit-mode')
    }
  }, [editingUi])

  // 미리보기는 Esc 로도 끝낸다
  useEffect(() => {
    if (!isPreview) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreview(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isPreview, setPreview])

  // 페이지 이탈 방지 (isDirty 시)
  useEffect(() => {
    if (!isEditMode || !isDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isEditMode, isDirty])

  if (!isEditMode) return null

  // 미리보기 (기획서 12.2, T-065-B) — 저장 전 내용을 방문자 화면처럼, 끝내기 버튼만 남긴다
  if (isPreview) {
    return (
      <div
        role="toolbar"
        aria-label="미리보기 툴바"
        id={EDIT_BAR_ID}
        // 템플릿 고정 헤더(oliva z 900)보다 위 — 헤더는 --preview-bar-h 만큼 내려온다 (T-328)
        className="sticky top-0 z-[1000] flex w-full items-center justify-between gap-2 border-b border-[color:var(--color-border)] bg-[var(--color-text-primary)] px-4 py-2 text-sm text-[color:var(--color-background)]"
      >
        <span>
          미리보기 중 — 방문자에게 보일 화면입니다
          {changeCount > 0 && ` (저장 전 변경 ${changeCount}개 포함)`}
        </span>
        <button
          type="button"
          onClick={() => setPreview(false)}
          className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-text-primary)] transition hover:bg-[var(--color-surface)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          미리보기 끝내기
        </button>
        <PreviewBarHeight targetId={EDIT_BAR_ID} />
      </div>
    )
  }

  // [저장 후 발행] 기본 · [초안만 저장] (T-275) — 홈페이지는 발행본만 보여 준다
  const handleSave = async (publish = true) => {
    if (changeCount === 0) return
    setSaving(true)
    try {
      const result = await saveAll({ publish })
      if (result.failed_count === 0 && result.publish_error) {
        toast.error(`초안에 저장했지만 발행하지 못했어요. ${result.publish_error}`)
      } else if (result.failed_count === 0) {
        // 발행했으면 새로고침 없이 페이지 내용을 다시 받아 온다 — 편집 모드 · 스크롤은 그대로 (T-335)
        if (publish) router.refresh()
        toast.success(
          publish
            ? `${result.saved_count}개 변경사항을 저장하고 발행했습니다.`
            : `${result.saved_count}개 변경사항을 초안에 저장했습니다. 발행해야 방문자에게 보여요.`,
        )
      } else {
        toast.error(
          `${result.saved_count}개 저장, ${result.failed_count}개 실패. 다시 시도해주세요.`,
        )
      }
    } catch {
      toast.error('저장에 실패했습니다. 잠시 후 다시 시도해주세요.')
    } finally {
      setSaving(false)
    }
  }

  const handleExit = () => {
    if (isDirty) {
      setExitOpen(true)
    } else {
      exitEditMode()
    }
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label="편집 모드 툴바"
        id={EDIT_BAR_ID}
        className="sticky top-0 z-[1000] flex w-full flex-col gap-2 border-b border-[color:var(--color-border)] bg-[var(--color-warning)] px-4 py-2 text-sm text-[color:var(--color-on-warning)] sm:flex-row sm:items-center"
      >
        <PreviewBarHeight targetId={EDIT_BAR_ID} />
        <div className="flex items-center gap-3">
          <span className="font-semibold">편집 모드</span>
          <a
            href={`${ADMIN_URL}/admin/templates`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[var(--border-radius-base)] px-2 py-1 text-xs hover:bg-black/10"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>템플릿 변경</span>
          </a>
          <a
            href={`${ADMIN_URL}/admin/dashboard`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[var(--border-radius-base)] px-2 py-1 text-xs hover:bg-black/10"
          >
            <span>관리자 페이지</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={studioUrl(params?.page_path ?? params?.path)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-[var(--border-radius-base)] px-2 py-1 text-xs hover:bg-black/10"
          >
            <span>스튜디오에서 열기</span>
            <ExternalLink className="h-3 w-3" />
          </a>
          {sampleCount > 0 && (
            <span
              className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-medium"
              title="템플릿 샘플 문구·이미지가 그대로 남아 있어요. 클릭해서 내 내용으로 바꿔주세요."
            >
              샘플 {sampleCount}개 남음
            </span>
          )}
        </div>

        <div className="flex flex-1 items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPreview(true)}
            aria-label="미리보기"
            className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-text-primary)] transition hover:bg-[var(--color-surface)]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">미리보기</span>
          </button>

          {canAiChat && (
            <button
              type="button"
              onClick={toggleAiPanel}
              aria-label="AI 어시스턴트"
              aria-pressed={isAiPanelOpen}
              className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-text-primary)] transition hover:bg-[var(--color-surface)]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">AI 어시스턴트</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving || changeCount === 0}
            aria-label={`초안만 저장 (${changeCount}개 변경사항)`}
            title="방문자에게는 아직 안 보이게 초안에만 저장해요"
            className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] px-2 py-1.5 text-xs font-medium text-[color:var(--color-on-primary)] underline-offset-2 transition hover:underline disabled:cursor-not-allowed disabled:opacity-50"
          >
            초안만 저장
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving || changeCount === 0}
            aria-busy={saving}
            aria-label={`저장 후 발행 (${changeCount}개 변경사항)`}
            className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-text-primary)] transition hover:bg-[var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
                data-testid="save-spinner"
              />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{saving ? '저장 중...' : '저장 후 발행'}</span>
            {changeCount > 0 && (
              <span className="rounded-[var(--border-radius-pill)] bg-[var(--color-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--color-on-primary)]">
                {changeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleExit}
            aria-label="편집 종료"
            className="inline-flex items-center gap-1.5 rounded-[var(--border-radius-base)] border border-black/20 bg-transparent px-3 py-1.5 text-xs font-medium text-[color:var(--color-on-warning)] transition hover:bg-black/10"
          >
            <X className="h-3.5 w-3.5" />
            <span>편집 종료</span>
          </button>
        </div>
      </div>

      <ExitConfirmDialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        onExit={exitEditMode}
      />

      {canAiChat && <AiEditPanel />}
    </>
  )
}
