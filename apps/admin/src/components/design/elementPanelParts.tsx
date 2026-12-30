import type { ReactNode } from 'react'

/** 요소 디자인 칸 공용 부품 (T-406b · T-417b) — 목업 fg-sec · fg-tog */
export function Sec({ title, acts, children }: { title: string; acts?: ReactNode; children: ReactNode }) {
  return (
    <section className="fg-sec" aria-label={title}>
      <div className="fg-h">
        <span>{title}</span>
        {acts && <span className="acts">{acts}</span>}
      </div>
      {children}
    </section>
  )
}

export function Tog({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <div className="fg-tog">
      <span>{label}</span>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        className={on ? 'on' : ''}
        onClick={onToggle}
      />
    </div>
  )
}
