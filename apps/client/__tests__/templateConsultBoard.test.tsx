import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'

// 다른 템플릿에서 옮겨 온 상담 게시판을 올리바 · 루마도 그린다 (T-371, QA P1-01).
// 예전엔 공지 · 예약 게시판만 그려 상담 게시판의 글 · 안내 문구가 통째로 사라졌다.
// 상담 게시판 자체(목록 · 글 불러오기)는 dynaBoards.test.tsx 가 본다 — 여기선 자리만.

vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn() }))
vi.mock('@/templates/shared/board/ConsultBoard', () => ({
  ConsultBoard: ({ section }: { section: PublicSection }) => (
    <div data-testid="consult-board">
      {section.settings.find((s) => s.field_key === 'title')?.field_value}
    </div>
  ),
}))

import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import OlivaTemplate from '@/templates/oliva/Template'
import LumaTemplate from '@/templates/luma/Template'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

const TITLE = '담당 엔지니어에게 질문을 남겨 주세요'

const consult: PublicSection = {
  id: 'consult-board',
  page_key: 'consult',
  section_type: 'BOARD',
  label: '온라인 상담',
  display_order: 1,
  is_active: true,
  settings: [
    { field_key: 'board', field_value: 'consult', value_type: 'STRING' },
    { field_key: 'title', field_value: TITLE, value_type: 'STRING' },
  ],
} as PublicSection

const site: PublicSite = {
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 회사',
    template_type: 'GENERAL',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [consult],
  seo_settings: null,
  sns_settings: null,
  template: null,
  pages: [
    { page_key: 'consult', title: '상담·예약', origin: 'COMMON', parent_key: null, show_in_menu: true, is_public: true },
  ],
} as PublicSite

describe('옮겨 온 상담 게시판 (T-371)', () => {
  it('올리바가 상담 게시판과 고친 안내 문구를 그린다', () => {
    render(
      <OlivaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="consult"
        sections={resolvePageSections(olivaManifest, olivaSample, [consult], 'consult')}
        siteInfo={resolveSiteInfo(olivaSample, site)}
        preview={false}
      />,
    )
    expect(screen.getByTestId('consult-board')).toHaveTextContent(TITLE)
  })

  it('루마가 상담 게시판과 고친 안내 문구를 그린다', () => {
    render(
      <LumaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="consult"
        sections={resolvePageSections(lumaManifest, lumaSample, [consult], 'consult')}
        siteInfo={resolveSiteInfo(lumaSample, site)}
        preview={false}
      />,
    )
    expect(screen.getByTestId('consult-board')).toHaveTextContent(TITLE)
  })
})
