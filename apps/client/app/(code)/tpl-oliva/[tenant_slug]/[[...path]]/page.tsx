import type { Metadata } from 'next'
import { CodeRoutePage, codeRouteMetadata, type CodeRouteParams } from '@/templates/codeRoute'
import { olivaEntry } from '@/templates/oliva/entry'

/**
 * oliva 템플릿 전용 라우트 (기획서 11.11 #26) — 이 라우트에만 oliva 의 CSS·JS 가 묶인다.
 * 공개 주소는 /{slug}[/{page}[/{id}]] — middleware.ts 가 이 경로로 rewrite (직접 접근은 404).
 */
interface Props {
  params: Promise<CodeRouteParams>
  /** q · p (게시판) · next · token (회원 화면) */
  searchParams: Promise<Record<string, string | undefined>>
}

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  return codeRouteMetadata(olivaEntry, await params)
}

export default async function OlivaRoute({ params, searchParams }: Props) {
  return <CodeRoutePage entry={olivaEntry} params={await params} searchParams={await searchParams} />
}
