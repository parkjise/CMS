import type { FloatingKey } from '@cms/types'
import { Lock, MousePointerClick, PanelRight, SquareStack } from 'lucide-react'
import { useFloatingLayout } from '@/hooks/useFloatingLayout'
import { useFloatingTemplate } from '@/hooks/useFloatingTemplate'
import { FLOATING_LABELS, buttonTargets, popupTarget } from '@/lib/floatingStudio'
import { useDesignStore } from '@/stores/designStore'

const NOTE = 'rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600'

/**
 * 왼쪽 [요소] 탭의 떠 있는 요소 목록 (T-380c, 스튜디오 기획 5.1) — 누르면 오른쪽에 위치 · 켜기 설정.
 * 퀵메뉴가 없는 디자인은 "이 디자인에는 없어요", 편집 모드 버튼은 옮길 수 없다.
 */
export function FloatingElements() {
  const tpl = useFloatingTemplate()
  const view = useFloatingLayout().data
  const layout = view?.layout
  const popups = view?.popups ?? []
  const target = useDesignStore((s) => s.floatingTarget)
  const setTarget = useDesignStore((s) => s.setFloatingTarget)

  const items: FloatingKey[] = layout ? buttonTargets(layout, tpl) : ['buttons']
  const row = (key: FloatingKey) => (
    <li key={key}>
      <button
        type="button"
        onClick={() => setTarget(key)}
        aria-pressed={target === key}
        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium ${
          target === key ? 'bg-[#e5f4ff] text-[#005fb0]' : 'text-slate-800 hover:bg-[#f5f6f8]'
        }`}
      >
        <MousePointerClick className="h-4 w-4 shrink-0" aria-hidden />
        {FLOATING_LABELS[key]}
      </button>
    </li>
  )

  return (
    <section aria-labelledby="floating-elements-title" className="space-y-1.5">
      <h3 id="floating-elements-title" className="px-1 text-xs font-semibold text-slate-500">
        떠 있는 요소
      </h3>
      <ul className="space-y-0.5">
        {tpl.quickMenu ? (
          row('quick_menu')
        ) : (
          <li className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-slate-400">
            <PanelRight className="h-4 w-4 shrink-0" aria-hidden />
            퀵메뉴 <span className="ml-auto text-xs">이 디자인에는 없어요</span>
          </li>
        )}
        {items.map(row)}
        {/* 팝업 (T-381) — 누르면 캔버스 가운데에 띄워 끌어 옮긴다 */}
        {popups.map((popup) => {
          const key = popupTarget(popup.id)
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => setTarget(key)}
                aria-pressed={target === key}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium ${
                  target === key ? 'bg-[#e5f4ff] text-[#005fb0]' : 'text-slate-800 hover:bg-[#f5f6f8]'
                }`}
              >
                <SquareStack className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">팝업 · {popup.title}</span>
              </button>
            </li>
          )
        })}
        <li
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-slate-400"
          title="편집 모드 버튼은 늘 오른쪽 아래에 있어요"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          편집 모드 버튼 <span className="ml-auto text-xs">옮길 수 없어요</span>
        </li>
      </ul>
      <p className={NOTE}>
        캔버스에서 끌어 옮기거나 오른쪽에서 9칸 · 거리로 정해요. 옮긴 위치는 <b>발행</b>해야 홈페이지에
        보여요.
      </p>
    </section>
  )
}
