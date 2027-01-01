import { Lock, PanelBottom, PanelTop, MousePointerClick } from 'lucide-react'
import { type ChromePart, useDesignStore } from '@/stores/designStore'

const ROWS: [ChromePart, string, typeof PanelTop][] = [
  ['header', '헤더', PanelTop],
  ['footer', '푸터', PanelBottom],
  ['dock', '떠 있는 버튼', MousePointerClick],
]

/**
 * 왼쪽 [페이지] 맨 위 공통 영역 (T-413c, 기획 16.6) — 모든 페이지가 같이 쓰는 헤더 · 푸터 · 떠 있는 버튼.
 * 누르면 오른쪽에 그 설정이 열린다.
 */
export function ChromeAreaList() {
  const part = useDesignStore((s) => s.chromePart)
  const openChrome = useDesignStore((s) => s.openChrome)
  return (
    <div className="mb-1 border-b border-[#eee] pb-1.5">
      <div className="flex h-8 items-center gap-1 px-2.5 text-xs font-semibold text-slate-500">
        <Lock className="h-3 w-3" aria-hidden />
        <span className="flex-1">공통 영역</span>
        <small className="font-normal text-slate-400">모든 페이지</small>
      </div>
      <ul aria-label="공통 영역" className="space-y-px">
        {ROWS.map(([key, label, Icon]) => (
          <li key={key}>
            <button
              type="button"
              aria-pressed={part === key}
              onClick={() => openChrome(key)}
              className={`flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-[13px] ${
                part === key
                  ? 'bg-[#e5f4ff] font-medium text-[#007be5]'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
