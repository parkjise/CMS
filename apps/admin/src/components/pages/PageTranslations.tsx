import { Link } from 'react-router'
import { toast } from '@cms/ui'
import type { Page } from '@/hooks/usePages'
import {
  DEFAULT_LOCALE,
  localeOf,
  useCreateTranslation,
  usePageTranslations,
  useSiteLocales,
} from '@/hooks/useSiteLocales'
import { pickErrorMessage } from '@/lib/errorMessages'
import { adminPagePath, pagePath } from '@/lib/pageKey'

/**
 * 다른 언어 (T-284, CM-08) — 같은 페이지의 언어 버전과 [+ English 버전 만들기].
 * 언어 버전 = 원문 섹션을 복사한 숨김 페이지 /{lang}/{원문 주소}, 번역은 그 페이지에서.
 */
export function PageTranslations({ page, canEdit }: { page: Page; canEdit: boolean }) {
  const locales = useSiteLocales().data
  const { data: versions = [] } = usePageTranslations(locales?.enabled ? page.id : undefined)
  const create = useCreateTranslation()
  if (!locales?.enabled) return null
  const on = locales.locales.filter((l) => l.is_on && !l.is_default)
  const original = versions.find((v) => v.is_original)
  const missing = on.filter((l) => !versions.some((v) => v.locale === l.code))
  const isOriginal = localeOf(page) === DEFAULT_LOCALE
  if (versions.length < 2 && (on.length === 0 || page.page_key === 'home')) return null

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
      <p className="text-sm font-medium text-slate-700">다른 언어</p>
      <ul className="space-y-1 text-sm" aria-label="언어 버전">
        {versions
          .filter((v) => v.id !== page.id)
          .map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-xs text-slate-500">{v.label}</span>
              <Link to={adminPagePath(v.page_key)} className="text-blue-700 hover:underline">
                {v.title}
              </Link>
              <span className="text-xs text-slate-400">
                {pagePath(v.page_key)}
                {v.is_original ? ' · 원문' : v.is_public ? '' : ' · 숨김'}
              </span>
            </li>
          ))}
      </ul>
      {isOriginal && canEdit && page.page_key !== 'home' && missing.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {missing.map((l) => (
            <button
              key={l.code}
              type="button"
              disabled={create.isPending}
              onClick={() =>
                create.mutate(
                  { pageId: page.id, locale: l.code },
                  {
                    onSuccess: (created) =>
                      toast.success(
                        `${l.label} 버전을 숨김으로 만들었어요: ${pagePath(created.page_key)}`
                      ),
                    onError: (err) =>
                      toast.error(pickErrorMessage(err, '언어 버전을 만들지 못했어요.')),
                  }
                )
              }
              className="rounded border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-600 hover:border-blue-400 hover:text-blue-700"
            >
              + {l.label} 버전 만들기
            </button>
          ))}
        </div>
      )}
      {!isOriginal && original && (
        <p className="text-xs text-slate-500">
          원문은{' '}
          <Link to={adminPagePath(original.page_key)} className="underline">
            {original.title}
          </Link>
          이에요. 섹션 내용을 이 언어로 고친 뒤 공개해 주세요.
        </p>
      )}
    </div>
  )
}
