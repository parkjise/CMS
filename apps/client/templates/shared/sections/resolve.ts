import { pageHref, type CodeSectionProps } from '../contracts'
import { isSharedSectionId, type SharedSectionId } from './registry'

export interface SectionCardItem {
  id: string
  category?: string
  kicker?: string
  title: string
  description?: string
  value?: string
  imageUrl?: string
  ctaLabel?: string
  ctaHref?: string
}

export interface SharedSectionData {
  variant: SharedSectionId
  kicker: string
  title: string
  subtitle: string
  imageUrl: string
  items: SectionCardItem[]
}

export interface SharedSectionContext extends CodeSectionProps {
  variant?: SharedSectionId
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

function parseItems(raw: string | undefined, ctx: SharedSectionContext): SectionCardItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item, idx): SectionCardItem | null => {
        if (!item || typeof item !== 'object') return null
        const title = String(item.title ?? item.label ?? '').trim()
        if (!title) return null
        const ctaLabel = item.cta_label ? String(item.cta_label).trim() : undefined
        const pageKey = item.cta_page_key ? String(item.cta_page_key).trim() : ''
        const rawHref = item.cta_href ? String(item.cta_href).trim() : ''
        const ctaHref = pageKey
          ? pageHref(ctx.tenantSlug, pageKey, ctx.previewQuery, { noSlug: ctx.onCustomDomain })
          : rawHref || undefined
        return {
          id: String(item.id ?? `item-${idx + 1}`),
          category: item.category ? String(item.category).trim() : undefined,
          kicker: item.kicker ? String(item.kicker).trim() : undefined,
          title,
          description: item.description ? String(item.description).trim() : undefined,
          value: item.value === 0 || item.value ? String(item.value).trim() : undefined,
          imageUrl: item.image_url ? String(item.image_url).trim() : undefined,
          ctaLabel,
          ctaHref,
        }
      })
      .filter((x): x is SectionCardItem => x !== null)
  } catch {
    return []
  }
}

/**
 * CMS 섹션 데이터를 공용 메인 콘텐츠 섹션 props 로 변환한다.
 */
export function resolveSharedSection(ctx: SharedSectionContext): SharedSectionData {
  const map = settingMap(ctx.section)
  const get = (k: string) => (map.get(k) ?? '').trim()

  const rawVariant = ctx.variant ?? (get('section_variant') || get('variant'))
  const variant: SharedSectionId = isSharedSectionId(rawVariant) ? rawVariant : 'SECTION001'

  const items = parseItems(
    map.get('items') ?? map.get('cards') ?? map.get('stats') ?? map.get('steps'),
    ctx
  )

  return {
    variant,
    kicker: get('kicker') || get('eyebrow'),
    title: get('title'),
    subtitle: get('subtitle') || get('description'),
    imageUrl: get('image_url'),
    items,
  }
}
