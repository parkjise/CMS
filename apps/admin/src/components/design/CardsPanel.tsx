import { useState } from 'react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { listItemCount } from '@/lib/looks'
import {
  DEVICE_LABEL,
  type DeviceStyle,
  type SectionStyle,
  effectiveValue,
  setStyleValue,
} from '@/lib/styleSchema'
import { type CardStyle, resetCards, setCard, setCards } from '@/lib/cardGroup'
import { readAnim, fxName } from '@/lib/fieldAnim'
import { useDesignStore } from '@/stores/designStore'
import { AnimDialog } from './AnimSec'
import { Fill, NumIn, Seg } from './ElementDesignPanel'
import { HoverSec } from './HoverSec'
import { I } from './elementIcons'
import { Sec, Tog } from './elementPanelParts'
import type { StyleChange } from './TextStyleControls'

interface CardsPanelProps {
  section: DraftSection
  /** 'all' = 카드 묶음 전체, 숫자 = 그 카드 하나 (0부터) */
  pick: 'all' | number
  style: SectionStyle
  onChange: StyleChange
}

const GRID_ICON = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
)
const SPARK = <span aria-hidden="true">✦</span>

/**
 * 카드 묶음 · 카드 하나 패널 (T-411b, 스튜디오 기획 16.3 · 목업 cardsPanel) — 판에서 카드를 누르면 묶음,
 * 한 번 더 누르면 그 카드 하나. 배치 · 개수 · 칸 수 · 간격 · 카드 모양은 고치는 기기 값 (휴대폰은 바꾼 칸만).
 */
export function CardsPanel({ section, pick, style, onChange }: CardsPanelProps) {
  const total = listItemCount(section) ?? 0
  return pick === 'all' ? (
    <GroupPanel section={section} total={total} style={style} onChange={onChange} />
  ) : (
    <OnePanel section={section} index={pick} total={total} style={style} onChange={onChange} />
  )
}

function Top({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="fg-top">
      <span className="ico">{GRID_ICON}</span>
      <span className="t">
        {title}
        <small>{sub}</small>
      </span>
    </div>
  )
}

function GroupPanel({
  section,
  total,
  style,
  onChange,
}: {
  section: DraftSection
  total: number
  style: SectionStyle
  onChange: StyleChange
}) {
  const editing = useDesignStore((s) => s.device)
  const setTab = useDesignStore((s) => s.setTab)
  const device = editing === 'tablet' ? 'pc' : editing
  const [animOpen, setAnimOpen] = useState(false)
  const value = <K extends keyof DeviceStyle>(key: K, d = device) =>
    effectiveValue(style, d, key).value as DeviceStyle[K]
  const set = (
    key: keyof DeviceStyle,
    v: DeviceStyle[keyof DeviceStyle] | undefined,
    what: string
  ) =>
    onChange(
      setStyleValue(style, device, key, v as never),
      `${device}.${key}`,
      `${section.label} · ${DEVICE_LABEL[device]} 카드 ${what}`
    )
  const mode = value('listMode') ?? 'grid'
  const cards = style.cards ?? {}
  const anim = readAnim(cards.anim)
  const shown = value('limit')
  return (
    <div className="fg-panel -mx-4 -mt-4" data-testid="cards-design">
      <Top title={`카드 묶음 · ${total}개`} sub={`${section.label} · 카드 모두 함께`} />
      <p className="fg-note px-4 pt-2">카드 하나만 고치려면 판에서 그 카드를 한 번 더 눌러요.</p>
      <Sec title="배치">
        <Seg
          label="배치"
          value={mode}
          options={[
            ['grid', '격자'],
            ['list', '세로 목록'],
          ]}
          onPick={(v) => set('listMode', v === 'list' ? 'list' : 'grid', '배치')}
        />
      </Sec>
      <Sec title="개수 · 칸 수">
        <div className="fg-lb">
          보이는 카드 수
          <button type="button" onClick={() => setTab('content')}>
            ＋ 카드 추가
          </button>
        </div>
        <div className="fg-row">
          <NumIn
            label="보이는 카드 수"
            value={shown}
            placeholder={total ? String(total) : '전부'}
            min={1}
            max={Math.max(1, Math.min(24, total || 24))}
            onChange={(v) => set('limit', v, '보이는 수')}
          />
          <span className="fg-note" style={{ alignSelf: 'center' }}>
            전체 {total}개
          </span>
        </div>
        {mode === 'grid' && (
          <>
            <div className="fg-lb" style={{ marginTop: 8 }}>
              한 줄에 몇 개
            </div>
            <div className="fg-row">
              <NumIn
                label="PC 한 줄 칸 수"
                ic="PC"
                value={value('columns', 'pc')}
                placeholder="기본"
                min={1}
                max={6}
                onChange={(v) => device === 'pc' && set('columns', v, '한 줄 칸 수')}
              />
              <NumIn
                label="휴대폰 한 줄 칸 수"
                ic="📱"
                value={style.mobile?.columns}
                placeholder="기본"
                min={1}
                max={3}
                onChange={(v) => device === 'mobile' && set('columns', v, '한 줄 칸 수')}
              />
            </div>
            <p className="fg-note">
              지금 고치는 {DEVICE_LABEL[device]} 칸 수만 바뀌어요. 다른 기기는 위 기기 단추로 바꿔
              고쳐요.
            </p>
          </>
        )}
      </Sec>
      <Sec title="간격">
        <Range
          label="카드 사이 (가로)"
          value={value('gap')}
          max={80}
          onChange={(v) => set('gap', v, '사이 간격')}
        />
        <Range
          label="줄 사이 (세로)"
          value={value('gapY')}
          max={80}
          onChange={(v) => set('gapY', v, '줄 사이')}
        />
        <Range
          label="카드 안 여백"
          value={value('cardPad')}
          max={64}
          onChange={(v) => set('cardPad', v, '안 여백')}
        />
      </Sec>
      <Sec title="카드 모양">
        <Fill
          label="카드 채우기"
          value={value('cardBg')}
          alphaInput
          onChange={(v) => set('cardBg', v, '채우기')}
        />
        <div className="fg-row" style={{ marginTop: 8 }}>
          <NumIn
            label="카드 모서리"
            ic={I.rad}
            unit="px"
            value={value('cardRadius')}
            placeholder="기본"
            min={0}
            max={48}
            onChange={(v) => set('cardRadius', v, '모서리')}
          />
          <span />
        </div>
        <Tog
          label="테두리"
          on={value('cardBorder') === true}
          onToggle={() => set('cardBorder', value('cardBorder') !== true, '테두리')}
        />
        <Tog
          label="그림자"
          on={!!value('cardShadow') && value('cardShadow') !== 'none'}
          onToggle={() =>
            set(
              'cardShadow',
              value('cardShadow') && value('cardShadow') !== 'none' ? 'none' : 'md',
              '그림자'
            )
          }
        />
      </Sec>
      <HoverSec
        sectionId={section.id}
        path="@cards"
        name="카드 묶음"
        sectionLabel={section.label}
        style={style}
        onChange={onChange}
        value={cards.hover ?? null}
        onPut={(next, label) =>
          onChange(setCards(style, { hover: next ?? undefined }), 'cards.hover', label)
        }
      />
      <Sec title="애니메이션">
        <button type="button" className="fg-btn anim" onClick={() => setAnimOpen(true)}>
          {SPARK}
          <span>애니메이션 설정</span>
          <span className="r">
            {anim ? `${fxName(anim)}${cards.stagger !== false ? ' · 차례로' : ''}` : '없음'} ›
          </span>
        </button>
        {animOpen && (
          <AnimDialog
            name={`카드 묶음 · ${total}개`}
            sample="카드"
            current={anim}
            many={{ stagger: cards.stagger !== false, gap: cards.gap ?? 120 }}
            onClose={() => setAnimOpen(false)}
            onApply={(next, many) => {
              onChange(
                setCards(
                  style,
                  next
                    ? { anim: next, stagger: many?.stagger ?? true, gap: many?.gap ?? 120 }
                    : { anim: undefined, stagger: undefined, gap: undefined }
                ),
                'cards.anim',
                `${section.label} · 카드 묶음 ${next ? `애니메이션 ${fxName(next)}` : '애니메이션 없애기'}`
              )
              setAnimOpen(false)
            }}
          />
        )}
      </Sec>
      <div className="fg-sec">
        <button
          type="button"
          className="fg-btn"
          onClick={() =>
            onChange(resetCards(style), 'cards.reset', `${section.label} · 카드 템플릿 처음 배치로`)
          }
        >
          {I.reset}
          <span>템플릿 처음 배치로</span>
        </button>
      </div>
    </div>
  )
}

function Range({
  label,
  value,
  max,
  onChange,
}: {
  label: string
  value: number | undefined
  max: number
  onChange: (v: number | undefined) => void
}) {
  return (
    <>
      <div className="fg-lb">{label}</div>
      <div className="fg-range">
        <input
          type="range"
          aria-label={`${label} 막대`}
          min={0}
          max={max}
          value={value ?? 0}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <NumIn
          label={label}
          unit="px"
          value={value}
          placeholder="기본"
          min={0}
          max={max}
          onChange={onChange}
        />
      </div>
    </>
  )
}

function OnePanel({
  section,
  index,
  total,
  style,
  onChange,
}: {
  section: DraftSection
  index: number
  total: number
  style: SectionStyle
  onChange: StyleChange
}) {
  const one: CardStyle = style.card?.[String(index)] ?? {}
  const label = (what: string) => `${section.label} · 카드 ${index + 1} ${what}`
  const set = (patch: Partial<CardStyle>, what: string) =>
    onChange(setCard(style, index, patch), `card.${index}`, label(what))
  return (
    <div className="fg-panel -mx-4 -mt-4" data-testid="card-design">
      <Top title={`카드 ${index + 1} / ${total}`} sub={`${section.label} · 이 카드만`} />
      <p className="fg-note px-4 pt-2">
        카드 모두를 고치려면 판에서 카드 바깥(섹션)을 눌렀다가 카드를 다시 눌러요.
      </p>
      <Sec title="채우기">
        <Fill
          label="이 카드 배경"
          value={one.bg}
          alphaInput
          onReset={one.bg ? () => set({ bg: undefined }, '배경 되돌리기') : undefined}
          onChange={(v) => set({ bg: v }, '배경')}
        />
      </Sec>
      <Sec title="모서리 · 테두리">
        <div className="fg-row">
          <NumIn
            label="이 카드 모서리"
            ic={I.rad}
            unit="px"
            value={one.radius}
            placeholder="묶음 값"
            min={0}
            max={48}
            onChange={(v) => set({ radius: v }, '모서리')}
          />
          <span />
        </div>
        <Seg
          label="이 카드 테두리"
          value={one.border === true ? 'on' : one.border === false ? 'off' : 'same'}
          options={[
            ['same', '묶음대로'],
            ['on', '테두리'],
            ['off', '없음'],
          ]}
          onPick={(v) =>
            set({ border: v === 'on' ? true : v === 'off' ? false : undefined }, '테두리')
          }
        />
      </Sec>
      <Sec title="숨기기">
        <Tog
          label="이 카드 숨기기"
          on={one.hidden === true}
          onToggle={() => set({ hidden: one.hidden ? undefined : true }, '숨기기')}
        />
        <p className="fg-note">
          홈페이지에서만 숨겨요. 내용은 그대로 남아요 — 지우려면 [내용] 탭에서 지워요.
        </p>
      </Sec>
    </div>
  )
}
