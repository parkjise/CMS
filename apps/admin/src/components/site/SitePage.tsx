import type { ReactNode } from 'react'
import { PageTitle } from '@/components/layout/PageTitle'

interface SitePageProps {
  title: string
  /** 제목 아래 한 줄 — 낯선 용어(SEO · AEO · GEO)를 쉬운 말로 (T-230) */
  summary?: string
  description: string
  children: ReactNode
}

/** 사이트 관리 화면 머리 (T-221) — 위치는 헤더의 '사이트 관리 / 화면' 경로가 알려 준다 */
export const SitePage = ({ title, summary, description, children }: SitePageProps) => (
  <div className="space-y-6 p-6 md:p-8">
    {/* 쉬운 말 한 줄(summary)과 설명은 제목 옆 도움말로 — 모든 화면 같은 제목 (T-323) */}
    <PageTitle title={title} description={[summary, description].filter(Boolean).join(' ')} />
    {children}
  </div>
)

export const SITE_CARD =
  'space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:p-6'
