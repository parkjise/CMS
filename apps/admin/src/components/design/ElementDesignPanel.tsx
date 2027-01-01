import { Sec, Tog } from '@/components/design/elementPanelParts'
import { LinkSec } from '@/components/design/LinkSec'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { pathLabel, readField } from '@/lib/fieldPath'
import type { SectionStyle } from '@/lib/styleSchema'
import { MOVE_LIMIT, clearMove, isMovableField, moveOf, setMove } from '@/lib/fieldMove'
import {
  type BoxKind,
  ELEMENT_LIMITS,
  type ElementKind,
  SIDES,
  type Side,
  TEXT_FONT_OPTIONS,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  type TextFont,
  type TextPcStyle,
  WEIGHT_OPTIONS,
  clearSpacing,
  clearText,
  deviceValue,
  isBold,
  joinColor,
  mobileSizeOf,
  parseHexInput,
  setSide,
  setTextValue,
  splitColor,
  textEntryOf,
  toggleBold,
  toggleTextFlag,
} from '@/lib/textStyle'
import type { StyleChange } from '@/components/design/TextStyleControls'
import { useDesignStore } from '@/stores/designStore'
import { useFreeMove } from '@/hooks/useFreeMove'
import './elementPanel.css'
import { useSavedStyles } from '@/hooks/useSavedStyles'
import { PresetRow, SavedColorChips } from './SavedStyleLinks'
import { detachNote, useLinkedStyle } from '@/hooks/useLinkedStyle'
import { I } from './elementIcons'
import { groupOf } from '@/lib/fieldGroup'
import { GroupSec } from './GroupSec'
import { AnimSec } from './AnimSec'
import { HoverSec } from './HoverSec'

/** 목업 아이콘 (board.js I) — 선 굵기 · 크기 같게 */
/** 목업 PAL — 템플릿 색이 있으면 앞에 */
const PAL = [
  '#0f172a',
  '#334155',
  '#64748b',
  '#ffffff',
  '#0064ff',
  '#078bf3',
  '#0ea5e9',
  '#16a34a',
  '#f59e0b',
  '#ef4444',
  '#7c3aed',
  '#f8fafc',
]
// 휴대폰 옮김을 안 정하면 홈페이지가 PC 거리를 이 비율로 줄인다 (홈페이지 lib/fieldMove.ts)
const MOBILE_MOVE_RATIO = 390 / 1440

/** 거리 글자 — 오른쪽 24 · 위 12px (MoveControls 와 같다) */
const distance = (x: number, y: number): string =>
  [
    x ? `${x > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(x)}` : '',
    y ? `${y > 0 ? '아래' : '위'} ${Math.abs(y)}` : '',
  ]
    .filter(Boolean)
    .join(' · ') + 'px'

const KIND_NAME: Record<ElementKind, string> = { text: '글', image: '사진', button: '버튼' }
const devName = (mobile: boolean) => (mobile ? '휴대폰' : 'PC')

interface ElementDesignPanelProps {
  pageId: string
  section: DraftSection
  field: string
  kind: ElementKind
  style: SectionStyle
  onChange: StyleChange
  /** 섹션 위에 얹은 요소 (T-384b) — 글을 따로 옮기지 않고 상자 자리를 보인다 */
  placed?: ReactNode
}

/**
 * 요소 디자인 칸 (T-406b, 스튜디오 기획 16.3 · 목업 오른쪽 칸) — 판 · 레이어에서 고른 글 · 사진 · 버튼 하나.
 * 위치 · 크기 · 글자 크기 · 여백은 지금 보는 기기(PC · 휴대폰)만, 나머지는 모든 화면. 바꾸면 판에 바로
 * 보이고 1초 뒤 저장, ⌘Z 로 되돌린다 (같은 칸을 잇달아 바꾸면 한 번으로).
 */
export function ElementDesignPanel({
  pageId,
  section,
  field,
  kind,
  style,
  onChange,
  placed,
}: ElementDesignPanelProps) {
  const device = useDesignStore((s) => s.device)
  const select = useDesignStore((s) => s.select)
  const openDialog = useDesignStore((s) => s.openDialog)
  const clip = useDesignStore((s) => s.designClip)
  const mobile = device === 'mobile'
  const part = mobile ? 'mobile' : 'pc'
  const entry = textEntryOf(style, field)
  const pc: TextPcStyle = entry.pc ?? {}
  const name = pathLabel(field)
  const label = (what: string) => `${section.label} · ${name} ${what}`
  const set = (key: keyof TextPcStyle, value: unknown, what: string) =>
    onChange(setTextValue(style, field, 'pc', key, value), `text.${field}.${key}`, label(what))
  // 저장한 스타일 (T-414b) — 글자 스타일에 연결한 글의 글자색은 스타일 색. 고치면 이 글만 연결이 풀린다
  const saved = useSavedStyles().data
  const linked = useLinkedStyle(style, field, saved?.styles ?? null)
  const shownPc: TextPcStyle = textEntryOf(linked.shown, field).pc ?? {}
  const setColor = (key: 'color' | 'bg', value: unknown, what: string) => {
    const base = key === 'color' ? linked.shown : style
    if (key === 'color') detachNote(linked.preset, saved?.styles ?? null)
    onChange(setTextValue(base, field, 'pc', key, value), `text.${field}.${key}`, label(what))
  }
  const colorValue = (key: 'color' | 'bg') => linked.resolve(key === 'color' ? shownPc.color : pc.bg)
  const chips = (key: 'color' | 'bg', what: string) =>
    saved?.styles ? (
      <SavedColorChips
        label={what}
        value={key === 'color' ? shownPc.color : pc.bg}
        styles={saved.styles}
        usage={saved.usage}
        onPick={(v) => setColor(key, v, what)}
      />
    ) : null
  const has = Object.keys(entry).length > 0
  const group = groupOf(style, field)
  const kindIcon = kind === 'image' ? I.img : kind === 'button' ? I.btn : I.T

  return (
    <div className="fg-panel -mx-4 -mt-4" data-testid="element-design">
      <div className="fg-top">
        <span className="ico">{kindIcon}</span>
        <span className="t">
          {name}
          <small>{section.label}</small>
        </span>
        {/* 디자인만 복사 · 붙이기 (T-407, 목업 copyBtns) — 단축키와 같은 명령 */}
        <button
          type="button"
          className="fg-iconbtn"
          title="디자인 복사 (⌘⌥C)"
          aria-label="디자인 복사"
          onClick={() => useDesignStore.getState().keyHandler?.('copyDesign')}
        >
          {I.copy}
        </button>
        <button
          type="button"
          className="fg-iconbtn"
          title={clip ? `디자인 붙이기 (⌘⌥V) — ${clip.label}` : '디자인 붙이기 (⌘⌥V) — 먼저 복사해요'}
          aria-label="디자인 붙이기"
          disabled={!clip}
          style={clip ? undefined : { opacity: 0.35 }}
          onClick={() => useDesignStore.getState().keyHandler?.('pasteDesign')}
        >
          {I.paste}
        </button>
        <button
          type="button"
          className="fg-iconbtn"
          title="디자인 기본으로"
          aria-label="이 요소 디자인 기본으로"
          disabled={!has}
          style={has ? undefined : { opacity: 0.35 }}
          onClick={() =>
            onChange(clearText(style, field), `text.${field}`, label('디자인 기본으로'))
          }
        >
          {I.reset}
        </button>
      </div>
      <div className="fg-scope">
        <span className="min-w-0 flex-1">
          <b>{devName(mobile)}</b> 화면 · 이 {KIND_NAME[kind]}에만 적용돼요
        </span>
        <button
          type="button"
          className="text-[#0d99ff]"
          onClick={() => select({ sectionId: section.id, field: null }, 'tree')}
        >
          섹션 디자인
        </button>
      </div>

      {placed && <div className="fg-sec">{placed}</div>}
      {/* 자동 간격 묶음 (T-408b) — 묶인 요소면 */}
      {group && <GroupSec section={section} group={group} style={style} onChange={onChange} />}
      {/* 링크 (T-417b) — 목업처럼 글 · 버튼은 위쪽, 사진은 효과 뒤 */}
      {kind !== 'image' && (
        <LinkSec pageId={pageId} section={section} field={field} kind={kind} style={style} onChange={onChange} />
      )}
      <LayoutSec
        section={section}
        field={field}
        kind={kind}
        style={style}
        onChange={onChange}
        canMove={!placed}
      />

      {kind === 'image' ? (
        <>
          <Sec title="사진">
            <ImageThumb section={section} field={field} />
            <div className="fg-row one">
              <button
                type="button"
                className="fg-btn"
                onClick={() => openDialog({ kind: 'image', sectionId: section.id, field })}
              >
                {I.img}
                <span className="truncate">{fileName(readField(section.settings, field))}</span>
                <span className="r">바꾸기</span>
              </button>
            </div>
            <div className="fg-row one">
              <Seg
                label="사진 채우기"
                value={pc.fit ?? 'cover'}
                options={[
                  ['cover', '꽉 채우기'],
                  ['contain', '다 보이기'],
                ]}
                onPick={(v) => set('fit', v === 'cover' && !pc.fit ? undefined : v, '사진 채우기')}
              />
            </div>
          </Sec>
          <Sec title="모서리 · 테두리">
            <div className="fg-row">
              <NumIn
                label="모서리"
                ic={I.rad}
                unit="px"
                value={pc.radius}
                min={ELEMENT_LIMITS.radius[0]}
                max={ELEMENT_LIMITS.radius[1]}
                onChange={(v) => set('radius', v, '모서리')}
              />
              <Seg
                label="테두리"
                value={pc.border ? '1' : '0'}
                options={[
                  ['0', '없음'],
                  ['1', '테두리'],
                ]}
                onPick={(v) => set('border', v === '1' ? true : undefined, '테두리')}
              />
            </div>
          </Sec>
          <Sec title="효과">
            <Range
              label="투명도"
              ic={I.op}
              value={pc.opacity}
              fallback={100}
              onChange={(v) => set('opacity', v === 100 ? undefined : v, '투명도')}
            />
          </Sec>
          <LinkSec pageId={pageId} section={section} field={field} kind={kind} style={style} onChange={onChange} />
        </>
      ) : (
        <>
          <TypeSec section={section} field={field} style={style} onChange={onChange} />
          {kind === 'button' ? (
            <>
              <Sec title="채우기">
                <div className="fg-lb">버튼 색</div>
                <Fill label="버튼 색" value={colorValue('bg')} onChange={(v) => setColor('bg', v, '버튼 색')} />
                {chips('bg', '버튼 색')}
                <div className="fg-lb" style={{ marginTop: 10 }}>
                  글자색
                </div>
                <Fill
                  label="글자색"
                  value={colorValue('color')}
                  palette={false}
                  onReset={() => setColor('color', undefined, '글자색')}
                  onChange={(v) => setColor('color', v, '글자색')}
                />
                {chips('color', '글자색')}
              </Sec>
              <Sec title="모서리">
                <div className="fg-row">
                  <NumIn
                    label="모서리"
                    ic={I.rad}
                    unit="px"
                    value={pc.radius}
                    min={ELEMENT_LIMITS.radius[0]}
                    max={ELEMENT_LIMITS.radius[1]}
                    onChange={(v) => set('radius', v, '모서리')}
                  />
                  <span />
                </div>
              </Sec>
            </>
          ) : (
            <>
              <Sec title="채우기">
                <div className="fg-lb">글자색</div>
                <Fill
                  label="글자색"
                  value={colorValue('color')}
                  opacity={pc.opacity}
                  onOpacity={(v) => set('opacity', v === 100 ? undefined : v, '투명도')}
                  onReset={() => setColor('color', undefined, '글자색')}
                  onChange={(v) => setColor('color', v, '글자색')}
                />
                {chips('color', '글자색')}
              </Sec>
              <Sec
                title="글 뒤 배경"
                acts={
                  pc.bg ? (
                    <button
                      type="button"
                      title="배경 빼기"
                      aria-label="글 뒤 배경 빼기"
                      onClick={() => set('bg', undefined, '글 뒤 배경')}
                    >
                      {I.minus}
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="배경 넣기"
                      aria-label="글 뒤 배경 넣기"
                      onClick={() => set('bg', '#f1f5f9', '글 뒤 배경')}
                    >
                      {I.plus}
                    </button>
                  )
                }
              >
                {pc.bg ? (
                  <>
                    <Fill
                      label="글 뒤 배경"
                      value={colorValue('bg')}
                      alphaInput
                      onChange={(v) => setColor('bg', v, '글 뒤 배경')}
                    />
                    {chips('bg', '글 뒤 배경')}
                    <div className="fg-row" style={{ marginTop: 8 }}>
                      <NumIn
                        label="모서리"
                        ic={I.rad}
                        unit="px"
                        value={pc.radius}
                        min={ELEMENT_LIMITS.radius[0]}
                        max={ELEMENT_LIMITS.radius[1]}
                        onChange={(v) => set('radius', v, '모서리')}
                      />
                      <span />
                    </div>
                    <p className="fg-note">안쪽 여백을 주면 배경이 글 둘레로 넓어져요.</p>
                  </>
                ) : (
                  <p className="fg-note">
                    없음 — ＋ 를 누르면 글 뒤에 색을 깔아요 (안쪽 여백과 같이 쓰면 라벨처럼 보여요).
                  </p>
                )}
              </Sec>
            </>
          )}
        </>
      )}

      <Spacing
        field={field}
        kind={kind}
        style={style}
        part={part}
        onChange={onChange}
        sectionLabel={section.label}
      />
      {/* 마우스 올렸을 때 (T-410) */}
      <HoverSec
        sectionId={section.id}
        path={field}
        name={name}
        sectionLabel={section.label}
        style={style}
        onChange={onChange}
      />
      {/* 애니메이션 (T-409b) — 모든 요소 같은 단추 */}
      <AnimSec
        path={field}
        name={name}
        sectionLabel={section.label}
        sample={kind === 'image' ? undefined : String(readField(section.settings, field) ?? '')}
        image={kind === 'image' ? String(readField(section.settings, field) ?? '') || null : null}
        style={style}
        onChange={onChange}
      />
    </div>
  )
}

// ── 위치 · 크기 ──────────────────────────────────────────────────────

function LayoutSec({
  section,
  field,
  kind,
  style,
  onChange,
  canMove,
}: {
  section: DraftSection
  field: string
  kind: ElementKind
  style: SectionStyle
  onChange: StyleChange
  canMove: boolean
}) {
  const device = useDesignStore((s) => s.device)
  const layout = useDesignStore((s) => s.boardLayouts[device === 'mobile' ? 'mobile' : 'pc'])
  const freeMove = useFreeMove()
  const mobile = device === 'mobile'
  const part = mobile ? 'mobile' : 'pc'
  const entry = textEntryOf(style, field)
  const name = pathLabel(field)
  const label = (what: string) => `${section.label} · ${name} ${devName(mobile)} ${what}`
  // 옮길 수 있는 칸만 X · Y (T-384a 와 같은 조건 — 사진은 옮기지 않는다)
  const movable = canMove && freeMove && kind !== 'image' && isMovableField(section, field)
  const move = moveOf(style, field)
  const own = mobile ? move.mobile : move.pc
  const pcMove = move.pc ?? { x: 0, y: 0 }
  const current =
    own ??
    (mobile
      ? { x: Math.round(pcMove.x * MOBILE_MOVE_RATIO), y: Math.round(pcMove.y * MOBILE_MOVE_RATIO) }
      : { x: 0, y: 0 })
  const box = layout?.fields.find((f) => f.sectionId === section.id && f.field === field)?.box
  const sectionBox = layout?.sections.find((s) => s.id === section.id)?.box
  const w = deviceValue(entry, part, 'w')
  const h = deviceValue(entry, part, 'h')
  const lock = entry.pc?.ratioLock === true

  const setXY = (axis: 'x' | 'y', v: number | undefined) =>
    onChange(
      setMove(style, field, part, { ...current, [axis]: v ?? 0 }),
      `move.${field}.${part}`,
      label('위치')
    )
  const setSize = (key: 'w' | 'h', v: number | undefined) => {
    let next = setTextValue(style, field, part, key, v)
    // 비율 고정 — 한쪽을 바꾸면 다른 쪽도 같은 비율로 (지금 잰 크기 기준)
    if (lock && v !== undefined && box && box.width > 0 && box.height > 0) {
      const other = key === 'w' ? 'h' : 'w'
      const ratio = key === 'w' ? box.height / box.width : box.width / box.height
      const [min, max] = ELEMENT_LIMITS[other]
      next = setTextValue(
        next,
        field,
        part,
        other,
        Math.max(min, Math.min(max, Math.round(v * ratio)))
      )
    }
    onChange(next, `text.${field}.${part}.size-box`, label('크기'))
  }
  const align = (where: 'l' | 'c' | 'r') => {
    if (!box || !sectionBox) return
    const target =
      where === 'l'
        ? sectionBox.left
        : where === 'r'
          ? sectionBox.left + sectionBox.width - box.width
          : sectionBox.left + (sectionBox.width - box.width) / 2
    const x = Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, Math.round(current.x + target - box.left)))
    onChange(
      setMove(style, field, part, { ...current, x }),
      `move.${field}.${part}`,
      label('섹션에 붙이기')
    )
  }
  // 지금 거리 글자 (T-384a 와 같은 말) — 휴대폰은 따로 정했는지 · PC 를 따라가는지
  const status = mobile
    ? move.mobile
      ? move.mobile.x || move.mobile.y
        ? `휴대폰에서 따로 옮김 · ${distance(move.mobile.x, move.mobile.y)}`
        : '휴대폰에서는 원래 자리'
      : move.pc
        ? 'PC 배치를 따라 화면 폭만큼 줄여서'
        : '원래 자리'
    : move.pc
      ? `옮김 · ${distance(move.pc.x, move.pc.y)}`
      : '원래 자리'
  // PC [원래 자리로] 는 모든 화면, 휴대폰은 휴대폰만 원래 자리(0 · 0)
  const atHome = mobile
    ? Boolean(move.mobile && !move.mobile.x && !move.mobile.y) || (!move.mobile && !move.pc)
    : !move.pc && !move.mobile
  const home = () =>
    onChange(
      mobile ? setMove(style, field, 'mobile', { x: 0, y: 0 }) : clearMove(style, field),
      `move.${field}.${part}`,
      label('원래 자리로')
    )

  return (
    <Sec title="위치 · 크기">
      {movable && (
        <div className="fg-row">
          <NumIn
            label="X"
            ic="X"
            value={current.x}
            min={-MOVE_LIMIT}
            max={MOVE_LIMIT}
            onChange={(v) => setXY('x', v)}
          />
          <NumIn
            label="Y"
            ic="Y"
            value={current.y}
            min={-MOVE_LIMIT}
            max={MOVE_LIMIT}
            onChange={(v) => setXY('y', v)}
          />
        </div>
      )}
      <div className={`fg-row ${kind === 'image' ? 'r3' : ''}`}>
        <NumIn
          label="W"
          ic="W"
          value={w.value}
          inherited={w.inherited}
          placeholder={box ? String(Math.round(box.width)) : '자동'}
          min={ELEMENT_LIMITS.w[0]}
          max={ELEMENT_LIMITS.w[1]}
          onChange={(v) => setSize('w', v)}
        />
        <NumIn
          label="H"
          ic="H"
          value={h.value}
          inherited={h.inherited}
          placeholder={box ? String(Math.round(box.height)) : '자동'}
          min={ELEMENT_LIMITS.h[0]}
          max={ELEMENT_LIMITS.h[1]}
          onChange={(v) => setSize('h', v)}
        />
        {kind === 'image' && (
          <button
            type="button"
            className={`fg-iconbtn ${lock ? 'onb' : ''}`}
            aria-pressed={lock}
            aria-label="비율 고정"
            title={lock ? '비율 고정됨 — 누르면 풀어요' : '비율 고정하기'}
            onClick={() =>
              onChange(
                setTextValue(style, field, 'pc', 'ratioLock', lock ? undefined : true),
                `text.${field}.ratioLock`,
                `${section.label} · ${name} 비율 고정`
              )
            }
          >
            {lock ? I.lock : I.unlock}
          </button>
        )}
      </div>
      {kind === 'image' && (
        <p className="fg-note" style={{ margin: '-2px 0 6px' }}>
          {lock ? '🔒 가로 · 세로 비율 고정 — 사진이 찌그러지지 않아요' : '비율이 풀려 있어요'}
        </p>
      )}
      {movable && (
        <div className="fg-row">
          <Seg
            label="섹션에 붙이기"
            value=""
            disabled={!box || !sectionBox}
            options={[
              ['l', I.hl, '섹션 왼쪽에 붙이기'],
              ['c', I.hc, '섹션 가운데'],
              ['r', I.hr, '섹션 오른쪽에 붙이기'],
            ]}
            onPick={(v) => align(v as 'l' | 'c' | 'r')}
          />
          <button
            type="button"
            className="fg-btn"
            disabled={atHome}
            style={atHome ? { opacity: 0.45 } : undefined}
            onClick={home}
          >
            {I.reset}
            <span>원래 자리로</span>
          </button>
        </div>
      )}
      {movable && (
        <p className="fg-note" aria-live="polite" style={{ marginBottom: 6 }}>
          {status}
          {mobile && move.mobile && (
            <>
              {' · '}
              <button
                type="button"
                className="text-[#0d99ff]"
                onClick={() =>
                  onChange(
                    setMove(style, field, 'mobile', null),
                    `move.${field}.mobile`,
                    label('PC 배치 따르기')
                  )
                }
              >
                PC 배치 따르기
              </button>
            </>
          )}
        </p>
      )}
      <p className="fg-note">
        위치 · 크기는 {devName(mobile)}만 바뀌어요. 나머지 칸은 PC · 휴대폰이 같이 바뀌어요.
      </p>
    </Sec>
  )
}

// ── 글자 ──────────────────────────────────────────────────────────

function TypeSec({
  section,
  field,
  style: linkedStyle,
  onChange: onLinkedChange,
}: {
  section: DraftSection
  field: string
  style: SectionStyle
  onChange: StyleChange
}) {
  const device = useDesignStore((s) => s.device)
  const mobile = device === 'mobile'
  const part = mobile ? 'mobile' : 'pc'
  // 저장한 스타일 (T-414b) — 연결한 글은 스타일 값이 보이고, 고치면 그 값을 옮겨 적고 연결을 푼다
  const saved = useSavedStyles().data
  const linked = useLinkedStyle(linkedStyle, field, saved?.styles ?? null)
  const style = linked.shown
  const onChange: StyleChange = (next, key, what) => {
    detachNote(linked.preset, saved?.styles ?? null)
    onLinkedChange(next, key, what)
  }
  const entry = textEntryOf(style, field)
  const pc: TextPcStyle = entry.pc ?? {}
  const name = pathLabel(field)
  const label = (what: string) => `${section.label} · ${name} ${what}`
  const set = (key: keyof TextPcStyle, value: unknown, what: string) =>
    onChange(setTextValue(style, field, 'pc', key, value), `text.${field}.${key}`, label(what))
  // 정렬 · 기울임은 글자 스타일에 없다 — 연결 그대로
  const setKeep = (key: keyof TextPcStyle, value: unknown, what: string) =>
    onLinkedChange(setTextValue(linkedStyle, field, 'pc', key, value), `text.${field}.${key}`, label(what))
  const size = mobile ? entry.mobile?.size : pc.size
  const auto = mobileSizeOf(entry)
  const weight =
    typeof pc.weight === 'number'
      ? pc.weight
      : pc.bold === true
        ? 700
        : pc.bold === false
          ? 400
          : undefined
  const bold = isBold(entry)

  return (
    <Sec title="글자">
      {saved?.styles && (
        <PresetRow
          field={field}
          style={linkedStyle}
          styles={saved.styles}
          usage={saved.usage}
          onChange={(next, what) => onLinkedChange(next, `text.${field}.preset`, label(what))}
        />
      )}
      <div className="fg-row one">
        <label className="fg-in fg-sel">
          <select
            aria-label="글꼴"
            value={pc.font ?? ''}
            onChange={(e) =>
              set('font', (e.target.value || undefined) as TextFont | undefined, '글꼴')
            }
          >
            {TEXT_FONT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="fg-row">
        <label className="fg-in fg-sel">
          <select
            aria-label="굵기"
            value={weight === undefined ? '' : String(weight)}
            onChange={(e) => {
              const v = e.target.value ? Number(e.target.value) : undefined
              // 굵기를 고르면 예전 굵게 값은 지운다 (굵기가 앞선다)
              onChange(
                setTextValue(
                  setTextValue(style, field, 'pc', 'bold', undefined),
                  field,
                  'pc',
                  'weight',
                  v
                ),
                `text.${field}.weight`,
                label('굵기')
              )
            }}
          >
            <option value="">디자인 기본</option>
            {WEIGHT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <NumIn
          label={`크기 (${devName(mobile)})`}
          ic={I.T}
          unit="px"
          value={size}
          placeholder={mobile && auto.size !== null ? `${auto.size}` : '기본'}
          min={TEXT_SIZE_MIN}
          max={TEXT_SIZE_MAX}
          onChange={(v) =>
            onChange(
              setTextValue(style, field, part, 'size', v),
              `text.${field}.${part}.size`,
              label(`${devName(mobile)} 크기`)
            )
          }
        />
      </div>
      <div className="fg-row">
        <NumIn
          label="줄 높이"
          ic={I.lh}
          unit="px"
          value={pc.lineHeight}
          placeholder="기본"
          min={ELEMENT_LIMITS.lineHeight[0]}
          max={ELEMENT_LIMITS.lineHeight[1]}
          onChange={(v) => set('lineHeight', v, '줄 높이')}
        />
        <NumIn
          label="글자 사이"
          ic={I.ls}
          unit="px"
          step={0.1}
          value={pc.letterSpacing}
          placeholder="0"
          min={ELEMENT_LIMITS.letterSpacing[0]}
          max={ELEMENT_LIMITS.letterSpacing[1]}
          onChange={(v) => set('letterSpacing', v, '글자 사이')}
        />
      </div>
      <div className="fg-row">
        <Seg
          label="정렬"
          value={pc.align ?? ''}
          options={[
            ['left', I.left, '왼쪽 정렬'],
            ['center', I.center, '가운데 정렬'],
            ['right', I.right, '오른쪽 정렬'],
          ]}
          onPick={(v) => setKeep('align', pc.align === v ? undefined : v, '정렬')}
        />
        <div className="fg-seg" role="group" aria-label="글자 모양">
          <button
            type="button"
            title="굵게 (⌘B)"
            aria-label="굵게"
            aria-pressed={bold}
            className={bold ? 'on' : ''}
            onClick={() => onChange(toggleBold(style, field), `text.${field}.bold`, label('굵게'))}
          >
            <b>B</b>
          </button>
          <button
            type="button"
            title="기울임 (⌘I)"
            aria-label="기울임"
            aria-pressed={pc.italic === true}
            className={pc.italic ? 'on' : ''}
            onClick={() =>
              onLinkedChange(
                toggleTextFlag(linkedStyle, field, 'italic'),
                `text.${field}.italic`,
                label('기울임')
              )
            }
          >
            <i style={{ fontFamily: 'Georgia' }}>I</i>
          </button>
        </div>
      </div>
      <p className="fg-note">
        크기는 {devName(mobile)}만 바뀌어요.
        {mobile && size === undefined ? ' 안 정하면 PC 크기를 줄여 써요.' : ''}
      </p>
    </Sec>
  )
}

// ── 여백 · 간격 (목업 boxModel) ─────────────────────────────────────────

function Spacing({
  field,
  kind,
  style,
  part,
  onChange,
  sectionLabel,
}: {
  field: string
  kind: ElementKind
  style: SectionStyle
  part: 'pc' | 'mobile'
  onChange: StyleChange
  sectionLabel: string
}) {
  const [link, setLink] = useState<Record<BoxKind, boolean>>({ margin: false, padding: false })
  const entry = textEntryOf(style, field)
  const name = pathLabel(field)
  const mobile = part === 'mobile'
  const what = (k: BoxKind) =>
    `${sectionLabel} · ${name} ${devName(mobile)} ${k === 'margin' ? '바깥 여백' : '안쪽 여백'}`
  const value = (k: BoxKind, side: Side) => {
    const own = entry[part]?.[k]?.[side]
    if (own !== undefined || !mobile) return { v: own, inherited: false }
    const fromPc = entry.pc?.[k]?.[side]
    return { v: fromPc, inherited: fromPc !== undefined }
  }
  const change = (k: BoxKind, side: Side, v: number | undefined) =>
    onChange(
      setSide(style, field, part, k, link[k] ? SIDES : [side], v),
      `text.${field}.${part}.${k}`,
      what(k)
    )
  const sideIn = (k: BoxKind, side: Side, pos: CSSProperties) => {
    const { v, inherited } = value(k, side)
    const sideName = { t: '위', r: '오른쪽', b: '아래', l: '왼쪽' }[side]
    return (
      <span className="side" style={pos}>
        <SideInput
          label={`${k === 'margin' ? '바깥' : '안쪽'} 여백 ${sideName}`}
          value={v}
          inherited={inherited}
          onChange={(n) => change(k, side, n)}
        />
      </span>
    )
  }
  const hasSpace = Boolean(entry[part]?.margin || entry[part]?.padding)

  return (
    <Sec
      title="여백 · 간격"
      acts={
        <button
          type="button"
          title="여백 모두 0"
          aria-label="여백 모두 기본으로"
          disabled={!hasSpace}
          style={hasSpace ? undefined : { opacity: 0.35 }}
          onClick={() =>
            onChange(
              clearSpacing(style, field, part),
              `text.${field}.${part}.spacing`,
              `${sectionLabel} · ${name} ${devName(mobile)} 여백 기본으로`
            )
          }
        >
          {I.reset}
        </button>
      }
    >
      <div className="fg-box m">
        <span className="lbl">바깥 여백</span>
        {sideIn('margin', 't', { left: '50%', top: 3, transform: 'translateX(-50%)' })}
        {sideIn('margin', 'b', { left: '50%', bottom: 3, transform: 'translateX(-50%)' })}
        {sideIn('margin', 'l', { left: -6, top: '50%', transform: 'translateY(-50%)' })}
        {sideIn('margin', 'r', { right: -6, top: '50%', transform: 'translateY(-50%)' })}
        <div className="fg-box p">
          <span className="lbl">안쪽 여백</span>
          {sideIn('padding', 't', { left: '50%', top: 3, transform: 'translateX(-50%)' })}
          {sideIn('padding', 'b', { left: '50%', bottom: 3, transform: 'translateX(-50%)' })}
          {sideIn('padding', 'l', { left: -6, top: '50%', transform: 'translateY(-50%)' })}
          {sideIn('padding', 'r', { right: -6, top: '50%', transform: 'translateY(-50%)' })}
          <div className="core">{KIND_NAME[kind]}</div>
        </div>
      </div>
      <div className="fg-row" style={{ marginTop: 8 }}>
        <Tog
          label="바깥 여백 네 방향 같이"
          on={link.margin}
          onToggle={() => setLink((l) => ({ ...l, margin: !l.margin }))}
        />
        <Tog
          label="안쪽 여백 네 방향 같이"
          on={link.padding}
          onToggle={() => setLink((l) => ({ ...l, padding: !l.padding }))}
        />
      </div>
      <p className="fg-note">
        바깥 여백 = 다른 요소와 띄우는 간격 · 안쪽 여백 = 테두리 · 배경 안쪽 간격. {devName(mobile)}
        만 바뀌어요.
      </p>
    </Sec>
  )
}

function SideInput({
  label,
  value,
  inherited,
  onChange,
}: {
  label: string
  value: number | undefined
  inherited: boolean
  onChange: (v: number | undefined) => void
}) {
  const [min, max] = ELEMENT_LIMITS.space
  const draft = useDraft(value, inherited)
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      title={label}
      min={min}
      max={max}
      value={draft.text}
      placeholder={inherited ? String(value) : '0'}
      onChange={(e) =>
        draft.type(
          e.target.value,
          (n) => (Number.isInteger(n) && n >= min && n <= max ? n : null),
          onChange
        )
      }
    />
  )
}

// ── 작은 부품 (목업 numIn · seg · fill · tog · range) ─────────────────────────


/** 치는 동안은 글자 그대로, 맞는 값이 되면 바로 저장 — 비우면 기본으로 */
function useDraft(value: number | undefined, inherited = false) {
  const shown = value === undefined || inherited ? '' : String(value)
  const [text, setText] = useState(shown)
  useEffect(() => setText(shown), [shown])
  return {
    text,
    type: (
      next: string,
      valid: (n: number) => number | null,
      onChange: (v: number | undefined) => void
    ) => {
      setText(next)
      if (next === '') return onChange(undefined)
      const n = Number(next)
      if (!Number.isFinite(n)) return
      const ok = valid(n)
      if (ok !== null) onChange(ok)
    },
  }
}

export function NumIn({
  label,
  ic,
  unit,
  value,
  inherited = false,
  placeholder,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string
  ic?: ReactNode
  unit?: string
  value: number | undefined
  inherited?: boolean
  placeholder?: string
  min: number
  max: number
  step?: number
  onChange: (v: number | undefined) => void
}) {
  const draft = useDraft(value, inherited)
  const n = Number(draft.text)
  const bad = draft.text !== '' && (!Number.isFinite(n) || n < min || n > max)
  return (
    <label
      className="fg-in"
      title={bad ? `${min}~${max} 사이로 넣어 주세요` : label}
      style={bad ? { borderColor: '#f43f5e' } : undefined}
    >
      {ic !== undefined && <span className="ic">{ic}</span>}
      <input
        type="number"
        aria-label={label}
        aria-invalid={bad}
        min={min}
        max={max}
        step={step}
        value={draft.text}
        placeholder={inherited && value !== undefined ? String(value) : placeholder}
        onChange={(e) =>
          draft.type(
            e.target.value,
            (v) =>
              v >= min && v <= max && (step < 1 || Number.isInteger(v))
                ? Math.round(v * 10) / 10
                : null,
            onChange
          )
        }
      />
      {unit && <span className="u">{unit}</span>}
    </label>
  )
}

export function Seg({
  label,
  value,
  options,
  disabled = false,
  onPick,
}: {
  label: string
  value: string
  options: [string, ReactNode, string?][]
  disabled?: boolean
  onPick: (v: string) => void
}) {
  return (
    <div
      className="fg-seg"
      role="group"
      aria-label={label}
      style={disabled ? { opacity: 0.45 } : undefined}
    >
      {options.map(([v, content, tip]) => (
        <button
          key={v}
          type="button"
          title={tip}
          aria-label={tip}
          aria-pressed={value === v}
          disabled={disabled}
          className={value === v ? 'on' : ''}
          onClick={() => onPick(v)}
        >
          {typeof content === 'string' ? <span>{content}</span> : content}
        </button>
      ))}
    </div>
  )
}


function Range({
  label,
  ic,
  value,
  fallback,
  onChange,
}: {
  label: string
  ic: ReactNode
  value: number | undefined
  fallback: number
  onChange: (v: number | undefined) => void
}) {
  const shown = value ?? fallback
  return (
    <div className="fg-range">
      <input
        type="range"
        aria-label={`${label} 막대`}
        min={0}
        max={100}
        value={shown}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <NumIn
        label={label}
        ic={ic}
        unit="%"
        value={shown}
        min={0}
        max={100}
        onChange={(v) => onChange(v ?? fallback)}
      />
    </div>
  )
}

/**
 * 색 칸 (목업 fill) — 견본 · 16진수 · 투명도(%) · 원래 색으로. 투명도는 alphaInput 이면 색 안에
 * (#RRGGBBAA), opacity 를 주면 요소 투명도.
 */
export function Fill({
  label,
  value,
  palette = true,
  alphaInput = false,
  opacity,
  onOpacity,
  onReset,
  onChange,
}: {
  label: string
  value: string | undefined
  palette?: boolean
  alphaInput?: boolean
  opacity?: number
  onOpacity?: (v: number | undefined) => void
  onReset?: () => void
  onChange: (v: string) => void
}) {
  const template = useDesignStore((s) => s.palette)
  const color = splitColor(value)
  const hexText = color ? color.hex.slice(1).toUpperCase() : ''
  const [text, setText] = useState(color ? color.hex.slice(1).toUpperCase() : '')
  useEffect(() => setText(hexText), [hexText])
  const alpha = color?.alpha ?? 100
  const swatches = [...new Set([...template.map((c) => c.toLowerCase()), ...PAL])].slice(0, 12)
  const put = (hex: string) => onChange(alphaInput ? joinColor(hex, alpha) : hex)

  return (
    <>
      <div className="fg-fill">
        <label className="fg-in">
          <span
            className="fg-sw"
            style={{
              background: color
                ? (value as string)
                : 'repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/8px 8px',
            }}
          >
            <input
              type="color"
              aria-label={`${label} 고르기`}
              value={color?.hex ?? '#000000'}
              onChange={(e) => put(e.target.value)}
            />
          </span>
          <input
            type="text"
            aria-label={`${label} 16진수`}
            value={text}
            placeholder="기본"
            maxLength={7}
            onChange={(e) => {
              setText(e.target.value)
              // 치는 동안은 6자리만 — 3자리(#fff)는 칸을 떠날 때
              const t = e.target.value.trim().replace(/^#/, '')
              const hex = t.length === 6 ? parseHexInput(t) : null
              if (hex) put(hex)
            }}
            onBlur={() => {
              const hex = parseHexInput(text)
              if (hex && hex !== color?.hex) put(hex)
              else setText(hexText)
            }}
          />
        </label>
        {alphaInput ? (
          <NumIn
            label={`${label} 투명도`}
            unit="%"
            value={color ? alpha : undefined}
            placeholder="100"
            min={0}
            max={100}
            onChange={(v) => color && onChange(joinColor(color.hex, v ?? 100))}
          />
        ) : onOpacity ? (
          <NumIn
            label="투명도"
            unit="%"
            value={opacity ?? 100}
            min={0}
            max={100}
            onChange={(v) => onOpacity(v ?? 100)}
          />
        ) : (
          <span />
        )}
        {onReset ? (
          <button
            type="button"
            className="fg-iconbtn"
            title="원래 색으로"
            aria-label={`${label} 원래 색으로`}
            disabled={!value}
            style={value ? undefined : { opacity: 0.35 }}
            onClick={onReset}
          >
            {I.reset}
          </button>
        ) : (
          <span />
        )}
      </div>
      {palette && (
        <div className="fg-pal" role="group" aria-label={`${label} 견본`}>
          {swatches.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              aria-label={`색 ${c}`}
              aria-pressed={color?.hex === c}
              className={color?.hex === c ? 'on' : ''}
              // 견본 색은 값 그대로
              style={{ background: c }}
              onClick={() => put(c)}
            />
          ))}
        </div>
      )}
    </>
  )
}

function ImageThumb({ section, field }: { section: DraftSection; field: string }) {
  const src = readField(section.settings, field)
  if (typeof src !== 'string' || !src) return null
  return <img className="fg-thumb" src={src} alt="" />
}

const fileName = (v: unknown): string => {
  if (typeof v !== 'string' || !v) return '사진 없음'
  try {
    return decodeURIComponent(v.split('?')[0].split('/').pop() || v)
  } catch {
    return v
  }
}
