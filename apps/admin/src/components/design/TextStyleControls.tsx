import { useEffect, useState } from 'react'
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, RotateCcw } from 'lucide-react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { pathLabel } from '@/lib/fieldPath'
import { DEVICE_LABEL, type SectionStyle, effectiveValue, setStyleValue } from '@/lib/styleSchema'
import {
  ALIGN_OPTIONS,
  SPACING_PRESETS,
  TEXT_FONT_OPTIONS,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  type TextFont,
  clearText,
  mobileSizeOf,
  setTextValue,
  spacingText,
  textEntryOf,
  toggleTextFlag,
} from '@/lib/textStyle'
import { useDesignStore } from '@/stores/designStore'

/** 바꾼 디자인 한 번 — 같은 key 를 잇달아 바꾸면 되돌리기 기록 하나로 합친다 */
export type StyleChange = (after: SectionStyle, key: string, label: string) => void

const ICON =
  'inline-flex h-8 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-white aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm'
const SEGMENT = 'inline-flex rounded-lg bg-slate-100 p-0.5'
const NOW = 'mt-1 text-[11px] text-slate-500'
const ALIGN_ICON = { left: AlignLeft, center: AlignCenter, right: AlignRight } as const

/**
 * 배치 (T-378b, 스튜디오 4장 텍스트 · 배치 아이콘) — 정렬(왼쪽 · 가운데 · 오른쪽)과 위아래 여백
 * (좁게 · 보통 · 넓게)을 피그마처럼 아이콘 버튼으로, 아래에 지금 값을 글자로. 지금 보는 기기 값을 고친다.
 */
export function LayoutIcons({ style, onChange }: { style: SectionStyle; onChange: StyleChange }) {
  const device = useDesignStore((s) => s.device)
  const align = effectiveValue(style, device, 'textAlign')
  const top = effectiveValue(style, device, 'paddingTop').value
  const bottom = effectiveValue(style, device, 'paddingBottom').value
  const preset = SPACING_PRESETS.find((p) => p.px === top && p.px === bottom)
  const alignLabel = ALIGN_OPTIONS.find((o) => o.value === align.value)?.label

  const setAlign = (value: (typeof ALIGN_OPTIONS)[number]['value']) =>
    onChange(
      setStyleValue(
        style,
        device,
        'textAlign',
        align.value === value && align.from === device ? undefined : value
      ),
      `${device}.textAlign`,
      `${DEVICE_LABEL[device]} 정렬`
    )
  const setSpacing = (px: number) => {
    const same = preset?.px === px
    const withTop = setStyleValue(style, device, 'paddingTop', same ? undefined : px)
    onChange(
      setStyleValue(withTop, device, 'paddingBottom', same ? undefined : px),
      `${device}.spacing`,
      `${DEVICE_LABEL[device]} 위아래 여백`
    )
  }

  return (
    <section aria-label="배치" className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">배치</h3>
      <div>
        <div role="group" aria-label="정렬" className={SEGMENT}>
          {ALIGN_OPTIONS.map((o) => {
            const Icon = ALIGN_ICON[o.value]
            return (
              <button
                key={o.value}
                type="button"
                aria-label={`${o.label} 정렬`}
                aria-pressed={align.value === o.value}
                title={`${o.label} 정렬`}
                onClick={() => setAlign(o.value)}
                className={ICON}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </button>
            )
          })}
        </div>
        <p className={NOW}>
          정렬 ·{' '}
          {alignLabel
            ? `${alignLabel}${align.from && align.from !== device ? ` (${DEVICE_LABEL[align.from]} 값)` : ''}`
            : '디자인 기본'}
        </p>
      </div>
      <div>
        <div role="group" aria-label="위아래 여백" className={SEGMENT}>
          {SPACING_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={preset?.key === p.key}
              onClick={() => setSpacing(p.px)}
              className={`${ICON} w-auto gap-1 px-2.5 text-xs`}
            >
              <SpacingIcon level={p.key} />
              {p.label}
            </button>
          ))}
        </div>
        <p className={NOW}>여백 · {spacingText(top, bottom)}</p>
      </div>
    </section>
  )
}

/** 여백 아이콘 — 위아래 선 사이가 좁게 · 보통 · 넓게 */
function SpacingIcon({ level }: { level: 'narrow' | 'normal' | 'wide' }) {
  const gap = { narrow: 3, normal: 6, wide: 9 }[level]
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4">
      <line
        x1="2"
        x2="14"
        y1={8 - gap / 2 - 1}
        y2={8 - gap / 2 - 1}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <line
        x1="2"
        x2="14"
        y1={8 + gap / 2 + 1}
        y2={8 + gap / 2 + 1}
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

interface TextControlsProps {
  section: DraftSection
  field: string
  style: SectionStyle
  onChange: StyleChange
}

/**
 * 텍스트 (T-378b, 스튜디오 4장) — 캔버스 · 레이어에서 고른 글 하나에만. 굵게 · 기울임(⌘B · ⌘I),
 * 글꼴, 크기(지금 보는 PC/휴대폰 — 휴대폰을 안 정하면 PC 크기를 줄여 씀, ↺ 기본), 글자색(기본 · 템플릿 색 ·
 * 직접). 모두 그 글에만 저장되고 ⌘Z 로 되돌린다.
 */
export function TextControls({ section, field, style, onChange }: TextControlsProps) {
  const device = useDesignStore((s) => s.device)
  const palette = useDesignStore((s) => s.palette)
  const entry = textEntryOf(style, field)
  const name = pathLabel(field)
  const mobile = device === 'mobile'
  const part = mobile ? 'mobile' : 'pc'
  const auto = mobileSizeOf(entry)
  const size = mobile ? entry.mobile?.size : entry.pc?.size
  const placeholder = mobile && auto.size !== null ? `${auto.size} (자동)` : '기본'
  const color = entry.pc?.color
  const label = (what: string) => `${section.label} · ${name} ${what}`

  return (
    <section aria-label="텍스트" className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">텍스트</h3>
        <span className="truncate text-[11px] text-slate-500">{name}</span>
      </div>
      <div className="flex items-center gap-2">
        <div role="group" aria-label="글자 모양" className={SEGMENT}>
          <button
            type="button"
            aria-label="굵게"
            title="굵게 (⌘B)"
            aria-pressed={entry.pc?.bold === true}
            onClick={() =>
              onChange(toggleTextFlag(style, field, 'bold'), `text.${field}.bold`, label('굵게'))
            }
            className={ICON}
          >
            <Bold className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="기울임"
            title="기울임 (⌘I)"
            aria-pressed={entry.pc?.italic === true}
            onClick={() =>
              onChange(
                toggleTextFlag(style, field, 'italic'),
                `text.${field}.italic`,
                label('기울임')
              )
            }
            className={ICON}
          >
            <Italic className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {Object.keys(entry).length > 0 && (
          <button
            type="button"
            onClick={() =>
              onChange(clearText(style, field), `text.${field}`, label('디자인 기본으로'))
            }
            className="ml-auto text-xs text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            디자인 기본으로
          </button>
        )}
      </div>
      <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm text-slate-700">
        글꼴
        <select
          aria-label="글꼴"
          value={entry.pc?.font ?? ''}
          onChange={(e) =>
            onChange(
              setTextValue(
                style,
                field,
                'pc',
                'font',
                (e.target.value || undefined) as TextFont | undefined
              ),
              `text.${field}.font`,
              label('글꼴')
            )
          }
          className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
        >
          {TEXT_FONT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <SizeField
        key={`${field}:${part}`}
        label={`크기 (${mobile ? '휴대폰' : 'PC'})`}
        value={size}
        placeholder={placeholder}
        onChange={(v) =>
          onChange(
            setTextValue(style, field, part, 'size', v),
            `text.${field}.${part}.size`,
            label(`${mobile ? '휴대폰' : 'PC'} 크기`)
          )
        }
      />
      <div>
        <span className="mb-1.5 block text-sm text-slate-700">글자색</span>
        <div role="group" aria-label="글자색" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={!color}
            onClick={() =>
              onChange(
                setTextValue(style, field, 'pc', 'color', undefined),
                `text.${field}.color`,
                label('글자색')
              )
            }
            className="h-7 rounded-full border border-slate-300 px-2.5 text-xs text-slate-600 aria-pressed:border-blue-600 aria-pressed:text-blue-700"
          >
            기본
          </button>
          {palette.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`색 ${c}`}
              title={c}
              aria-pressed={color?.toLowerCase() === c}
              onClick={() =>
                onChange(
                  setTextValue(style, field, 'pc', 'color', c),
                  `text.${field}.color`,
                  label('글자색')
                )
              }
              className="h-7 w-7 rounded-full border border-slate-300 ring-offset-1 aria-pressed:ring-2 aria-pressed:ring-blue-600"
              // 견본 색은 템플릿마다 달라 값 그대로
              style={{ backgroundColor: c }}
            />
          ))}
          <input
            type="color"
            aria-label="글자색 직접 고르기"
            value={color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#000000'}
            onChange={(e) =>
              onChange(
                setTextValue(style, field, 'pc', 'color', e.target.value),
                `text.${field}.color`,
                label('글자색')
              )
            }
            className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
          />
        </div>
      </div>
    </section>
  )
}

function SizeField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: number | undefined
  placeholder: string
  onChange: (value: number | undefined) => void
}) {
  const shown = value === undefined ? '' : String(value)
  // 다 친 뒤 맞는 값만 — 치는 동안 범위 밖 값은 보여만 준다
  const [draft, setDraft] = useState(shown)
  useEffect(() => setDraft(shown), [shown])
  const n = Number(draft)
  const bad = draft !== '' && (!Number.isInteger(n) || n < TEXT_SIZE_MIN || n > TEXT_SIZE_MAX)
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm text-slate-700">
      <label htmlFor="text-style-size">{label}</label>
      <div>
        <div className="relative">
          <input
            id="text-style-size"
            type="number"
            inputMode="numeric"
            min={TEXT_SIZE_MIN}
            max={TEXT_SIZE_MAX}
            value={draft}
            placeholder={placeholder}
            aria-invalid={bad}
            onChange={(e) => {
              const text = e.target.value
              setDraft(text)
              const v = Number(text)
              if (text === '') onChange(undefined)
              else if (Number.isInteger(v) && v >= TEXT_SIZE_MIN && v <= TEXT_SIZE_MAX) onChange(v)
            }}
            className="h-8 w-full rounded-md border border-slate-300 px-2 pr-14 text-sm aria-[invalid=true]:border-rose-400"
          />
          <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            px
          </span>
          {value !== undefined && (
            <button
              type="button"
              aria-label="크기 기본으로"
              title="기본 크기로"
              onClick={() => onChange(undefined)}
              className="absolute right-1 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>
        {bad && (
          <p className="mt-0.5 text-xs text-rose-600">
            {TEXT_SIZE_MIN}~{TEXT_SIZE_MAX}px 사이로 넣어 주세요.
          </p>
        )}
      </div>
    </div>
  )
}
