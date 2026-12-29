import { useNavigate } from 'react-router'
import { usePages } from '@/hooks/usePages'
import { adminPagePath, pagePath, treeOrder } from '@/lib/pageKey'

interface PageSwitcherProps {
  /** 지금 페이지 */
  pageKey: string
  /** 같은 화면의 다른 페이지로 — '/design' · '/versions' · '' (발행 이력은 onChange) */
  suffix?: string
  onChange?: (pageKey: string) => void
  className?: string
  /** 스튜디오 위 막대 (T-405c) — 테두리 없이 작게, '페이지' 글은 화면 읽기에만 */
  bare?: boolean
}

/**
 * 다른 페이지로 바로 옮기는 선택 칸 (T-338, 2026-12-17 사용자 요청 — 디자인 편집을 더 쉽게).
 * 디자인 편집기 · 버전 관리 · 발행 이력 위에 둔다. 하위 페이지는 들여 쓴다.
 */
export function PageSwitcher({ pageKey, suffix = '', onChange, className = '', bare = false }: PageSwitcherProps) {
  const navigate = useNavigate()
  const { data } = usePages()
  const pages = treeOrder(data?.pages ?? [])
  if (pages.length === 0) return null
  return (
    <label className={`inline-flex min-w-0 items-center gap-1.5 ${bare ? 'text-xs' : 'text-sm'} ${className}`}>
      <span className={bare ? 'sr-only' : 'shrink-0 text-slate-500'}>페이지</span>
      <select
        aria-label="페이지 고르기"
        value={pageKey}
        onChange={(e) =>
          onChange ? onChange(e.target.value) : navigate(adminPagePath(e.target.value, suffix))
        }
        className={
          bare
            ? 'h-7 min-w-0 max-w-[220px] cursor-pointer truncate rounded-[5px] border-0 bg-transparent px-1 text-xs font-semibold text-[#1e1e1e] hover:bg-[#f5f5f5]'
            : 'h-8 min-w-0 max-w-56 truncate rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-800'
        }
      >
        {pages.map((p) => (
          <option key={p.id} value={p.page_key}>
            {`${'\u00a0\u00a0'.repeat(p.depth ?? 0)}${p.depth ? '└ ' : ''}${p.title} (${pagePath(p.page_key)})`}
          </option>
        ))}
      </select>
    </label>
  )
}
