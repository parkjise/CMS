import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

export interface ToolbarMenuItem {
  key: string
  label: string
  /** 오른쪽 옅은 글 — 단축키 등 */
  hint?: string
  disabled?: boolean
  onSelect: () => void
}

/** '-' = 가는 선, { heading } = 묶음 이름 (누를 수 없다) */
export type ToolbarMenuEntry = ToolbarMenuItem | '-' | { heading: string }

interface ToolbarMenuProps {
  /** 단추 이름 (화면 읽기 · 마우스 올림) */
  label: string
  title?: string
  /** 단추 안 모양 */
  trigger: ReactNode
  entries: ToolbarMenuEntry[]
  /** 펼침을 단추 오른쪽 끝에 맞출지 (오른쪽 묶음) */
  alignRight?: boolean
  className?: string
}

/**
 * 위 막대 펼침 메뉴 (T-405c, 디자인 판 목업) — 피그마처럼 어두운 상자, 올리면 파랑.
 * 밖을 누르거나 Esc 면 닫힌다. 위 · 아래 화살표로 줄을 옮긴다.
 */
export function ToolbarMenu({ label, title, trigger, entries, alignRight, className = '' }: ToolbarMenuProps) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        wrap.current?.querySelector<HTMLButtonElement>('button[aria-haspopup]')?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    list.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const move = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length
    items[next]?.focus()
  }

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={label}
        title={title ?? label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-md px-1.5 text-[#1e1e1e] hover:bg-[#f5f5f5] ${
          open ? 'bg-[#f5f5f5]' : ''
        }`}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={move}
          className={`studio-thin-scroll absolute top-full z-[130] mt-1.5 max-h-[70vh] min-w-[220px] overflow-y-auto rounded-lg bg-[#1e1e1e] p-1.5 text-xs text-white shadow-[0_10px_30px_rgba(0,0,0,0.3)] ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {entries.map((entry, i) => {
            if (entry === '-') return <i key={`d${i}`} role="separator" className="my-1 block h-px bg-[#444]" />
            if ('heading' in entry) {
              return (
                <p key={`h${i}`} className="px-2.5 pb-0.5 pt-1.5 text-[11px] text-[#b3b3b3]">
                  {entry.heading}
                </p>
              )
            }
            return (
              <button
                key={entry.key}
                type="button"
                role="menuitem"
                disabled={entry.disabled}
                onClick={() => {
                  setOpen(false)
                  entry.onSelect()
                }}
                className="flex w-full items-center justify-between gap-4 rounded px-2.5 py-1.5 text-left outline-none hover:bg-[#0d99ff] focus-visible:bg-[#0d99ff] disabled:cursor-default disabled:text-[#8c8c8c] disabled:hover:bg-transparent"
              >
                <span>{entry.label}</span>
                {entry.hint && <kbd className="font-[inherit] text-[#b3b3b3]">{entry.hint}</kbd>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
