import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import type { PerfOverview } from '@/hooks/useContentPerformance'
import { ContentPerformancePage } from '@/pages/ContentPerformancePage'

// 콘텐츠 성과 분석 (T-291, CM-09 ②)

const { get, post, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: vi.fn(), error: toastError } }
})
vi.mock('@/components/charts/lazyCharts', () => ({
  TrendLinePlot: ({ data }: { data: { label: string; page_views: number }[] }) => (
    <p data-testid="chart">{data.map((d) => `${d.label}:${d.page_views}`).join(',')}</p>
  ),
}))

const overview = (over: Partial<PerfOverview> = {}): PerfOverview => ({
  range: {
    start: '2026-11-04',
    end: '2026-12-03',
    prev_start: '2026-10-05',
    prev_end: '2026-11-03',
    days: 30,
  },
  totals: { views: 1500, visitors: 600, clicks: 150, conversions: 12, ctr: 10, conversion_rate: 2 },
  previous: {
    views: 1000,
    visitors: 500,
    clicks: 100,
    conversions: 10,
    ctr: 10,
    conversion_rate: 2,
  },
  change: { views: 50, visitors: 20, clicks: 50, conversions: -10 },
  daily: [
    { date: '2026-12-02', views: 40, visitors: 20, clicks: 4, conversions: 0 },
    { date: '2026-12-03', views: 60, visitors: 30, clicks: 6, conversions: 1 },
  ],
  top_contents: [
    {
      kind: 'content_item',
      key: 'i1',
      title: '가을 행사',
      views: 300,
      visitors: 100,
      clicks: 30,
      conversions: 0,
      ctr: 10,
    },
  ],
  top_pages: [
    {
      kind: 'page',
      key: 'home',
      title: '홈',
      views: 900,
      visitors: 400,
      clicks: 90,
      conversions: 8,
      ctr: 10,
    },
  ],
  referrers: { naver: 700, direct: 300 },
  search: {
    sample: true,
    note: '구글 서치 콘솔을 연결하기 전이라 예시 데이터예요.',
    impressions: 1240,
    clicks: 46,
    ctr: 3.7,
    position: 12.4,
    queries: [],
  },
  has_data: true,
  max_days: 90,
  ...over,
})

beforeEach(() => {
  get.mockReset().mockResolvedValue({ data: { data: overview() } })
  post.mockReset()
  toastError.mockReset()
})

describe('콘텐츠 성과 분석', () => {
  it('요약 · 앞 기간 비교 · 차트 · TOP · 유입 · 검색 노출 예시', async () => {
    renderWithQuery(<ContentPerformancePage />)
    const kpis = await screen.findByRole('region', { name: '요약' })
    expect(kpis).toHaveTextContent('1,500')
    expect(kpis).toHaveTextContent('앞 기간보다 +50%')
    expect(kpis).toHaveTextContent('앞 기간보다 -10%')
    expect(kpis).toHaveTextContent('전환율 2%')
    expect(screen.getByTestId('chart')).toHaveTextContent('12/2:40,12/3:60')
    expect(screen.getByRole('region', { name: '인기 콘텐츠 TOP 5' })).toHaveTextContent('가을 행사')
    expect(screen.getByRole('region', { name: '유입 경로' })).toHaveTextContent('네이버')
    const search = screen.getByRole('region', { name: '검색 노출' })
    expect(within(search).getByText('예시 데이터')).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/v1/analytics/content-metrics/overview', {
      params: { days: 30 },
    })
  })

  it('기간 바꾸기 · 요금제 한도 · 모인 것 없음', async () => {
    get.mockResolvedValue({
      data: {
        data: overview({ max_days: 7, has_data: false, range: { ...overview().range, days: 7 } }),
      },
    })
    const user = userEvent.setup()
    renderWithQuery(<ContentPerformancePage />)
    expect(await screen.findByText(/아직 모인 성과가 없어요/)).toBeInTheDocument()
    expect(screen.getByText('지금 요금제는 최근 7일까지 볼 수 있어요.')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '최근 90일 (상위 요금제)' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'AI 개선 제안' })).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('기간'), '7')
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith('/v1/analytics/content-metrics/overview', {
        params: { days: 7 },
      })
    )
  })

  it('AI 개선 제안 · 실패 안내', async () => {
    post.mockResolvedValueOnce({
      data: {
        data: { suggestions: [{ target: '홈', reason: '클릭률 10%', action: 'CTA 를 위로' }] },
      },
    })
    const user = userEvent.setup()
    renderWithQuery(<ContentPerformancePage />)
    await user.click(await screen.findByRole('button', { name: 'AI 개선 제안' }))
    const list = await screen.findByRole('list', { name: '제안 목록' })
    expect(list).toHaveTextContent('[홈]CTA 를 위로')
    expect(list).toHaveTextContent('근거: 클릭률 10%')
    expect(post).toHaveBeenCalledWith('/v1/analytics/content-metrics/suggestions', null, {
      params: { days: 30 },
    })

    post.mockRejectedValueOnce(new Error('down'))
    await user.click(screen.getByRole('button', { name: 'AI 개선 제안' }))
    await waitFor(() => expect(toastError).toHaveBeenCalled())
  })
})
