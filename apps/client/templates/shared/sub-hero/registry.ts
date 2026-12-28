export const subHeroIds = [
  'SUBHERO001',
  'SUBHERO002',
  'SUBHERO003',
  'SUBHERO004',
  'SUBHERO005',
  'SUBHERO006',
] as const

export type SharedSubHeroId = (typeof subHeroIds)[number]

export function isSharedSubHeroId(value: unknown): value is SharedSubHeroId {
  return typeof value === 'string' && (subHeroIds as readonly string[]).includes(value)
}
