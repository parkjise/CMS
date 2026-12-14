'use client'

import { useEffect, useState } from 'react'
import type { WeeklyHours, WeekdayKey } from '@cms/types'

const DAY_KEYS: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** 오늘 진료 상태 글자 — 요일별 운영시간(T-222)으로 계산. 계산할 수 없으면 null */
export function todayStatus(weekly: WeeklyHours, now: Date): { text: string; open: boolean } | null {
  const today = weekly[DAY_KEYS[now.getDay()]]
  if (!today) return null
  if (today.status === 'closed') return { text: '오늘은 휴진입니다', open: false }
  if (today.status === '24h') return { text: '24시간 진료', open: true }
  if (!today.open || !today.close) return null
  const t = now.getHours() * 60 + now.getMinutes()
  const open = minutes(today.open)
  const close = today.close === '24:00' ? 24 * 60 : minutes(today.close)
  if (t < open) return { text: `오늘 ${today.open} 진료 시작`, open: false }
  if (t >= close) return { text: '오늘 진료가 종료되었습니다', open: false }
  if (today.break_start && today.break_end && t >= minutes(today.break_start) && t < minutes(today.break_end)) {
    return { text: `점심시간 · ${today.break_end} 진료 재개`, open: false }
  }
  return { text: `진료 중 · ${today.close}까지`, open: true }
}

interface Props {
  weekly: WeeklyHours
  /** 계산 전(서버 그림) · 계산할 수 없을 때 보일 글자 */
  fallback: string
  className: string
}

/**
 * 진료 정보 띠의 '오늘 진료' 글자 — 목업 main.js initTodayInfo (T-318a).
 * 방문자 시계로 계산하므로 화면에 붙은 뒤 바꾼다 (서버 그림과 어긋나지 않게).
 */
export function TodayStatus({ weekly, fallback, className }: Props) {
  const [status, setStatus] = useState<{ text: string; open: boolean } | null>(null)
  useEffect(() => {
    const update = () => setStatus(todayStatus(weekly, new Date()))
    update()
    const timer = window.setInterval(update, 60_000)
    return () => window.clearInterval(timer)
  }, [weekly])
  return (
    <span className={className} data-open={status ? String(status.open) : 'false'}>
      {status?.text ?? fallback}
    </span>
  )
}
