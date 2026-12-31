import { pageHref, type CodeSectionProps } from '../contracts'
import { isSharedSubHeroId, type SharedSubHeroId } from './registry'

export interface SubHeroNavItem {
  label: string
  href?: string
  active?: boolean
}

export interface SubHeroData {
  variant: SharedSubHeroId
  eyebrow: string
  displayTitle: string
  title: string
  subtitle: string
  imageUrl: string
  imageCaption: string
  breadcrumbs: SubHeroNavItem[]
  tabs: SubHeroNavItem[]
  ctaLabel?: string
  ctaHref?: string
}

export interface SubHeroContext extends CodeSectionProps {
  variant?: SharedSubHeroId
  previewQuery?: string
  onCustomDomain?: boolean
}

function settingMap(section: CodeSectionProps['section']): Map<string, string> {
  const map = new Map<string, string>()
  for (const item of section.settings ?? []) {
    if (item.field_value !== null && item.field_value !== undefined) {
      map.set(item.field_key, item.field_value)
    }
  }
  return map
}

function parseNavList(raw: string | undefined, ctx: SubHeroContext): SubHeroNavItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item): SubHeroNavItem | null => {
        if (!item || typeof item !== 'object') return null
        const label = String(item.label ?? item.title ?? '').trim()
        if (!label) return null
        const pageKey = item.page_key ? String(item.page_key).trim() : ''
        const rawHref = item.href ? String(item.href).trim() : ''
        const href = pageKey
          ? pageHref(ctx.tenantSlug, pageKey, ctx.previewQuery, { noSlug: ctx.onCustomDomain })
          : rawHref || undefined
        return {
          label,
          href,
          active: Boolean(item.active),
        }
      })
      .filter((x): x is SubHeroNavItem => x !== null)
  } catch {
    return []
  }
}

/**
 * CMS 섹션 데이터를 공용 Sub Hero 5종 props 로 변환한다.
 */
export function resolveSubHero(ctx: SubHeroContext): SubHeroData {
  const map = settingMap(ctx.section)
  const get = (k: string) => (map.get(k) ?? '').trim()

  const rawVariant = ctx.variant ?? get('sub_hero_variant') ?? get('variant')
  const variant: SharedSubHeroId = isSharedSubHeroId(rawVariant) ? rawVariant : 'SUBHERO001'

  const ctaLabel = get('cta_label') || undefined
  const ctaPageKey = get('cta_page_key')
  const ctaHref = ctaPageKey
    ? pageHref(ctx.tenantSlug, ctaPageKey, ctx.previewQuery, { noSlug: ctx.onCustomDomain })
    : get('cta_href') || undefined

  return {
    variant,
    eyebrow: get('eyebrow') || get('kicker'),
    displayTitle: get('display_title'),
    title: get('title'),
    subtitle: get('subtitle') || get('description'),
    imageUrl: get('image_url'),
    imageCaption: get('image_caption'),
    breadcrumbs: parseNavList(map.get('breadcrumbs'), ctx),
    tabs: parseNavList(map.get('tabs'), ctx),
    ctaLabel,
    ctaHref,
  }
}
