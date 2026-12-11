import type { ReactNode } from 'react'

// 블록 도우미는 공용으로 옮김 (T-314b) — 이 파일을 쓰던 곳은 그대로
export { blockParts } from '../../../shared/blockParts'

export const IMG = '/templates/oliva/1.0.0'

/** '이름 †' — 목업의 제안 메뉴 표시(†)를 작은 글자로 */
export const markedName = (name: string): ReactNode => {
  const match = /^(.*?)\s*†$/.exec(name)
  if (!match) return name
  return (
    <>
      {match[1]} <span className="oliva-mark">†</span>
    </>
  )
}

/** 앵커 id — 'Pasta e risotto' → 'pasta-e-risotto' (메뉴 카테고리 바로가기) */
export const anchorOf = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** 전화 링크 */
export const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`
