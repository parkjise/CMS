import { useState } from 'react'
import type { DraftSection } from '@/hooks/usePageDraft'
import { fxName } from '@/lib/fieldAnim'
import { DEVICE_LABEL, type SectionStyle } from '@/lib/styleSchema'
import {
  ARROWS_LABEL,
  FX_LABEL,
  PAGER_LABEL,
  SLIDE_AUTO_MAX,
  SLIDE_HEIGHT,
  SLIDE_SPEED,
  SLIDE_TEXT_GAP_MAX,
  type SlideArrows,
  type SlidePager,
  type Slideshow,
  type SlideshowKey,
  type SlideshowFx,
  hasSlideshow,
  resetSlideshow,
  setSlideHeight,
  setSlideshow,
  slideshowOf,
} from '@/lib/slideshow'
import { useDesignStore } from '@/stores/designStore'
import type { SlideshowInfo } from '@/hooks/useSlideshowInfo'
import { AnimDialog } from './AnimSec'
import { SlideList } from './SlideList'
import { NumIn, Seg } from './ElementDesignPanel'
import { I } from './elementIcons'
import { Sec, Tog } from './elementPanelParts'
import type { StyleChange } from './TextStyleControls'

interface Props {
  /** 장 목록(T-412c)이 저장할 페이지 — 없으면 장 목록을 그리지 않는다 */
  pageId?: string
  section: DraftSection
  style: SectionStyle
  onChange: StyleChange
  /** 판이 보낸 — 템플릿이 고칠 수 있게 연 값 · 처음 값 */
  info: SlideshowInfo
}

const FXS = Object.keys(FX_LABEL) as SlideshowFx[]

/**
 * 슬라이드 설정 (T-412b, 기획 16.4) — 메인 비주얼처럼 장이 여러 개인 섹션의 디자인 칸.
 * 템플릿이 연 값만 보이고, 값은 고객 값이 없으면 템플릿 처음 값. 높이만 기기마다.
 */
export function SlideshowSec({ pageId, section, style, onChange, info }: Props) {
  const device = useDesignStore((s) => s.device)
  const [textOpen, setTextOpen] = useState(false)
  const own = slideshowOf(style)
  const cur = { ...info.base, ...own }
  const has = (k: SlideshowKey) => info.show.includes(k)
  const put = (patch: Partial<Slideshow>, key: string, what: string) =>
    onChange(setSlideshow(style, patch), `slideshow.${key}`, `${section.label} · 슬라이드 ${what}`)
  const auto = cur.auto ?? 0
  const height = style[device]?.slideHeight
  const heightMode = height === undefined ? 'base' : height === 0 ? 'full' : 'px'
  const putHeight = (v: number | undefined, what: string) =>
    onChange(
      setSlideHeight(style, device, v),
      `${device}.slideHeight`,
      `${section.label} · ${DEVICE_LABEL[device]} 슬라이드 높이 ${what}`
    )

  return (
    <div
      className="fg-panel overflow-hidden rounded-md border border-slate-200"
      data-testid="slideshow-design"
    >
      {pageId && info.list && <SlideList pageId={pageId} section={section} field={info.list} />}
      {(has('fx') || has('speed') || has('auto') || has('pause') || has('drag') || has('loop')) && (
        <Sec title="슬라이드 넘기기">
          {has('fx') && (
            <div className="fg-fxs" role="group" aria-label="넘기기 효과">
              {FXS.map((fx) => (
                <button
                  key={fx}
                  type="button"
                  aria-pressed={cur.fx === fx}
                  className={cur.fx === fx ? 'on' : ''}
                  onClick={() => put({ fx }, 'fx', `효과 ${FX_LABEL[fx]}`)}
                >
                  {FX_LABEL[fx]}
                </button>
              ))}
            </div>
          )}
          {has('speed') && (
            <div className="fg-row">
              <NumIn
                label="넘어가는 빠르기"
                unit="ms"
                value={cur.speed}
                min={SLIDE_SPEED.min}
                max={SLIDE_SPEED.max}
                step={100}
                onChange={(v) =>
                  v !== undefined && put({ speed: v }, 'speed', `빠르기 ${v / 1000}초`)
                }
              />
              <span className="fg-note" style={{ alignSelf: 'center' }}>
                넘어가는 데 걸리는 시간
              </span>
            </div>
          )}
          {has('auto') && (
            <>
              <Tog
                label="저절로 넘기기"
                on={auto > 0}
                onToggle={() =>
                  put(
                    { auto: auto > 0 ? 0 : info.base.auto || 5 },
                    'auto',
                    auto > 0 ? '저절로 넘기기 끄기' : '저절로 넘기기'
                  )
                }
              />
              {auto > 0 && (
                <div className="fg-row">
                  <NumIn
                    label="몇 초마다"
                    unit="초"
                    value={auto}
                    min={1}
                    max={SLIDE_AUTO_MAX}
                    onChange={(v) => v !== undefined && put({ auto: v }, 'auto', `${v}초마다`)}
                  />
                </div>
              )}
            </>
          )}
          {has('pause') && auto > 0 && (
            <Tog
              label="마우스 올리면 멈추기"
              on={cur.pause !== false}
              onToggle={() =>
                put(
                  { pause: cur.pause === false },
                  'pause',
                  `마우스 올리면 멈추기 ${cur.pause === false ? '켜기' : '끄기'}`
                )
              }
            />
          )}
          {has('drag') && (
            <Tog
              label="손으로 끌어 넘기기"
              on={cur.drag !== false}
              onToggle={() =>
                put(
                  { drag: cur.drag === false },
                  'drag',
                  `손으로 끌기 ${cur.drag === false ? '켜기' : '끄기'}`
                )
              }
            />
          )}
          {has('loop') && (
            <Tog
              label="끝나면 처음으로"
              on={cur.loop !== false}
              onToggle={() =>
                put(
                  { loop: cur.loop === false },
                  'loop',
                  `끝나면 처음으로 ${cur.loop === false ? '켜기' : '끄기'}`
                )
              }
            />
          )}
        </Sec>
      )}
      {(has('arrows') || has('pager') || has('play')) && (
        <Sec title="표시">
          {has('arrows') && (
            <>
              <p className="fg-note">화살표</p>
              <Seg
                label="화살표"
                value={cur.arrows ?? 'none'}
                options={(Object.keys(ARROWS_LABEL) as SlideArrows[]).map((k) => [
                  k,
                  ARROWS_LABEL[k],
                ])}
                onPick={(v) =>
                  put(
                    { arrows: v as SlideArrows },
                    'arrows',
                    `화살표 ${ARROWS_LABEL[v as SlideArrows]}`
                  )
                }
              />
            </>
          )}
          {has('pager') && (
            <>
              <p className="fg-note" style={{ marginTop: 8 }}>
                몇 번째인지
              </p>
              <Seg
                label="몇 번째인지"
                value={cur.pager ?? 'none'}
                options={(Object.keys(PAGER_LABEL) as SlidePager[]).map((k) => [k, PAGER_LABEL[k]])}
                onPick={(v) =>
                  put(
                    { pager: v as SlidePager },
                    'pager',
                    `몇 번째 ${PAGER_LABEL[v as SlidePager]}`
                  )
                }
              />
            </>
          )}
          {has('play') && (
            <div style={{ marginTop: 8 }}>
              {auto > 0 ? (
                <Tog
                  label="재생 · 멈춤 단추"
                  on={cur.play === true}
                  onToggle={() =>
                    put(
                      { play: cur.play !== true },
                      'play',
                      `재생 단추 ${cur.play === true ? '숨기기' : '보이기'}`
                    )
                  }
                />
              ) : (
                <p className="fg-note">저절로 넘기기를 켜면 재생 · 멈춤 단추를 달 수 있어요.</p>
              )}
            </div>
          )}
        </Sec>
      )}
      {has('height') && (
        <Sec title={`높이 · ${DEVICE_LABEL[device]}`}>
          <Seg
            label="슬라이드 높이"
            value={heightMode}
            options={[
              ['base', '템플릿대로'],
              ['full', '화면 가득'],
              ['px', '정한 높이'],
            ]}
            onPick={(v) =>
              v === 'base'
                ? putHeight(undefined, '템플릿대로')
                : v === 'full'
                  ? putHeight(0, '화면 가득')
                  : putHeight(height && height > 0 ? height : 600, '정한 높이')
            }
          />
          {heightMode === 'px' && (
            <div className="fg-row" style={{ marginTop: 8 }}>
              <NumIn
                label="높이"
                unit="px"
                value={height}
                min={SLIDE_HEIGHT.min}
                max={SLIDE_HEIGHT.max}
                step={10}
                onChange={(v) => v !== undefined && putHeight(v, `${v}px`)}
              />
            </div>
          )}
          <p className="fg-note" style={{ marginTop: 6 }}>
            {device === 'pc'
              ? '태블릿 · 휴대폰은 따로 정하지 않으면 템플릿대로예요.'
              : '이 기기에만 적용돼요.'}
          </p>
        </Sec>
      )}
      {has('text') && (
        <Sec title="바뀔 때 글">
          <button type="button" className="fg-btn anim" onClick={() => setTextOpen(true)}>
            <span>글 애니메이션</span>
            <span className="r">{cur.text ? `${fxName(cur.text)} · 차례로` : '템플릿대로'} ›</span>
          </button>
          <p className="fg-note" style={{ marginTop: 6 }}>
            장이 바뀔 때마다 제목 · 설명 · 단추가 차례로 움직여요. 첫 화면 글은 바로 보여요.
          </p>
          {textOpen && (
            <AnimDialog
              name="장이 바뀔 때 글"
              sample={section.label}
              current={own.text ?? null}
              many={{ stagger: own.textGap !== 0, gap: own.textGap || 150 }}
              manyWords={{ stagger: '제목 · 설명 · 단추가 차례로', gap: '하나씩 늦게' }}
              onClose={() => setTextOpen(false)}
              onApply={(next, many) => {
                const gap =
                  many?.stagger === false ? 0 : Math.min(SLIDE_TEXT_GAP_MAX, many?.gap ?? 150)
                put(
                  next && next.kind === 'enter'
                    ? { text: next, textGap: gap }
                    : { text: undefined, textGap: undefined },
                  'text',
                  next ? `글 애니메이션 ${fxName(next)}` : '글 애니메이션 없애기'
                )
                setTextOpen(false)
              }}
            />
          )}
        </Sec>
      )}
      {hasSlideshow(style) && (
        <div className="fg-sec">
          <button
            type="button"
            className="fg-btn"
            onClick={() =>
              onChange(
                resetSlideshow(style),
                'slideshow.reset',
                `${section.label} · 슬라이드 템플릿 처음대로`
              )
            }
          >
            {I.reset}
            <span>템플릿 처음대로</span>
          </button>
        </div>
      )}
    </div>
  )
}
