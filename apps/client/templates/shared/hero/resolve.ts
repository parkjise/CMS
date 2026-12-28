import { pageHref, type CodeSectionProps } from '../contracts'
import { isHeroId, type HeroId } from './registry'

export interface HeroSlideItem {
  title: string
  subtitle?: string
  kicker?: string
  imageUrl?: string
  ctaLabel?: string
  ctaHref?: string
}

export interface HeroStatItem {
  label: string
  value: string
}

export type HeroTransition = 'fade' | 'slide' | 'zoom'

export interface HeroData {
  variant: HeroId
  kicker: string
  title: string
  subtitle: string
  imageUrl: string
  imageAlt: string
  ctaLabel: string
  ctaHref: string
  secondaryLabel: string
  secondaryHref: string
  announcementLabel: string
  announcementHref: string
  slides: HeroSlideItem[]
  stats: HeroStatItem[]
  transition: HeroTransition
  autoPlayMs: number
}

export interface HeroContext extends CodeSectionProps {
  variant?: HeroId
  siteInfo?: Record<string, string>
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

function parseSlides(raw: string | undefined): HeroSlideItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((s): HeroSlideItem | null => {
        if (!s || typeof s !== 'object') return null
        const title = String(s.title ?? '').trim()
        if (!title) return null
        return {
          title,
          subtitle: s.subtitle ? String(s.subtitle).trim() : s.copy_secondary ? String(s.copy_secondary).trim() : undefined,
          kicker: s.kicker ? String(s.kicker).trim() : s.copy_primary ? String(s.copy_primary).trim() : undefined,
          imageUrl: s.image_url ? String(s.image_url).trim() : undefined,
          ctaLabel: s.cta_label ? String(s.cta_label).trim() : undefined,
          ctaHref: s.cta_href ? String(s.cta_href).trim() : undefined,
        }
      })
      .filter((x): x is HeroSlideItem => x !== null)
  } catch {
    return []
  }
}

function parseStats(raw: string | undefined): HeroStatItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        if (item && typeof item === 'object' && item.label && item.value) {
          return { label: String(item.label).trim(), value: String(item.value).trim() }
        }
        return null
      })
      .filter((x): x is HeroStatItem => x !== null)
  } catch {
    return []
  }
}

function resolveLink(
  label: string,
  pageKey: string,
  rawHref: string,
  ctx: HeroContext
): string {
  if (!label) return ''
  if (pageKey) {
    return pageHref(ctx.tenantSlug, pageKey, ctx.previewQuery, {
      noSlug: ctx.onCustomDomain,
    })
  }
  return rawHref
}

/**
 * CMS 섹션(HERO_BANNER / HERO_SLIDER) 데이터를 공용 히어로 props 로 변환한다.
 */
export function resolveHero(ctx: HeroContext): HeroData {
  const map = settingMap(ctx.section)
  const get = (k: string) => (map.get(k) ?? '').trim()

  const rawVariant = ctx.variant ?? get('hero_variant') ?? get('variant')
  const variant: HeroId = isHeroId(rawVariant) ? rawVariant : 'HERO001'

  const slides = parseSlides(map.get('slides'))
  const firstSlide = slides[0]

  const kicker = get('kicker') || get('eyebrow') || firstSlide?.kicker || ''
  const title = get('title') || firstSlide?.title || (ctx.siteInfo?.brand_name ?? '').trim()
  const subtitle = get('subtitle') || get('description') || firstSlide?.subtitle || ''
  const imageUrl = get('image_url') || firstSlide?.imageUrl || ''
  const imageAlt = get('image_alt') || title || '메인 히어로 이미지'

  const ctaLabel = get('cta_label') || get('button_label') || firstSlide?.ctaLabel || ''
  const ctaHref = resolveLink(
    ctaLabel,
    get('cta_page_key') || get('button_page_key'),
    get('cta_href') || get('button_href') || firstSlide?.ctaHref || '',
    ctx
  )

  const secondaryLabel = get('secondary_label')
  const secondaryHref = resolveLink(
    secondaryLabel,
    get('secondary_page_key'),
    get('secondary_href'),
    ctx
  )

  const announcementLabel = get('announcement_label')
  const announcementHref = resolveLink(
    announcementLabel,
    get('announcement_page_key'),
    get('announcement_href'),
    ctx
  )

  const stats = parseStats(map.get('stats'))
  const rawTransition = get('transition')
  const transition: HeroTransition =
    rawTransition === 'slide' || rawTransition === 'zoom' ? rawTransition : 'fade'
  const rawAutoPlay = Number(get('auto_play_ms'))
  const autoPlayMs = Number.isFinite(rawAutoPlay) && rawAutoPlay >= 0 ? rawAutoPlay : 4500

  return {
    variant,
    kicker,
    title,
    subtitle,
    imageUrl,
    imageAlt,
    ctaLabel,
    ctaHref,
    secondaryLabel,
    secondaryHref,
    announcementLabel,
    announcementHref,
    slides,
    stats,
    transition,
    autoPlayMs,
  }
}
