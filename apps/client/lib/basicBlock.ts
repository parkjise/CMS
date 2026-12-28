/**
 * 기본 블록 (T-378c, 스튜디오 기획 4장) — 버튼 · 구분선 · 이미지. 칸 값은 서버
 * `section_manage.BUTTON_SIZES …` · 관리자 `lib/basicBlock.ts` 와 같다.
 * 모르는 값이면 처음 값으로 그린다.
 */
export const BUTTON_SIZES = ['sm', 'md', 'lg', 'xl'] as const
export const BUTTON_WIDTHS = ['auto', 'wide', 'full'] as const
export const BUTTON_SHAPES = ['fill', 'outline'] as const
export const DIVIDER_WEIGHTS = ['thin', 'thick'] as const
export const DIVIDER_LENGTHS = ['short', 'full'] as const
export const PHOTO_RATIOS = ['16:9', '4:3', '1:1', '3:4'] as const
export const PHOTO_WIDTHS = ['full', 'wide', 'center', 'small'] as const
export const PHOTO_FOCUSES = ['top', 'center', 'bottom'] as const
/** 빈 섹션 높이 (T-384b) — 서버 SPACER_HEIGHTS */
export const SPACER_HEIGHTS = ['sm', 'md', 'lg'] as const

export type ButtonSize = (typeof BUTTON_SIZES)[number]
export type PhotoRatio = (typeof PHOTO_RATIOS)[number]

/** 정한 값 중 하나, 아니면 처음 값 */
export const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T =>
  (options as readonly string[]).includes(value) ? (value as T) : fallback

/** 모서리 px — 0~40 */
export const radiusOf = (value: string): number => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(40, Math.max(0, Math.round(n))) : 0
}

const RATIO_VALUE: Record<PhotoRatio, number> = {
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1,
  '3:4': 3 / 4,
}

/** 가로 ÷ 세로에 가장 가까운 비율 — 사진 아래 손잡이를 끌 때 (자유 크기 없음) */
export function nearestRatio(width: number, height: number): PhotoRatio {
  if (!(width > 0) || !(height > 0)) return '4:3'
  const r = width / height
  return PHOTO_RATIOS.reduce((best, k) =>
    Math.abs(Math.log(RATIO_VALUE[k] / r)) < Math.abs(Math.log(RATIO_VALUE[best] / r)) ? k : best
  )
}

export const ratioValue = (ratio: PhotoRatio): number => RATIO_VALUE[ratio]

/** 버튼 오른쪽 손잡이를 끈 거리 → 크기 — 이만큼 끌 때마다 한 단계 */
export const SIZE_STEP_PX = 40
export function sizeAfterDrag(size: ButtonSize, dx: number): ButtonSize {
  const i = BUTTON_SIZES.indexOf(size) + Math.trunc(dx / SIZE_STEP_PX)
  return BUTTON_SIZES[Math.min(BUTTON_SIZES.length - 1, Math.max(0, i))]
}

export const BUTTON_SIZE_LABEL: Record<ButtonSize, string> = {
  sm: '작게',
  md: '보통',
  lg: '크게',
  xl: '아주 크게',
}
export const PHOTO_RATIO_LABEL: Record<PhotoRatio, string> = {
  '16:9': '와이드 16:9',
  '4:3': '보통 4:3',
  '1:1': '정사각 1:1',
  '3:4': '세로 3:4',
}
