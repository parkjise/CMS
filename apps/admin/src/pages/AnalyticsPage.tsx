import { useState } from 'react'
import { MobileRatioDonut } from '@/components/analytics/MobileRatioDonut'
import { TopReferrers } from '@/components/analytics/TopReferrers'
import { VisitorTrendChart } from '@/components/analytics/VisitorTrendChart'
import { type RangeOption, useAnalytics } from '@/hooks/useAnalytics'
import { PageTitle } from '@/components/layout/PageTitle'

export function AnalyticsPage() {
  const [range, setRange] = useState<RangeOption>(7)
  const { data, isLoading } = useAnalytics(range)

  const maxDays = data?.max_days ?? 7

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle
        title="방문자 분석"
        description="방문자 추이와 유입 경로를 확인하세요. 데이터 보관 기간은 플랜에 따라 다릅니다."
      />

      <VisitorTrendChart
        data={data?.series}
        isLoading={isLoading}
        range={range}
        maxDays={maxDays}
        onRangeChange={setRange}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MobileRatioDonut data={data?.mobile_ratio} isLoading={isLoading} />
        <TopReferrers data={data?.top_referrers} isLoading={isLoading} />
      </div>
    </div>
  )
}
