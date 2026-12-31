// 클라이언트 화면을 불러오지 않고 미리보기 요청도 검증할 수 있는 목록
export const noticeIds = [
  'NOTICE001',
  'NOTICE002',
  'NOTICE003',
  'NOTICE004',
  'NOTICE005',
  'NOTICE006',
] as const

export type NoticeId = (typeof noticeIds)[number]

export function isNoticeId(value: unknown): value is NoticeId {
  return noticeIds.some((id) => id === value)
}
