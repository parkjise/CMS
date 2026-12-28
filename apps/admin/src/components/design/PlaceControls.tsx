import { Move } from 'lucide-react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { basicLayoutOf } from '@/lib/basicBlock'
import { placeOf, setPlace, type PlaceBox } from '@/lib/placeBox'
import type { SectionStyle } from '@/lib/styleSchema'
import type { StyleChange } from '@/components/design/TextStyleControls'
import { useDesignStore } from '@/stores/designStore'

interface PlaceControlsProps {
  section: DraftSection
  style: SectionStyle
  onChange: StyleChange
}

const BUTTON =
  'inline-flex h-7 items-center gap-1 rounded-md border border-[#e6e6e6] bg-white px-2 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40'

const sizeText = (b: PlaceBox) =>
  `X ${b.x} · Y ${b.y}${b.w ? ` · 폭 ${b.w}` : ''}${b.h ? ` · 높이 ${b.h}` : ''}`

/**
 * 섹션 위에 얹은 요소의 위치 (T-384b, 스튜디오 기획 2장 2번) — 옮기기 · 폭은 캔버스에서 끌거나
 * 화살표로. 여기서는 지금 화면 자리를 보여 주고, 휴대폰 [PC 배치 따르기]. 좌표 입력칸은 두지 않는다
 * (기획 2장 1번). 지우기는 Delete · 레이어 메뉴 그대로.
 */
export function PlaceControls({ section, style, onChange }: PlaceControlsProps) {
  const device = useDesignStore((s) => s.device)
  const mobile = device === 'mobile'
  const place = placeOf(style)
  const status = mobile
    ? place.mobile
      ? `휴대폰에서 따로 놓음 · ${sizeText(place.mobile)}`
      : 'PC 자리를 따라 화면 폭만큼 줄여서'
    : place.pc
      ? sizeText(place.pc)
      : '자리 없음'
  return (
    <section aria-label="위치" className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">위치</h3>
      <p className="flex items-center gap-1.5 text-xs text-slate-700 tabular-nums" aria-live="polite">
        <Move className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        {status}
      </p>
      {mobile && place.mobile && (
        <button
          type="button"
          className={BUTTON}
          onClick={() => onChange(setPlace(style, 'mobile', null), 'place.mobile', `${section.label} PC 배치 따르기`)}
        >
          PC 배치 따르기
        </button>
      )}
      <p className="text-[11px] leading-4 text-slate-400">
        캔버스에서 끌거나 화살표로 옮겨요 (Shift 10px). 오른쪽 손잡이로 폭{basicLayoutOf(section) === 'common-image' ? ' · 아래 손잡이로 높이' : ''}을
        바꿔요. 섹션 밖으로는 못 나가고, 섹션은 요소가 다 들어가게 늘어나요.
        {!mobile && ' 휴대폰은 따로 안 옮기면 PC 자리를 따라 줄어요.'}
      </p>
    </section>
  )
}
