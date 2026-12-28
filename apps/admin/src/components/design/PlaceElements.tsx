import { Heading, Image, Minus, MousePointerClick, Type } from 'lucide-react'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useFreeMove } from '@/hooks/useFreeMove'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { usePlaceElement } from '@/hooks/usePlaceElement'
import { PLACED_KINDS, type PlacedLayout } from '@/lib/placeBox'

const ICONS: Record<PlacedLayout, typeof Heading> = {
  'common-heading': Heading,
  'common-richtext': Type,
  'common-button': MousePointerClick,
  'common-image': Image,
  'common-divider': Minus,
}

const NOTE = 'rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600'

interface PlaceElementsProps {
  page: Page
  sections: DraftSection[]
}

/**
 * 왼쪽 [요소] 탭의 섹션 위에 얹기 (T-384b, 스튜디오 기획 2장 2번) — 고른 섹션 위에 제목 · 텍스트 ·
 * 버튼 · 이미지 · 구분선을 하나 얹는다. 켠 템플릿(올리바 먼저)에서만, 볼 수만 있는 계정은 못 누른다.
 */
export function PlaceElements({ page, sections }: PlaceElementsProps) {
  const canEdit = useCanEdit()
  const freeMove = useFreeMove()
  const { parent, place, busy } = usePlaceElement(page, sections)
  if (!freeMove) {
    return <p className={NOTE}>섹션 위에 요소를 얹는 기능은 지금 디자인(템플릿)에서는 아직 쓸 수 없어요.</p>
  }
  return (
    <section aria-labelledby="place-elements-title" className="space-y-1.5">
      <h3 id="place-elements-title" className="px-1 text-xs font-semibold text-slate-500">
        섹션 위에 얹기
      </h3>
      <p className="px-1 text-xs text-slate-500" aria-live="polite">
        {parent ? (
          <>
            <b className="text-slate-800">‘{parent.label}’</b> 위에 얹어요
          </>
        ) : (
          '캔버스나 레이어에서 섹션을 먼저 골라 주세요'
        )}
      </p>
      <ul className="grid grid-cols-2 gap-1.5">
        {PLACED_KINDS.map(({ layout, label }) => {
          const Icon = ICONS[layout]
          return (
            <li key={layout}>
              <button
                type="button"
                disabled={!canEdit || !parent || busy}
                onClick={() => void place(layout)}
                className="flex w-full items-center gap-2 rounded-lg border border-[#e6e6e6] px-2.5 py-2 text-left text-[13px] font-medium text-slate-800 hover:bg-[#f5f6f8] disabled:opacity-40"
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                {label}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="px-1 text-[11px] leading-4 text-slate-400">
        얹은 요소는 끌어서 옮기고 오른쪽 손잡이로 폭을 바꿔요. 섹션은 요소가 다 들어가게 늘어나요. 빈 자리가 필요하면
        아래 도구 막대 ＋ 블록의 <b>빈 섹션</b>을 넣어요.
      </p>
    </section>
  )
}
