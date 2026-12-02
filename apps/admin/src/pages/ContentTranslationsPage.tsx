import { Link, useSearchParams } from 'react-router'
import { Languages } from 'lucide-react'
import { type TranslationRow, useTranslationRows } from '@/hooks/useContentTranslations'
import { useContentTypes } from '@/hooks/useContentTypes'
import { useSiteLocales } from '@/hooks/useSiteLocales'

const STATE: Record<string, [string, string]> = {
  none: ['번역 없음', 'bg-slate-100 text-slate-500'],
  DRAFT: ['초안', 'bg-amber-50 text-amber-700'],
  PUBLISHED: ['공개', 'bg-emerald-50 text-emerald-700'],
  stale: ['번역 갱신 필요', 'bg-rose-50 text-rose-700'],
}

export const translationPath = (itemId: string, locale: string) =>
  `/admin/contents/translations/${itemId}/${locale}`

/**
 * 다국어 콘텐츠 (T-285, 원본 CM-08 ②) — 유형 · 언어를 고르면 원문마다 번역 상태
 * (없음 · 초안 · 공개 · 원문이 바뀌어 갱신 필요). 누르면 좌우 비교 편집.
 */
export function ContentTranslationsPage() {
  const locales = useSiteLocales().data
  const types = useContentTypes().data?.types ?? []
  const [params, setParams] = useSearchParams()
  const on = (locales?.locales ?? []).filter((l) => l.is_on && !l.is_default)
  const typeId = params.get('type') ?? types[0]?.id ?? ''
  const locale = params.get('locale') ?? on[0]?.code ?? ''
  const rows = useTranslationRows(typeId || undefined, locale || undefined)

  const set = (key: string, value: string) =>
    setParams((p) => {
      p.set(key, value)
      return p
    })

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Languages className="h-6 w-6 text-slate-400" aria-hidden />
          다국어 콘텐츠
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          원문(한국어) 콘텐츠를 언어마다 옮겨요. 언어 페이지는 공개한 번역을, 없으면 원문을 보여
          줘요.
        </p>
      </div>

      {locales && (!locales.enabled || on.length === 0) ? (
        <p
          className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600"
          role="note"
        >
          {locales.enabled
            ? '켠 언어가 없어요. 페이지 관리 > 사이트 언어에서 먼저 켜 주세요.'
            : '다국어 페이지 기능이 꺼져 있어요. 운영사에 사용을 요청해 주세요.'}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="콘텐츠 유형"
              value={typeId}
              onChange={(e) => set('type', e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <div role="tablist" aria-label="언어" className="flex gap-1">
              {on.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  role="tab"
                  aria-selected={locale === l.code}
                  onClick={() => set('locale', l.code)}
                  className={`rounded-full px-3 py-1 text-sm ${
                    locale === l.code
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {rows.isLoading ? (
            <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
          ) : rows.isError ? (
            <p className="text-sm text-rose-600">번역 목록을 불러오지 못했어요.</p>
          ) : (rows.data ?? []).length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
              이 유형에 원문 콘텐츠가 없어요.
            </p>
          ) : (
            <>
              <Summary rows={rows.data ?? []} />
              <ul className="space-y-2" aria-label="번역 목록">
                {(rows.data ?? []).map((row) => (
                  <Row key={row.item_id} row={row} locale={locale} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  )
}

const stateOf = (row: TranslationRow) =>
  !row.translation ? 'none' : row.needs_update ? 'stale' : row.translation.status

function Summary({ rows }: { rows: TranslationRow[] }) {
  const count = (state: string) => rows.filter((r) => stateOf(r) === state).length
  return (
    <p className="text-sm text-slate-600" role="status">
      원문 {rows.length}개 · 공개 {count('PUBLISHED')} · 초안 {count('DRAFT')} · 갱신 필요{' '}
      {count('stale')} · 번역 없음 {count('none')}
    </p>
  )
}

function Row({ row, locale }: { row: TranslationRow; locale: string }) {
  const [label, tone] = STATE[stateOf(row)]
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-900">{row.title}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {row.translation ? row.translation.title : '아직 옮기지 않았어요'}
          {row.needs_update && row.changed.length > 0 && ` · 바뀐 곳: ${row.changed.join(', ')}`}
        </p>
      </div>
      <span className={`rounded px-1.5 py-0.5 text-xs ${tone}`}>{label}</span>
      <Link
        to={translationPath(row.item_id, locale)}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
      >
        {row.translation ? (row.needs_update ? '갱신하기' : '고치기') : '번역하기'}
      </Link>
    </li>
  )
}
