import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Lock, RotateCcw, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import type { FloatingLayout, HeaderStyle } from '@cms/types'
import { useCanEdit } from '@/hooks/useCanEdit'
import { FLOATING_KEY, type FloatingView, useFloatingEditor } from '@/hooks/useFloatingLayout'
import { usePages } from '@/hooks/usePages'
import {
  ChromeHistory,
  DOCK_GAP_MAX,
  FOOTER_PARTS,
  HEADER_LIMITS,
  NOTICE_MAX,
  SIDE_KEYS,
  UNSUPPORTED_NOTE,
  dockSide,
  resetPart,
  setDock,
  setDockSide,
  setFooter,
  setFooterShow,
  setHeader,
  supported,
  toggleHiddenPage,
} from '@/lib/chromeDesign'
import { splitColor } from '@/lib/textStyle'
import { type ChromePart, useDesignStore } from '@/stores/designStore'
import { ChromeLookPicker } from './ChromeLookPicker'
import { Fill, NumIn, Seg } from './ElementDesignPanel'
import { Sec, Tog } from './elementPanelParts'
import './elementPanel.css'

const TABS: [ChromePart, string][] = [
  ['header', '헤더'],
  ['footer', '푸터'],
  ['dock', '떠 있는 버튼'],
]

/** 템플릿이 못 하는 칸 — 흐리게, 이유와 함께 */
function Dim({ off, children }: { off: boolean; children: ReactNode }) {
  if (!off) return <>{children}</>
  return (
    <div title={UNSUPPORTED_NOTE} aria-disabled="true">
      <div style={{ opacity: 0.4, pointerEvents: 'none' }}>{children}</div>
      <p className="fg-note" style={{ marginTop: 2 }}>
        {UNSUPPORTED_NOTE}
      </p>
    </div>
  )
}

/** 글 칸 — 칸을 떠날 때 한 번 저장 (되돌리기 한 번) */
function TextIn({
  label,
  value,
  max,
  placeholder,
  onCommit,
}: {
  label: string
  value: string
  max: number
  placeholder?: string
  onCommit: (v: string) => void
}) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return (
    <label className="fg-in" style={{ width: '100%' }}>
      <input
        type="text"
        aria-label={label}
        value={text}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== value && onCommit(text)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        }}
      />
    </label>
  )
}

/** 배경이 반보다 투명한가 — 글자가 안 보일 수 있다 */
const seeThrough = (value: string | null | undefined): boolean => {
  const c = splitColor(value ?? undefined)
  return Boolean(c && c.alpha < 50)
}

/**
 * 공통 영역 판 오른쪽 칸 (T-413c, 기획 16.6) — 헤더 · 푸터 · 떠 있는 버튼.
 * 모든 페이지가 같이 쓰고, 초안에 저장돼 [발행] 해야 홈페이지에 나온다. ⌘Z 는 이 판 값부터.
 */
export function ChromeArea() {
  const part = useDesignStore((s) => s.chromePart) ?? 'header'
  const openChrome = useDesignStore((s) => s.openChrome)
  const closeChrome = useDesignStore((s) => s.closeChrome)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const device = useDesignStore((s) => s.device)
  const board = useDesignStore((s) => s.boardLayouts[s.device] ?? s.boardLayouts.pc)
  const setChromeHistory = useDesignStore((s) => s.setChromeHistory)
  const canEdit = useCanEdit()
  const pages = usePages()
  const { layout, change } = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => toast.error('공통 영역을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const queryClient = useQueryClient()
  const history = useRef(new ChromeHistory())
  // 화면이 다시 그려지기 전에 연달아 바꾸거나 ⌘Z 를 눌러도 — 늘 지금 초안에서 계산한다
  const latest = () => queryClient.getQueryData<FloatingView>(FLOATING_KEY)?.layout ?? null
  const latestRef = useRef(latest)
  latestRef.current = latest

  // ⌘Z · ⇧⌘Z — 판이 열린 동안 이 기록부터 (useDesignKeyboard)
  useEffect(() => {
    setChromeHistory({
      undo: () => {
        const cur = latestRef.current()
        const prev = cur ? history.current.undo(cur) : null
        if (prev) change(prev)
        return Boolean(prev)
      },
      redo: () => {
        const cur = latestRef.current()
        const next = cur ? history.current.redo(cur) : null
        if (next) change(next)
        return Boolean(next)
      },
    })
    return () => setChromeHistory(null)
  }, [change, setChromeHistory])

  if (!layout) return null
  const put = (edit: (current: FloatingLayout) => FloatingLayout) => {
    const current = latest()
    if (!canEdit || !current) return
    history.current.push(current)
    change(edit(current))
  }
  const h: HeaderStyle = layout.header ?? {}
  const hs = board?.supports?.header
  const fs = board?.supports?.footer
  const hOff = (k: string) => !supported(hs, k)
  const floatingKeys = (board?.floating ?? []).map((f) => f.key)
  const sideKeys = SIDE_KEYS.filter((k) => floatingKeys.includes(k))
  const side = dockSide(layout, sideKeys)
  const pageList = pages.data?.pages ?? []

  const header = (
    <>
      <div className="p-3 [&>section]:mt-0 [&>section]:border-t-0 [&>section]:pt-0">
        <ChromeLookPicker only="header" />
      </div>
      <Sec title="자리 · 따라오기">
        <Dim off={hOff('place')}>
          <Seg
            label="메인 비주얼과"
            value={h.place ?? ''}
            options={[
              ['', '처음대로'],
              ['overlap', '겹치기'],
              ['above', '위로 넣기'],
            ]}
            onPick={(v) => put((l) => setHeader(l, { place: (v || null) as HeaderStyle['place'] }))}
          />
        </Dim>
        <Dim off={hOff('sticky')}>
          <Tog
            label="스크롤해도 따라오기"
            on={h.sticky !== false}
            onToggle={() => put((l) => setHeader(l, { sticky: h.sticky === false ? null : false }))}
          />
        </Dim>
      </Sec>
      <Sec title="모양 · 크기">
        <Dim off={hOff('shape')}>
          <Seg
            label="헤더 모양"
            value={h.shape ?? ''}
            options={[
              ['', '처음대로'],
              ['pill', '둥근 띠'],
              ['full', '가장자리까지'],
              ['inner', '안쪽 폭'],
            ]}
            onPick={(v) => put((l) => setHeader(l, { shape: (v || null) as HeaderStyle['shape'] }))}
          />
        </Dim>
        <p className="fg-note" style={{ marginTop: 8 }}>
          높이 — PC · 휴대폰
        </p>
        <div className="fg-row">
          <Dim off={hOff('height')}>
            <NumIn
              label="높이 PC"
              unit="px"
              value={h.height ?? undefined}
              placeholder="처음"
              min={HEADER_LIMITS.height[0]}
              max={HEADER_LIMITS.height[1]}
              onChange={(v) => put((l) => setHeader(l, { height: v ?? null }))}
            />
          </Dim>
          <Dim off={hOff('mobileHeight')}>
            <NumIn
              label="높이 휴대폰"
              unit="px"
              value={h.mobileHeight ?? undefined}
              placeholder="처음"
              min={HEADER_LIMITS.mobileHeight[0]}
              max={HEADER_LIMITS.mobileHeight[1]}
              onChange={(v) => put((l) => setHeader(l, { mobileHeight: v ?? null }))}
            />
          </Dim>
        </div>
        <p className="fg-note" style={{ marginTop: 8 }}>
          바깥 여백 · 로고 높이
        </p>
        <div className="fg-row">
          <Dim off={hOff('margin')}>
            <NumIn
              label="바깥 여백"
              unit="px"
              value={h.margin ?? undefined}
              placeholder="처음"
              min={HEADER_LIMITS.margin[0]}
              max={HEADER_LIMITS.margin[1]}
              onChange={(v) => put((l) => setHeader(l, { margin: v ?? null }))}
            />
          </Dim>
          <Dim off={hOff('logoHeight')}>
            <NumIn
              label="로고 높이"
              unit="px"
              value={h.logoHeight ?? undefined}
              placeholder="처음"
              min={HEADER_LIMITS.logoHeight[0]}
              max={HEADER_LIMITS.logoHeight[1]}
              onChange={(v) => put((l) => setHeader(l, { logoHeight: v ?? null }))}
            />
          </Dim>
        </div>
      </Sec>
      <Sec title="색 · 선">
        <Dim off={hOff('bg')}>
          <p className="fg-note">배경</p>
          <Fill
            label="헤더 배경"
            value={h.bg ?? undefined}
            alphaInput
            onReset={() => put((l) => setHeader(l, { bg: null }))}
            onChange={(v) => put((l) => setHeader(l, { bg: v }))}
          />
          {seeThrough(h.bg) && (
            <p className="fg-note" role="note" style={{ color: '#b45309' }}>
              배경이 많이 투명하면 사진 위에서 글자가 잘 안 보일 수 있어요.
            </p>
          )}
        </Dim>
        <Dim off={hOff('color')}>
          <p className="fg-note" style={{ marginTop: 8 }}>
            글자 · 아이콘
          </p>
          <Fill
            label="헤더 글자 색"
            value={h.color ?? undefined}
            onReset={() => put((l) => setHeader(l, { color: null }))}
            onChange={(v) => put((l) => setHeader(l, { color: v }))}
          />
        </Dim>
        <Dim off={hOff('menuColor')}>
          <p className="fg-note" style={{ marginTop: 8 }}>
            메뉴
          </p>
          <Fill
            label="메뉴 글자 색"
            value={h.menuColor ?? undefined}
            onReset={() => put((l) => setHeader(l, { menuColor: null }))}
            onChange={(v) => put((l) => setHeader(l, { menuColor: v }))}
          />
        </Dim>
        <Dim off={hOff('line')}>
          <Tog
            label="아래 선"
            on={h.line === true}
            onToggle={() => put((l) => setHeader(l, { line: h.line === true ? null : true }))}
          />
        </Dim>
        <Dim off={hOff('shadow')}>
          <p className="fg-note" style={{ marginTop: 8 }}>
            그림자
          </p>
          <Seg
            label="그림자"
            value={h.shadow ?? ''}
            options={[
              ['', '처음대로'],
              ['none', '없음'],
              ['sm', '약하게'],
              ['md', '진하게'],
            ]}
            onPick={(v) =>
              put((l) => setHeader(l, { shadow: (v || null) as HeaderStyle['shadow'] }))
            }
          />
        </Dim>
      </Sec>
      <Sec title="스크롤한 뒤">
        <Dim off={hOff('scrolledBg')}>
          <Fill
            label="스크롤한 뒤 배경"
            value={h.scrolledBg ?? undefined}
            alphaInput
            onReset={() => put((l) => setHeader(l, { scrolledBg: null }))}
            onChange={(v) => put((l) => setHeader(l, { scrolledBg: v }))}
          />
        </Dim>
        <Dim off={hOff('scrolledShadow')}>
          <Seg
            label="스크롤한 뒤 그림자"
            value={h.scrolledShadow === true ? 'on' : h.scrolledShadow === false ? 'off' : ''}
            options={[
              ['', '처음대로'],
              ['on', '있음'],
              ['off', '없음'],
            ]}
            onPick={(v) =>
              put((l) =>
                setHeader(l, { scrolledShadow: v === 'on' ? true : v === 'off' ? false : null })
              )
            }
          />
        </Dim>
      </Sec>
      <Sec title="메뉴">
        <Dim off={hOff('menuAlign')}>
          <p className="fg-note">메뉴 자리 (PC)</p>
          <Seg
            label="메뉴 자리"
            value={h.menuAlign ?? ''}
            options={[
              ['', '처음대로'],
              ['left', '왼쪽'],
              ['center', '가운데'],
              ['right', '오른쪽'],
            ]}
            onPick={(v) =>
              put((l) => setHeader(l, { menuAlign: (v || null) as HeaderStyle['menuAlign'] }))
            }
          />
        </Dim>
        <Dim off={hOff('mobileMenu')}>
          <p className="fg-note" style={{ marginTop: 8 }}>
            휴대폰 메뉴
          </p>
          <Seg
            label="휴대폰 메뉴"
            value={h.mobileMenu ?? ''}
            options={[
              ['', '처음대로'],
              ['side', '옆에서'],
              ['top', '위에서'],
              ['full', '전체 화면'],
            ]}
            onPick={(v) =>
              put((l) => setHeader(l, { mobileMenu: (v || null) as HeaderStyle['mobileMenu'] }))
            }
          />
        </Dim>
        <Dim off={hOff('anim')}>
          <p className="fg-note" style={{ marginTop: 8 }}>
            나타날 때
          </p>
          <Seg
            label="헤더 나타날 때"
            value={h.anim ?? ''}
            options={[
              ['', '없음'],
              ['fade', '서서히'],
              ['down', '위에서'],
            ]}
            onPick={(v) => put((l) => setHeader(l, { anim: (v || null) as HeaderStyle['anim'] }))}
          />
        </Dim>
      </Sec>
      <Sec title="위 안내 띠">
        <Dim off={hOff('notice')}>
          <TextIn
            label="안내 띠 글"
            value={h.notice?.text ?? ''}
            max={NOTICE_MAX}
            placeholder="예: 설 연휴 1월 28일 ~ 30일 휴무"
            onCommit={(text) =>
              put((l) =>
                setHeader(l, { notice: { ...(h.notice ?? { text: '' }), text: text.trim() } })
              )
            }
          />
          {h.notice?.text && (
            <>
              <p className="fg-note" style={{ marginTop: 6 }}>
                누르면 갈 곳 (비우면 글만)
              </p>
              <TextIn
                label="안내 띠 링크"
                value={h.notice.href ?? ''}
                max={500}
                placeholder="page:notice 또는 https://"
                onCommit={(href) =>
                  put((l) =>
                    setHeader(l, {
                      notice: { ...(h.notice ?? { text: '' }), href: href.trim() || null },
                    })
                  )
                }
              />
              <p className="fg-note" style={{ marginTop: 6 }}>
                띠 배경 · 글자
              </p>
              <Fill
                label="안내 띠 배경"
                value={h.notice.bg ?? undefined}
                onReset={() =>
                  put((l) => setHeader(l, { notice: { ...(h.notice ?? { text: '' }), bg: null } }))
                }
                onChange={(v) =>
                  put((l) => setHeader(l, { notice: { ...(h.notice ?? { text: '' }), bg: v } }))
                }
              />
              <Fill
                label="안내 띠 글자"
                value={h.notice.color ?? undefined}
                onReset={() =>
                  put((l) =>
                    setHeader(l, { notice: { ...(h.notice ?? { text: '' }), color: null } })
                  )
                }
                onChange={(v) =>
                  put((l) => setHeader(l, { notice: { ...(h.notice ?? { text: '' }), color: v } }))
                }
              />
            </>
          )}
        </Dim>
      </Sec>
      <Sec title="페이지마다">
        <Dim off={hOff('hiddenPages')}>
          <p className="fg-note">끄면 그 페이지에서는 헤더를 그리지 않아요.</p>
          <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto" aria-label="헤더 보이는 페이지">
            {pageList.map((p) => (
              <li key={p.page_key}>
                <Tog
                  label={`${p.title} 헤더`}
                  on={!(h.hiddenPages ?? []).includes(p.page_key)}
                  onToggle={() => put((l) => toggleHiddenPage(l, p.page_key))}
                />
              </li>
            ))}
          </ul>
        </Dim>
      </Sec>
      <ResetRow
        label="헤더"
        onReset={() => put((l) => resetPart(l, 'header'))}
        disabled={!layout.header}
      />
    </>
  )

  const f = layout.footer ?? {}
  const footer = (
    <>
      <div className="p-3 [&>section]:mt-0 [&>section]:border-t-0 [&>section]:pt-0">
        <ChromeLookPicker only="footer" />
      </div>
      <Sec title="색">
        <p className="fg-note">배경</p>
        <Fill
          label="푸터 배경"
          value={f.bg ?? undefined}
          onReset={() => put((l) => setFooter(l, { bg: null }))}
          onChange={(v) => put((l) => setFooter(l, { bg: v }))}
        />
        <p className="fg-note" style={{ marginTop: 8 }}>
          글자
        </p>
        <Fill
          label="푸터 글자 색"
          value={f.color ?? undefined}
          onReset={() => put((l) => setFooter(l, { color: null }))}
          onChange={(v) => put((l) => setFooter(l, { color: v }))}
        />
      </Sec>
      <Sec title="보일 것">
        {FOOTER_PARTS.map(([key, label]) => (
          <Dim key={key} off={!supported(fs, key)}>
            <Tog
              label={label}
              on={f.show?.[key] !== false}
              onToggle={() => put((l) => setFooterShow(l, key, f.show?.[key] === false))}
            />
          </Dim>
        ))}
        <p className="fg-note" style={{ marginTop: 6 }}>
          글 · 회사 정보는 사이트 설정에서 고쳐요.
        </p>
      </Sec>
      <ResetRow
        label="푸터"
        onReset={() => put((l) => resetPart(l, 'footer'))}
        disabled={!layout.footer}
      />
    </>
  )

  const d = layout.dock ?? {}
  const dock = (
    <>
      <Sec title="쪽">
        {sideKeys.length ? (
          <Seg
            label="떠 있는 버튼 쪽"
            value={side ?? ''}
            options={[
              ['', '처음대로'],
              ['left', '왼쪽'],
              ['right', '오른쪽'],
            ]}
            onPick={(v) => v && put((l) => setDockSide(l, sideKeys, v as 'left' | 'right'))}
          />
        ) : (
          <p className="fg-note">이 페이지에 떠 있는 버튼이 없어요.</p>
        )}
        <p className="fg-note" style={{ marginTop: 6 }}>
          판에서 버튼을 끌어 자리를 정할 수도 있어요.
        </p>
      </Sec>
      <Sec title="간격 · 휴대폰">
        <div className="fg-row">
          <NumIn
            label="버튼 사이 간격"
            unit="px"
            value={d.gap ?? undefined}
            placeholder="처음"
            min={0}
            max={DOCK_GAP_MAX}
            onChange={(v) => put((l) => setDock(l, { gap: v ?? null }))}
          />
        </div>
        <p className="fg-note" style={{ marginTop: 8 }}>
          휴대폰에서
        </p>
        <Seg
          label="휴대폰 떠 있는 버튼"
          value={d.mobileBar === true ? 'bar' : d.mobileBar === false ? 'float' : ''}
          options={[
            ['', '처음대로'],
            ['bar', '아래 막대로'],
            ['float', '떠 있게'],
          ]}
          onPick={(v) =>
            put((l) => setDock(l, { mobileBar: v === 'bar' ? true : v === 'float' ? false : null }))
          }
        />
      </Sec>
      <ResetRow
        label="떠 있는 버튼"
        onReset={() => put((l) => resetPart(l, 'dock'))}
        disabled={!layout.dock}
      />
    </>
  )

  return (
    <div className="fg-panel flex min-h-0 flex-1 flex-col" data-testid="chrome-area">
      <div className="flex items-center gap-2.5 border-b border-[#e6e6e6] px-4 py-3">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-[#f5f5f5] text-[#8c8c8c]">
          <Lock className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-xs font-semibold text-[#1e1e1e]">공통 영역</b>
          <small className="block text-[11px] text-[#8c8c8c]">
            모든 페이지에 같이 보여요 · [발행]해야 홈페이지에
          </small>
        </span>
        <button
          type="button"
          onClick={closeChrome}
          aria-label="공통 영역 닫기"
          title="페이지로 돌아가기"
          className="grid h-6 w-6 place-items-center rounded text-slate-500 hover:bg-slate-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <div
        role="tablist"
        aria-label="공통 영역"
        className="mx-3 mt-3 flex shrink-0 gap-0.5 rounded-md bg-[#f5f5f5] p-0.5"
      >
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={part === key}
            onClick={() => openChrome(key)}
            className={`h-7 flex-1 whitespace-nowrap rounded px-2 text-xs font-medium ${
              part === key
                ? 'bg-white text-slate-900 shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.1)]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {device !== 'pc' && (
        <p className="fg-note px-4 pt-2">
          휴대폰 · 태블릿 판에서 보는 중이에요. 값은 모든 화면에 같이 들어가요.
        </p>
      )}
      <div
        className="min-h-0 flex-1 overflow-y-auto"
        role="tabpanel"
        aria-label={TABS.find((t) => t[0] === part)?.[1]}
      >
        <fieldset disabled={!canEdit} className="min-w-0">
          {part === 'header' ? header : part === 'footer' ? footer : dock}
        </fieldset>
      </div>
    </div>
  )
}

function ResetRow({
  label,
  onReset,
  disabled,
}: {
  label: string
  onReset: () => void
  disabled: boolean
}) {
  return (
    <div className="fg-sec">
      <button type="button" className="fg-btn" disabled={disabled} onClick={onReset}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden /> {label} 템플릿 처음대로
      </button>
    </div>
  )
}
