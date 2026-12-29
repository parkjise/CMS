import { type RefObject, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { PageSettingsPanel } from '@/components/design/PageSettingsPanel'
import { type Page, usePages } from '@/hooks/usePages'
import { useDesignStore } from '@/stores/designStore'

interface PageSettingsFlyoutProps {
  /** 스튜디오가 지금 연 페이지 */
  page: Page
  /** 지금 페이지 블록 수 */
  count: number
  /** 이 옆에 뜬다 — 왼쪽 막대 · 패널 */
  anchor: RefObject<HTMLElement | null>
}

/** 창 너비 · 간격 (목업 #pgFly) */
const WIDTH = 352
const GAP = 8

/**
 * 페이지 설정 창 (T-405c, 디자인 판 목업) — 왼쪽 [페이지] 줄의 ⚙ · 위 막대 메뉴에서 연다.
 * 예전 오른쪽 [페이지] 탭 내용(이름 · 주소 · 검색 결과 모습 · 접근 권한 · 메뉴 보이기 · 지우기)을 그대로 쓴다.
 * 저장 안 한 글이 있으면 닫기 전에 묻는다.
 */
export function PageSettingsFlyout({ page, count, anchor }: PageSettingsFlyoutProps) {
  const key = useDesignStore((s) => s.pageSettingsFor)
  const close = () => useDesignStore.getState().setPageSettingsFor(null)
  const leftPanel = useDesignStore((s) => s.leftPanel)
  const pages = usePages()
  const [box, setBox] = useState<{ left: number; top: number; maxHeight: number } | null>(null)

  useEffect(() => {
    if (!key) return
    const place = () => {
      const r = anchor.current?.getBoundingClientRect()
      if (!r) return
      // 좁은 화면은 왼쪽 메뉴가 위쪽 가로 줄 — 그 아래에
      const narrow = window.innerWidth < 1024
      const left = narrow ? GAP : Math.min(r.right + GAP, window.innerWidth - WIDTH - GAP)
      const top = narrow ? r.bottom + GAP : r.top + GAP
      setBox({ left: Math.max(GAP, left), top, maxHeight: window.innerHeight - top - 24 })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [key, anchor, leftPanel])

  if (!key || !box) return null
  const target = key === page.page_key ? page : pages.data?.pages.find((p) => p.page_key === key)
  if (!target) return null
  const current = target.page_key === page.page_key

  return (
    <div
      role="dialog"
      aria-label={`${target.title} 페이지 설정`}
      data-testid="page-settings-flyout"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          close()
        }
      }}
      className="studio-page-flyout fixed z-50 flex flex-col overflow-hidden rounded-lg bg-white"
      // 자리는 왼쪽 패널 크기에 따라 그때그때 정해진다
      style={{ left: box.left, top: box.top, width: Math.min(WIDTH, window.innerWidth - GAP * 2), maxHeight: box.maxHeight }}
    >
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-[#e6e6e6] pl-4 pr-2">
        <b className="flex-1 truncate text-xs font-semibold text-[#1e1e1e]">페이지 설정</b>
        <button
          type="button"
          onClick={close}
          aria-label="페이지 설정 닫기"
          title="닫기 (Esc)"
          className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[#8c8c8c] hover:bg-[#f5f5f5] hover:text-[#1e1e1e]"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <PageSettingsPanel
          key={target.id}
          page={target}
          count={current ? count : undefined}
          current={current}
        />
      </div>
    </div>
  )
}
