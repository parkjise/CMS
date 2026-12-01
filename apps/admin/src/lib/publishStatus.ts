import type { Page } from '@/hooks/usePages'

/** 발행 상태 이름 (T-267 · T-275) */
export const PUBLISH_LABEL: Record<Page['publish_status'], string> = {
  published: '발행됨',
  changed: '발행 뒤 바뀜',
  unpublished: '발행 취소',
  none: '발행 전',
}

/** 홈페이지에 아직 안 나간 변경이 있는지 */
export const needsPublish = (status: Page['publish_status']): boolean => status !== 'published'

/** 섹션 저장 안내 — 저장은 초안만, 발행해야 홈페이지에 보인다 (T-275) */
export const SAVED_DRAFT = '초안에 저장했습니다. [발행]하면 홈페이지에 보여요.'
