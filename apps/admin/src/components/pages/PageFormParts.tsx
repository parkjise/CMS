import { Input, Textarea, Toggle } from '@cms/ui'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { type PageFormTab, tabPanelId } from '@/lib/pageKey'

/** 페이지 추가 · 설정의 탭 (T-268, 원본 PM-02) */

const TABS: [PageFormTab, string][] = [
  ['basic', '기본'],
  ['seo', 'SEO'],
  ['advanced', '고급'],
]

interface PageFormTabsProps {
  value: PageFormTab
  onChange: (tab: PageFormTab) => void
  /** 탭 패널 id 앞부분 — 한 화면에 두 벌이 있어도 겹치지 않게 */
  idPrefix: string
  /** 오류가 있는 탭 — 빨간 점 */
  errors?: Partial<Record<PageFormTab, boolean>>
}

export function PageFormTabs({ value, onChange, idPrefix, errors }: PageFormTabsProps) {
  return (
    <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label="페이지 설정">
      {TABS.map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${tab}`}
          aria-selected={value === tab}
          aria-controls={tabPanelId(idPrefix, tab)}
          onClick={() => onChange(tab)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition ${
            value === tab
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {label}
          {errors?.[tab] && (
            <span className="ml-1 inline-block size-1.5 rounded-full bg-red-500 align-middle">
              <span className="sr-only">(확인 필요)</span>
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/**
 * 언어 (원본 PM-02 · T-284) — 기본 언어(한국어)는 지금 주소, 다른 언어는 /{lang}/… 언어 홈 아래.
 * options 가 있으면(페이지 추가) 고를 수 있고, 없으면 그 페이지의 언어를 보여 주기만 한다.
 */
export function PageLanguageField({
  id,
  value = 'ko',
  options,
  onChange,
}: {
  id: string
  value?: string
  options?: { code: string; label: string }[]
  onChange?: (code: string) => void
}) {
  const choices = options && options.length > 1 ? options : null
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        언어
      </label>
      <select
        id={id}
        value={value}
        disabled={!choices || !onChange}
        onChange={(e) => onChange?.(e.target.value)}
        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50 disabled:text-slate-500"
      >
        {(choices ?? [{ code: value, label: LANGUAGE_NAMES[value] ?? value }]).map((o) => (
          <option key={o.code} value={o.code}>
            {o.label}
          </option>
        ))}
      </select>
      <p className="text-xs text-slate-500">
        {choices
          ? '한국어가 아니면 그 언어 홈 아래(/en/…)에 만들어요.'
          : value === 'ko'
            ? "다른 언어 버전은 페이지 목록 · 아래 '다른 언어'에서 만들어요."
            : '언어는 만든 뒤 바꿀 수 없어요.'}
      </p>
    </div>
  )
}

const LANGUAGE_NAMES: Record<string, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
}

export interface PageSeoValues {
  seo_title: string
  seo_description: string
  og_image_url: string
}

interface PageSeoFieldsProps {
  values: PageSeoValues
  onChange: <K extends keyof PageSeoValues>(key: K, value: PageSeoValues[K]) => void
}

/** SEO 탭 — 비워 두면 사이트 SEO 설정 값 */
export function PageSeoFields({ values, onChange }: PageSeoFieldsProps) {
  return (
    <>
      <Input
        label="검색 제목"
        value={values.seo_title}
        maxLength={60}
        onChange={(e) => onChange('seo_title', e.target.value)}
        helperText={`${values.seo_title.length} / 60`}
      />
      <Textarea
        label="검색 설명"
        value={values.seo_description}
        maxLength={160}
        rows={3}
        onChange={(e) => onChange('seo_description', e.target.value)}
        helperText={`${values.seo_description.length} / 160`}
      />
      <ImageUploadField
        label="공유 이미지"
        value={values.og_image_url}
        onChange={(url) => onChange('og_image_url', url)}
        context="seo"
        hint="카카오톡 · 페이스북에 이 페이지 링크를 공유할 때 보이는 그림이에요. 1200×630 권장, 비워 두면 사이트 공유 이미지를 써요."
      />
    </>
  )
}

export interface PageAdvancedValues {
  canonical_url: string
  noindex: boolean
}

interface PageAdvancedFieldsProps {
  idPrefix: string
  values: PageAdvancedValues
  onChange: <K extends keyof PageAdvancedValues>(key: K, value: PageAdvancedValues[K]) => void
  error?: string
}

/** 고급 탭 — 대표 주소(canonical) · 검색 결과 제외 */
export function PageAdvancedFields({ idPrefix, values, onChange, error }: PageAdvancedFieldsProps) {
  return (
    <>
      <Input
        id={`${idPrefix}-canonical`}
        label="대표 주소 (canonical)"
        type="url"
        inputMode="url"
        value={values.canonical_url}
        maxLength={500}
        placeholder="https://www.example.com/about"
        onChange={(e) => onChange('canonical_url', e.target.value)}
        error={error}
        helperText="같은 내용이 여러 주소에 있을 때 검색엔진에 알릴 원래 주소예요. 비워 두면 이 페이지 주소를 써요."
      />
      <div>
        <Toggle
          label="검색 결과에서 제외"
          description="검색엔진이 이 페이지를 싣지 않도록 알려요."
          checked={values.noindex}
          onChange={(e) => onChange('noindex', e.target.checked)}
        />
      </div>
    </>
  )
}
