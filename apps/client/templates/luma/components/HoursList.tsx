'use client'

import { useEffect, useState } from 'react'

export interface HoursItem {
  label: string
  time: string
  /** 요일 번호 (0 일 ~ 6 토, 쉼표로) — 있으면 오늘 줄에 TODAY 표시 */
  days?: string
  /** 꼬리표 (쉼표로) — 첫째는 옅게, 둘째부터 진하게 (목업 야간진료 · 연장진료) */
  badges?: string
}

/** 진료 시간 표 — 목업 .dental-hours, 오늘 줄 강조는 방문자 시계로 (화면에 붙은 뒤) */
export function HoursList({ rows }: { rows: HoursItem[] }) {
  const [today, setToday] = useState<number | null>(null)
  useEffect(() => setToday(new Date().getDay()), [])
  return (
    <ul className="luma-hours">
      {rows.map((row, i) => {
        const isToday = today !== null && Boolean(row.days) && row.days!.split(',').map((d) => d.trim()).includes(String(today))
        const badges = (row.badges ?? '').split(',').map((b) => b.trim()).filter(Boolean)
        return (
          <li key={i} className={isToday ? 'is-today' : undefined}>
            <b>{row.label}</b>
            <span>{row.time}</span>
            {badges.map((badge, j) => (
              <em className={`luma-badge${j > 0 ? ' luma-badge--solid' : ''}`} key={j}>
                {badge}
              </em>
            ))}
          </li>
        )
      })}
    </ul>
  )
}
