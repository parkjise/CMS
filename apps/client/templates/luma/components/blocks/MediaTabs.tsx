'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

export interface MediaPanel {
  key: 'youtube' | 'instagram'
  label: string
  cards: ReactNode[]
}

const ICONS: Record<MediaPanel['key'], ReactNode> = {
  youtube: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  ),
}

/** 한 판의 카드 줄 — 휴대폰에서 옆으로 밀면 아래 점이 따라온다 (목업 initMedia) */
function Panel({ panel, id, labelledBy, hidden }: { panel: MediaPanel; id: string; labelledBy: string; hidden: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dot, setDot] = useState(0)
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const width = track.querySelector<HTMLElement>('.luma-media__card')?.offsetWidth || 1
        setDot(Math.min(Math.round(track.scrollLeft / width), panel.cards.length - 1))
        ticking = false
      })
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [panel.cards.length])
  const goTo = (i: number) => {
    setDot(i)
    const card = trackRef.current?.querySelectorAll<HTMLElement>('.luma-media__card')[i]
    if (card && window.innerWidth <= 640) card.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })
  }
  return (
    <div className={`luma-media__panel${hidden ? '' : ' is-active'}`} id={id} role="tabpanel" aria-labelledby={labelledBy} hidden={hidden}>
      <div className="luma-media__slider">
        <div className="luma-media__track" ref={trackRef}>
          {panel.cards.map((card, i) => (
            <article className="luma-media__card" key={i}>
              {card}
            </article>
          ))}
        </div>
      </div>
      {panel.cards.length > 1 && (
        <div className="luma-media__dots" aria-label={`${panel.label} 슬라이드 위치`}>
          {panel.cards.map((_, i) => (
            <button type="button" key={i} className={`luma-media__dot${i === dot ? ' is-active' : ''}`} aria-label={`${i + 1}번 카드`} onClick={() => goTo(i)} />
          ))}
        </div>
      )}
    </div>
  )
}

/** 유튜브 · 인스타그램 탭 — 목업 main.js initMedia (T-318a) */
export function MediaTabs({ head, panels, baseId }: { head: ReactNode; panels: MediaPanel[]; baseId: string }) {
  const [active, setActive] = useState(panels[0]?.key)
  return (
    <>
      <div className="luma-media__head">
        {head}
        {panels.length > 1 && (
          <div className="luma-media__tabs" role="tablist" aria-label="미디어 플랫폼 선택">
            {panels.map((p) => (
              <button
                type="button"
                key={p.key}
                className={`luma-media__tab${p.key === active ? ' is-active' : ''}`}
                role="tab"
                id={`${baseId}-tab-${p.key}`}
                aria-selected={p.key === active}
                aria-controls={`${baseId}-panel-${p.key}`}
                onClick={() => setActive(p.key)}
              >
                {ICONS[p.key]}
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {panels.map((p) => (
        <Panel key={p.key} panel={p} id={`${baseId}-panel-${p.key}`} labelledBy={`${baseId}-tab-${p.key}`} hidden={p.key !== active} />
      ))}
    </>
  )
}
