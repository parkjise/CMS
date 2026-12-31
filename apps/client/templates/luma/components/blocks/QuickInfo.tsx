import type { ReactNode } from 'react'
import type { WeeklyHours } from '@cms/types'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { TodayStatus } from '../TodayStatus'
import { EditSwitch } from '../EditSwitch'

interface Item {
  icon?: string
  title?: string
  status?: string
  sub?: string
  url?: string
}

const ICONS: Record<string, ReactNode> = {
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  parking: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M9 17V7h3.5a3 3 0 0 1 0 6H9" />
    </>
  ),
}

interface Props extends CodeSectionProps {
  /** 요일별 운영시간 — 있으면 '진료시간(clock)' 칸의 상태 글자를 오늘 기준으로 바꾼다 */
  weekly?: WeeklyHours | null
}

/**
 * 진료 정보 띠 — 목업 sections/quick-info.html (T-318a, CONTENT_BLOCK quick-info)
 * 설정 키: infos [{ icon(clock · calendar · pin · parking), title, status, sub, url }]
 */
export function QuickInfo({ weekly, ...props }: Props) {
  const { section, editable } = props
  const { list, item } = blockParts(props, 'luma-quick')
  const items = list<Item>('infos')
  return (
    <section data-section-root={section.id} className="luma-quick" aria-label="진료정보 퀵패널">
      <div className="luma-container">
        <ul data-style-grid className="luma-quick__list">
          {items.map((it, i) => {
            const plain = item('infos', i, 'status', 'span', 'luma-quick__status', `${i + 1}번 상태`)
            // 요일별 운영시간이 있으면 '진료시간' 칸은 오늘 기준 글자 (편집 중에는 대신 보일 글자를 고친다)
            const status =
              it.icon === 'clock' && weekly ? (
                <EditSwitch
                  editable={editable}
                  editing={plain}
                  view={<TodayStatus weekly={weekly} fallback={it.status ?? ''} className="luma-quick__status" />}
                />
              ) : (
                plain
              )
            return (
              <li className="luma-quick__item" key={i}>
                <a href={it.url || '#location'} className="luma-quick__card">
                  <span className="luma-quick__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      {ICONS[it.icon ?? ''] ?? ICONS.clock}
                    </svg>
                  </span>
                  {item('infos', i, 'title', 'strong', 'luma-quick__title', `${i + 1}번 제목`)}
                  {status}
                  {item('infos', i, 'sub', 'span', 'luma-quick__sub', `${i + 1}번 설명`)}
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
