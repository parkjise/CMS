import { headers } from 'next/headers'
import { withPostLinks } from '@/lib/dataSource'
import { CUSTOM_HOST_HEADER } from '@/lib/siteHost'
import { CardGrid } from './CardGrid'
import type { SectionProps } from './types'

/** 게시판에 연결한 카드 그리드 (T-282) — 글 주소를 그 사이트 주소(자기 도메인이면 슬러그 없이)로 */
export async function CardGridWithPosts({ section, tenantSlug }: SectionProps) {
  const noSlug = Boolean((await headers()).get(CUSTOM_HOST_HEADER))
  return (
    <CardGrid
      section={withPostLinks(section, 'cards', 'link_url', tenantSlug, noSlug)}
      tenantSlug={tenantSlug}
    />
  )
}
