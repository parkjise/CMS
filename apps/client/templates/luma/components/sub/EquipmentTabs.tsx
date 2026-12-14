'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useLumaEditing } from '../EditSwitch'

interface Props {
  baseId: string
  tabs: { label: string; count: number }[]
  panels: ReactNode[]
  /** 편집 모드면 모든 분류를 펼쳐 둔다 */
  showAll: boolean
}

/** 장비 분류 탭 — 목업 initSubEquipment (좌우 · Home · End 키) */
export function EquipmentTabs({ baseId, tabs, panels, showAll }: Props) {
  const [active, setActive] = useState(0)
  const editing = useLumaEditing(showAll)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const go = (index: number) => {
    setActive(index)
    refs.current[index]?.focus()
  }
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const last = tabs.length - 1
    const next =
      event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
    if (next === null) return
    event.preventDefault()
    go(next)
  }
  return (
    <>
      {tabs.length > 1 && (
        <div className="luma-equipment__tabs" role="tablist" aria-label="장비 분류">
          {tabs.map((tab, i) => (
            <button
              key={i}
              ref={(el) => {
                refs.current[i] = el
              }}
              id={`${baseId}-tab-${i}`}
              className={`luma-equipment__tab${i === active ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-controls={`${baseId}-panel-${i}`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {tab.label} <span>{String(tab.count).padStart(2, '0')}</span>
            </button>
          ))}
        </div>
      )}
      {panels.map((panel, i) => (
        <div
          key={i}
          id={`${baseId}-panel-${i}`}
          className="luma-equipment__panel"
          role={tabs.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={tabs.length > 1 ? `${baseId}-tab-${i}` : undefined}
          tabIndex={tabs.length > 1 ? 0 : undefined}
          hidden={!editing && i !== active}
        >
          {panel}
        </div>
      ))}
    </>
  )
}
