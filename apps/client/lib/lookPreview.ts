import type { PublicSite } from '@/lib/publicSite.types'

/**
 * 스튜디오 모양 미리 보기 (T-388b, 스튜디오 기획 13장) — 캔버스 주소의 `look=대상:모양`.
 * 대상은 블록 id 또는 header · footer. 저장하지 않고 이번 그림에만 덮는다.
 * 템플릿에 없는 모양은 그리는 쪽(templates/shared/looks.ts)이 기본 모양으로 그린다.
 */
export interface LookPreview {
  target: string
  look: string
}

const NAME = /^[a-z0-9-]{1,40}$/

export function parseLookPreview(raw: string | undefined): LookPreview | null {
  if (!raw) return null
  const at = raw.lastIndexOf(':')
  if (at <= 0) return null
  const target = raw.slice(0, at)
  const look = raw.slice(at + 1)
  if (!NAME.test(look) || target.length > 64) return null
  return { target, look }
}

/**
 * 여러 개 — `look=a:list,header:center` (T-393a AI 제안 미리 보기). 모양 이름에는 쉼표가 없다.
 * 하나도 못 읽으면 빈 목록
 */
export function parseLookPreviews(raw: string | undefined): LookPreview[] {
  if (!raw) return []
  return raw
    .split(',')
    .slice(0, 20)
    .map((part) => parseLookPreview(part))
    .filter((p): p is LookPreview => p !== null)
}

export function withLookPreviews(site: PublicSite, previews: LookPreview[]): PublicSite {
  return previews.reduce((out, preview) => withLookPreview(out, preview), site)
}

export function withLookPreview(site: PublicSite, preview: LookPreview | null): PublicSite {
  if (!preview) return site
  if (preview.target === 'header' || preview.target === 'footer') {
    const settings = site.site_settings ?? null
    const layout = settings?.floating_layout ?? { grouped: true, items: {} }
    return {
      ...site,
      site_settings: {
        ...(settings ?? {}),
        floating_layout: { ...layout, chrome: { ...(layout.chrome ?? {}), [preview.target]: preview.look } },
      } as PublicSite['site_settings'],
    }
  }
  if (!site.sections.some((s) => s.id === preview.target)) return site
  return {
    ...site,
    sections: site.sections.map((s) =>
      s.id === preview.target ? { ...s, style: { ...(s.style ?? {}), look: preview.look } } : s
    ),
  }
}
