import type { PlanBlock, PlanPage } from '@/hooks/useAiStart'

/**
 * 구성안 고치기 (T-394b) — 페이지 빼기 · 더하기, 블록 빼기 · 더하기 · 순서.
 * 더하는 것은 그 템플릿 전체 목록(catalog)에 있는 것만 — 초안 만들기(T-395)가
 * 그 예시 블록을 복사해 만든다. 홈은 뺄 수 없다.
 */

export const HOME_KEY = 'home'
export const PAGE_MAX = 7
export const BLOCK_MAX = 10

export const removePage = (pages: PlanPage[], key: string): PlanPage[] =>
  key === HOME_KEY ? pages : pages.filter((p) => p.key !== key)

/** 아직 넣지 않은 페이지 — 메뉴 순서 */
export const addablePages = (pages: PlanPage[], catalog: PlanPage[]): PlanPage[] => {
  const have = new Set(pages.map((p) => p.key))
  return catalog.filter((p) => !have.has(p.key))
}

/** 페이지 더하기 — 그 페이지 예시 블록을 앞에서부터 (많아야 BLOCK_MAX), 메뉴 순서 자리에 */
export const addPage = (pages: PlanPage[], catalog: PlanPage[], key: string): PlanPage[] => {
  if (pages.length >= PAGE_MAX || pages.some((p) => p.key === key)) return pages
  const page = catalog.find((p) => p.key === key)
  if (!page) return pages
  const order = new Map(catalog.map((p, i) => [p.key, i]))
  const added = { ...page, blocks: page.blocks.slice(0, BLOCK_MAX) }
  return [...pages, added].sort(
    (a, b) => (order.get(a.key) ?? 999) - (order.get(b.key) ?? 999),
  )
}

const updatePage = (
  pages: PlanPage[],
  key: string,
  change: (blocks: PlanBlock[]) => PlanBlock[],
): PlanPage[] => pages.map((p) => (p.key === key ? { ...p, blocks: change(p.blocks) } : p))

/** 블록 빼기 — 페이지에 하나는 남긴다 */
export const removeBlock = (pages: PlanPage[], key: string, ref: string): PlanPage[] =>
  updatePage(pages, key, (blocks) =>
    blocks.length <= 1 ? blocks : blocks.filter((b) => b.ref !== ref),
  )

/** 아직 넣지 않은 그 페이지의 예시 블록 */
export const addableBlocks = (
  pages: PlanPage[],
  catalog: PlanPage[],
  key: string,
): PlanBlock[] => {
  const page = pages.find((p) => p.key === key)
  const all = catalog.find((p) => p.key === key)?.blocks ?? []
  const have = new Set(page?.blocks.map((b) => b.ref))
  return all.filter((b) => !have.has(b.ref))
}

/** 블록 더하기 — 맨 아래에 */
export const addBlock = (
  pages: PlanPage[],
  catalog: PlanPage[],
  key: string,
  ref: string,
): PlanPage[] => {
  const block = catalog.find((p) => p.key === key)?.blocks.find((b) => b.ref === ref)
  if (!block) return pages
  return updatePage(pages, key, (blocks) =>
    blocks.length >= BLOCK_MAX || blocks.some((b) => b.ref === ref)
      ? blocks
      : [...blocks, block],
  )
}

/** 블록 순서 — 위(-1) · 아래(+1) 한 칸 */
export const moveBlock = (
  pages: PlanPage[],
  key: string,
  ref: string,
  step: -1 | 1,
): PlanPage[] =>
  updatePage(pages, key, (blocks) => {
    const from = blocks.findIndex((b) => b.ref === ref)
    const to = from + step
    if (from < 0 || to < 0 || to >= blocks.length) return blocks
    const next = [...blocks]
    ;[next[from], next[to]] = [next[to], next[from]]
    return next
  })

/** 확인 필요 블록 수 — 구성안 아래 안내 */
export const reviewCount = (pages: PlanPage[]): number =>
  pages.reduce((n, p) => n + p.blocks.filter((b) => b.review).length, 0)
