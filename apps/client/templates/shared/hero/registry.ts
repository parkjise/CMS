// 클라이언트 화면을 불러오지 않고 미리보기 요청도 검증할 수 있는 목록
export const heroIds = [
  'HERO001',
  'HERO002',
  'HERO003',
  'HERO004',
  'HERO005',
  'HERO006',
] as const

export type HeroId = (typeof heroIds)[number]

export function isHeroId(value: unknown): value is HeroId {
  return heroIds.some((id) => id === value)
}
