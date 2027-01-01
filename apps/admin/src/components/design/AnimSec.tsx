import { Modal } from '@cms/ui'
import { type CSSProperties, useState } from 'react'
import { NumIn, Seg } from './ElementDesignPanel'
import { Sec, Tog } from './elementPanelParts'
import {
  ANIM_DIST_SCALE,
  ANIM_EASE_CSS,
  ANIM_EASES,
  ANIM_FX,
  ANIM_SFX,
  ANIM_TIME_MAX,
  type AnimEase,
  type AnimFx,
  type AnimSfx,
  DEFAULT_ENTER,
  DEFAULT_SCROLL,
  type ElementAnim,
  type EnterAnim,
  type ScrollAnim,
  animOf,
  animSummary,
  fxName,
  setAnim,
} from '@/lib/fieldAnim'
import type { SectionStyle } from '@/lib/styleSchema'
import type { StyleChange } from './TextStyleControls'

const SPARK = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />
  </svg>
)
const PLAY = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 5v14l11-7z" />
  </svg>
)

interface AnimSecProps {
  /** 칸 경로 또는 '*'(블록 전체) */
  path: string
  /** 창 제목 옆 — "섹션 · 회사 소개", "제목" */
  name: string
  /** 되돌리기 이름 앞 — 섹션 이름 */
  sectionLabel: string
  /** 미리보기에 보일 글 · 사진 */
  sample?: string
  image?: string | null
  style: SectionStyle
  onChange: StyleChange
}

/**
 * 애니메이션 칸 (T-409b, 목업 animBtn) — 모든 요소 같은 [애니메이션 설정] 단추 하나, 옆에 지금 효과.
 * 창에서 [적용]해야 바뀐다 (⌘Z 로 되돌림). 판에서는 움직이지 않고 ✦ · ↕ 표시만.
 */
export function AnimSec({
  path,
  name,
  sectionLabel,
  sample,
  image,
  style,
  onChange,
}: AnimSecProps) {
  const [open, setOpen] = useState(false)
  const cur = animOf(style, path)
  return (
    <Sec title="애니메이션">
      <button type="button" className="fg-btn anim" onClick={() => setOpen(true)}>
        {SPARK}
        <span>애니메이션 설정</span>
        <span className="r">{animSummary(cur)} ›</span>
      </button>
      {open && (
        <AnimDialog
          name={name}
          sample={sample}
          image={image}
          current={cur}
          onClose={() => setOpen(false)}
          onApply={(next) => {
            const what = next ? `애니메이션 ${fxName(next)}` : '애니메이션 없애기'
            onChange(
              setAnim(style, path, next),
              `anim.${path}`,
              `${sectionLabel} · ${name} ${what}`
            )
            setOpen(false)
          }}
        />
      )}
    </Sec>
  )
}

interface Draft {
  kind: 'enter' | 'scroll'
  enter: EnterAnim
  scroll: ScrollAnim
}

const draftOf = (cur: ElementAnim | null): Draft => ({
  kind: cur?.kind ?? 'enter',
  enter: cur?.kind === 'enter' ? cur : DEFAULT_ENTER,
  scroll: cur?.kind === 'scroll' ? cur : DEFAULT_SCROLL,
})

interface AnimDialogProps {
  name: string
  sample?: string
  image?: string | null
  current: ElementAnim | null
  onClose: () => void
  onApply: (anim: ElementAnim | null, many?: ManyAnim) => void
  /** 카드 묶음(T-411b) — 나타날 때만, 카드마다 차례로 · 한 장씩 늦게 */
  many?: ManyAnim
  /** 차례로 칸 이름 (T-412b 슬라이드 글) — 없으면 카드 */
  manyWords?: { stagger: string; gap: string }
}

export interface ManyAnim {
  stagger: boolean
  gap: number
}

/**
 * 애니메이션 설정 창 (목업 openAnim) — 왼쪽 효과 목록, 오른쪽 큰 미리보기 · 설정.
 * 효과에 마우스만 올려도 미리보기가 그 효과로 움직인다. [다시 보기] 로 다시.
 */
export function AnimDialog({
  name,
  sample,
  image,
  current,
  onClose,
  onApply,
  many,
  manyWords = { stagger: '카드가 차례로 나타나기', gap: '한 장씩 늦게' },
}: AnimDialogProps) {
  const [d, setD] = useState<Draft>(() => ({
    ...draftOf(current),
    ...(many ? { kind: 'enter' as const } : {}),
  }))
  const [m, setM] = useState<ManyAnim | undefined>(many)
  const [hover, setHover] = useState<string | null>(null)
  // 미리보기를 다시 그린다 (값이 바뀌거나 [다시 보기])
  const [run, setRun] = useState(0)
  const replay = () => setRun((n) => n + 1)
  const setEnter = (patch: Partial<EnterAnim>) => {
    setD((x) => ({ ...x, enter: { ...x.enter, ...patch } }))
    replay()
  }
  const setScroll = (patch: Partial<ScrollAnim>) => {
    setD((x) => ({ ...x, scroll: { ...x.scroll, ...patch } }))
    replay()
  }
  const e = d.enter
  const s = d.scroll
  const result: ElementAnim = d.kind === 'enter' ? e : s

  return (
    <Modal open onClose={onClose} title={`애니메이션 설정 · ${name}`} size="xl">
      <div className="fg-panel fg-anim" data-testid="anim-dialog">
        <div className="kindBar" hidden={!!many}>
          <Seg
            label="애니메이션 종류"
            value={d.kind}
            options={[
              [
                'enter',
                <>
                  <span aria-hidden="true">✦</span>
                  <span>나타날 때</span>
                </>,
                '나타날 때',
              ],
              [
                'scroll',
                <>
                  <span aria-hidden="true">↕</span>
                  <span>스크롤에 맞춰</span>
                </>,
                '스크롤에 맞춰',
              ],
            ]}
            onPick={(v) => {
              setD((x) => ({ ...x, kind: v === 'scroll' ? 'scroll' : 'enter' }))
              setHover(null)
              replay()
            }}
          />
          <span className="fg-note">효과 위에 마우스를 올리면 미리보기가 바로 움직여요</span>
        </div>
        <div className="bd">
          <div className="fx" role="group" aria-label="효과" onMouseLeave={() => setHover(null)}>
            {d.kind === 'enter'
              ? ANIM_FX.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={e.fx === f.key}
                    className={e.fx === f.key ? 'on' : ''}
                    onMouseEnter={() => setHover(f.key)}
                    onFocus={() => setHover(f.key)}
                    onClick={() => setEnter({ fx: f.key })}
                  >
                    <div className="mini">
                      <i style={{ animationName: `fg-a-${f.key}` }} />
                    </div>
                    {f.name}
                  </button>
                ))
              : ANIM_SFX.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    title={f.tip}
                    aria-pressed={s.sfx === f.key}
                    className={s.sfx === f.key ? 'on' : ''}
                    onMouseEnter={() => setHover(f.key)}
                    onFocus={() => setHover(f.key)}
                    onClick={() => setScroll({ sfx: f.key })}
                  >
                    <div className="mini">
                      <i
                        style={{ animationName: `fg-s-${f.key}`, animationDirection: 'alternate' }}
                      />
                    </div>
                    {f.name}
                  </button>
                ))}
          </div>
          <div className="set">
            <Stage
              key={`${run}:${hover ?? ''}:${d.kind}`}
              draft={d}
              hover={hover}
              sample={sample || name}
              image={image}
              onReplay={replay}
              many={m}
            />
            {d.kind === 'enter' ? (
              <>
                <div className="fg-lb">언제 시작할까요</div>
                <div className="fg-row one">
                  <Seg
                    label="언제 시작"
                    value={e.trigger}
                    options={[
                      ['view', '화면에 보일 때'],
                      ['load', '페이지 열릴 때'],
                      ['hover', '마우스 올릴 때'],
                    ]}
                    onPick={(v) => setEnter({ trigger: v as EnterAnim['trigger'] })}
                  />
                </div>
                <TimeRow
                  label="길이"
                  min={200}
                  value={e.dur}
                  onChange={(dur) => setEnter({ dur })}
                />
                <TimeRow
                  label="늦게 시작"
                  min={0}
                  value={e.delay}
                  onChange={(delay) => setEnter({ delay })}
                />
                <div className="fg-row">
                  <div>
                    <div className="fg-lb">움직임</div>
                    <label className="fg-in">
                      <select
                        aria-label="움직임"
                        value={e.ease}
                        onChange={(ev) => setEnter({ ease: ev.target.value as AnimEase })}
                      >
                        {ANIM_EASES.map(([k, t]) => (
                          <option key={k} value={k}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div>
                    <div className="fg-lb">거리</div>
                    <Seg
                      label="거리"
                      value={e.dist}
                      options={[
                        ['short', '짧게'],
                        ['mid', '보통'],
                        ['long', '길게'],
                      ]}
                      onPick={(v) => setEnter({ dist: v as EnterAnim['dist'] })}
                    />
                  </div>
                </div>
                <div className="fg-lb">몇 번</div>
                <div className="fg-row one">
                  <Seg
                    label="몇 번"
                    value={e.repeat}
                    options={[
                      ['once', '한 번만'],
                      ['every', '볼 때마다'],
                    ]}
                    onPick={(v) => setEnter({ repeat: v === 'every' ? 'every' : 'once' })}
                  />
                </div>
                {m && (
                  <div style={{ marginTop: 8 }}>
                    <Tog
                      label={manyWords.stagger}
                      on={m.stagger}
                      onToggle={() => {
                        setM({ ...m, stagger: !m.stagger })
                        replay()
                      }}
                    />
                    {m.stagger && (
                      <div className="fg-range">
                        <input
                          type="range"
                          aria-label={`${manyWords.gap} 막대`}
                          min={40}
                          max={400}
                          step={20}
                          value={m.gap}
                          onChange={(ev) => {
                            setM({ ...m, gap: Number(ev.target.value) })
                            replay()
                          }}
                        />
                        <NumIn
                          label={manyWords.gap}
                          unit="ms"
                          value={m.gap}
                          min={40}
                          max={400}
                          onChange={(v) => v !== undefined && setM({ ...m, gap: v })}
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="fg-lb">세기</div>
                <div className="fg-range">
                  <input
                    type="range"
                    aria-label="세기 막대"
                    min={10}
                    max={100}
                    step={5}
                    value={s.amt}
                    onChange={(ev) => setScroll({ amt: Number(ev.target.value) })}
                  />
                  <NumIn
                    label="세기"
                    unit="%"
                    value={s.amt}
                    min={10}
                    max={100}
                    onChange={(v) => v !== undefined && setScroll({ amt: v })}
                  />
                </div>
                <div className="fg-lb">방향</div>
                <div className="fg-row one">
                  <Seg
                    label="방향"
                    value={s.sdir}
                    options={[
                      ['up', '위로'],
                      ['down', '아래로'],
                      ['left', '왼쪽으로'],
                      ['right', '오른쪽으로'],
                    ]}
                    onPick={(v) => setScroll({ sdir: v as ScrollAnim['sdir'] })}
                  />
                </div>
                <Tog
                  label="부드럽게 따라오기"
                  on={s.smooth}
                  onToggle={() => setScroll({ smooth: !s.smooth })}
                />
                <p className="fg-note">
                  스크롤하는 만큼만 움직여요. 멈추면 같이 멈춰요. 휴대폰에서는 세기를 절반으로
                  줄여요.
                </p>
              </>
            )}
            <p className="fg-note">
              판에서는 움직이지 않고 {d.kind === 'scroll' ? '↕' : '✦'} 표시만 붙어요. 실제 움직임은
              [실제 화면]에서 봐요. 방문자가 기기에서 움직임 줄이기를 켜 두면 움직이지 않고 바로
              보여요.
            </p>
          </div>
        </div>
        <div className="ft">
          {current && (
            <button type="button" className="fg-btn danger" onClick={() => onApply(null, m)}>
              애니메이션 없애기
            </button>
          )}
          <span className="flex-1" />
          <button type="button" className="fg-btn" onClick={onClose}>
            취소
          </button>
          <button type="button" className="fg-btn blue" onClick={() => onApply(result, m)}>
            적용
          </button>
        </div>
      </div>
    </Modal>
  )
}

function TimeRow({
  label,
  min,
  value,
  onChange,
}: {
  label: string
  min: number
  value: number
  onChange: (v: number) => void
}) {
  return (
    <>
      <div className="fg-lb">{label}</div>
      <div className="fg-range">
        <input
          type="range"
          aria-label={`${label} 막대`}
          min={min}
          max={ANIM_TIME_MAX}
          step={100}
          value={value}
          onChange={(ev) => onChange(Number(ev.target.value))}
        />
        <NumIn
          label={label}
          unit="ms"
          value={value}
          min={min}
          max={ANIM_TIME_MAX}
          step={100}
          onChange={(v) => v !== undefined && onChange(v)}
        />
      </div>
    </>
  )
}

/** 큰 미리보기 — 마우스를 올린 효과가 있으면 그것으로 */
function Stage({
  draft,
  hover,
  sample,
  image,
  onReplay,
  many,
}: {
  draft: Draft
  hover: string | null
  sample: string
  image?: string | null
  onReplay: () => void
  many?: ManyAnim
}) {
  const el = image ? (
    <img className="smp img" src={image} alt="" />
  ) : (
    <div className="smp">{sample.split('\n')[0]}</div>
  )
  if (draft.kind === 'scroll') {
    const s = draft.scroll
    const sfx = (hover as AnimSfx | null) ?? s.sfx
    const timing = s.smooth ? 'ease-in-out' : 'linear'
    const vars = {
      '--amt': s.amt / 50,
      '--dx': s.sdir === 'left' ? -1 : s.sdir === 'right' ? 1 : 0,
      '--dy': s.sdir === 'up' ? -1 : s.sdir === 'down' ? 1 : 0,
      animation: `fg-s-${sfx} 2.4s ${timing} infinite alternate`,
    } as CSSProperties
    return (
      <div className="stage" data-testid="anim-stage" data-fx={sfx}>
        <div className="scrollDemo">
          <div
            className="sdPage"
            style={{ animation: `fg-s-page 2.4s ${timing} infinite alternate` }}
          >
            <div className="sdBar" />
            <div className="sdBar s" />
            <div className="sdEl" style={vars}>
              {el}
            </div>
            <div className="sdBar" />
            <div className="sdBar s" />
          </div>
          <div
            className="sdThumb"
            style={{ animation: `fg-s-thumb 2.4s ${timing} infinite alternate` }}
          />
        </div>
      </div>
    )
  }
  const e = draft.enter
  const fx = (hover as AnimFx | null) ?? e.fx
  return (
    <div className="stage" data-testid="anim-stage" data-fx={fx}>
      {/* 카드 묶음은 카드 3장이 차례로 (T-411b) */}
      <div className={many ? 'smpMany' : undefined}>
        {Array.from({ length: many ? 3 : 1 }, (_, i) => (
          <div
            key={i}
            className="smpWrap"
            data-testid="anim-sample"
            style={
              {
                '--cms-d': ANIM_DIST_SCALE[e.dist],
                animation: `fg-a-${fx} ${e.dur}ms ${ANIM_EASE_CSS[e.ease]} ${e.delay + (many?.stagger ? i * many.gap : 0)}ms both`,
              } as CSSProperties
            }
          >
            {el}
          </div>
        ))}
      </div>
      <button type="button" className="fg-btn play" onClick={onReplay}>
        {PLAY}
        <span>다시 보기</span>
      </button>
    </div>
  )
}
