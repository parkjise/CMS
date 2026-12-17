import { type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Input, Toggle, toast } from '@cms/ui'
import {
  type Page,
  type PageInput,
  useCreatePage,
  useDuplicatePage,
  usePageRecipes,
} from '@/hooks/usePages'
import { localeOf, useSiteLocales } from '@/hooks/useSiteLocales'
import { pickErrorMessage } from '@/lib/errorMessages'
import { canonicalError, pageKeyError, parentOptions } from '@/lib/pageKey'
import { useSaveBarSlot } from '@/components/layout/saveBarSlot'
import { usePageKeyProblem } from '@/hooks/usePageKeyProblem'
import { PageKeyField } from './PageKeyField'
import {
  type PageAdvancedValues,
  PageAdvancedFields,
  PageLanguageField,
  type PageSeoValues,
  PageSeoFields,
} from './PageFormParts'

interface AddPageFormProps {
  pages: Page[]
  /** 처음부터 복제로 열 때 — 목록의 [복제] */
  copyFrom?: Page | null
  onCancel: () => void
  onCreated: (page: Page) => void
}

type Start = 'blank' | 'recipe' | 'copy'

const EMPTY_SEO: PageSeoValues = { seo_title: '', seo_description: '', og_image_url: '' }
const EMPTY_ADVANCED: PageAdvancedValues = { canonical_url: '', noindex: false }
const ID = 'new-page'
const FORM_ID = 'new-page-form'

/** 서버 오류가 어느 칸 것인지 — field 가 page_key 면 주소 칸에 */
const fieldOf = (err: unknown): string | undefined =>
  (err as { response?: { data?: { error?: { field?: string } } } })?.response?.data?.error?.field

/** 한 화면 안의 묶음 — 기본 정보 · 검색 노출 · 고급 (T-339, 예전 탭 3개) */
function FormSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 md:p-6"
    >
      <div>
        <h2 id={`${id}-title`} className="text-base font-semibold text-slate-900">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/**
 * 페이지 추가 (PM-02) — 빈 페이지 · 추천 구성(T-247) · 기존 페이지 복제.
 * T-339 (2026-12-17 사용자 요청): 창 대신 전체 화면, 기본 · SEO · 고급 탭 없이 한 화면에.
 * T-340: 넓은 화면(lg)은 왼쪽 기본 정보 · 오른쪽 검색 노출 + 고급 두 칸, 좁으면 한 줄로 쌓는다.
 * SEO · 고급은 비워 두면 사이트 값 (복제는 원본 값). 오류가 나면 그 칸으로 옮겨 간다.
 */
export function AddPageForm({ pages, copyFrom, onCancel, onCreated }: AddPageFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const slot = useSaveBarSlot()
  // 오류가 난 첫 칸으로 — 그리고 나서 보이게
  const [focusTick, setFocusTick] = useState(0)
  useEffect(() => {
    if (!focusTick) return
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    field?.scrollIntoView?.({ block: 'center' })
    field?.focus()
  }, [focusTick])
  const create = useCreatePage()
  const duplicate = useDuplicatePage()
  // 처음 값 — 복제면 원본 이름 + 복사 (다른 페이지를 고르면 화면이 key 로 새로 그린다)
  const [title, setTitle] = useState(copyFrom ? `${copyFrom.title} 복사`.slice(0, 30) : '')
  const [key, setKey] = useState('')
  const [parent, setParent] = useState('')
  // 언어 (T-284) — 기본 언어가 아니면 그 언어 홈 아래
  const [language, setLanguage] = useState('ko')
  const siteLocales = useSiteLocales().data
  const languageOptions = siteLocales?.enabled
    ? siteLocales.locales.filter((l) => l.is_on).map((l) => ({ code: l.code, label: l.label }))
    : []
  const [start, setStart] = useState<Start>(copyFrom ? 'copy' : 'blank')
  const [sourceId, setSourceId] = useState(copyFrom?.id ?? pages[0]?.id ?? '')
  const [recipeKey, setRecipeKey] = useState('')
  const recipes = usePageRecipes(true).data ?? []
  const recipe = recipes.find((r) => r.key === recipeKey) ?? recipes[0]
  const [errors, setErrors] = useState<{ title?: string; key?: string; canonical?: string }>({})
  const [showInMenu, setShowInMenu] = useState(true)
  const [isPublic, setIsPublic] = useState(false)
  const [seo, setSeo] = useState<PageSeoValues>(EMPTY_SEO)
  const [advanced, setAdvanced] = useState<PageAdvancedValues>(EMPTY_ADVANCED)
  // 복제는 원본과 같은 상위 아래 형제로 (서버와 같다, T-267)
  const copySource = start === 'copy' ? pages.find((p) => p.id === sourceId) : undefined
  const parentKey = copySource
    ? (copySource.parent_key ?? '')
    : parent || (language !== 'ko' ? language : '')
  const keyProblem = usePageKeyProblem(key, undefined, parentKey)

  const pending = create.isPending || duplicate.isPending

  const submit = () => {
    const found = {
      title: title.trim() ? undefined : '페이지 이름을 입력해 주세요.',
      key: key ? (pageKeyError(key) ?? keyProblem) : '주소를 입력해 주세요.',
      canonical: canonicalError(advanced.canonical_url),
    }
    setErrors(found)
    if (found.title || found.key || found.canonical) {
      setFocusTick((n) => n + 1)
      return
    }
    // 빈 칸은 보내지 않는다 — 새 페이지는 사이트 값, 복제는 원본 값을 쓴다
    const settings: PageInput = {
      show_in_menu: showInMenu,
      is_public: isPublic,
      seo_title: seo.seo_title.trim() || undefined,
      seo_description: seo.seo_description.trim() || undefined,
      og_image_url: seo.og_image_url || undefined,
      canonical_url: advanced.canonical_url.trim() || undefined,
      noindex: advanced.noindex || undefined,
    }
    const done = {
      onSuccess: (page: Page) => {
        toast.success(`'${page.title}' 페이지를 만들었어요.`)
        onCreated(page)
      },
      onError: (err: unknown) => {
        const message = pickErrorMessage(err, '페이지를 만들지 못했어요.')
        const field = fieldOf(err)
        if (field === 'page_key') {
          setErrors({ key: message })
          setFocusTick((n) => n + 1)
        } else if (field === 'canonical_url') {
          setErrors({ canonical: message })
          setFocusTick((n) => n + 1)
        } else toast.error(message)
      },
    }
    if (start === 'copy') {
      duplicate.mutate({ ...settings, id: sourceId, title: title.trim(), page_key: key }, done)
    } else {
      create.mutate(
        // 기본은 숨김 — 내용을 채운 뒤 공개로 바꾼다 (기획서 PART C 4번 #5)
        {
          ...settings,
          title: title.trim(),
          page_key: key,
          parent_key: parent || undefined,
          recipe: start === 'recipe' ? recipe?.key : undefined,
          locale: language !== 'ko' ? language : undefined,
        },
        done
      )
    }
  }

  const actions = (
    <div
      data-testid="save-bar"
      className={`z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur md:px-8 md:py-3 ${
        slot ? 'shadow-[0_-2px_8px_rgba(15,23,42,0.04)]' : 'sticky bottom-0 -mx-6 md:-mx-8'
      }`}
    >
      <p className="mr-auto min-w-0 text-sm text-slate-500 max-md:basis-full max-md:text-xs">
        {start === 'copy'
          ? '섹션과 내용을 복사해 숨김 상태로 만들어요.'
          : '만들면 바로 그 페이지 편집 화면으로 가요.'}
      </p>
      <Button type="button" variant="secondary" onClick={onCancel} className="max-md:flex-1">
        취소
      </Button>
      <Button
        type="submit"
        form={FORM_ID}
        loading={pending}
        disabled={pending}
        className="max-md:flex-1"
      >
        만들기
      </Button>
    </div>
  )

  return (
    <>
      <form
        id={FORM_ID}
        ref={formRef}
        aria-label="새 페이지 추가"
        className="grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <FormSection id={`${ID}-basic`} title="기본 정보">
          <Input
            label="페이지 이름"
            required
            value={title}
            maxLength={30}
            onChange={(e) => setTitle(e.target.value)}
            error={errors.title}
            placeholder="예: 의료진 소개"
          />
          <PageKeyField
            id="new-page-key"
            value={key}
            parentKey={parentKey}
            onChange={(value) => {
              setKey(value)
              setErrors((e) => ({ ...e, key: undefined }))
            }}
            error={errors.key}
            helperText="영문 소문자 · 숫자 · 하이픈. 예: doctors"
          />

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium text-slate-700">시작 방식</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  ['blank', '빈 페이지'],
                  // 지금 템플릿에 추천 구성이 없으면 고를 수 없다
                  ...(recipes.length > 0 ? [['recipe', '추천 구성'] as const] : []),
                  ['copy', '기존 페이지 복제'],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50"
                >
                  <input
                    type="radio"
                    name="page-start"
                    value={value}
                    checked={start === value}
                    onChange={() => setStart(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {start === 'copy' ? (
            <div className="space-y-1.5">
              <label htmlFor="page-copy-source" className="text-sm font-medium text-slate-700">
                복제할 페이지
              </label>
              <select
                id="page-copy-source"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500">
                섹션과 내용을 복사해 숨김 상태로 만들어요. 갤러리 사진은 복사하지 않아요.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {start === 'recipe' && recipe && (
                <div className="mb-3 space-y-1.5">
                  <label htmlFor="page-recipe" className="text-sm font-medium text-slate-700">
                    구성 고르기
                  </label>
                  <select
                    id="page-recipe"
                    value={recipe.key}
                    onChange={(e) => setRecipeKey(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {recipes.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500" data-testid="recipe-sections">
                    섹션 {recipe.sections.length}개: {recipe.sections.join(' · ')} — 예시 문구로
                    채워져요.
                  </p>
                </div>
              )}
              <label htmlFor="page-parent" className="text-sm font-medium text-slate-700">
                상위 페이지
              </label>
              <select
                id="page-parent"
                value={parent}
                onChange={(e) => setParent(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">
                  {language === 'ko' ? '없음 (맨 위)' : '없음 (언어 홈 아래)'}
                </option>
                {parentOptions(
                  pages.filter((p) => localeOf(p) === language && p.page_key !== language)
                ).map((p) => (
                  <option key={p.id} value={p.page_key}>
                    {`${'\u00a0\u00a0'.repeat(p.depth)}${p.depth ? '└ ' : ''}${p.title}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Toggle
              label="메뉴에 표시"
              description="끄면 메뉴 기본 목록에서 빠져요."
              checked={showInMenu}
              onChange={(e) => setShowInMenu(e.target.checked)}
            />
            <Toggle
              label="바로 공개"
              description="끄면 숨김으로 만들어져요. 섹션을 채운 뒤 설정에서 공개로 바꿔 주세요."
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
          </div>
          <PageLanguageField
            id={`${ID}-language`}
            value={language}
            options={start === 'copy' ? undefined : languageOptions}
            onChange={(code) => {
              setLanguage(code)
              setParent('')
            }}
          />
        </FormSection>

        {/* 오른쪽 — 검색 노출 · 고급 (T-340, 넓은 화면에서 두 칸) */}
        <div className="space-y-6">
          <FormSection
            id={`${ID}-seo`}
            title="검색 노출 (SEO)"
            description={
              start === 'copy'
                ? '비워 두면 복제할 페이지의 값을 그대로 써요.'
                : '비워 두면 사이트 관리 > SEO 설정 값을 써요.'
            }
          >
            <PageSeoFields
              values={seo}
              onChange={(k, v) => setSeo((prev) => ({ ...prev, [k]: v }))}
            />
          </FormSection>

          <FormSection id={`${ID}-advanced`} title="고급" description="대부분 비워 두면 돼요.">
            <PageAdvancedFields
              idPrefix={ID}
              values={advanced}
              onChange={(k, v) => {
                setAdvanced((prev) => ({ ...prev, [k]: v }))
                if (k === 'canonical_url') setErrors((e) => ({ ...e, canonical: undefined }))
              }}
              error={errors.canonical}
            />
          </FormSection>
        </div>
        {/* 아래 고정 자리가 없으면(단독 화면 · 테스트) 양식 끝에 */}
        {!slot && <div className="lg:col-span-2">{actions}</div>}
      </form>
      {slot && createPortal(actions, slot)}
    </>
  )
}
