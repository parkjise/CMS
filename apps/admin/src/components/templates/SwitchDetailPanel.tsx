import { useState } from 'react'
import { Link, useInRouterContext } from 'react-router'
import { fieldLabel } from '@/lib/fieldLabels'
import { type SwitchPageFlag, type SwitchResult, useSwitchDetail } from '@/hooks/useTemplates'
import { SwitchNotices } from './SwitchNotices'

interface SwitchDetailPanelProps {
  templateId: string
  /** 내가 정한 디자인 유지를 골랐나 (T-373) — 디자인이 바뀌는 블록 안내가 따른다 (T-374) */
  keepStyle?: boolean
}

const RESULT_LABEL: Record<SwitchResult, string> = {
  kept: '그대로',
  new_block: '새 템플릿 블록',
  sample: '예시 교체',
  common_planned: '공통 블록',
  review: '확인 필요',
  excluded: '제외 후보',
}

const RESULT_TONE: Record<SwitchResult, string> = {
  kept: 'bg-slate-100 text-slate-700',
  new_block: 'bg-blue-50 text-blue-700',
  sample: 'bg-slate-100 text-slate-500',
  common_planned: 'bg-amber-50 text-amber-700',
  review: 'bg-rose-50 text-rose-700',
  excluded: 'bg-slate-100 text-slate-500',
}

// 페이지 결과는 블록과 다르게 부른다 — 공통 페이지는 같은 주소로 남는다 (T-359)
const PAGE_LABEL: Partial<Record<SwitchResult, string>> = { common_planned: '공통 페이지' }

// 하위 메뉴 들여쓰기 (메뉴는 3단계까지)
const DEPTH_PAD = ['', 'pl-3', 'pl-6']

const MENU_LABEL = { kept: '그대로', dropped: '빠짐', new: '새 메뉴', changed: '바뀜' } as const

const FLAG_LABEL: Record<SwitchPageFlag['kind'], string> = {
  hidden: '숨김',
  members: '회원 전용',
  password: '비밀번호',
  noindex: '검색 제외',
  redirect: '이전 주소 연결',
  draft: '미발행 변경',
}

export const SwitchBadge = ({ result, page = false }: { result: SwitchResult; page?: boolean }) => (
  <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${RESULT_TONE[result]}`}>
    {(page && PAGE_LABEL[result]) || RESULT_LABEL[result]}
  </span>
)

const BLOCKED_REASON = {
  values: '공통 블록으로 보여 줄 수 없는 내용이 있어요',
  function: '새 템플릿에 없는 기능이에요',
} as const

/**
 * 템플릿 적용 확인 창 — 바꾸면 생기는 일 펼쳐 보기 (T-354, 전환 기획서 3장)
 * 요약 숫자 줄 + [자세히 보기] 로 페이지 · 블록 · 메뉴 · 페이지 설정
 */
const Badge = SwitchBadge

export const SwitchDetailPanel = ({ templateId, keepStyle = false }: SwitchDetailPanelProps) => {
  const [open, setOpen] = useState(false)
  // 관리자 화면 안에서만 — 전환안 미리보기 화면으로 (T-361)
  const inRouter = useInRouterContext()
  const { data, isLoading, isError } = useSwitchDetail(templateId, open, keepStyle)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-medium text-blue-600 hover:underline"
      >
        바뀌는 내용 자세히 보기
      </button>
    )
  }
  if (isLoading) {
    return <p className="text-sm text-slate-500">바뀌는 내용을 계산하고 있어요…</p>
  }
  if (isError || !data) {
    return (
      <p className="text-sm text-slate-500">
        바뀌는 내용을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
      </p>
    )
  }

  const { summary } = data
  const blocks =
    summary.kept + summary.new_block + summary.sample + summary.common_planned + summary.review
  const blocked = data.blocked ?? []
  const excluded = data.excluded_pages ?? []
  // 주소가 겹치는 문제 — 막힌 블록을 뺀 나머지
  const conflicts = Math.max(0, summary.blocking - blocked.length)
  const changedPages = data.pages.filter(
    (p) =>
      p.result !== 'kept' || p.sections.some((s) => s.result !== 'kept' && s.result !== 'sample')
  )

  return (
    <section aria-label="바뀌는 내용" className="space-y-3 text-sm">
      {inRouter && (
        <Link
          to={`/admin/templates/${templateId}/transition`}
          className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100"
        >
          내 홈페이지로 미리보기
        </Link>
      )}
      <div className="rounded-lg border border-slate-200 p-3 text-slate-700">
        <p>
          메뉴 {summary.menu_kept}개 유지
          {(summary.menu_changed ?? 0) > 0 && ` · ${summary.menu_changed}개 바뀜`}
          {summary.menu_dropped > 0 && ` · ${summary.menu_dropped}개 빠짐`}
          {summary.menu_new > 0 && ` · 새 메뉴 ${summary.menu_new}개`}
          {' · '}페이지 {summary.pages_kept}개 유지
          {summary.pages_common > 0 && ` · 공통 페이지 ${summary.pages_common}개`}
          {(summary.pages_excluded ?? 0) > 0 && ` · 제외 후보 ${summary.pages_excluded}개`}
          {summary.pages_new > 0 && ` · 새 페이지 ${summary.pages_new}개`}
        </p>
        <p className="mt-1">
          블록 {blocks}개 중 그대로 {summary.kept} · 새 템플릿 블록 {summary.new_block} · 예시 교체{' '}
          {summary.sample} · 공통 블록 {summary.common_planned} · 확인 필요 {summary.review}
        </p>
      </div>

      <SwitchNotices detail={data} />

      {conflicts > 0 && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-700">
          직접 만든 페이지와 주소가 겹쳐 지금은 적용할 수 없어요. 페이지 관리에서 주소를 바꿔
          주세요.
        </p>
      )}

      {blocked.length > 0 && (
        <div role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-700">
          <p>
            새 템플릿에서 그대로 보여 줄 수 없는 블록이 있어 지금은 적용할 수 없어요. 내용을
            옮기거나 블록을 지운 뒤 다시 시도해 주세요.
          </p>
          <ul className="mt-2 space-y-1">
            {blocked.map((b) => (
              <li key={b.section_id}>
                <span className="font-medium">{b.label}</span>{' '}
                <span className="text-rose-600">/{b.page_key}</span>
                <span className="block text-xs">
                  {BLOCKED_REASON[b.reason]}
                  {b.fields.length > 0 && ` — ${b.fields.map((f) => fieldLabel(f)).join(', ')}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <details className="rounded-lg border border-slate-200 p-3" open={changedPages.length > 0}>
        <summary className="cursor-pointer font-medium text-slate-900">
          페이지 · 블록 ({data.pages.length})
        </summary>
        <ul className="mt-2 space-y-2">
          {data.pages.map((page) => (
            <li key={page.page_key}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {page.title} <span className="text-slate-400">/{page.page_key}</span>
                </span>
                <Badge result={page.result} page />
              </div>
              {page.result !== 'kept' && <p className="text-xs text-slate-500">{page.reason}</p>}
              <ul className="mt-1 space-y-1 border-l border-slate-100 pl-3">
                {page.sections
                  .filter((s) => s.result !== 'sample')
                  .map((section) => (
                    <li key={section.id} className="flex items-start justify-between gap-2">
                      <span>
                        <span className="text-slate-700">{section.label}</span>
                        <span className="block text-xs text-slate-500">{section.reason}</span>
                      </span>
                      <Badge result={section.result} />
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
        {data.new_pages.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            새 템플릿 예시로 시작하는 페이지: {data.new_pages.map((p) => p.title).join(', ')}
          </p>
        )}
        {excluded.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            예시 그대로라 빠지는 페이지(제외 후보): {excluded.map((p) => p.title).join(', ')}
          </p>
        )}
      </details>

      <details className="rounded-lg border border-slate-200 p-3">
        <summary className="cursor-pointer font-medium text-slate-900">
          메뉴 ({data.menu.length}){data.menu_carried && ' — 고친 메뉴를 옮겨요'}
        </summary>
        <ul className="mt-2 space-y-1">
          {data.menu.map((item) => (
            <li
              key={`${item.result}-${item.type}-${item.target ?? item.label}`}
              className="flex items-start justify-between gap-2"
            >
              <span className={DEPTH_PAD[Math.min(item.depth, DEPTH_PAD.length - 1)]}>
                <span className="text-slate-700">{item.label}</span>
                {item.reason && (item.result === 'dropped' || item.result === 'changed') && (
                  <span className="block text-xs text-slate-500">{item.reason}</span>
                )}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${
                  item.result === 'dropped' || item.result === 'changed'
                    ? 'bg-amber-50 text-amber-700'
                    : item.result === 'new'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {MENU_LABEL[item.result]}
              </span>
            </li>
          ))}
        </ul>
      </details>

      {data.flags.length > 0 && (
        <details className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer font-medium text-slate-900">
            페이지 설정 ({data.flags.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {data.flags.map((flag) => (
              <li
                key={`${flag.page_key}-${flag.kind}-${flag.note}`}
                className="flex items-start justify-between gap-2"
              >
                <span className="text-slate-700">
                  {flag.title} · {FLAG_LABEL[flag.kind]}
                  {flag.kind === 'redirect' && ` (${flag.note})`}
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                  {flag.kept ? '그대로 유지' : '페이지가 빠져요'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
