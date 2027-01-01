/**
 * 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b, 스튜디오 기획 16.6) — 사이트 공통 값을 세 템플릿에 CSS 로.
 *
 * 푸터 모양(여러 칸 · 한 줄)은 모양 이름 `chrome.footer` 그대로, 여기는 배경 · 글자 색 · 보일 것.
 * 푸터 칸은 템플릿이 `data-footer-part` 로 표시하고, 숨길 칸만 감춘다.
 * 떠 있는 버튼 묶음: 버튼 사이 간격 · 휴대폰 아래 막대. 쪽은 지금 자리(items 의 pc.x_edge)로 정한다.
 */
import type { DockStyle, FloatingLayout, FooterPart, FooterStyle } from '@cms/types'
import type { HeaderTemplate } from './headerStyle'

export const FOOTER_PARTS: FooterPart[] = ['terms', 'company', 'contact', 'sns', 'copyright']
export type FooterKey = 'bg' | 'color' | FooterPart
export type DockKey = 'gap' | 'mobileBar'

const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const color = (value: unknown): string | null =>
  typeof value === 'string' && COLOR.test(value) ? value : null

export function readFooterStyle(layout: FloatingLayout | null | undefined): FooterStyle | null {
  const raw = layout?.footer
  if (!raw || typeof raw !== 'object') return null
  const show: Partial<Record<FooterPart, boolean>> = {}
  for (const part of FOOTER_PARTS) {
    const v = raw.show?.[part]
    if (typeof v === 'boolean') show[part] = v
  }
  return { bg: color(raw.bg), color: color(raw.color), show }
}

export function readDockStyle(layout: FloatingLayout | null | undefined): DockStyle | null {
  const raw = layout?.dock
  if (!raw || typeof raw !== 'object') return null
  const gap =
    typeof raw.gap === 'number' && Number.isFinite(raw.gap)
      ? Math.min(40, Math.max(0, Math.round(raw.gap)))
      : null
  return { gap, mobileBar: typeof raw.mobileBar === 'boolean' ? raw.mobileBar : null }
}

interface FooterTarget {
  root: string
  /** 템플릿 푸터에 없는 칸 — 스튜디오가 이유와 함께 흐리게 */
  unsupported: FooterPart[]
}

export const FOOTER_TARGETS: Record<HeaderTemplate, FooterTarget> = {
  // 다이나 푸터에는 SNS 줄이 없다 (카카오톡 상담은 연락처 칸 안)
  dyna: { root: '.footer', unsupported: ['sns'] },
  // 올리바 푸터에는 전화 · 주소 칸이 없다 (오시는 길 섹션에)
  oliva: { root: '.oliva-footer', unsupported: ['contact'] },
  luma: { root: '.luma-footer', unsupported: [] },
}

export const footerSupports = (tpl: HeaderTemplate): string =>
  (['bg', 'color', ...FOOTER_PARTS] as FooterKey[])
    .filter((k) => !(FOOTER_TARGETS[tpl].unsupported as string[]).includes(k))
    .join(' ')

/** 템플릿 스타일 `[data-template='키'] …` 보다 한 단계 강하게 */
const S = '[data-template]'

export function footerCss(style: FooterStyle | null, tpl: HeaderTemplate): string {
  if (!style) return ''
  const r = `${S} ${FOOTER_TARGETS[tpl].root}[data-footer-style]`
  let css = ''
  if (style.bg) css += `${r}{background:${style.bg}}`
  if (style.color) {
    // 글자 색은 안의 글 · 링크까지 (템플릿이 칸마다 색을 정해 둬서)
    css += `${r},${r} :is(h2,h3,h4,p,span,a,address,small,dt,dd,li,strong){color:${style.color}}`
  }
  const hidden = FOOTER_PARTS.filter((p) => style.show?.[p] === false)
  if (hidden.length)
    css += hidden.map((p) => `${r} [data-footer-part~='${p}']`).join(',') + '{display:none}'
  return css
}

/** 템플릿마다 휴대폰 아래 막대 처음 값 — 다이나 · 루마는 이미 막대가 있다 */
export const DOCK_BAR_DEFAULT: Record<HeaderTemplate, boolean> = {
  dyna: true,
  oliva: false,
  luma: true,
}

/** 공용 떠 있는 버튼 묶음 (components/layout/FloatingButtons) — 템플릿 묶음 밖에 있다 */
const GROUP = '[data-floating-key="buttons"]'

export function dockCss(style: DockStyle | null, tpl: HeaderTemplate): string {
  if (!style) return ''
  let css = ''
  if (style.gap !== null && style.gap !== undefined) {
    const g = `${style.gap}px`
    css += `${GROUP}{gap:${g}}`
    if (tpl === 'dyna') css += `${S} .quick-menu__rail{gap:${g}}`
    if (tpl === 'luma') css += `${S} .luma-float-quick__list{gap:${g}}`
  }
  const bar = style.mobileBar
  if (bar === null || bar === undefined || bar === DOCK_BAR_DEFAULT[tpl]) return css
  if (tpl === 'dyna' && bar === false) {
    // 막대를 끄면 버튼 줄을 맨 아래로 내리고, 막대에 있던 간편상담을 작은 원으로 보인다
    css +=
      `@media (max-width:767.98px){` +
      `${S}${S}:has(.quick-menu){padding-bottom:0}` +
      `${S} .quick-menu__bar{display:none}` +
      `${S} .quick-menu__rail{bottom:calc(12px + env(safe-area-inset-bottom))}` +
      `${S} .quick-menu__button--consult{display:flex;width:44px;height:44px;border-radius:50%;font-size:0}` +
      `}`
  }
  if (tpl === 'luma' && bar === false) {
    css +=
      `@media (max-width:640px){` +
      `${S}${S}{padding-bottom:0}` +
      `${S} .luma-mbar{display:none}` +
      `${S} .luma-float-quick{bottom:24px}` +
      `}`
  }
  if (tpl === 'oliva' && bar === true) {
    // 공용 떠 있는 버튼을 화면 아래 가득한 막대로 — 페이지 끝이 가리지 않게 그만큼 비운다
    css +=
      `@media (max-width:767.98px){` +
      `${GROUP}${GROUP}{left:0;right:0;bottom:0;top:auto;translate:none;flex-direction:row;justify-content:center;align-items:center;` +
      `padding:8px 16px calc(8px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);box-shadow:0 -4px 16px rgba(0,0,0,.08)}` +
      `body:has(${GROUP}) ${S}{padding-bottom:calc(64px + env(safe-area-inset-bottom))}` +
      `}`
  }
  return css
}

export const dockSupports = (): string => 'gap mobileBar'
