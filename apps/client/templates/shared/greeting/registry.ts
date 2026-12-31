// 클라이언트 화면을 불러오지 않고 미리보기 요청도 검증할 수 있는 목록
export const greetingIds = [
  'GREETING001',
  'GREETING002',
  'GREETING003',
  'GREETING004',
  'GREETING005',
  'GREETING006',
] as const

export type GreetingId = (typeof greetingIds)[number]

export function isGreetingId(value: unknown): value is GreetingId {
  return greetingIds.some((id) => id === value)
}
