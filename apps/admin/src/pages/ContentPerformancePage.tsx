import { Suspense, useState } from 'react'
import { Link } from 'react-router'
import dayjs from 'dayjs'
import { Sparkles } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { ChartFallback } from '@/components/charts/ChartFallback'
import { TrendLinePlot } from '@/components/charts/lazyCharts'
import {
  type PerfTarget,
  type PerfSuggestion,
  useContentPerformance,
  usePerformanceSuggestions,
} from '@/hooks/useContentPerformance'
import { pickErrorMessage } from '@/lib/errorMessages'

/**
 * 콘텐츠 성과 분석 (T-291, 원본 CM-09 ②) — 조회 · 방문자 · 클릭률 · 전환, 앞 기간 비교,
 * 기간별 차트, 인기 콘텐츠 · 페이지 TOP 5, 유입 경로, 검색 노출(구글 연결 전 '예시 데이터'),
 * AI 개선 제안.
 */

const RANGES = [7, 30, 90]
const SOURCE_LABEL: Record<string, string> = {
  naver: '네이버',
  google: '구글',
  instagram: '인스타그램',
  facebook: '페이스북',
  youtube: '유튜브',
  kakao: '카카오',
  daum: '다음',
  direct: '직접 방문',
  other: '기타',
}

const pct = (n: number | null) => (n === null ? '-' : `${n}%`)

const Change = ({ value }: { value: number | null }) => {
  if (value === null) return <span className="text-xs text-slate-400">비교 없음</span>
  const up = value >= 0
  return (
    <span className={`text-xs ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
      앞 기간보다 {up ? '+' : ''}
      {value}%
    </span>
  )
}

export const ContentPerformancePage = () => {
  const [days, setDays] = useState(30)
  const { data, isLoading } = useContentPerformance(days)
  const suggest = usePerformanceSuggestions()
  const [suggestions, setSuggestions] = useState<PerfSuggestion[] | null>(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">콘텐츠 성과 분석</h1>
          <p className="mt-1 text-sm text-slate-500">
            페이지 · 콘텐츠의 조회, 클릭, 문의 전환을 봐요. 방문자를 알아볼 수 있는 정보는 모으지
            않아요.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          기간
          <select
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value))
              setSuggestions(null)
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2"
          >
            {RANGES.map((d) => (
              <option key={d} value={d} disabled={data ? d > data.max_days : false}>
                최근 {d}일{data && d > data.max_days ? ' (상위 요금제)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading || !data ? (
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <>
          {data.range.days < days && (
            <p className="text-xs text-amber-700">
              지금 요금제는 최근 {data.range.days}일까지 볼 수 있어요.
            </p>
          )}
          {!data.has_data && (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">
              아직 모인 성과가 없어요. 홈페이지 방문이 쌓이면 한 시간 안에 보이기 시작해요.
            </p>
          )}

          <section aria-label="요약" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label="조회수"
              value={data.totals.views.toLocaleString()}
              change={data.change.views}
            />
            <Kpi
              label="방문자"
              value={data.totals.visitors.toLocaleString()}
              change={data.change.visitors}
            />
            <Kpi
              label="클릭률 (CTR)"
              value={pct(data.totals.ctr)}
              sub={`클릭 ${data.totals.clicks.toLocaleString()}회`}
              change={data.change.clicks}
            />
            <Kpi
              label="전환"
              value={data.totals.conversions.toLocaleString()}
              sub={`전환율 ${pct(data.totals.conversion_rate)}`}
              change={data.change.conversions}
            />
          </section>
          <p className="text-xs text-slate-400">
            {data.range.start} ~ {data.range.end} · 앞 기간 {data.range.prev_start} ~{' '}
            {data.range.prev_end}
          </p>

          <section
            aria-label="기간별 성과"
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <h2 className="mb-3 font-semibold text-slate-900">기간별 성과</h2>
            <div className="h-64">
              <Suspense fallback={<ChartFallback />}>
                <TrendLinePlot
                  data={data.daily.map((d) => ({
                    label: dayjs(d.date).format('M/D'),
                    page_views: d.views,
                    unique_visitors: d.visitors,
                  }))}
                />
              </Suspense>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <TopTable title="인기 콘텐츠 TOP 5" rows={data.top_contents} />
            <TopTable title="인기 페이지 TOP 5" rows={data.top_pages} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section
              aria-label="유입 경로"
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <h2 className="mb-3 font-semibold text-slate-900">유입 경로</h2>
              {Object.keys(data.referrers).length === 0 ? (
                <p className="text-sm text-slate-400">아직 없어요.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {Object.entries(data.referrers).map(([source, count]) => (
                    <li key={source} className="flex justify-between">
                      <span>{SOURCE_LABEL[source] ?? source}</span>
                      <span className="tabular-nums">{count.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-label="검색 노출"
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="mb-3 flex items-center gap-2">
                <h2 className="font-semibold text-slate-900">검색 노출 · CTR</h2>
                {data.search.sample && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">
                    예시 데이터
                  </span>
                )}
              </div>
              {data.search.sample && (
                <p className="mb-2 text-xs text-amber-700">
                  {data.search.note}{' '}
                  <Link
                    to="/admin/site/seo?tab=analytics"
                    className="font-medium text-blue-600 hover:underline"
                  >
                    구글 서치 콘솔 연결하기
                  </Link>
                </p>
              )}
              <dl
                className={`grid grid-cols-4 gap-2 text-sm ${data.search.sample ? 'opacity-60' : ''}`}
              >
                <Stat label="노출" value={data.search.impressions.toLocaleString()} />
                <Stat label="클릭" value={data.search.clicks.toLocaleString()} />
                <Stat label="CTR" value={`${data.search.ctr}%`} />
                <Stat label="평균 순위" value={String(data.search.position)} />
              </dl>
              {/* 실제 숫자일 때만 — 예시 검색어는 위 안내로 충분 (T-316) */}
              {!data.search.sample && data.search.queries.length > 0 && (
                <div className="mt-3">
                  <h3 className="mb-1 text-xs font-medium text-slate-500">많이 나온 검색어</h3>
                  <ul className="space-y-1 text-sm">
                    {data.search.queries.map((q) => (
                      <li key={q.query} className="flex justify-between gap-2">
                        <span className="truncate text-slate-800">{q.query}</span>
                        <span className="shrink-0 text-xs text-slate-500">
                          노출 {q.impressions.toLocaleString()} · 클릭 {q.clicks} · CTR {q.ctr}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!data.search.sample && data.search.last_synced_at && (
                <p className="mt-2 text-xs text-slate-400">
                  구글 서치 콘솔 · {dayjs(data.search.last_synced_at).format('M월 D일 HH:mm')} 받음
                  (구글 숫자는 2~3일 늦게 확정돼요)
                </p>
              )}
            </section>
          </div>

          <section
            aria-label="AI 개선 제안"
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">AI 개선 제안</h2>
              <Button
                type="button"
                size="sm"
                loading={suggest.isPending}
                disabled={!data.has_data}
                onClick={() =>
                  suggest.mutate(days, {
                    onSuccess: setSuggestions,
                    onError: (err) =>
                      toast.error(pickErrorMessage(err, 'AI 제안을 받지 못했어요.')),
                  })
                }
              >
                <Sparkles className="mr-1 h-4 w-4" aria-hidden />
                AI 개선 제안
              </Button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              성과 숫자만 AI 에 보내요. 제안은 참고용이라 직접 판단해 적용해 주세요.
            </p>
            {suggestions && (
              <ol className="mt-3 space-y-2 text-sm" aria-label="제안 목록">
                {suggestions.map((s, i) => (
                  <li key={i} className="rounded-md bg-slate-50 p-3">
                    <p className="font-medium text-slate-900">
                      {s.target && <span className="mr-1 text-blue-700">[{s.target}]</span>}
                      {s.action}
                    </p>
                    {s.reason && <p className="mt-0.5 text-xs text-slate-500">근거: {s.reason}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  )
}

const Kpi = ({
  label,
  value,
  sub,
  change,
}: {
  label: string
  value: string
  sub?: string
  change: number | null
}) => (
  <div className="rounded-lg border border-slate-200 bg-white p-4">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
    {sub && <p className="text-xs text-slate-500">{sub}</p>}
    <Change value={change} />
  </div>
)

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-slate-500">{label}</dt>
    <dd className="font-semibold tabular-nums">{value}</dd>
  </div>
)

const TopTable = ({ title, rows }: { title: string; rows: PerfTarget[] }) => (
  <section aria-label={title} className="rounded-lg border border-slate-200 bg-white p-4">
    <h2 className="mb-3 font-semibold text-slate-900">{title}</h2>
    {rows.length === 0 ? (
      <p className="text-sm text-slate-400">아직 없어요.</p>
    ) : (
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr>
            <th className="py-1">이름</th>
            <th className="text-right">조회</th>
            <th className="text-right">클릭률</th>
            <th className="text-right">전환</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-slate-100">
              <td className="max-w-[12rem] truncate py-1">{r.title}</td>
              <td className="text-right tabular-nums">{r.views.toLocaleString()}</td>
              <td className="text-right tabular-nums">{pct(r.ctr)}</td>
              <td className="text-right tabular-nums">{r.conversions.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </section>
)
