import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { listItemCount } from '@/lib/looks'
import {
  DEVICE_LABEL,
  type SectionStyle,
  type StyleField,
  effectiveValue,
  fieldsFor,
  setStyleValue,
  styleValueError,
} from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'
import { isTextField } from '@/lib/textStyle'
import { useSelectedElement } from '@/hooks/useSelectedElement'
import { ElementDesignPanel } from '@/components/design/ElementDesignPanel'
import { LayoutIcons, type StyleChange, TextControls } from '@/components/design/TextStyleControls'
import { BasicBlockControls } from '@/components/design/BasicBlockControls'
import { basicLayoutOf } from '@/lib/basicBlock'
import { MoveControls } from '@/components/design/MoveControls'
import { PlaceControls } from '@/components/design/PlaceControls'
import { isPlacedSection } from '@/lib/placeBox'
import { isMovableField } from '@/lib/fieldMove'
import { useFreeMove } from '@/hooks/useFreeMove'
import { MultiPanel } from './MultiPanel'
import { AnimSec } from './AnimSec'
import { CardsPanel } from './CardsPanel'
import { SlideshowSec } from './SlideshowSec'
import { SceneSec } from './SceneSec'
import { useSlideshowInfo } from '@/hooks/useSlideshowInfo'
import { parseCardField } from '@/lib/cardGroup'

interface StyleControlsProps {
  pageId: string
  section: DraftSection
  /** 지금 템플릿 — 코드형이면 칸 고르기 · 안내가 다르다 (T-274) */
  renderer?: 'theme' | 'code'
}

const INPUT =
  'h-8 w-full rounded-md border border-slate-300 px-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-50 aria-[invalid=true]:border-rose-400'

/**
 * 디자인 탭 (T-272, PM-04) — 섹션 공통(여백 · 높이 · 배경 · 정렬 · 글자 · 숨김) + 종류별(목록 열 · 간격,
 * 카드, 사진 배치, 버튼 색). 툴바의 기기를 바꾸면 그 기기 값을 고친다: PC 가 기본,
 * 태블릿 · 휴대폰은 바꾼 칸만 — 안 바꾼 칸은 위 기기 값을 흐리게 보여 주고 [↺]로 되돌린다.
 * 바꾸면 캔버스에 바로 보이고 1초 뒤 자동저장 · 되돌리기 기록 (같은 칸을 잇달아 바꾸면 하나로).
 */
export function StyleControls({ pageId, section, renderer = 'theme' }: StyleControlsProps) {
  const device = useDesignStore((s) => s.device)
  const canEdit = useCanEdit()
  const { apply } = useDesignSession(pageId)
  const style = (section.style ?? {}) as SectionStyle
  const itemCount = listItemCount(section)
  // 정렬은 위 배치 아이콘으로 (T-378b)
  const fields = fieldsFor(section.section_type, device, renderer).filter((f) => f.key !== 'textAlign')
  const selection = useDesignStore((s) => s.selection)
  const exactField = useDesignStore((s) => s.exactField)
  // 글자 스타일은 캔버스에서 누른 그 글(목록 안이면 slides.0.title)에
  const textField =
    selection.sectionId === section.id && isTextField(section, exactField) ? exactField : null
  const groups = [...new Set(fields.map((f) => f.group))]
  // 버튼 · 구분선 · 이미지 블록 (T-378c)
  const basic = basicLayoutOf(section)
  // 글 · 버튼 위치 (T-384a) — 켠 템플릿에서, 옮길 수 있는 칸이면
  const freeMove = useFreeMove()
  // 섹션 위에 얹은 요소 (T-384b) — 안의 글은 따로 옮기지 않고 상자째
  const placed = isPlacedSection(section)
  const moveField =
    freeMove && !placed && textField && isMovableField(section, textField) ? textField : null

  const change = (field: StyleField, value: unknown) => {
    const after = setStyleValue(style, device, field.key, value as never)
    apply(
      {
        kind: 'style',
        sectionId: section.id,
        key: `${device}.${field.key}`,
        label: `${section.label} · ${DEVICE_LABEL[device]} ${field.label}`,
        before: style,
        after,
      },
      { reload: false },
    )
  }

  const changeStyle: StyleChange = (after, key, label) =>
    apply({ kind: 'style', sectionId: section.id, key, label, before: style, after }, { reload: false })

  // Shift 로 여러 개 골랐으면 여러 개 칸 (T-408a)
  const multi = useDesignStore((s) => s.multi)
  const selectedSection = useDesignStore((s) => s.selection.sectionId)
  // 글 · 사진 · 버튼 하나를 골랐으면 그 요소 디자인 칸만 (T-406b, 목업 오른쪽 칸)
  const element = useSelectedElement(section)
  // 장이 여러 개인 섹션 (T-412b) — 판이 보낸 슬라이드 표시가 있으면
  const slideshow = useSlideshowInfo(section.id)
  if (multi.length > 1 && selectedSection === section.id) {
    return (
      <fieldset disabled={!canEdit} className="min-w-0">
        <MultiPanel section={section} fields={multi} style={style} onChange={changeStyle} />
      </fieldset>
    )
  }
  // 카드 묶음 · 카드 하나 (T-411b) — 판에서 카드를 누르면
  const cardPick = selection.sectionId === section.id ? parseCardField(exactField) : null
  if (cardPick !== null) {
    return (
      <fieldset disabled={!canEdit} className="min-w-0">
        <CardsPanel key={`${section.id}:${exactField}`} section={section} pick={cardPick} style={style} onChange={changeStyle} />
      </fieldset>
    )
  }
  if (element) {
    return (
      <fieldset disabled={!canEdit} className="min-w-0">
        <ElementDesignPanel
          key={`${section.id}:${element.field}`}
          pageId={pageId}
          section={section}
          field={element.field}
          kind={element.kind}
          style={style}
          onChange={changeStyle}
          placed={placed ? <PlaceControls section={section} style={style} onChange={changeStyle} /> : undefined}
        />
      </fieldset>
    )
  }

  return (
    <fieldset disabled={!canEdit} className="min-w-0 space-y-5">
      {basic && <BasicBlockControls pageId={pageId} section={section} layout={basic} />}
      {textField && <TextControls section={section} field={textField} style={style} onChange={changeStyle} />}
      {moveField && <MoveControls section={section} field={moveField} style={style} onChange={changeStyle} />}
      {placed && <PlaceControls section={section} style={style} onChange={changeStyle} />}
      <LayoutIcons style={style} onChange={changeStyle} />
      {slideshow && <SlideshowSec pageId={pageId} section={section} style={style} onChange={changeStyle} info={slideshow} />}
      {/* 스크롤 장면 (T-415b) — 하위 블록(얹은 요소)은 섹션 따라 움직여 빼고 */}
      {!placed && <SceneSec section={section} style={style} onChange={changeStyle} />}
      {/* 섹션 전체 애니메이션 (T-409b) — 저장은 style.anim["*"] */}
      <div className="fg-panel overflow-hidden rounded-md border border-slate-200">
        <AnimSec
          path="*"
          name={`섹션 · ${section.label}`}
          sectionLabel={section.label}
          sample={section.label}
          style={style}
          onChange={changeStyle}
        />
      </div>
      <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">{DEVICE_LABEL[device]}</span> 값을 고치고 있어요.
        {device === 'pc'
          ? ' 태블릿 · 휴대폰은 따로 바꾸지 않으면 PC 값을 따라요.'
          : ' 흐린 값은 위 기기 값을 따르는 중 — 바꾸면 이 기기에만 적용돼요.'}
        {renderer === 'code' && ' 목록 · 카드 · 사진 칸은 이 섹션에 그 요소가 있을 때만 적용돼요.'}
      </p>
      {groups.map((group) => (
        <div key={group} className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h3>
          {fields
            .filter((f) => f.group === group)
            .map((field) => (
              <StyleRow
                key={`${section.id}:${device}:${field.key}`}
                field={field}
                style={style}
                itemCount={itemCount}
                onChange={(v) => change(field, v)}
              />
            ))}
        </div>
      ))}
    </fieldset>
  )
}

interface RowProps {
  field: StyleField
  style: SectionStyle
  itemCount: number | null
  onChange: (value: unknown) => void
}

function StyleRow({ field, style, itemCount, onChange }: RowProps) {
  const device = useDesignStore((s) => s.device)
  const { value, from } = effectiveValue(style, device, field.key)
  const own = from === device
  const inherited = from !== null && !own
  const id = `style-${field.key}`
  const shown = value === undefined ? '' : String(value)
  // 글자 입력은 다 친 뒤 맞으면 바꾼다 — 치는 동안 틀린 값은 보여만 주고 저장하지 않는다
  const [draft, setDraft] = useState(shown)
  useEffect(() => setDraft(shown), [shown])
  const error = styleValueError(field, draft)

  const commitText = (text: string) => {
    setDraft(text)
    if (styleValueError(field, text)) return
    if (text === '') onChange(undefined)
    else onChange(field.kind === 'number' ? Number(text) : text)
  }

  let control
  if (field.easy === 'columns') {
    control = <ColumnButtons field={field} value={value} inherited={inherited} onChange={onChange} />
  } else if (field.easy === 'count') {
    control = (
      <CountStepper field={field} value={value} inherited={inherited} itemCount={itemCount} onChange={onChange} />
    )
  } else if (field.kind === 'toggle') {
    control = (
      <input
        id={id}
        type="checkbox"
        checked={value === true}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300"
      />
    )
  } else if (field.kind === 'select') {
    control = (
      <select
        id={id}
        value={shown}
        onChange={(e) => {
          const v = e.target.value
          onChange(v === '' ? undefined : field.key === 'titleWeight' ? Number(v) : v)
        }}
        className={`${INPUT} ${inherited ? 'text-slate-400' : ''}`}
      >
        <option value="">기본</option>
        {field.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    )
  } else {
    control = (
      <div className="flex items-center gap-1.5">
        {field.kind === 'color' && (
          <input
            type="color"
            aria-label={`${field.label} 고르기`}
            value={/^#[0-9a-fA-F]{6}$/.test(draft) ? draft : '#000000'}
            onChange={(e) => commitText(e.target.value)}
            className="h-8 w-9 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
          />
        )}
        <input
          id={id}
          type={field.kind === 'number' ? 'number' : 'text'}
          inputMode={field.kind === 'number' ? 'decimal' : undefined}
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          value={draft}
          placeholder={field.kind === 'image' ? 'https:// 또는 /…' : field.kind === 'color' ? '#RRGGBB' : '기본'}
          aria-invalid={Boolean(error)}
          onChange={(e) => commitText(e.target.value)}
          className={`${INPUT} ${inherited ? 'text-slate-400' : ''}`}
        />
        {field.unit && <span className="shrink-0 text-xs text-slate-500">{field.unit}</span>}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)_1.5rem] items-center gap-2">
      {field.easy ? (
        <span className="text-sm text-slate-700">{field.label}</span>
      ) : (
        <label htmlFor={id} className="text-sm text-slate-700">
          {field.label}
        </label>
      )}
      <div className="min-w-0">
        {control}
        {error && <p className="mt-0.5 text-xs text-rose-600">{error}</p>}
        {inherited && <p className="mt-0.5 text-[11px] text-slate-400">{DEVICE_LABEL[from!]} 값 사용 중</p>}
      </div>
      {own && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          aria-label={`${field.label} 되돌리기`}
          title={device === 'pc' ? '기본값으로' : '위 기기 값 따르기'}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  )
}

interface EasyProps {
  field: StyleField
  value: unknown
  inherited: boolean
  /** 블록 대표 목록의 항목 수 — 모르면 null */
  itemCount?: number | null
  onChange: (value: unknown) => void
}

const EASY_BTN =
  'h-8 min-w-9 rounded-md border px-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500'

/** 칸 수 쉬운 버튼 (T-388) — [1칸]~[4칸], 5 · 6 은 [더] 로 (지금 값이 5 · 6 이면 그 버튼) */
function ColumnButtons({ field, value, inherited, onChange }: EasyProps) {
  const current = typeof value === 'number' ? value : undefined
  const max = field.max ?? 6
  const choices = [1, 2, 3, 4, ...(current && current > 4 ? [current] : [])]
  return (
    <div role="group" aria-label={field.label} className="flex flex-wrap items-center gap-1">
      {choices.map((n) => {
        const on = current === n
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? undefined : n)}
            className={`${EASY_BTN} ${
              on
                ? inherited
                  ? 'border-blue-200 bg-blue-50 text-blue-500'
                  : 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {n}칸
          </button>
        )
      })}
      {(current ?? 0) < max && (current ?? 0) >= 4 && (
        <button
          type="button"
          onClick={() => onChange(Math.min(max, (current ?? 4) + 1))}
          className={`${EASY_BTN} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
          aria-label={`${field.label} 하나 더`}
        >
          ＋
        </button>
      )}
    </div>
  )
}

/**
 * 보일 개수 − ＋ (T-388) — 비우면 모두 보인다.
 * 모두에서 − 는 항목 수보다 하나 적게, 항목 수에 닿은 ＋ 는 다시 모두로.
 */
function CountStepper({ field, value, inherited, itemCount, onChange }: EasyProps) {
  const current = typeof value === 'number' ? value : undefined
  const min = field.min ?? 1
  const max = Math.min(field.max ?? 24, itemCount ?? Infinity)
  const all = current === undefined || current >= max
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={`${field.label} 줄이기`}
        disabled={(current !== undefined && current <= min) || (all && max <= min)}
        onClick={() => onChange(Math.max(min, (all ? max : current) - 1))}
        className={`${EASY_BTN} border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40`}
      >
        −
      </button>
      <output
        aria-live="polite"
        className={`min-w-14 text-center text-sm ${inherited ? 'text-slate-400' : 'text-slate-800'}`}
      >
        {all ? '모두' : `${current}개`}
      </output>
      <button
        type="button"
        aria-label={`${field.label} 늘리기`}
        disabled={all}
        onClick={() => onChange(current !== undefined && current + 1 < max ? current + 1 : undefined)}
        className={`${EASY_BTN} border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40`}
      >
        ＋
      </button>
    </div>
  )
}
