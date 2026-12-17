import { useContext, useEffect, useId, useState, type ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'
import { UNSAFE_LocationContext } from 'react-router'

interface PageTitleProps {
  title: string
  /** 제목 옆 물음표 도움말 — 없으면 물음표를 그리지 않는다 */
  description?: string
  /** 제목 바로 뒤 작은 표시 (새 문의 수 등) */
  badge?: ReactNode
  /** 제목 오른쪽 버튼 */
  actions?: ReactNode
}

/** 들어온 뒤 5초 동안 설명을 보여 주고, 그다음엔 마우스 · 키보드 포커스로 다시 연다 (T-337: 10초 → 5초) */
export const HELP_INTRO_MS = 5_000

function TitleHelp({ title, description }: { title: string; description: string }) {
  const id = useId()
  const [intro, setIntro] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = !dismissed && (intro || hovered || focused)

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), HELP_INTRO_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    // 좁은 화면에서는 말풍선을 제목 줄 기준으로 펼쳐 화면 밖으로 나가지 않게 한다
    <div
      className="flex items-center sm:relative"
      onMouseEnter={() => {
        setHovered(true)
        setDismissed(false)
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`${title} 도움말`}
        aria-describedby={open ? id : undefined}
        className="grid h-7 w-7 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        onFocus={() => {
          setFocused(true)
          setDismissed(false)
        }}
        onBlur={() => setFocused(false)}
        onClick={() => {
          setIntro(false)
          setDismissed((value) => !value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setIntro(false)
            setDismissed(true)
          }
        }}
      >
        <CircleHelp className="h-[17px] w-[17px]" aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="tooltip"
          // 밝은 말풍선 — 어두운 큰 상자가 화면을 덮어 보이던 것을 가볍게 (T-342, 폭은 T-337 그대로)
          className="absolute left-0 top-full z-20 mt-2 w-max min-w-72 max-w-[min(36rem,calc(100vw-3rem))] rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 shadow-md sm:left-full sm:top-1/2 sm:ml-2 sm:mt-0 sm:-translate-y-1/2"
        >
          {description}
        </div>
      )}
    </div>
  )
}

/**
 * 관리자 화면 제목 — 설명은 제목 옆 물음표 도움말로.
 * 게시판 관리(T-187)에서 시작해 모든 화면에 같은 모양 (T-323).
 */
export function PageTitle({ title, description, badge, actions }: PageTitleProps) {
  // 화면을 옮길 때마다 처음 5초 안내를 다시 보여 준다 — 라우터 밖(단독 테스트)에서도 그려지게
  const key = useContext(UNSAFE_LocationContext)?.location.key
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="relative flex min-w-0 items-center gap-2">
        <h1 className="truncate text-2xl font-bold text-slate-900">{title}</h1>
        {badge}
        {description && <TitleHelp key={key} title={title} description={description} />}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
