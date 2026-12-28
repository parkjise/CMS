import type { DraftSection } from '@/hooks/usePageDraft'

/**
 * 기본 블록 (T-378c, 스튜디오 기획 4장) — 버튼 · 구분선 · 이미지 · 빈 섹션(T-384b). 칸 값은 서버
 * `section_manage.BUTTON_SIZES …` · 홈페이지 `lib/basicBlock.ts` 와 같다.
 */
export type BasicLayout = 'common-button' | 'common-divider' | 'common-image' | 'common-spacer'

export interface BasicOption {
  value: string
  label: string
}

export interface BasicField {
  key: string
  label: string
  options: BasicOption[]
  /** 처음 값 — 칸이 없거나 모르는 값일 때 이것으로 보인다 */
  fallback: string
}

const opts = (pairs: [string, string][]): BasicOption[] =>
  pairs.map(([value, label]) => ({ value, label }))

export const BASIC_FIELDS: Record<BasicLayout, BasicField[]> = {
  'common-button': [
    {
      key: 'button_size',
      label: '크기',
      fallback: 'md',
      options: opts([
        ['sm', '작게'],
        ['md', '보통'],
        ['lg', '크게'],
        ['xl', '아주 크게'],
      ]),
    },
    {
      key: 'button_width',
      label: '폭',
      fallback: 'auto',
      options: opts([
        ['auto', '글자만큼'],
        ['wide', '넓게'],
        ['full', '가득'],
      ]),
    },
    {
      key: 'button_shape',
      label: '모양',
      fallback: 'fill',
      options: opts([
        ['fill', '채움'],
        ['outline', '테두리'],
      ]),
    },
  ],
  'common-divider': [
    {
      key: 'divider_weight',
      label: '두께',
      fallback: 'thin',
      options: opts([
        ['thin', '얇게'],
        ['thick', '굵게'],
      ]),
    },
    {
      key: 'divider_length',
      label: '길이',
      fallback: 'full',
      options: opts([
        ['short', '짧게'],
        ['full', '가로 전체'],
      ]),
    },
  ],
  'common-image': [
    {
      key: 'photo_ratio',
      label: '비율',
      fallback: '4:3',
      options: opts([
        ['16:9', '와이드'],
        ['4:3', '보통'],
        ['1:1', '정사각'],
        ['3:4', '세로'],
      ]),
    },
    {
      key: 'photo_width',
      label: '폭',
      fallback: 'full',
      options: opts([
        ['full', '가득'],
        ['wide', '넓게'],
        ['center', '가운데'],
        ['small', '작게'],
      ]),
    },
    {
      key: 'photo_focus',
      label: '보일 부분',
      fallback: 'center',
      options: opts([
        ['top', '위'],
        ['center', '가운데'],
        ['bottom', '아래'],
      ]),
    },
    {
      key: 'photo_radius',
      label: '모서리',
      fallback: '0',
      options: opts([
        ['0', '없음'],
        ['8', '조금'],
        ['24', '둥글게'],
      ]),
    },
  ],
  // 빈 섹션 (T-384b) — 높이만, 요소를 얹는 바탕
  'common-spacer': [
    {
      key: 'spacer_height',
      label: '높이',
      fallback: 'md',
      options: opts([
        ['sm', '낮게'],
        ['md', '보통'],
        ['lg', '높게'],
      ]),
    },
  ],
}

/** 모양 칸 — 디자인 › [모양] 에서 단추로 고른다. 레이어 · [내용] 에는 보이지 않는다 */
export const BASIC_SHAPE_KEYS: ReadonlySet<string> = new Set(
  Object.values(BASIC_FIELDS).flatMap((fields) => fields.map((f) => f.key)),
)

/** 기본 블록 배치 이름 — [내용] 에서 글자로 고칠 칸이 아니다 */
export const isBasicLayoutValue = (value: string): boolean => value in BASIC_FIELDS

export const BASIC_LAYOUT_LABEL: Record<BasicLayout, string> = {
  'common-button': '버튼',
  'common-divider': '구분선',
  'common-image': '이미지',
  'common-spacer': '빈 섹션',
}

const valueOf = (section: DraftSection, key: string): string =>
  section.settings.find((s) => s.field_key === key)?.field_value ?? ''

/** 기본 블록이면 그 배치 */
export function basicLayoutOf(section: DraftSection | undefined): BasicLayout | null {
  if (!section || section.section_type !== 'CONTENT_BLOCK') return null
  const layout = valueOf(section, 'layout')
  return layout in BASIC_FIELDS ? (layout as BasicLayout) : null
}

/** 지금 보이는 값 — 없거나 모르는 값이면 처음 값 */
export function basicValue(section: DraftSection, field: BasicField): string {
  const v = valueOf(section, field.key)
  return field.options.some((o) => o.value === v) ? v : field.fallback
}

/** 캔버스 손잡이가 보낸 칸 값이 맞는지 — 손잡이가 바꾸는 칸 둘만 */
export function handleValue(
  section: DraftSection | undefined,
  field: string,
  value: unknown
): string | null {
  const layout = basicLayoutOf(section)
  if (!layout || typeof value !== 'string') return null
  const def = BASIC_FIELDS[layout].find((f) => f.key === field)
  if (!def || !['button_size', 'photo_ratio'].includes(field)) return null
  return def.options.some((o) => o.value === value) ? value : null
}

/** 칸 값의 이름 — "크기 크게" */
export function basicChangeLabel(layout: BasicLayout, key: string, value: string): string {
  const def = BASIC_FIELDS[layout].find((f) => f.key === key)
  const name = def?.options.find((o) => o.value === value)?.label ?? value
  return `${BASIC_LAYOUT_LABEL[layout]} ${def?.label ?? key} ${name}`
}

// ── 버튼 누르면 (페이지 · 전화 · 카카오 · 주소) ─────────────────────────────

export type LinkKind = 'page' | 'tel' | 'kakao' | 'url'

export const LINK_KIND_LABEL: Record<LinkKind, string> = {
  page: '페이지',
  tel: '전화',
  kakao: '카카오',
  url: '주소',
}

const KAKAO = /^https:\/\/(?:pf\.kakao\.com|open\.kakao\.com|qr\.kakao\.com)\//i

/** 지금 주소가 어떤 종류인지 */
export function linkKindOf(url: string): LinkKind {
  if (url.startsWith('tel:')) return 'tel'
  if (KAKAO.test(url)) return 'kakao'
  if (url.startsWith('/') && !url.startsWith('//')) return 'page'
  return 'url'
}

/** 종류와 입력 → 저장할 주소. 틀리면 error */
export function linkFrom(kind: LinkKind, input: string): { url: string } | { error: string } {
  const v = input.trim()
  if (kind === 'page') {
    return v.startsWith('/') && !v.startsWith('//')
      ? { url: v }
      : { error: '페이지를 골라 주세요.' }
  }
  if (kind === 'tel') {
    const digits = v.replace(/^tel:/, '').replace(/[\s-]/g, '')
    return /^\+?\d{6,15}$/.test(digits)
      ? { url: `tel:${digits}` }
      : { error: '전화번호를 숫자로 넣어 주세요.' }
  }
  if (kind === 'kakao') {
    return KAKAO.test(v)
      ? { url: v }
      : { error: '카카오 채널 주소(https://pf.kakao.com/…)를 넣어 주세요.' }
  }
  return /^https?:\/\/[^\s]+$/i.test(v)
    ? { url: v }
    : { error: 'https:// 로 시작하는 주소를 넣어 주세요.' }
}

/** 입력칸에 보일 값 — 전화는 tel: 를 빼고 */
export const linkInputOf = (kind: LinkKind, url: string): string =>
  kind === 'tel' ? url.replace(/^tel:/, '') : url
