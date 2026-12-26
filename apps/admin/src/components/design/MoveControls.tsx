import { Move, RotateCcw } from 'lucide-react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { clearMove, moveOf, setMove } from '@/lib/fieldMove'
import { pathLabel } from '@/lib/fieldPath'
import type { SectionStyle } from '@/lib/styleSchema'
import type { StyleChange } from '@/components/design/TextStyleControls'
import { useDesignStore } from '@/stores/designStore'

interface MoveControlsProps {
  section: DraftSection
  field: string
  style: SectionStyle
  onChange: StyleChange
}

const BUTTON =
  'inline-flex h-7 items-center gap-1 rounded-md border border-[#e6e6e6] bg-white px-2 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40'

/** 거리 글자 — 오른쪽 24 · 위 12 */
const distance = (x: number, y: number): string =>
  [x ? `${x > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(x)}` : '', y ? `${y > 0 ? '아래' : '위'} ${Math.abs(y)}` : '']
    .filter(Boolean)
    .join(' · ') + 'px'

/**
 * 고른 글 · 버튼의 위치 (T-384a, 스튜디오 기획 2장 2번) — 옮기기는 캔버스에서 끌거나 화살표로,
 * 여기서는 지금 화면에서 옮긴 거리를 보여 주고 [원래 자리로] · 휴대폰 [PC 배치 따르기].
 * 좌표 입력칸은 두지 않는다 (기획 2장 1번).
 */
export function MoveControls({ section, field, style, onChange }: MoveControlsProps) {
  const device = useDesignStore((s) => s.device)
  const mobile = device === 'mobile'
  const entry = moveOf(style, field)
  const own = mobile ? entry.mobile : entry.pc
  const name = pathLabel(field)
  const label = (what: string) => `${section.label} · ${name} ${what}`

  const status = mobile
    ? entry.mobile
      ? entry.mobile.x || entry.mobile.y
        ? `휴대폰에서 따로 옮김 · ${distance(entry.mobile.x, entry.mobile.y)}`
        : '휴대폰에서는 원래 자리'
      : entry.pc
        ? 'PC 배치를 따라 화면 폭만큼 줄여서'
        : '원래 자리'
    : entry.pc
      ? `옮김 · ${distance(entry.pc.x, entry.pc.y)}`
      : '원래 자리'

  return (
    <section aria-label="위치" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">위치</h3>
        <span className="truncate text-[11px] text-slate-500">{name}</span>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-slate-700" aria-live="polite">
        <Move className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        {status}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={BUTTON}
          disabled={mobile ? !(entry.pc || entry.mobile) || (entry.mobile?.x === 0 && entry.mobile?.y === 0) : !entry.pc && !entry.mobile}
          onClick={() =>
            mobile
              ? onChange(setMove(style, field, 'mobile', { x: 0, y: 0 }), `move.${field}.mobile`, label('휴대폰 원래 자리로'))
              : onChange(clearMove(style, field), `move.${field}.pc`, label('원래 자리로'))
          }
        >
          <RotateCcw className="h-3 w-3" aria-hidden />
          원래 자리로
        </button>
        {mobile && own && (
          <button
            type="button"
            className={BUTTON}
            onClick={() => onChange(setMove(style, field, 'mobile', null), `move.${field}.mobile`, label('PC 배치 따르기'))}
          >
            PC 배치 따르기
          </button>
        )}
      </div>
      <p className="text-[11px] leading-4 text-slate-400">
        캔버스에서 끌거나 화살표로 옮겨요 (Shift 10px). 섹션 밖으로는 못 나가요.
        {!mobile && ' 휴대폰은 따로 안 옮기면 PC 자리를 따라 줄어요.'}
      </p>
    </section>
  )
}
