import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: ReactNode
  /** 바로 할 수 있는 일 (버튼) */
  action?: ReactNode
  /** 표 · 목록 안에서는 테두리 없이 */
  bare?: boolean
}

/**
 * 비어 있는 화면 공통 모양 (T-342) — 화면마다 얇은 줄 · 가운데 글자 · 자물쇠로 제각각이던 것을
 * 아이콘 원 + 제목 + 설명 + 버튼 하나로 맞춘다.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  bare = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center px-6 py-12 text-center ${
        bare ? '' : 'rounded-xl border border-dashed border-slate-200 bg-white'
      }`}
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-semibold text-slate-800">{title}</p>
      {description && (
        <p className="mt-1 max-w-md break-keep text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
