import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, Input, Textarea, Toggle, toast } from '@cms/ui'
import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { UnsavedFormDialog } from '@/components/layout/UnsavedFormDialog'
import { DeletePageDialog } from '@/components/pages/DeletePageDialog'
import { PageAccessField } from '@/components/pages/PageAccessField'
import { PageKeyField } from '@/components/pages/PageKeyField'
import { useCanEdit } from '@/hooks/useCanEdit'
import { usePageKeyProblem } from '@/hooks/usePageKeyProblem'
import {
  HOME_PAGE,
  type Page,
  type PageAccessLevel,
  type PageInput,
  usePages,
  useUpdatePage,
} from '@/hooks/usePages'
import { useStudioMenu } from '@/hooks/useStudioMenu'
import { pickErrorMessage } from '@/lib/errorMessages'
import { addPageNode, nodeForPage, updateNode } from '@/lib/menuTree'
import { accessPasswordError } from '@/lib/pageAccess'
import {
  adminPagePath,
  composeKey,
  designPagePath,
  pageKeyError,
  pagePath,
  slugOf,
} from '@/lib/pageKey'
import { useDesignStore } from '@/stores/designStore'

interface Values {
  title: string
  slug: string
  access_level: PageAccessLevel
  access_password: string
  seo_title: string
  seo_description: string
}

const valuesOf = (page: Page): Values => ({
  title: page.title,
  slug: slugOf(page.page_key),
  access_level: page.access_level ?? 'PUBLIC',
  access_password: '',
  seo_title: page.seo_title ?? '',
  seo_description: page.seo_description ?? '',
})

/** 바뀐 칸만 보낸다 — 주소는 상위 + 마지막 단계 (T-267), 비밀번호는 비밀번호 페이지일 때만 (T-305) */
const changedInput = (page: Page, values: Values): PageInput => {
  const before = valuesOf(page)
  const input: PageInput = {}
  if (values.title.trim() !== before.title) input.title = values.title.trim()
  if (values.slug !== before.slug) input.page_key = values.slug
  if (values.access_level !== before.access_level) input.access_level = values.access_level
  if (values.access_level === 'PASSWORD' && values.access_password) {
    input.access_level = 'PASSWORD'
    input.access_password = values.access_password
  }
  if (values.seo_title.trim() !== before.seo_title) input.seo_title = values.seo_title.trim()
  if (values.seo_description.trim() !== before.seo_description)
    input.seo_description = values.seo_description.trim()
  return input
}

const LABEL = 'w-[4.5rem] shrink-0 pt-2 text-xs text-slate-500'
const SECTION = 'space-y-2.5 border-b border-[#e6e6e6] py-4 first:pt-0'

/**
 * 스튜디오 오른쪽 [페이지] 탭 (T-377, 목업 pagePanel · 기획 3장) — 이 자리에서 바로 고친다.
 * 이름 · 주소 · 공개 범위 · 검색 제목 · 설명은 [저장]으로, 메뉴 보이기는 누르면 바로(왼쪽 페이지 패널과 같은 메뉴).
 * 저장하지 않은 채 블록을 고르거나 다른 페이지로 가면 먼저 묻는다. 공유 이미지 · 검색 제외 · 대표 주소는 페이지 설정 화면.
 */
/**
 * 페이지 설정 (T-405c — 오른쪽 [페이지] 탭에서 왼쪽 [페이지] ⚙ 창으로 옮김).
 * current: 스튜디오가 지금 연 페이지인지 — 아니면 주소를 바꾸거나 지워도 스튜디오는 그대로다.
 */
export function PageSettingsPanel({
  page,
  count,
  current = true,
}: {
  page: Page
  count?: number
  current?: boolean
}) {
  const navigate = useNavigate()
  const canEdit = useCanEdit()
  const pages = usePages()
  const update = useUpdatePage()
  const { menu, commit, saving: menuSaving } = useStudioMenu()
  const [base, setBase] = useState(page)
  const [values, setValues] = useState(() => valuesOf(page))
  const [serverError, setServerError] = useState<{ field?: string; message: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const setFormDirty = useDesignStore((s) => s.setSettingsDirty)
  const pendingMove = useDesignStore((s) => s.pendingMove)
  const confirmMove = useDesignStore((s) => s.confirmMove)
  const cancelMove = useDesignStore((s) => s.cancelMove)
  const storeDirty = useDesignStore((s) => s.settingsDirty)
  const setPageSettingsFor = useDesignStore((s) => s.setPageSettingsFor)

  useEffect(() => {
    setBase(page)
    setValues(valuesOf(page))
    setServerError(null)
  }, [page])

  const isHome = page.page_key === HOME_PAGE
  // 페이지 설정 저장은 페이지 직접 추가(CUSTOM_PAGES)가 켜진 사업체만 — 페이지 설정 탭과 같다
  const settable = Boolean(pages.data?.enabled)
  const isCustom = page.origin === 'CUSTOM'
  const input = useMemo(() => changedInput(base, values), [base, values])
  const dirty = Object.keys(input).length > 0
  useEffect(() => setFormDirty(dirty), [dirty, setFormDirty])
  // 탭을 떠나면(이동 확정) 고친 표시도 지운다
  useEffect(() => () => setFormDirty(false), [setFormDirty])
  // 창은 그대로인데 다른 블록으로 옮기며 [버리기]를 골랐으면 — 입력도 처음으로 (T-405c)
  useEffect(() => {
    if (!storeDirty) setValues((v) => (Object.keys(changedInput(base, v)).length ? valuesOf(base) : v))
    // base 는 저장 · 새 페이지에서만 바뀌고, 그때는 values 도 같이 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeDirty])

  const slugChanged = values.slug !== slugOf(page.page_key)
  const keyProblem = usePageKeyProblem(
    values.slug,
    slugChanged ? undefined : values.slug,
    page.parent_key ?? '',
    page.id
  )
  const fieldError = (field: string) =>
    serverError?.field === field ? serverError.message : undefined
  const titleError = values.title.trim() ? undefined : '페이지 이름을 입력해 주세요.'
  const keyError = slugChanged
    ? (pageKeyError(values.slug) ?? keyProblem ?? fieldError('page_key'))
    : undefined
  const accessError =
    accessPasswordError(
      values.access_level,
      values.access_password,
      Boolean(base.has_access_password)
    ) ??
    fieldError('access_level') ??
    fieldError('access_password')
  const blocked = titleError ?? keyError ?? accessError

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setServerError(null)
  }

  const save = async (): Promise<boolean> => {
    if (!dirty || blocked) return false
    try {
      const saved = await update.mutateAsync({ id: page.id, ...input })
      setBase(saved)
      setValues(valuesOf(saved))
      setFormDirty(false)
      toast.success(
        saved.page_key !== page.page_key
          ? '저장했어요. 이전 주소로 들어오면 새 주소로 이동하도록 기록했어요.'
          : '페이지 설정을 저장했어요.'
      )
      // 주소가 바뀌면 스튜디오도 새 주소로 (다른 페이지 설정이면 창만 새 주소로)
      if (saved.page_key !== page.page_key) {
        setPageSettingsFor(saved.page_key)
        if (current) navigate(designPagePath(saved.page_key), { replace: true })
      }
      return true
    } catch (err) {
      const message = pickErrorMessage(err, '저장하지 못했어요.')
      const field = (err as { response?: { data?: { error?: { field?: string } } } })?.response
        ?.data?.error?.field
      if (field === 'page_key' || field === 'access_level' || field === 'access_password')
        setServerError({ field, message })
      else toast.error(message)
      return false
    }
  }

  const saveThenMove = async () => {
    const target = pendingMove
    cancelMove()
    if (await save()) useDesignStore.setState({ ...(target ?? {}) })
  }

  // 메뉴 보이기 — 메뉴 트리에서 이 페이지 (왼쪽 페이지 패널 눈 아이콘과 같다)
  const node = menu ? nodeForPage(menu.nodes, page.page_key) : null
  const inMenu = Boolean(node?.visible)
  const toggleMenu = () => {
    if (!menu) return
    if (node)
      commit(
        updateNode(menu.nodes, node.id, { visible: !node.visible }),
        node.visible ? '메뉴에서 숨겼어요' : '메뉴에 보여요'
      )
    else
      commit(addPageNode(menu.nodes, page.page_key, page.title, page.parent_key), '메뉴에 보여요')
  }

  const path = pagePath(composeKey(page.parent_key, values.slug || slugOf(page.page_key)))
  const childCount = (pages.data?.pages ?? []).filter((p) =>
    p.page_key.startsWith(`${page.page_key}/`)
  ).length

  return (
    <div className="text-sm">
      <p className="mb-3 flex items-center gap-1.5 text-[13px] font-semibold text-slate-900">
        <span aria-hidden>▤</span>
        <span className="truncate">페이지 · {base.title}</span>
        {count !== undefined && (
          <span className="ml-auto shrink-0 text-xs font-normal text-slate-500">블록 {count}개</span>
        )}
      </p>
      <ReadOnlyFieldset className="min-w-0">
        {pages.data && !settable && (
          <p className="mb-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            이 사업체는 페이지 직접 추가가 꺼져 있어 이름 · 주소 · 검색 설정은 볼 수만 있어요. 메뉴
            보이기는 바꿀 수 있어요.
          </p>
        )}
        <form
          aria-label="페이지 설정"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <section aria-label="페이지" className={SECTION}>
            <h3 className="text-xs font-semibold text-slate-700">페이지</h3>
            <fieldset disabled={!settable} className="min-w-0 space-y-2.5">
              <div className="flex gap-2">
                <span className={LABEL}>이름</span>
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label="페이지 이름"
                    value={values.title}
                    maxLength={30}
                    onChange={(e) => set('title', e.target.value)}
                    error={titleError}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <span className={LABEL}>주소</span>
                <div className="min-w-0 flex-1 text-xs">
                  {isCustom ? (
                    <PageKeyField
                      id="studio-page-key"
                      value={values.slug}
                      current={slugChanged ? undefined : values.slug}
                      parentKey={page.parent_key ?? ''}
                      exclude={page.id}
                      onChange={(value) => set('slug', value)}
                      error={fieldError('page_key')}
                      helperText="바꾸면 이전 주소로 온 방문자를 새 주소로 보내요."
                    />
                  ) : (
                    <p className="pt-2 text-slate-700">
                      <span className="font-mono">{pagePath(page.page_key)}</span>
                      <span className="mt-1 block text-slate-500">
                        {isHome
                          ? '홈 주소는 바꿀 수 없어요.'
                          : '템플릿 기본 페이지라 주소를 바꿀 수 없어요.'}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </fieldset>
            <div className="flex items-center gap-2">
              <span className={`${LABEL} pt-0`}>메뉴</span>
              {isHome ? (
                <span className="text-xs text-slate-600">홈은 항상 로고로 연결돼요</span>
              ) : (
                <>
                  <span className="flex-1 text-xs text-slate-600">상단 메뉴에 보이기</span>
                  <Toggle
                    aria-label="상단 메뉴에 보이기"
                    checked={inMenu}
                    disabled={!canEdit || !menu || menuSaving}
                    onChange={toggleMenu}
                  />
                </>
              )}
            </div>
            <fieldset disabled={!settable} className="min-w-0 text-xs">
              <PageAccessField
                level={values.access_level}
                saved={base.access_level ?? 'PUBLIC'}
                password={values.access_password}
                hasPassword={Boolean(base.has_access_password)}
                lockProblem={page.access_lock_problem}
                memberEnabled={Boolean(pages.data?.member_enabled)}
                error={accessError}
                onLevelChange={(level) => set('access_level', level)}
                onPasswordChange={(value) => set('access_password', value)}
              />
            </fieldset>
          </section>
          <fieldset disabled={!settable} className="min-w-0">
            <section aria-label="검색 결과에 보이는 모습" className={SECTION}>
              <h3 className="text-xs font-semibold text-slate-700">검색 결과에 보이는 모습</h3>
              <Input
                aria-label="검색 제목"
                placeholder={values.title || '페이지 이름'}
                value={values.seo_title}
                maxLength={60}
                onChange={(e) => set('seo_title', e.target.value)}
              />
              <Textarea
                aria-label="검색 설명"
                placeholder="검색 결과 제목 아래에 보이는 한두 문장"
                rows={3}
                value={values.seo_description}
                maxLength={160}
                onChange={(e) => set('seo_description', e.target.value)}
              />
              <div
                className="rounded-lg border border-[#e6e6e6] p-3 text-xs"
                aria-label="검색 결과 미리 보기"
              >
                <p className="truncate text-[13px] text-[#1a0dab]">
                  {values.seo_title.trim() || values.title}
                </p>
                <p className="truncate text-[#006621]">{path}</p>
                <p className="line-clamp-2 text-slate-600">
                  {values.seo_description.trim() ||
                    '설명이 없어요. 검색 엔진이 본문에서 골라 보여 줘요.'}
                </p>
              </div>
            </section>
          </fieldset>
          {canEdit && settable && dirty && (
            <div className="sticky bottom-0 flex items-center gap-2 border-b border-[#e6e6e6] bg-white py-3">
              <p className="flex-1 text-xs text-amber-700">
                {blocked ?? '저장하지 않은 변경이 있어요'}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setValues(valuesOf(base))}
              >
                되돌리기
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={update.isPending}
                disabled={Boolean(blocked)}
              >
                저장
              </Button>
            </div>
          )}
        </form>
      </ReadOnlyFieldset>
      <div className="space-y-2 py-4">
        {settable && (
          <Link
            to={adminPagePath(page.page_key, '?tab=settings')}
            className="flex w-full items-center justify-center rounded-lg border border-[#e6e6e6] py-2 text-[13px] font-medium text-slate-800 hover:bg-slate-50"
          >
            고급 설정 (공유 이미지 · 검색 제외 · 대표 주소)
          </Link>
        )}
        {canEdit && settable && !isHome && page.origin !== 'TEMPLATE' && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="w-full rounded-lg border border-[#e6e6e6] py-2 text-[13px] font-medium text-rose-600 hover:bg-rose-50"
          >
            페이지 삭제
          </button>
        )}
      </div>
      <DeletePageDialog
        page={deleting ? page : null}
        childCount={childCount}
        onClose={() => setDeleting(false)}
        onDeleted={() =>
          current ? navigate(designPagePath(HOME_PAGE), { replace: true }) : setPageSettingsFor(null)
        }
      />
      <UnsavedFormDialog
        open={Boolean(pendingMove && 'pageSettingsFor' in pendingMove)}
        target="창을 닫고 다른 곳으로"
        onStay={cancelMove}
        onDiscard={confirmMove}
        onSave={() => void saveThenMove()}
      />
    </div>
  )
}
