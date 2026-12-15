import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { SubscriptionTab } from '@/components/billing/tabs/SubscriptionTab'
import { PaymentMethodTab } from '@/components/billing/tabs/PaymentMethodTab'
import { PaymentHistoryTab } from '@/components/billing/tabs/PaymentHistoryTab'
import { DomainTab } from '@/components/billing/tabs/DomainTab'
import { PageTitle } from '@/components/layout/PageTitle'

type TabKey = 'subscription' | 'method' | 'history' | 'domain'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'subscription', label: '구독 현황' },
  { key: 'method', label: '결제 수단' },
  { key: 'history', label: '결제 내역' },
  { key: 'domain', label: '도메인' },
]

export function BillingPage() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState<TabKey>(params.get('tab') === 'method' ? 'method' : 'subscription')

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle
        title="요금제 · 결제"
        description="구독·결제 수단·결제 내역·도메인을 관리합니다."
      />

      <div className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_0_var(--color-slate-200)]">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`shrink-0 border-b-2 px-4 py-2 text-sm font-medium whitespace-nowrap transition ${
              tab === t.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ReadOnlyFieldset>
        {tab === 'subscription' && <SubscriptionTab />}
        {tab === 'method' && <PaymentMethodTab />}
        {tab === 'domain' && <DomainTab />}
      </ReadOnlyFieldset>
      {tab === 'history' && <PaymentHistoryTab />}
    </div>
  )
}
