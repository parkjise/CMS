import type { FloatingKey, FloatingLayout, QuickButtonKey } from '@cms/types'
import { MAX_QUICK_BUTTONS, MAX_QUICK_LABEL } from '@cms/types'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { toast } from '@cms/ui'
import { useFloatingEditor } from '@/hooks/useFloatingLayout'
import { useFloatingTemplate } from '@/hooks/useFloatingTemplate'
import {
  BUTTON_KEYS,
  type ButtonKey,
  FLOATING_LABELS,
  type FloatingDevice,
  GRID,
  QUICK_BUTTON_KEYS,
  QUICK_BUTTON_LABELS,
  STARTER_QUICK,
  cellOf,
  duplicatedInQuickMenu,
  isOn,
  itemOf,
  moveQuickButton,
  placementAt,
  placementOf,
  quickButtonProblem,
  setConsultLink,
  setEnabled,
  setGrouped,
  setOffset,
  setPlacement,
  setQuickMenu,
  setVisibleOn,
  toggleQuickButton,
  updateQuickButton,
} from '@/lib/floatingStudio'
import { useDesignStore } from '@/stores/designStore'

interface FloatingInspectorProps {
  floatingKey: FloatingKey
  pageKey: string
  pageTitle: string
}

const LABEL = 'mb-1.5 block text-xs font-semibold text-slate-500'
const INPUT =
  'h-8 w-full rounded-md border border-[#e6e6e6] px-2 text-[13px] text-slate-800 focus:border-blue-500 focus:outline-none'

/**
 * 오른쪽 패널 — 고른 떠 있는 요소 (T-380c, 스튜디오 기획 5.1 · 5.2 · 5.4).
 * PC · 모바일 자리 따로(9칸 + 가장자리 거리), 켜기, 이 페이지에서 보이기, 묶음, 퀵메뉴 버튼.
 * 바꾸면 초안에 저장되고 캔버스를 다시 그린다 — 홈페이지에는 [발행] 뒤에.
 */
export function FloatingInspector({ floatingKey, pageKey, pageTitle }: FloatingInspectorProps) {
  const tpl = useFloatingTemplate()
  const device = useDesignStore((s) => s.device)
  const setDevice = useDesignStore((s) => s.setDevice)
  const setTarget = useDesignStore((s) => s.setFloatingTarget)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const { layout, change } = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => toast.error('위치를 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const dev: FloatingDevice = device === 'mobile' ? 'mobile' : 'pc'

  if (!layout) return <p className="p-4 text-sm text-slate-500">불러오는 중…</p>

  const item = itemOf(layout, floatingKey)
  const placement = placementOf(item, dev)
  const cell = cellOf(placement)
  const isButton = (BUTTON_KEYS as readonly string[]).includes(floatingKey)
  const visibleHere = !item.hidden_pages.includes(pageKey)
  const dupes = duplicatedInQuickMenu(layout, tpl)

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4" aria-label={`${FLOATING_LABELS[floatingKey]} 설정`}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">{FLOATING_LABELS[floatingKey]}</h2>
        <button
          type="button"
          onClick={() => setTarget(null)}
          aria-label="떠 있는 요소 닫기"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-[#f2f3f7]"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {/* 기기 — PC · 모바일 위치는 따로 (태블릿은 PC 값) */}
      <div role="radiogroup" aria-label="고칠 화면" className="grid grid-cols-2 gap-1 rounded-lg bg-[#f2f3f7] p-1">
        {(['pc', 'mobile'] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={dev === d}
            onClick={() => setDevice(d)}
            className={`h-7 rounded-md text-xs font-semibold ${dev === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            {d === 'pc' ? 'PC' : '모바일'}
          </button>
        ))}
      </div>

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
                onClick={() => change(setPlacement(layout, floatingKey, dev, placementAt(g.x, g.y, placement)))}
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
                onChange={(e) => change(setPlacement(layout, floatingKey, dev, setOffset(placement, 'x', Number(e.target.value))))}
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
                  const next =
                    placement.y_unit === '%'
                      ? { ...placement, y: Math.max(0, Math.min(100, Math.round(v || 0))) }
                      : setOffset(placement, 'y', v)
                  change(setPlacement(layout, floatingKey, dev, next))
                }}
                className={`${INPUT} mt-1 disabled:bg-slate-50`}
              />
            </label>
            <button
              type="button"
              onClick={() => change(setPlacement(layout, floatingKey, dev, null))}
              className="col-span-2 h-8 rounded-md border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              템플릿 기본 자리로
            </button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">지금은 템플릿 기본 자리예요. 9칸을 누르거나 캔버스에서 끌어 옮겨요.</p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          화면 밖으로 나가면 가장자리 8px 안으로 들어오고, 다른 요소와 겹치면 가까운 빈자리로 비켜서요.
        </p>
      </section>

      <section aria-labelledby="fe-show" className="space-y-2">
        <span id="fe-show" className={LABEL}>
          보이기
        </span>
        {isButton && (
          <Toggle
            label="켜기"
            checked={isOn(layout, floatingKey as ButtonKey, tpl)}
            onChange={(on) => change(setEnabled(layout, floatingKey, on))}
          />
        )}
        <Toggle
          label={`${pageTitle} 페이지에서 보이기`}
          checked={visibleHere}
          onChange={(on) => change(setVisibleOn(layout, floatingKey, pageKey, on))}
        />
        {(floatingKey === 'buttons' || isButton) && (
          <Toggle
            label="버튼 묶어서 옮기기"
            hint="끄면 버튼마다 따로 옮겨요"
            checked={layout.grouped}
            onChange={(on) => {
              change(setGrouped(layout, on))
              setTarget(on ? 'buttons' : null)
            }}
          />
        )}
      </section>

      {floatingKey === 'buttons' && <ButtonsInGroup layout={layout} tpl={tpl} change={change} />}

      {(floatingKey === 'consult' || floatingKey === 'buttons') && (
        <label className="block text-xs text-slate-600">
          <span className={LABEL}>상담 · 예약 버튼이 열 곳</span>
          <input
            defaultValue={layout.consult_link ?? ''}
            placeholder="page:contact · https://… (비우면 문의 페이지)"
            onBlur={(e) => change(setConsultLink(layout, e.target.value))}
            className={INPUT}
          />
        </label>
      )}

      {dupes.length > 0 && floatingKey !== 'quick_menu' && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          {dupes.map((k) => FLOATING_LABELS[k]).join(' · ')} — 퀵메뉴에 이미 있어요. 둘 중 하나만 켜는 게 좋아요.
        </p>
      )}

      {floatingKey === 'quick_menu' && <QuickMenuButtons layout={layout} change={change} />}
    </div>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-[13px] text-slate-800">
      <span>
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
    </label>
  )
}

/** 묶음일 때 안에 넣을 버튼 켜기 */
function ButtonsInGroup({
  layout,
  tpl,
  change,
}: {
  layout: FloatingLayout
  tpl: ReturnType<typeof useFloatingTemplate>
  change: (layout: FloatingLayout) => void
}) {
  return (
    <section aria-labelledby="fe-group" className="space-y-2">
      <span id="fe-group" className={LABEL}>
        묶음 안 버튼
      </span>
      {BUTTON_KEYS.map((key) => (
        <Toggle
          key={key}
          label={FLOATING_LABELS[key]}
          checked={isOn(layout, key, tpl)}
          onChange={(on) => change(setEnabled(layout, key, on))}
        />
      ))}
      <p className="text-xs text-slate-500">카카오톡은 SNS 설정에 카카오 주소가 있을 때, 전화는 연락처가 있을 때 보여요.</p>
    </section>
  )
}

/** 퀵메뉴 버튼 고르기 · 순서 · 방향 (T-380b 값) */
function QuickMenuButtons({ layout, change }: { layout: FloatingLayout; change: (layout: FloatingLayout) => void }) {
  const quick = layout.quick_menu
  if (!quick) {
    return (
      <section className="space-y-2">
        <span className={LABEL}>퀵메뉴 버튼</span>
        <p className="text-xs text-slate-500">지금은 템플릿 기본 구성이에요.</p>
        <button
          type="button"
          onClick={() => change(setQuickMenu(layout, STARTER_QUICK))}
          className="h-8 w-full rounded-md border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          버튼 직접 고르기
        </button>
      </section>
    )
  }
  const chosen = new Set(quick.buttons.map((b) => b.key))
  const full = quick.buttons.length >= MAX_QUICK_BUTTONS
  return (
    <section aria-labelledby="fe-quick" className="space-y-3">
      <span id="fe-quick" className={LABEL}>
        퀵메뉴 버튼 ({quick.buttons.length}/{MAX_QUICK_BUTTONS})
      </span>
      <div role="radiogroup" aria-label="방향" className="grid grid-cols-2 gap-1 rounded-lg bg-[#f2f3f7] p-1">
        {(['vertical', 'horizontal'] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={quick.direction === d}
            onClick={() => change(setQuickMenu(layout, { ...quick, direction: d }))}
            className={`h-7 rounded-md text-xs font-semibold ${quick.direction === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            {d === 'vertical' ? '세로' : '가로 (PC)'}
          </button>
        ))}
      </div>
      <ol className="space-y-2">
        {quick.buttons.map((b, i) => {
          const problem = quickButtonProblem(b)
          return (
            <li key={`${b.key}-${i}`} className="rounded-lg border border-[#e6e6e6] p-2">
              <div className="flex items-center gap-1">
                <span className="flex-1 text-[13px] font-medium text-slate-800">{QUICK_BUTTON_LABELS[b.key]}</span>
                <IconButton label="위로" disabled={i === 0} onClick={() => change(setQuickMenu(layout, moveQuickButton(quick, i, -1)))}>
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                </IconButton>
                <IconButton
                  label="아래로"
                  disabled={i === quick.buttons.length - 1}
                  onClick={() => change(setQuickMenu(layout, moveQuickButton(quick, i, 1)))}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                </IconButton>
                <IconButton
                  label="빼기"
                  onClick={() =>
                    change(setQuickMenu(layout, { ...quick, buttons: quick.buttons.filter((_, j) => j !== i) }))
                  }
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </IconButton>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <input
                  aria-label={`${QUICK_BUTTON_LABELS[b.key]} 이름`}
                  maxLength={MAX_QUICK_LABEL}
                  defaultValue={b.label ?? ''}
                  placeholder="이름 (비우면 기본)"
                  onBlur={(e) => change(setQuickMenu(layout, updateQuickButton(quick, i, { label: e.target.value.trim() || null })))}
                  className={INPUT}
                />
                {(b.key === 'reserve' || b.key === 'link') && (
                  <input
                    aria-label={`${QUICK_BUTTON_LABELS[b.key]} 열 곳`}
                    defaultValue={b.href ?? ''}
                    placeholder="page:contact · https://…"
                    onBlur={(e) => change(setQuickMenu(layout, updateQuickButton(quick, i, { href: e.target.value.trim() || null })))}
                    className={INPUT}
                  />
                )}
              </div>
              {problem && <p className="mt-1 text-xs text-red-600">{problem}</p>}
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_BUTTON_KEYS.filter((k) => k === 'link' || !chosen.has(k)).map((k: QuickButtonKey) => (
          <button
            key={k}
            type="button"
            disabled={full}
            onClick={() =>
              change(
                setQuickMenu(
                  layout,
                  k === 'link'
                    ? { ...quick, buttons: [...quick.buttons, { key: 'link' }] }
                    : toggleQuickButton(quick, k, true)
                )
              )
            }
            className="h-7 rounded-full border border-[#e6e6e6] px-2.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            ＋ {QUICK_BUTTON_LABELS[k]}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => change(setQuickMenu(layout, null))}
        className="h-8 w-full rounded-md border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        템플릿 기본 구성으로
      </button>
    </section>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30"
    >
      {children}
    </button>
  )
}
