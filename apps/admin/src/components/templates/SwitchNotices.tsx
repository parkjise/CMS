import type { SampleBlock, SwitchDesignReset, TemplateSwitchDetail } from '@/hooks/useTemplates'

interface SwitchNoticesProps {
  detail: TemplateSwitchDetail
}

interface PageCount {
  title: string
  count: number
}

/** 페이지별 블록 수 — '공지 2곳 · 제품 1곳' */
const perPage = (rows: { page_key: string; page_title: string }[]): PageCount[] => {
  const pages = new Map<string, PageCount>()
  for (const row of rows) {
    const page = pages.get(row.page_key) ?? { title: row.page_title, count: 0 }
    page.count += 1
    pages.set(row.page_key, page)
  }
  return [...pages.values()]
}

const pageLine = (rows: { page_key: string; page_title: string }[]) =>
  perPage(rows)
    .map((p) => `${p.title} ${p.count}곳`)
    .join(' · ')

/**
 * 바꾸기 전에 확인할 것 (T-374, QA P2-01) — 블록이 어디로 가는지와 따로,
 * 바꾸면 달라지는 디자인 · 남는 예시 · 메뉴를 적용과 같은 계산으로 보여 준다.
 * 적용 확인 창과 전환안 화면이 함께 쓴다.
 */
export const SwitchNotices = ({ detail }: SwitchNoticesProps) => {
  const resets: SwitchDesignReset[] = detail.design_reset ?? []
  const samples: SampleBlock[] = detail.samples_left ?? []
  const menu = detail.menu.filter((m) => m.result === 'changed' || m.result === 'dropped')
  const total = resets.length + samples.length + menu.length

  if (total === 0) {
    return (
      <section aria-label="바꾸기 전에 확인할 것" className="rounded-lg border border-slate-200 p-3 text-sm">
        <p className="font-medium text-slate-900">바꾸기 전에 확인할 것 0개</p>
        <p className="mt-1 text-slate-600">디자인 · 예시 · 메뉴가 그대로예요.</p>
      </section>
    )
  }

  return (
    <section
      aria-label="바꾸기 전에 확인할 것"
      className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-sm"
    >
      <p className="font-medium text-slate-900">바꾸기 전에 확인할 것 {total}개</p>

      {resets.length > 0 && (
        <div>
          <p className="font-medium text-slate-800">디자인이 바뀌는 블록 {resets.length}개</p>
          <p className="text-xs text-slate-500">{pageLine(resets)}</p>
          <ul className="mt-1 space-y-1">
            {resets.map((r) => (
              <li key={r.section_id} className="text-slate-700">
                {r.page_title} · {r.label}
                <span className="block text-xs text-slate-500">
                  정한 칸 {r.total}개 중 {r.lost}개 — {r.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {samples.length > 0 && (
        <div>
          <p className="font-medium text-slate-800">예시 내용이 남는 블록 {samples.length}개</p>
          <p className="text-xs text-slate-500">
            새 템플릿의 예시 문장 · 연락처 · 사진이 보여요 — {pageLine(samples)}
          </p>
        </div>
      )}

      {menu.length > 0 && (
        <div>
          <p className="font-medium text-slate-800">바뀌는 메뉴 {menu.length}개</p>
          <ul className="mt-1 space-y-1">
            {menu.map((m) => (
              <li key={`${m.result}-${m.type}-${m.target ?? m.label}`} className="text-slate-700">
                {m.label}
                <span className="block text-xs text-slate-500">{m.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-slate-500">
        바꾼 뒤에도 7일 안에는 [이전 템플릿으로 롤백]으로 지금 모습으로 돌아갈 수 있어요.
      </p>
    </section>
  )
}

export default SwitchNotices
