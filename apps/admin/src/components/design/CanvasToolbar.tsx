import { useEffect } from 'react'
import { Hand, MousePointer2, Plus, Sparkles } from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useSectionLimits } from '@/hooks/useSections'
import { type CanvasTool, useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

interface CanvasToolbarProps {
  pageKey: string
}

const TOOLS: { key: CanvasTool; label: string; shortcut: string; icon: typeof Hand }[] = [
  { key: 'select', label: '고르기', shortcut: 'V', icon: MousePointer2 },
  { key: 'hand', label: '화면 이동', shortcut: 'H', icon: Hand },
]

const BUTTON =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-100'

/** 글자를 치는 곳이면 B 단축키를 쓰지 않는다 */
const typing = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  return Boolean(
    el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="menu"]'),
  )
}

/**
 * 캔버스 아래 도구 막대 (T-376, 스튜디오 기획 3장 · 목업) — [고르기 V] [화면 이동 H] | [＋ 블록 B] [✦ AI].
 * 블록은 레이어 트리의 블록 추가 창, AI 는 고른 블록의 AI 문구 도우미를 연다
 * (블록 사이 ＋ · 디자인 라이브러리는 T-378, AI 패널은 T-377).
 */
export function CanvasToolbar({ pageKey }: CanvasToolbarProps) {
  const tool = useDesignStore((s) => s.tool)
  const setTool = useDesignStore((s) => s.setTool)
  const requestAdd = useDesignStore((s) => s.requestAdd)
  const previewing = useDesignStore((s) => s.previewing)
  const canEdit = useCanEdit()
  const limits = useSectionLimits(pageKey)
  const canAdd = canEdit && Boolean(limits.data?.can_add)
  const aiEnabled = useFeatureStore((s) => s.isEnabled('AI_COPY_SUGGEST')) && canEdit

  useEffect(() => {
    if (!canAdd || previewing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || typing(e.target)) return
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault()
        requestAdd()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canAdd, previewing, requestAdd])

  const openAi = () => {
    const { selection, setRightView, setTab } = useDesignStore.getState()
    if (!selection.sectionId) {
      toast.info('AI 로 고칠 블록을 먼저 골라 주세요.')
      return
    }
    setRightView('design')
    setTab('content')
    // 속성 패널이 그린 뒤 AI 문구 도우미로
    window.setTimeout(() => {
      const helper = document.querySelector<HTMLElement>('[aria-label="AI 문구 도우미"]')
      if (!helper) {
        toast.info('이 블록에는 AI 로 바꿀 문구 칸이 없어요.')
        return
      }
      // 테스트 화면(jsdom)처럼 스크롤 함수가 없는 곳에서도 멈추지 않게
      helper.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
      helper.querySelector<HTMLElement>('select, button')?.focus()
    }, 50)
  }

  return (
    <div
      role="toolbar"
      aria-label="캔버스 도구"
      // 좁은 화면에서는 왼쪽으로 — 오른쪽 아래 확대 상자와 겹치지 않게
      className="absolute bottom-4 left-4 z-20 flex items-center sm:left-1/2 sm:-translate-x-1/2 gap-0.5 rounded-xl bg-white p-1 shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_4px_16px_rgba(0,0,0,0.12)]"
    >
      {TOOLS.map(({ key, label, shortcut, icon: Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={tool === key}
          aria-label={label}
          title={`${label} (${shortcut})`}
          onClick={() => setTool(key)}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${
            tool === key ? 'bg-[#0d99ff] text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </button>
      ))}
      {(canAdd || aiEnabled) && <span className="mx-1 h-5 border-l border-slate-200" aria-hidden />}
      {canAdd && (
        <button type="button" title="블록 추가 (B)" aria-label="블록" onClick={requestAdd} className={BUTTON}>
          <Plus className="h-4 w-4" aria-hidden />
          <span className="max-sm:hidden">블록</span>
        </button>
      )}
      {aiEnabled && (
        <button type="button" title="고른 블록 문구를 AI 로 고치기" onClick={openAi} aria-label="AI" className={`${BUTTON} text-violet-700 hover:bg-violet-50`}>
          <Sparkles className="h-4 w-4" aria-hidden />
          <span className="max-sm:hidden">AI</span>
        </button>
      )}
    </div>
  )
}
