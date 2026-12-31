import { NumIn, Seg } from './ElementDesignPanel'
import { I } from './elementIcons'
import { Sec, Tog } from './elementPanelParts'
import type { StyleChange } from './TextStyleControls'
import { DEFAULT_HOVER, type ElementHover, HOVER_LIMITS, hoverOf, setHover } from '@/lib/fieldHover'
import { animOf } from '@/lib/fieldAnim'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'

interface HoverSecProps {
  sectionId: string
  /** 칸 경로 — 'main_title' · 'items.0.image' */
  path: string
  name: string
  sectionLabel: string
  style: SectionStyle
  onChange: StyleChange
  /** 카드 묶음(T-411b) — 칸 대신 이 값 · 이 바꾸기를 쓴다 (path 는 판 보기 표시 '@cards') */
  value?: ElementHover | null
  onPut?: (next: ElementHover | null, label: string) => void
}

/**
 * 마우스 올렸을 때 (T-410, 목업 hovSec) — 떠오르기 · 커지기 · 그림자 · 진하게.
 * ＋ 로 켜고 － 로 끈다. [올렸을 때 보기]는 판에서 이 요소만 바뀐 모습으로 (판에서 올려도 바뀌지 않는다).
 */
export function HoverSec({
  sectionId,
  path,
  name,
  sectionLabel,
  style,
  onChange,
  value,
  onPut,
}: HoverSecProps) {
  const cur = onPut ? (value ?? null) : hoverOf(style, path)
  const view = useDesignStore((s) => s.hoverView)
  const setView = useDesignStore((s) => s.setHoverView)
  const viewing = !!cur && view?.sectionId === sectionId && view.field === path
  const label = `${sectionLabel} · ${name} 마우스 올렸을 때`
  const put = (next: ElementHover | null, what: string) =>
    onPut
      ? onPut(next, `${label} ${what}`)
      : onChange(setHover(style, path, next), `hover.${path}`, `${label} ${what}`)
  const set = (key: 'lift' | 'scale' | 'darken', v: number | undefined, what: string) => {
    if (!cur) return
    const [min, max] = HOVER_LIMITS[key]
    const n = v === undefined ? DEFAULT_HOVER[key] : Math.min(max, Math.max(min, Math.round(v)))
    put({ ...cur, [key]: n }, what)
  }
  // 스크롤 효과가 있으면 그 요소의 움직임은 스크롤이 먼저 (홈페이지 lib/fieldAnim)
  // (들어올수록 진해지기는 움직이지 않으니 함께 된다)
  const anim = onPut ? null : animOf(style, path)
  const scrollFirst =
    anim?.kind === 'scroll' && anim.sfx !== 'fadein' && !!cur && (cur.lift > 0 || cur.scale !== 100)
  return (
    <Sec
      title="마우스 올렸을 때"
      acts={
        cur ? (
          <button
            type="button"
            title="빼기"
            aria-label="마우스 올렸을 때 빼기"
            onClick={() => {
              if (viewing) setView(null)
              put(null, '빼기')
            }}
          >
            {I.minus}
          </button>
        ) : (
          <button
            type="button"
            title="넣기"
            aria-label="마우스 올렸을 때 넣기"
            onClick={() => {
              put({ ...DEFAULT_HOVER }, '넣기')
              setView({ sectionId, field: path })
            }}
          >
            {I.plus}
          </button>
        )
      }
    >
      {cur ? (
        <>
          <Seg
            label="판에서 보기"
            value={viewing ? 'hover' : 'normal'}
            options={[
              ['normal', '평소 모양'],
              ['hover', '올렸을 때 보기'],
            ]}
            onPick={(v) => setView(v === 'hover' ? { sectionId, field: path } : null)}
          />
          <div className="fg-row" style={{ marginTop: 8 }}>
            <NumIn
              label="떠오르기"
              ic="↑"
              unit="px"
              value={cur.lift}
              min={HOVER_LIMITS.lift[0]}
              max={HOVER_LIMITS.lift[1]}
              onChange={(v) => set('lift', v, '떠오르기')}
            />
            <NumIn
              label="커지기"
              ic="⤢"
              unit="%"
              value={cur.scale}
              min={HOVER_LIMITS.scale[0]}
              max={HOVER_LIMITS.scale[1]}
              onChange={(v) => set('scale', v, '커지기')}
            />
          </div>
          <Tog
            label="그림자 생기기"
            on={cur.shadow}
            onToggle={() => put({ ...cur, shadow: !cur.shadow }, '그림자')}
          />
          <div className="fg-lb">색 진하게</div>
          <div className="fg-range">
            <input
              type="range"
              aria-label="색 진하게 막대"
              min={HOVER_LIMITS.darken[0]}
              max={HOVER_LIMITS.darken[1]}
              value={cur.darken}
              onChange={(e) => set('darken', Number(e.target.value), '색 진하게')}
            />
            <NumIn
              label="색 진하게"
              unit="%"
              value={cur.darken}
              min={HOVER_LIMITS.darken[0]}
              max={HOVER_LIMITS.darken[1]}
              onChange={(v) => set('darken', v, '색 진하게')}
            />
          </div>
          <p className="fg-note">
            {scrollFirst
              ? '이 요소는 스크롤 효과가 있어 떠오르기 · 커지기는 안 돼요 (그림자 · 진하게는 돼요).'
              : '마우스가 있는 기기에서만 바뀌어요. 판에서는 올려도 그대로예요.'}
          </p>
        </>
      ) : (
        <p className="fg-note">
          없음 — ＋ 를 누르면 마우스를 올렸을 때 살짝 떠오르고 그림자가 생겨요.
        </p>
      )}
    </Sec>
  )
}
