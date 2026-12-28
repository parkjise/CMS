'use client'
import { ResponsiveImg } from '../ResponsiveImg'
import { useState, useRef, useEffect, type ReactNode } from 'react'
import {
  Menu,
  X,
  Globe,
  Search,
  ChevronDown,
  Activity,
  MessageCircle,
  CalendarDays,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react'
import './gnb.css'
import { gnbIds, type GnbId } from './registry'
import { linkTarget } from '../../../lib/menuTree'

export type Entry = {
  key?: string
  label: string
  href?: string
  newWindow?: boolean
  children?: Entry[]
  image?: string
}
export type GnbProps = {
  logo: ReactNode
  home?: string
  currentHref?: string
  items: Entry[]
  actions?: Entry[]
  onUtility?: (name: string) => void
  onNavigate?: (item: Entry) => void
  initialOpen?: boolean
}
function Header({
  kind: k,
  logo,
  home = '/',
  currentHref,
  items,
  actions = [],
  onUtility,
  onNavigate,
  initialOpen,
}: GnbProps & { kind: number }) {
  const overflow = !!currentHref && items.length > 8
  const full = k === 4 || k === 10 || overflow
  const [panel, setPanel] = useState(!!initialOpen && full)
  const [active, setActive] = useState(initialOpen && !full ? 0 : -1)
  const root = useRef<HTMLElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const selected = items[active]
  function close() {
    setPanel(false)
    setActive(-1)
  }
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) {
        setPanel(false)
        setActive(-1)
      }
    }
    document.addEventListener('pointerdown', outside)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([r]) => {
      if (!full && r.contentRect.width > 1180) setPanel(false)
    })
    if (root.current) observer.observe(root.current)
    return () => {
      document.removeEventListener('pointerdown', outside)
      observer.disconnect()
    }
  }, [full])
  function link(x: Entry, content: ReactNode = x.label, cls = '') {
    const key = x.key ?? x.label
    if (!x.href)
      return (
        <span key={key} className={cls + ' tg-group'}>
          {content}
        </span>
      )
    return (
      <a
        key={key}
        aria-current={currentHref === x.href ? 'page' : undefined}
        {...linkTarget({ newWindow: !!x.newWindow })}
        className={cls}
        href={x.href}
        onClick={(e) => {
          if (onNavigate) {
            e.preventDefault()
            onNavigate(x)
          }
          close()
        }}
      >
        {content}
      </a>
    )
  }
  function descendants(x: Entry, mobile = false): ReactNode {
    return x.children?.map((y) => (
      <div className="tg-branch" key={y.key ?? y.label}>
        {link(y, y.label, mobile ? 'tg-sub' : '')}
        {descendants(y, mobile)}
      </div>
    ))
  }
  function overview(x: Entry) {
    return currentHref && x.href ? link({ ...x, key: 'overview' }, x.label + ' 전체') : null
  }
  function utility(name: string, icon: ReactNode, cls = '') {
    if (!onUtility) return null
    return (
      <button
        type="button"
        className={cls}
        aria-label={name}
        onClick={() => {
          close()
          onUtility?.(name)
        }}
      >
        {icon}
      </button>
    )
  }
  const toggle = (
    <button
      type="button"
      className="tg-toggle"
      aria-label={panel ? '메뉴 닫기' : '메뉴 열기'}
      aria-expanded={!!panel}
      onClick={(e) => {
        opener.current = e.currentTarget
        setPanel(!panel)
        setActive(-1)
      }}
    >
      {k === 4 ? (
        panel ? (
          '×  CLOSE'
        ) : (
          '●  MENU'
        )
      ) : (
        <>
          {k === 2 && 'Menu'}
          {panel ? <X /> : <Menu />}
        </>
      )}
    </button>
  )
  const dropdown = !!selected?.children?.length && !panel
  return (
    <nav
      aria-label="주 메뉴"
      className={'tg tg-' + k}
      ref={root}
      data-panel={!!panel}
      data-overflow={overflow || undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          close()
          opener.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close()
      }}
      onMouseLeave={() => {
        if (!panel && !root.current?.querySelector(':focus-visible')) setActive(-1)
      }}
    >
      <div className="tg-bar">
        {link({ label: '홈', href: home }, logo, 'tg-brand')}
        {!full && (
          <div className="tg-nav">
            {items.map((x, i) => {
              const more = !!x.children?.length
              const show = (el: HTMLElement) => {
                opener.current = el
                setActive(i)
              }
              return (
                <div
                  key={x.key ?? x.label}
                  className={'tg-item ' + (active === i ? 'tg-active' : '')}
                  onMouseEnter={(e) => show(e.currentTarget.firstElementChild as HTMLElement)}
                >
                  {more ? (
                    <button
                      type="button"
                      aria-expanded={active === i}
                      onClick={(e) => {
                        if (active === i && e.detail === 0) setActive(-1)
                        else show(e.currentTarget)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault()
                          show(e.currentTarget)
                          requestAnimationFrame(() =>
                            root.current?.querySelector<HTMLElement>('.tg-drop a')?.focus()
                          )
                        }
                      }}
                    >
                      {x.label}
                    </button>
                  ) : (
                    link(
                      x,
                      <>
                        {x.label}
                        {k === 6 && (currentHref ? x.newWindow : i === 3) && (
                          <ArrowUpRight size={14} />
                        )}
                      </>
                    )
                  )}
                  {active === i && more && [5, 7].includes(k) && (
                    <div className="tg-drop tg-small">
                      {overview(x)}
                      {x.children!.map((y) => (
                        <div key={y.key ?? y.label} className="tg-branch">
                          {link(
                            y,
                            <>
                              {y.label}
                              <ChevronRight size={14} />
                            </>
                          )}
                          {descendants(y)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <div className="tg-tools">
          {k === 2 && utility('소리 전환', <Activity size={21} />, 'tg-audio')}
          {k === 5 &&
            utility(
              '언어 선택',
              <>
                KR <ChevronDown size={14} />
              </>,
              'tg-mobile'
            )}
          {[5, 6].includes(k) && utility('검색', <Search size={21} />, k === 5 ? 'tg-mobile' : '')}
          {actions.map((x, i) =>
            link(
              x,
              <>
                {!currentHref &&
                  k === 2 &&
                  (i === 0 ? <CalendarDays size={13} /> : <MessageCircle size={13} />)}
                {x.label}
                {!currentHref && k === 4 && i === 1 && <ChevronDown size={18} />}
              </>,
              'tg-action'
            )
          )}
          {k === 7 && utility('언어 선택', <Globe size={20} />)}
          {k === 9 && (
            <>
              {utility('YouTube', <b>▶</b>, 'tg-social')}
              {utility('LinkedIn', <b>in</b>, 'tg-social')}
              {utility(
                '언어 선택',
                <>
                  <Globe size={16} /> KO <ChevronDown size={14} />
                </>
              )}
            </>
          )}
        </div>
        {(k !== 3 || currentHref) && toggle}
        {dropdown && ![5, 7].includes(k) && (
          <div className="tg-drop tg-wide">
            {k === 2 ? (
              items.map((x) => (
                <div key={x.key ?? x.label}>
                  {overview(x)}
                  {descendants(x)}
                </div>
              ))
            ) : k === 9 ? (
              <>
                <div>
                  <small>{selected.label}</small>
                  <strong>{selected.children![0].label}</strong>
                  {selected.href && link(selected, '전체 보기 →')}
                </div>
                <div>{descendants(selected)}</div>
                {selected
                  .children!.filter((y) => y.href)
                  .slice(0, 4)
                  .map((y) =>
                    link(
                      y,
                      <>
                        {y.image ? (
                          <ResponsiveImg src={y.image} sizes="160px" maxWidth={640} alt="" />
                        ) : (
                          <span />
                        )}
                        {y.label}
                      </>,
                      'tg-product'
                    )
                  )}
              </>
            ) : (
              <>
                {overview(selected)}
                {descendants(selected)}
              </>
            )}
          </div>
        )}
      </div>
      {panel && (
        <div className="tg-panel">
          {items.map((x) => (
            <div key={x.key ?? x.label}>
              {link(x)}
              {descendants(x, true)}
            </div>
          ))}
          {(currentHref || (k !== 4 && k !== 8)) && actions.map((x) => link(x))}
        </div>
      )}
    </nav>
  )
}
function variant(kind: number) {
  return function Navigation(props: GnbProps) {
    return <Header {...props} kind={kind} />
  }
}
export const FloatingGnb = variant(1),
  ClinicGnb = variant(2),
  StickerGnb = variant(3),
  CenteredGnb = variant(4),
  CampusGnb = variant(5),
  HorizontalGnb = variant(6),
  CorporateGnb = variant(7),
  CompactGnb = variant(8),
  CatalogGnb = variant(9),
  MinimalGnb = variant(10),
  BioGlassGnb = variant(11)
export const gnbVariants = [
  FloatingGnb,
  ClinicGnb,
  StickerGnb,
  CenteredGnb,
  CampusGnb,
  HorizontalGnb,
  CorporateGnb,
  CompactGnb,
  CatalogGnb,
  MinimalGnb,
  BioGlassGnb,
]
export function Gnb({ variant, ...props }: GnbProps & { variant: GnbId }) {
  const Component = gnbVariants[gnbIds.indexOf(variant)]
  return <Component {...props} />
}
