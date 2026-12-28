import { pageHref, type CodeSectionProps } from '../contracts'
import { isGreetingId, type GreetingId } from './registry'

export interface GreetingHighlight {
  label: string
  value?: string
}

export interface GreetingData {
  variant: GreetingId
  kicker: string
  title: string
  lead: string
  paragraphs: string[]
  imageUrl: string
  imageAlt: string
  company: string
  signer: string
  signature: string
  monogram: string
  ctaLabel: string
  ctaHref: string
  highlights: GreetingHighlight[]
}

export interface GreetingContext extends CodeSectionProps {
  variant?: GreetingId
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

function splitParagraphs(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []
  const byBlank = trimmed
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (byBlank.length > 1) return byBlank
  return trimmed
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

function parseHighlights(raw: string | undefined): GreetingHighlight[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        if (typeof item === 'string') return { label: item }
        if (item && typeof item === 'object') {
          const label = String(item.label ?? item.title ?? '').trim()
          const value = item.value !== undefined ? String(item.value).trim() : undefined
          if (label) return { label, value }
        }
        return null
      })
      .filter((x): x is GreetingHighlight => x !== null)
  } catch {
    return []
  }
}

/**
 * 테넌트 섹션 데이터와 사이트 공통 정보를 공용 인사말 컴포넌트 props 로 변환한다.
 * - 관리자가 명시적으로 비운 설정 키("")는 빈 값 그대로 유지한다.
 * - 링크가 있는 경우에만 CTA 를 노출하며 previewQuery / onCustomDomain 을 반영한다.
 */
export function resolveGreeting(ctx: GreetingContext): GreetingData {
  const map = settingMap(ctx.section)
  const has = (k: string) => map.has(k)
  const get = (k: string) => (map.get(k) ?? '').trim()

  const rawVariant = ctx.variant ?? get('greeting_variant') ?? get('variant')
  const variant: GreetingId = isGreetingId(rawVariant) ? rawVariant : 'GREETING001'

  const company = has('company')
    ? get('company')
    : (ctx.siteInfo?.brand_name ?? '').trim()
  const signer = get('signer') || get('image_name')
  const title = get('title')
  const kicker = get('kicker') || get('eyebrow')
  const lead = get('lead') || get('subtitle')
  const paragraphs = splitParagraphs(get('body') || get('description'))
  const imageUrl = get('image_url')
  const imageAlt = get('image_alt') || signer || company || title || '인사말 이미지'
  const signature = get('signature')
  const monogram = get('monogram') || (company ? company.slice(0, 3).toUpperCase() : '')

  const ctaLabel = get('cta_label') || get('button_label')
  const rawHref = get('cta_href') || get('button_href')
  const pageKey = get('cta_page_key') || get('button_page_key')
  let ctaHref = ''
  if (ctaLabel) {
    if (pageKey) {
      ctaHref = pageHref(ctx.tenantSlug, pageKey, ctx.previewQuery, {
        noSlug: ctx.onCustomDomain,
      })
    } else if (rawHref) {
      ctaHref = rawHref
    }
  }

  const highlights = parseHighlights(map.get('highlights'))

  return {
    variant,
    kicker,
    title,
    lead,
    paragraphs,
    imageUrl,
    imageAlt,
    company,
    signer,
    signature,
    monogram,
    ctaLabel,
    ctaHref,
    highlights,
  }
}
