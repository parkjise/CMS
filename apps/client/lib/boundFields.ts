import type { PublicSection } from '@/lib/publicSite.types'

/**
 * 데이터 연결 결과로 채운 칸인가 (T-310, 기획서 PM-05) — 편집 모드에서 고치지 못하게 한다.
 * 고쳐도 홈페이지는 연결 결과를 보여 주고, 저장하면 직접 입력 값만 바뀌어 헷갈린다.
 */
export const isBoundField = (section: Pick<PublicSection, 'bound_keys'>, field: string): boolean =>
  Boolean(section.bound_keys?.includes(field))
