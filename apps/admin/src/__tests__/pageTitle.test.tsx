import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { PageTitle } from '@/components/layout/PageTitle'

// 화면 소스 (파일 이름 → 내용)
const PAGE_SOURCES = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../pages/*Page.tsx', { query: '?raw', import: 'default', eager: true }),
  ).map(([path, src]) => [path.split('/').pop() ?? path, src]),
)

describe('PageTitle — 모든 화면 같은 제목 (T-323)', () => {
  it('설명은 제목 옆 물음표 도움말로, 설명이 없으면 물음표도 없다', () => {
    const { rerender } = render(
      <MemoryRouter>
        <PageTitle title="방문자 분석" description="방문자 추이를 봐요." badge={<span>3</span>} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: '방문자 분석' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '방문자 분석 도움말' })).toBeInTheDocument()
    expect(screen.getByRole('tooltip')).toHaveTextContent('방문자 추이를 봐요.')
    expect(screen.getByText('3')).toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <PageTitle title="콘텐츠 목록" />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: /도움말/ })).not.toBeInTheDocument()
  })

  it('화면 제목 아래에 회색 설명 줄을 따로 두지 않는다 — 고정 안내는 PageTitle 로', () => {
    // 제목 아래 줄이 고정 안내가 아니라 지금 상태(번역 상태 · 콘텐츠 수)인 화면, 로그인 화면
    const statusLine = new Set(['ContentTranslationEditPage.tsx', 'ContentTypeDetailPage.tsx', 'LoginPage.tsx'])
    const stray = Object.entries(PAGE_SOURCES)
      .filter(([file]) => !statusLine.has(file))
      // h1 바로 뒤 고정 설명 문단 (예전 모양)
      .filter(([, src]) => /<\/h1>\s*<p className="mt-1 text-sm text-slate-500">\s*[가-힣A-Za-z]/.test(src))
      .map(([file]) => file)
    expect(stray).toEqual([])
  })

  it.each(['ContentPerformancePage.tsx', 'AiCenterPage.tsx'])(
    '%s 는 다른 화면과 같은 바깥 여백 (T-323)',
    (file) => {
      expect(PAGE_SOURCES[file]).toContain('className="space-y-6 p-6 md:p-8"')
    },
  )
})
