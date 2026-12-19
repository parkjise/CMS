import type { CommonStyle, TemplateManifest } from '@cms/types'

/**
 * 공통 블록 스타일 (T-356, 전환 기획서 4.3).
 *
 * 공통 블록(shared/common)은 템플릿 전용 블록이 없는 콘텐츠를 어느 템플릿에서든 그 템플릿
 * 느낌으로 그린다. 템플릿 SCSS 와 섞지 않고 여기서 만든 `--cb-*` 변수만 쓴다.
 * 색 · 글꼴 · 모서리는 템플릿 토큰(--color-* · --font-* · --border-radius-*)을 먼저 따라
 * 고객이 바꾼 색도 그대로 오고, 매니페스트 `common_style` 값은 대체 값 · 대비 검사용이다.
 */
export const DEFAULT_COMMON_STYLE: CommonStyle = {
  content_width: '1200px',
  font_heading: "'Pretendard Variable', Pretendard, system-ui, -apple-system, sans-serif",
  font_body: "'Pretendard Variable', Pretendard, system-ui, -apple-system, sans-serif",
  heading_align: 'left',
  background: '#ffffff',
  surface: '#f8fafc',
  text: '#111827',
  text_muted: '#4b5563',
  primary: '#1d4ed8',
  on_primary: '#ffffff',
  border: '#e5e7eb',
  section_space: '96px',
  section_space_mobile: '56px',
  radius: '12px',
  button_radius: '8px',
  button_weight: '600',
  columns: [3, 2, 1],
}

export const resolveCommonStyle = (partial?: Partial<CommonStyle>): CommonStyle => ({
  ...DEFAULT_COMMON_STYLE,
  ...(partial ?? {}),
})

// 템플릿 기본 토큰(css_variables 짧은 키) → 공통 스타일 칸
const FROM_TOKENS: [keyof CommonStyle, string][] = [
  ['background', 'background'],
  ['surface', 'surface'],
  ['text', 'text_primary'],
  ['text_muted', 'text_secondary'],
  ['primary', 'primary'],
  ['on_primary', 'on_primary'],
  ['border', 'border'],
  ['font_heading', 'font_heading'],
  ['font_body', 'font_body'],
  ['radius', 'border_radius_card'],
  ['button_radius', 'border_radius_base'],
]

/** 그 템플릿의 공통 스타일 — CMS 기본 ← 템플릿 토큰 ← common_style */
export const commonStyleOf = (
  manifest: Pick<TemplateManifest, 'css_variables' | 'common_style'>,
): CommonStyle => {
  const fromTokens: Partial<Record<keyof CommonStyle, string>> = {}
  for (const [key, token] of FROM_TOKENS) {
    const value = manifest.css_variables?.[token]
    if (value) fromTokens[key] = value
  }
  return resolveCommonStyle({ ...fromTokens, ...(manifest.common_style ?? {}) } as Partial<CommonStyle>)
}

/** CSS 값에 넣어도 되는 글자만 — 매니페스트는 코드지만 실수로 `;` `}` 가 들어가지 않게 */
const SAFE_VALUE = /^[\w\s#(),.%'"-]+$/
const safe = (value: string, fallback: string): string => (SAFE_VALUE.test(value) ? value : fallback)

/** 템플릿 루트에 둘 `--cb-*` 변수 본문 */
export const commonStyleVars = (partial?: Partial<CommonStyle>): string => {
  const s = resolveCommonStyle(partial)
  const d = DEFAULT_COMMON_STYLE
  const v = (key: keyof CommonStyle) => safe(String(s[key]), String(d[key]))
  const [desktop, tablet, mobile] = s.columns.map((n) => Math.max(1, Math.min(6, Math.round(n))))
  const vars: Record<string, string> = {
    '--cb-content-width': v('content_width'),
    '--cb-font-heading': `var(--font-heading, ${v('font_heading')})`,
    '--cb-font-body': `var(--font-body, ${v('font_body')})`,
    '--cb-heading-align': v('heading_align'),
    '--cb-background': `var(--color-background, ${v('background')})`,
    '--cb-surface': `var(--color-surface, ${v('surface')})`,
    '--cb-text': `var(--color-text-primary, ${v('text')})`,
    '--cb-text-muted': `var(--color-text-secondary, ${v('text_muted')})`,
    '--cb-primary': `var(--color-primary, ${v('primary')})`,
    '--cb-on-primary': `var(--color-on-primary, ${v('on_primary')})`,
    '--cb-border': `var(--color-border, ${v('border')})`,
    '--cb-section-space': v('section_space'),
    '--cb-section-space-mobile': v('section_space_mobile'),
    '--cb-radius': `var(--border-radius-card, ${v('radius')})`,
    '--cb-button-radius': `var(--border-radius-base, ${v('button_radius')})`,
    '--cb-button-weight': v('button_weight'),
    '--cb-columns': String(desktop),
    '--cb-columns-tablet': String(tablet),
    '--cb-columns-mobile': String(mobile),
  }
  return Object.entries(vars)
    .map(([key, value]) => `${key}: ${value};`)
    .join(' ')
}

/** 템플릿 루트 `[data-template='{key}']` 에 공통 블록 변수 */
export const commonStyleCss = (templateKey: string, partial?: Partial<CommonStyle>): string =>
  `[data-template='${templateKey.replace(/[^\w-]/g, '')}'] { ${commonStyleVars(partial)} }`

// ── 대비 검사 (WCAG 2.1) — 테스트 · 검수 화면에서 ───────────────────────────────

const channel = (c: number): number => {
  const v = c / 255
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

const luminance = (hex: string): number => {
  const raw = hex.replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
