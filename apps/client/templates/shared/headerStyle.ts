/**
 * 헤더 디자인 (T-413a, 스튜디오 기획 16.6) — 사이트 공통 값을 세 템플릿 헤더에 CSS 로 그린다.
 *
 * 값은 공개 `floating_layout.header` (초안은 미리보기에서) 에 있고, 비운 칸은 템플릿 처음 값이다.
 * 템플릿마다 헤더 마크업이 달라 `HEADER_TARGETS` 에 고칠 자리(선택자) · 처음 높이 · 못 하는 칸을 둔다.
 * 헤더 뿌리에는 `data-header-style` (이 CSS 가 잡는 표시) · `data-header-supports` (스튜디오가
 * 흐리게 보일 칸을 안다) 를 단다.
 */
import type { FloatingLayout, HeaderStyle } from '@cms/types'

export type HeaderKey = Exclude<keyof HeaderStyle, 'notice'> | 'notice'

export const HEADER_KEYS: HeaderKey[] = [
  'place',
  'sticky',
  'scrolledBg',
  'scrolledShadow',
  'shape',
  'height',
  'mobileHeight',
  'margin',
  'bg',
  'color',
  'menuColor',
  'line',
  'shadow',
  'logoHeight',
  'menuAlign',
  'notice',
  'mobileMenu',
  'anim',
  'hiddenPages',
]

/** 안내 띠 높이 — 한 줄, 넘치면 … */
export const NOTICE_H = 36

const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

const color = (value: unknown): string | null =>
  typeof value === 'string' && COLOR.test(value) ? value : null
const num = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : null
const oneOf = <T extends string>(value: unknown, list: readonly T[]): T | null =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : null
const bool = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null)

/** 공개 값을 믿지 않고 한 번 더 거른다 (CSS 안에 그대로 들어간다) */
export function readHeaderStyle(layout: FloatingLayout | null | undefined): HeaderStyle | null {
  const raw = layout?.header
  if (!raw || typeof raw !== 'object') return null
  const notice =
    raw.notice && typeof raw.notice.text === 'string' && raw.notice.text.trim()
      ? {
          text: raw.notice.text.trim().slice(0, 80),
          bg: color(raw.notice.bg),
          color: color(raw.notice.color),
          href: typeof raw.notice.href === 'string' ? raw.notice.href : null,
        }
      : null
  return {
    place: oneOf(raw.place, ['overlap', 'above'] as const),
    sticky: bool(raw.sticky),
    scrolledBg: color(raw.scrolledBg),
    scrolledShadow: bool(raw.scrolledShadow),
    shape: oneOf(raw.shape, ['pill', 'full', 'inner'] as const),
    height: num(raw.height, 40, 160),
    mobileHeight: num(raw.mobileHeight, 40, 120),
    margin: num(raw.margin, 0, 60),
    bg: color(raw.bg),
    color: color(raw.color),
    menuColor: color(raw.menuColor),
    line: bool(raw.line),
    shadow: oneOf(raw.shadow, ['none', 'sm', 'md'] as const),
    logoHeight: num(raw.logoHeight, 16, 120),
    menuAlign: oneOf(raw.menuAlign, ['left', 'center', 'right'] as const),
    notice,
    mobileMenu: oneOf(raw.mobileMenu, ['side', 'top', 'full'] as const),
    anim: oneOf(raw.anim, ['none', 'fade', 'down'] as const),
    hiddenPages: Array.isArray(raw.hiddenPages)
      ? raw.hiddenPages.filter((k) => typeof k === 'string')
      : [],
  }
}

/** 이 페이지에서 헤더를 숨기나 */
export const headerHidden = (style: HeaderStyle | null, pageKey: string | undefined): boolean =>
  Boolean(style && pageKey && style.hiddenPages?.includes(pageKey))

/** 안내 띠 링크 — page:{주소} 는 사이트 주소로 */
export function noticeHref(
  href: string | null | undefined,
  toPage: (key: string) => string | undefined
): string | null {
  if (!href) return null
  if (href.startsWith('page:')) return toPage(href.slice('page:'.length)) ?? null
  if (/^https?:\/\//i.test(href) || (href.startsWith('/') && !href.startsWith('//'))) return href
  return null
}

export type HeaderTemplate = 'dyna' | 'oliva' | 'luma'

interface Ctx {
  /** 이 페이지 첫 블록이 메인 비주얼이라 겹칠 수 있다 */
  visual: boolean
  hidden: boolean
  notice: boolean
}

interface Target {
  root: string
  scrolled: string
  inner: string
  nav: string
  link: string
  /** 글자 색을 따라갈 것 (상호 · 아이콘) */
  text: string[]
  logo?: string
  /** 휴대폰 메뉴 창 · 열린 표시 */
  drawer: string
  drawerOpen: string
  /** 휴대폰으로 보는 폭 (이하) */
  mobile: number
  /** 메뉴가 보이는 폭 (이상) */
  desktop: number
  height: number
  mobileHeight: number
  /** 못 하는 칸 — 스튜디오가 이유와 함께 흐리게 */
  unsupported: HeaderKey[]
  /** 높이 · 자리 · 따라오기 · 모양처럼 템플릿마다 다른 부분 */
  layout: (s: HeaderStyle, ctx: Ctx) => string
}

const px = (n: number) => `${n}px`
const PREVIEW = 'var(--preview-bar-h, 0px)'
const media = (max: number, css: string) => (css ? `@media (max-width:${max}px){${css}}` : '')
const mediaUp = (min: number, css: string) => (css ? `@media (min-width:${min}px){${css}}` : '')

/** 화면에 붙은(fixed) 헤더 — 올리바 · 루마. 본문 여백은 `main` 으로 */
function fixedShape(root: string, inner: string, s: HeaderStyle, notice: boolean): string {
  let css = ''
  if (s.sticky === false) css += `${root}{position:absolute}`
  const m = s.margin ?? (s.shape === 'pill' ? 16 : null)
  if (s.shape === 'pill' || m !== null) {
    const gap = m ?? 0
    css += `${root}{left:${px(gap)};right:${px(gap)};width:auto;top:calc(${px(gap)} + ${PREVIEW})}`
  }
  // 안내 띠가 헤더 안에 있으면 띠까지 둥근 상자로 — 끝을 반원으로 깎으면 띠 양끝이 잘린다
  if (s.shape === 'pill') {
    css += notice
      ? `${root}{border-radius:28px}${root} .cms-header-notice{border-radius:28px 28px 0 0}`
      : `${root}{border-radius:999px;overflow:visible}`
  }
  if (s.shape === 'full' || s.shape === 'inner') css += `${root}{border-radius:0}`
  if (s.shape === 'inner') css += `${root} ${inner}{max-width:1280px;margin-inline:auto}`
  return css
}

const dyna: Target = {
  root: '.header',
  scrolled: '.header--scrolled',
  inner: '.header__inner',
  nav: '.header__nav',
  link: '.header__menu-link',
  text: ['.header__logo', '.header__logo-name', '.header__action-btn'],
  logo: '.header__logo-image',
  drawer: '.all-menu__panel',
  drawerOpen: '.all-menu--open',
  mobile: 767,
  desktop: 1024,
  height: 80,
  mobileHeight: 80,
  unsupported: [],
  layout: (s, ctx) => {
    const r = `.header[data-header-style]`
    const h = s.height ?? dyna.height
    const mh = s.mobileHeight ?? h
    let css = ''
    if (s.height) css += `${r}{height:${px(h)}}`
    if (s.mobileHeight) css += media(dyna.mobile, `${r}{height:${px(mh)}}`)
    // 메인 비주얼을 헤더 높이만큼 당겨 겹친다 — 위로 넣기 · 숨김이면 당기지 않는다
    const above = ctx.hidden || s.place === 'above'
    if (above) {
      css += `.hero-slider,.sub-hero,.sub-hero--plain{margin-top:0}.sub-hero--plain{padding-top:40px}`
    } else if (s.height || s.mobileHeight) {
      css += `.hero-slider,.sub-hero,.sub-hero--plain{margin-top:${px(-h)}}.sub-hero--plain{padding-top:${px(h + 16)}}`
      if (s.mobileHeight)
        css += media(dyna.mobile, `.hero-slider,.sub-hero,.sub-hero--plain{margin-top:${px(-mh)}}`)
    }
    // 다이나 헤더는 위에서 띄운 거리(top)로 떠 있다 — 따라오지 않거나 위로 넣으면 그 거리를 진짜 여백으로 바꾼다
    // (top 만 두면 헤더가 아래 내용에 그만큼 겹치고 위에 빈 칸이 남는다)
    const edge = s.shape === 'full' || s.shape === 'inner'
    const gapPc = s.margin ?? (edge ? 0 : 30)
    const gapMo = s.margin ?? (edge ? 0 : 16)
    if (s.sticky === false) css += `${r}{position:relative;top:0}`
    if (s.sticky === false || above) {
      css += `${r}{margin-top:${px(gapMo)}}` + mediaUp(768, `${r}{margin-top:${px(gapPc)}}`)
      if (above && !edge) css += `${r}{margin-bottom:${px(gapMo)}}`
    }
    if (s.margin !== null && s.margin !== undefined) {
      css += `${r}{top:calc(${px(s.margin)} + ${PREVIEW});margin-inline:${px(s.margin)}}`
    }
    if (s.shape === 'full' || s.shape === 'inner') {
      css += `${r}{border-radius:0;margin-inline:${px(s.margin ?? 0)};top:calc(${px(s.margin ?? 0)} + ${PREVIEW})}`
    }
    if (s.shape === 'inner') css += `${r} .header__inner{max-width:1280px}`
    return css
  },
}

const oliva: Target = {
  root: '.oliva-header',
  scrolled: '.is-scrolled',
  inner: '.oliva-header__inner',
  nav: '.oliva-header__nav',
  link: '.oliva-nav-link',
  text: ['.oliva-brand', '.oliva-brand__name', '.oliva-brand__sub'],
  drawer: '.oliva-drawer',
  drawerOpen: '.oliva-drawer.is-open',
  mobile: 820,
  desktop: 821,
  height: 96,
  mobileHeight: 82,
  // 상호 글자만 쓰고 로고 사진을 그리지 않는다 · 첫 화면이 화면 가득한 사진이 아니라 겹치면 글이 가린다
  unsupported: ['logoHeight', 'place'],
  layout: (s, ctx) => {
    const r = `.oliva-header[data-header-style]`
    const h = s.height ?? oliva.height
    const mh = s.mobileHeight ?? (s.height ? Math.min(h, oliva.mobileHeight) : oliva.mobileHeight)
    const n = ctx.notice ? NOTICE_H : 0
    const gap = s.margin ?? (s.shape === 'pill' ? 16 : 0)
    let css = fixedShape(r, '.oliva-header__inner', s, ctx.notice)
    if (s.height) css += `${r} .oliva-header__inner{height:${px(h)}}`
    if (s.height || s.mobileHeight)
      css += media(oliva.mobile, `${r} .oliva-header__inner{height:${px(mh)}}`)
    // 본문은 헤더 아래에서 — 겹치기(메인 비주얼이 있을 때만) · 숨김이면 맨 위부터
    if (ctx.hidden) {
      css += `#main.oliva-main{padding-top:0}`
    } else if (s.height || s.mobileHeight || n || gap) {
      css += `#main.oliva-main{padding-top:${px(h + n + gap)}}`
      css += media(oliva.mobile, `#main.oliva-main{padding-top:${px(mh + n + gap)}}`)
    }
    return css
  },
}

const luma: Target = {
  root: '.luma-header',
  // is-scrolled 는 겹치지 않는 헤더에 늘 붙어 실제 스크롤 표시를 따로 둔다
  scrolled: '[data-scrolled]',
  inner: '.luma-header__inner',
  nav: '.luma-header__nav',
  link: '.luma-nav-link',
  text: ['.luma-brand', '.luma-brand__name', '.luma-brand__sub', '.luma-header__icon'],
  logo: '.luma-brand__logo',
  drawer: '.luma-drawer',
  drawerOpen: '.luma-drawer.is-open',
  mobile: 640,
  desktop: 1025,
  height: 84,
  mobileHeight: 64,
  unsupported: [],
  layout: (s, ctx) => {
    const r = `.luma-header[data-header-style]`
    const root = '[data-luma-root]'
    const n = ctx.notice ? NOTICE_H : 0
    let css = fixedShape(r, '.luma-header__inner', s, ctx.notice)
    // 바깥 여백만큼 내려온 헤더 아래에서 휴대폰 메뉴가 열린다
    const gap = s.margin ?? (s.shape === 'pill' ? 16 : 0)
    if (gap) css += `.luma-drawer{top:calc(var(--header-h) + ${px(gap)} + ${PREVIEW})}`
    // 헤더 높이는 --header-h 하나 — 본문 · 메인 비주얼 · 휴대폰 메뉴가 같이 따른다
    if (ctx.hidden) {
      css += `${root}{--header-h:0px}`
    } else if (s.height || s.mobileHeight) {
      const h = s.height ?? luma.height
      const tablet = s.height ?? 72
      const mh = s.mobileHeight ?? Math.min(tablet, luma.mobileHeight)
      css += `${root}{--header-h:${px(h + n)}}`
      css += media(1024, `${root}{--header-h:${px(tablet + n)}}`)
      css += media(luma.mobile, `${root}{--header-h:${px(mh + n)}}`)
    }
    if (ctx.notice)
      css += `${r}{display:flex;flex-direction:column}${r} .luma-header__inner{flex:1;height:auto;min-height:0}`
    // 위로 넣기 — 첫 화면도 헤더 아래에서 (Template 이 겹침 투명 헤더도 끈다)
    if (!ctx.hidden && s.place === 'above') {
      css += `${root} #main.luma-main{padding-top:var(--header-h)}${root} .luma-hero__inner{padding-top:0}`
    }
    return css
  },
}

export const HEADER_TARGETS: Record<HeaderTemplate, Target> = { dyna, oliva, luma }

/** 템플릿 헤더가 고칠 수 있는 칸 — 헤더 뿌리 `data-header-supports` 로 스튜디오에 */
export const headerSupports = (tpl: HeaderTemplate): string =>
  HEADER_KEYS.filter((k) => !HEADER_TARGETS[tpl].unsupported.includes(k)).join(' ')

const SHADOW = {
  none: 'none',
  sm: '0 1px 3px rgba(0,0,0,.08)',
  md: '0 6px 24px rgba(0,0,0,.12)',
} as const

/** 헤더 디자인 CSS — 템플릿 스타일([data-template] 안) 보다 한 단계 강하게 */
export function headerCss(
  style: HeaderStyle | null,
  tpl: HeaderTemplate,
  ctx: Partial<Ctx> = {}
): string {
  const full: Ctx = { visual: false, hidden: false, notice: false, ...ctx }
  if (!style) return ''
  const t = HEADER_TARGETS[tpl]
  const skip = (k: HeaderKey) => t.unsupported.includes(k)
  const s = style
  const r = `${t.root}[data-header-style]`
  let css = t.layout(s, full)
  if (full.hidden) return scope(css)

  const base: string[] = []
  if (s.bg) base.push(`background:${s.bg}`)
  if (s.color) base.push(`color:${s.color}`)
  if (s.line === true)
    base.push('border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent)')
  if (s.line === false) base.push('border-bottom-color:transparent')
  if (s.shadow) base.push(`box-shadow:${SHADOW[s.shadow]}`)
  if (base.length) css += `${r}{${base.join(';')}}`
  if (s.color) css += t.text.map((sel) => `${r} ${sel}`).join(',') + `{color:${s.color}}`
  if (s.menuColor) css += `${r} ${t.link}{color:${s.menuColor}}`
  const nb = [
    s.notice?.bg ? `background:${s.notice.bg}` : '',
    s.notice?.color ? `color:${s.notice.color}` : '',
  ]
    .filter(Boolean)
    .join(';')
  if (nb) css += `.cms-header-notice{${nb}}`

  const scrolled: string[] = []
  if (s.scrolledBg) scrolled.push(`background:${s.scrolledBg}`)
  if (s.scrolledShadow === true) scrolled.push(`box-shadow:${SHADOW.md}`)
  if (s.scrolledShadow === false) scrolled.push('box-shadow:none')
  if (scrolled.length) css += `${r}${t.scrolled}{${scrolled.join(';')}}`

  if (s.logoHeight && t.logo && !skip('logoHeight')) {
    css += `${r} ${t.logo}{height:${px(s.logoHeight)};width:auto;max-height:none}`
  }
  if (s.menuAlign) {
    const margin = {
      left: 'margin-left:32px;margin-right:auto',
      center: 'margin-inline:auto',
      right: 'margin-left:auto;margin-right:24px',
    }[s.menuAlign]
    css += mediaUp(t.desktop, `${r} ${t.nav}{${margin}}`)
  }
  if (s.mobileMenu) css += media(t.mobile, drawerCss(tpl, s.mobileMenu))
  if (s.anim && s.anim !== 'none') {
    css +=
      // 끝나면 아무 값도 남기지 않는다 — 옮김 값이 남으면 헤더 안 휴대폰 메뉴 · 하위 메뉴의 기준이 헤더가 된다
      `@keyframes cms-header-${s.anim}{from{opacity:0${s.anim === 'down' ? ';translate:0 -100%' : ''}}to{opacity:1;translate:none}}` +
      `@media (prefers-reduced-motion:no-preference){${r}{animation:cms-header-${s.anim} .6s cubic-bezier(.22,1,.36,1) backwards}}`
  }
  return scope(css)
}

/** 휴대폰 메뉴 창 — 옆에서 · 위에서 · 전체 화면 */
function drawerCss(tpl: HeaderTemplate, kind: 'side' | 'top' | 'full'): string {
  if (tpl === 'dyna') {
    // 다이나는 전체 메뉴 카드가 위에서 내려온다 (처음 값 '위에서')
    const c = '.all-menu__container'
    const p = '.all-menu__panel'
    const o = '.all-menu--open .all-menu__panel'
    if (kind === 'side') {
      return `${c}{padding:0;justify-content:flex-end;align-items:stretch}${p}{max-width:min(360px,88vw);height:100%;max-height:none;border-radius:0;transform:translateX(100%)}${o}{transform:none}`
    }
    if (kind === 'full')
      return `${c}{padding:0;align-items:stretch}${p}{max-width:none;height:100%;max-height:none;border-radius:0}`
    return `${c}{padding:0;align-items:flex-start}${p}{max-width:none;border-radius:0 0 24px 24px}`
  }
  const t = HEADER_TARGETS[tpl]
  const d = t.drawer
  const open = t.drawerOpen
  if (kind === 'side') return ''
  if (kind === 'full') return `${d}{left:0;right:0;width:100%;max-width:none}`
  return `${d}{left:0;right:0;bottom:auto;width:100%;max-width:none;height:auto;max-height:80dvh;transform:translateY(-100%)}${open}{transform:none}`
}

/** 템플릿 스타일이 `[data-template='키'] …` 라 같은 묶음 안에서 나중 규칙이 이기도록 */
function scope(css: string): string {
  if (!css) return ''
  return css.replace(/(^|[{}])([^{}@][^{}]*)\{/g, (_m, end: string, sel: string) => {
    const scoped = sel
      .split(',')
      .map((part) =>
        part.trim().startsWith('from') || part.trim().startsWith('to')
          ? part
          : `[data-template] ${part.trim()}`
      )
      .join(',')
    return `${end}${scoped}{`
  })
}
