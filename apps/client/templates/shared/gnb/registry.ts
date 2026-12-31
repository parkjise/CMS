// 클라이언트 화면을 불러오지 않고 미리보기 요청도 검증할 수 있는 목록
export const gnbIds = [
  'GNB001',
  'GNB002',
  'GNB003',
  'GNB004',
  'GNB005',
  'GNB006',
  'GNB007',
  'GNB008',
  'GNB009',
  'GNB010',
  'GNB011',
] as const
export type GnbId = (typeof gnbIds)[number]
export function isGnbId(value: unknown): value is GnbId {
  return gnbIds.some((id) => id === value)
}
