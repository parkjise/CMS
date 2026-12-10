import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Input, Toggle, toast } from '@cms/ui'
import { LeaveGuard } from '@/components/site/LeaveGuard'
import { SaveBar } from '@/components/site/SaveBar'
import { SITE_CARD } from '@/components/site/SitePage'
import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { useCanEdit } from '@/hooks/useCanEdit'
import { AiFillAssist } from '@/components/ai/AiFillAssist'
import {
  HOME_PAGE,
  type Page,
  type PageAccessLevel,
  type PageInput,
  useUpdatePage,
} from '@/hooks/usePages'
import { AI_SITE_ASSIST } from '@/lib/aiAssist'
import { accessPasswordError } from '@/lib/pageAccess'
import { pickErrorMessage } from '@/lib/errorMessages'
import {
  canonicalError,
  type PageFormTab,
  pageKeyError,
  tabPanelId,
  parentOptions,
  slugOf,
} from '@/lib/pageKey'
import { usePageKeyProblem } from '@/hooks/usePageKeyProblem'
import { PageAccessField } from './PageAccessField'
import { PageKeyField } from './PageKeyField'
import { PageAdvancedFields, PageFormTabs, PageLanguageField, PageSeoFields } from './PageFormParts'
import { PageTranslations } from './PageTranslations'

interface FormValues {
  title: string
  page_key: string
  parent_key: string
  show_in_menu: boolean
  is_public: boolean
  seo_title: string
  seo_description: string
  og_image_url: string
  noindex: boolean
  canonical_url: string
  access_level: PageAccessLevel
  /** 새 비밀번호 — 저장된 비밀번호는 내려오지 않는다 */
  access_password: string
}

const valuesOf = (page: Page): FormValues => ({
  title: page.title,
  // 주소 칸은 마지막 단계(slug) — 전체 경로는 상위 + slug (T-267)
  page_key: slugOf(page.page_key),
  parent_key: page.parent_key ?? '',
  show_in_menu: page.show_in_menu,
  is_public: page.is_public,
  seo_title: page.seo_title ?? '',
  seo_description: page.seo_description ?? '',
  og_image_url: page.og_image_url ?? '',
  noindex: page.noindex,
  canonical_url: page.canonical_url ?? '',
  access_level: page.access_level ?? 'PUBLIC',
  access_password: '',
})

/** 바뀐 칸만 보낸다 — 템플릿 기본 페이지는 주소 · 상위 · 메뉴 표시가 없다 */
const changedInput = (page: Page, values: FormValues): PageInput => {
  const before = valuesOf(page)
  const input: PageInput = {}
  for (const key of Object.keys(values) as (keyof FormValues)[]) {
    if (values[key] !== before[key]) Object.assign(input, { [key]: values[key] })
  }
  if (input.title !== undefined) input.title = input.title.trim()
  if (input.canonical_url !== undefined) input.canonical_url = input.canonical_url.trim()
  // 비우면 지우기 — 사이트 SEO 공유 이미지로 돌아간다
  if (input.og_image_url !== undefined) input.og_image_url = input.og_image_url || null
  // 비밀번호는 비밀번호 페이지일 때만, 레벨과 함께 보낸다 (T-305)
  if (values.access_level !== 'PASSWORD') delete input.access_password
  else if (input.access_password) input.access_level = 'PASSWORD'
  return input
}

interface PageSettingsFormProps {
  page: Page
  pages: Page[]
  /** 방문자 회원 기능 — 꺼져 있으면 접근 권한 '회원만'을 못 고른다 */
  memberEnabled?: boolean
}

/** 페이지 설정 (T-238, 기획서 PM-02) — 기본 · SEO · 고급 탭(T-268), 아래 저장 막대 · 나가기 확인 */
export function PageSettingsForm({ page, pages, memberEnabled = false }: PageSettingsFormProps) {
  const update = useUpdatePage()
  const canEdit = useCanEdit()
  // 저장한 값 기준 — 저장 직후 목록을 다시 읽기 전에도 '바뀐 것 없음'이 되게
  const [base, setBase] = useState(page)
  const [values, setValues] = useState<FormValues>(() => valuesOf(page))
  const [keyError, setKeyError] = useState<string>()
  const [canonicalServerError, setCanonicalServerError] = useState<string>()
  const [accessServerError, setAccessServerError] = useState<string>()
  const [tab, setTab] = useState<PageFormTab>('basic')
  useEffect(() => {
    setBase(page)
    setValues(valuesOf(page))
    setKeyError(undefined)
    setCanonicalServerError(undefined)
    setAccessServerError(undefined)
  }, [page])

  const isCustom = page.origin === 'CUSTOM'
  const isHome = page.page_key === HOME_PAGE
  const input = useMemo(() => changedInput(base, values), [base, values])
  const dirty = Object.keys(input).length > 0
  const keyChanged =
    values.page_key !== slugOf(page.page_key) || values.parent_key !== (page.parent_key ?? '')
  const keyProblem = usePageKeyProblem(
    values.page_key,
    keyChanged ? undefined : values.page_key,
    values.parent_key,
    page.id
  )
  const childCount = pages.filter((p) => p.page_key.startsWith(`${page.page_key}/`)).length
  const titleError = values.title.trim() ? undefined : '페이지 이름을 입력해 주세요.'
  const keyBlocked = keyChanged
    ? (pageKeyError(values.page_key) ?? keyProblem ?? keyError)
    : undefined
  const canonicalProblem = canonicalError(values.canonical_url) ?? canonicalServerError
  const accessProblem =
    accessPasswordError(
      values.access_level,
      values.access_password,
      Boolean(base.has_access_password)
    ) ?? accessServerError
  const blocked = titleError ?? keyBlocked ?? accessProblem ?? canonicalProblem

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }))

  const save = async (): Promise<boolean> => {
    if (!dirty || blocked) return false
    try {
      const saved = await update.mutateAsync({ id: page.id, ...input })
      setBase(saved)
      setValues(valuesOf(saved))
      // 주소가 바뀌면 페이지 편집 화면이 새 주소로 옮긴다
      toast.success(
        saved.page_key !== page.page_key
          ? '저장했어요. 이전 주소로 들어오면 새 주소로 이동하도록 기록했어요.'
          : '페이지 설정을 저장했어요.'
      )
      return true
    } catch (err) {
      const message = pickErrorMessage(err, '저장하지 못했어요.')
      const field = (err as { response?: { data?: { error?: { field?: string } } } })?.response
        ?.data?.error?.field
      if (field === 'page_key') {
        setKeyError(message)
        setTab('basic')
      } else if (field === 'access_level' || field === 'access_password') {
        setAccessServerError(message)
        setTab('basic')
      } else if (field === 'canonical_url') {
        setCanonicalServerError(message)
        setTab('advanced')
      } else toast.error(message)
      return false
    }
  }

  return (
    <ReadOnlyFieldset className="min-w-0 space-y-6">
      <PageFormTabs
        idPrefix="page-settings"
        value={tab}
        onChange={setTab}
        errors={{
          basic: Boolean(titleError ?? keyBlocked ?? accessProblem),
          advanced: Boolean(canonicalProblem),
        }}
      />
      <section
        className={SITE_CARD}
        id={tabPanelId('page-settings', 'basic')}
        role="tabpanel"
        aria-labelledby="page-settings-tab-basic"
        hidden={tab !== 'basic'}
      >
        <Input
          label="페이지 이름"
          required
          value={values.title}
          maxLength={30}
          onChange={(e) => set('title', e.target.value)}
          helperText="관리자 화면 · 메뉴 후보에 보이는 이름이에요."
        />
        {isCustom ? (
          <PageKeyField
            id="page-key"
            value={values.page_key}
            current={keyChanged ? undefined : values.page_key}
            parentKey={values.parent_key}
            exclude={page.id}
            onChange={(value) => {
              set('page_key', value)
              setKeyError(undefined)
            }}
            error={keyError}
            helperText="바꾸면 이전 주소로 들어온 방문자를 새 주소로 보내요."
          />
        ) : (
          <p className="text-sm text-slate-500">
            템플릿 기본 페이지라 주소({isHome ? '/' : `/${page.page_key}`})와 상위 페이지는 바꿀 수
            없어요.
          </p>
        )}
        {isCustom && (
          <div className="space-y-1.5">
            <label htmlFor="page-parent-edit" className="text-sm font-medium text-slate-700">
              상위 페이지
            </label>
            <select
              id="page-parent-edit"
              value={values.parent_key}
              onChange={(e) => set('parent_key', e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
            >
              <option value="">없음 (맨 위)</option>
              {parentOptions(pages, page).map((p) => (
                <option key={p.id} value={p.page_key}>
                  {`${'\u00a0\u00a0'.repeat(p.depth)}${p.depth ? '└ ' : ''}${p.title}`}
                </option>
              ))}
            </select>
            {childCount > 0 && keyChanged && (
              <p className="text-xs text-slate-500" role="note">
                하위 페이지 {childCount}개의 주소도 함께 바뀌고, 이전 주소로 들어오면 새 주소로
                보내요.
              </p>
            )}
          </div>
        )}
        {!isHome && (
          <div>
            <Toggle
              label="홈페이지에 공개"
              description="끄면 숨김 — 주소로 들어와도 보이지 않고 메뉴에서도 빠져요."
              checked={values.is_public}
              onChange={(e) => set('is_public', e.target.checked)}
            />
          </div>
        )}
        <PageAccessField
          level={values.access_level}
          saved={base.access_level ?? 'PUBLIC'}
          password={values.access_password}
          hasPassword={Boolean(base.has_access_password)}
          lockProblem={page.access_lock_problem}
          memberEnabled={memberEnabled}
          error={accessProblem}
          onLevelChange={(level) => {
            set('access_level', level)
            setAccessServerError(undefined)
          }}
          onPasswordChange={(value) => {
            set('access_password', value)
            setAccessServerError(undefined)
          }}
        />
        {isCustom && (
          <div>
            <Toggle
              label="메뉴에 표시"
              description="끄면 메뉴 기본 목록에서 빠져요. 메뉴 관리에서 직접 넣을 수는 있어요."
              checked={values.show_in_menu}
              onChange={(e) => set('show_in_menu', e.target.checked)}
            />
          </div>
        )}
        <PageLanguageField id="page-language" value={page.locale ?? 'ko'} />
        <PageTranslations page={page} canEdit={canEdit} />
      </section>

      <section
        className={SITE_CARD}
        id={tabPanelId('page-settings', 'seo')}
        role="tabpanel"
        aria-labelledby="page-settings-tab-seo"
        hidden={tab !== 'seo'}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">검색 노출 (SEO)</h2>
            {!isHome && (
              <AiFillAssist
                kind="page_seo"
                flag={AI_SITE_ASSIST}
                buttonLabel="페이지 내용으로 채우기"
                title="페이지 검색 문구 추천"
                input={{ page_id: page.id }}
                note="이 페이지 이름 · 섹션 제목과 사이트 기본정보로 만들어요. 저장한 섹션 기준이에요."
                fields={[
                  { key: 'seo_title', label: '검색 제목', current: values.seo_title },
                  {
                    key: 'seo_description',
                    label: '검색 설명',
                    current: values.seo_description,
                  },
                ]}
                onApply={(picked) => setValues((v) => ({ ...v, ...picked }))}
              />
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isHome ? (
              <>
                홈은{' '}
                <Link to="/admin/site/seo" className="font-medium text-blue-600 hover:underline">
                  사이트 관리 &gt; SEO 설정
                </Link>
                의 제목 · 설명 · 공유 이미지를 써요.
              </>
            ) : (
              '비워 두면 사이트 관리 > SEO 설정 값을 써요.'
            )}
          </p>
        </div>
        {!isHome && (
          <PageSeoFields
            values={values}
            onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))}
          />
        )}
      </section>

      <section
        className={SITE_CARD}
        id={tabPanelId('page-settings', 'advanced')}
        role="tabpanel"
        aria-labelledby="page-settings-tab-advanced"
        hidden={tab !== 'advanced'}
      >
        <h2 className="font-semibold text-slate-900">고급</h2>
        {isHome ? (
          <p className="text-sm text-slate-500">
            홈의 대표 주소 · 검색 노출은{' '}
            <Link to="/admin/site/seo" className="font-medium text-blue-600 hover:underline">
              사이트 관리 &gt; SEO 설정
            </Link>
            에서 정해요.
          </p>
        ) : (
          <PageAdvancedFields
            idPrefix="page-settings"
            values={values}
            onChange={(key, value) => {
              setValues((v) => ({ ...v, [key]: value }))
              if (key === 'canonical_url') setCanonicalServerError(undefined)
            }}
            error={values.canonical_url ? canonicalProblem : undefined}
          />
        )}
      </section>

      <SaveBar
        dirty={dirty}
        saving={update.isPending}
        error={blocked}
        onReset={() => {
          setValues(valuesOf(base))
          setKeyError(undefined)
          setCanonicalServerError(undefined)
          setAccessServerError(undefined)
        }}
        onSave={() => void save()}
      />
      <LeaveGuard dirty={dirty} onSave={save} saveBlockedReason={blocked} />
    </ReadOnlyFieldset>
  )
}
