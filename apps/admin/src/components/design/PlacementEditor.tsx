import type { FloatingPlacement } from '@cms/types'
import { GRID, cellOf, placementAt, setOffset } from '@/lib/floatingStudio'

const LABEL = 'mb-1.5 block text-xs font-semibold text-slate-500'
const INPUT =
  'h-8 w-full rounded-md border border-[#e6e6e6] px-2 text-[13px] text-slate-800 focus:border-blue-500 focus:outline-none'

interface PlacementEditorProps {
  placement: FloatingPlacement | null
  /** null 이면 기본 자리로 */
  onChange: (placement: FloatingPlacement | null) => void
  /** 자리가 없을 때 안내 */
  emptyText: string
  resetLabel: string
  note?: string
}

/** 위치 고르기 (T-380c → T-381 함께 씀) — 9칸 + 가장자리 거리 칸 + 기본 자리로 */
const NOTE = '화면 밖으로 나가면 가장자리 8px 안으로 들어오고, 다른 요소와 겹치면 가까운 빈자리로 비켜서요.'

export function PlacementEditor({ placement, onChange, emptyText, resetLabel, note = NOTE }: PlacementEditorProps) {
  const cell = cellOf(placement)
  return (
    <section aria-labelledby="fe-place">
      <span id="fe-place" className={LABEL}>
        위치
      </span>
      <div role="radiogroup" aria-label="9칸 위치" className="grid w-28 grid-cols-3 gap-1">
        {GRID.map((g) => {
          const checked = cell?.x === g.x && cell?.y === g.y
          return (
            <button
              key={g.label}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={g.label}
              title={g.label}
              onClick={() => onChange(placementAt(g.x, g.y, placement))}
              className={`h-8 rounded-md border text-sm ${
                checked ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-[#e6e6e6] text-slate-500 hover:bg-slate-50'
              }`}
            >
              {g.arrow}
            </button>
          )
        })}
      </div>
      {placement ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-xs text-slate-600">
            {placement.x_edge === 'right' ? '오른쪽에서' : placement.x_edge === 'left' ? '왼쪽에서' : '가로 가운데'}
            <input
              type="number"
              min={0}
              max={2000}
              disabled={placement.x_edge === 'center'}
              value={placement.x}
              onChange={(e) => onChange(setOffset(placement, 'x', Number(e.target.value)))}
              className={`${INPUT} mt-1 disabled:bg-slate-50`}
            />
          </label>
          <label className="text-xs text-slate-600">
            {placement.y_unit === '%'
              ? '위에서 (%)'
              : placement.y_edge === 'bottom'
                ? '아래에서'
                : placement.y_edge === 'top'
                  ? '위에서'
                  : '세로 가운데'}
            <input
              type="number"
              min={0}
              max={placement.y_unit === '%' ? 100 : 2000}
              disabled={placement.y_edge === 'middle'}
              value={placement.y}
              onChange={(e) => {
                const v = Number(e.target.value)
                onChange(
                  placement.y_unit === '%'
                    ? { ...placement, y: Math.max(0, Math.min(100, Math.round(v || 0))) }
                    : setOffset(placement, 'y', v)
                )
              }}
              className={`${INPUT} mt-1 disabled:bg-slate-50`}
            />
          </label>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="col-span-2 h-8 rounded-md border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {resetLabel}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">{emptyText}</p>
      )}
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </section>
  )
}
