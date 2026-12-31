import type { ReactNode } from 'react'

/** 요소 디자인 칸 아이콘 (T-406b · 목업) — 여러 개 칸(T-408a)도 같이 쓴다 */
const icon = (d: ReactNode, size = 14) => (
  <svg
    aria-hidden
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {d}
  </svg>
)
export const I = {
  T: icon(
    <>
      <path d="M12 4v16" />
      <path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
      <path d="M9 20h6" />
    </>
  ),
  img: icon(
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3-3-9 9" />
    </>
  ),
  btn: icon(<rect width="20" height="12" x="2" y="6" rx="6" />),
  left: icon(
    <>
      <path d="M15 12H3" />
      <path d="M17 18H3" />
      <path d="M21 6H3" />
    </>
  ),
  center: icon(
    <>
      <path d="M17 12H7" />
      <path d="M19 18H5" />
      <path d="M21 6H3" />
    </>
  ),
  right: icon(
    <>
      <path d="M21 12H9" />
      <path d="M21 18H7" />
      <path d="M21 6H3" />
    </>
  ),
  hl: icon(
    <>
      <path d="M4 3v18" />
      <rect x="8" y="7" width="12" height="10" rx="1" />
    </>
  ),
  hc: icon(
    <>
      <path d="M12 3v18" />
      <rect x="5" y="7" width="14" height="10" rx="1" />
    </>
  ),
  hr: icon(
    <>
      <path d="M20 3v18" />
      <rect x="4" y="7" width="12" height="10" rx="1" />
    </>
  ),
  lh: icon(
    <>
      <path d="M3 4h18M3 20h18" />
      <path d="m9 10 3-3 3 3M9 14l3 3 3-3" />
    </>
  ),
  ls: icon(
    <>
      <path d="M4 4v16M20 4v16" />
      <path d="M8 12h8M10 9l-2 3 2 3M14 9l2 3-2 3" />
    </>
  ),
  rad: icon(<path d="M4 20V11a7 7 0 0 1 7-7h9" />),
  op: icon(<path d="M12 2.7 17.7 8.4a8 8 0 1 1-11.4 0z" />),
  plus: icon(
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>
  ),
  minus: icon(<path d="M5 12h14" />),
  copy: icon(
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </>
  ),
  paste: icon(
    <>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4V3h6v1" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
  reset: icon(
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  lock: icon(
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  unlock: icon(
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 7.5-2" />
    </>
  ),
}
