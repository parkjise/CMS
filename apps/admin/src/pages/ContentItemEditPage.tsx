import { useEffect, useMemo, useState } from 'react'
import { ContentReviewBar } from '@/components/contents/ReviewBar'
import { PUBLISH_LOCKED_MESSAGE, usePermissions } from '@/hooks/usePermissions'
import dayjs from 'dayjs'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Eye, History } from 'lucide-react'
import type { BoardField, BodyNode } from '@cms/types'
import { Button, Input, Textarea, toast } from '@cms/ui'
import { RichTextEditor } from '@/components/boards/RichTextEditor'
import { ContentPolishAssist, ContentTagAssist } from '@/components/ai/ContentAiAssist'
import { ContentCategoryAssist } from '@/components/ai/ContentCategoryAssist'
import { CustomFieldInputs } from '@/components/boards/CustomFieldInputs'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { TagInput } from '@/components/contents/TagInput'
import { LeaveGuard } from '@/components/site/LeaveGuard'
import { UsageList } from '@/components/contents/UsageList'
import { ContentSeoPanel } from '@/components/contents/ContentSeoPanel'
import { ContentVersionHistory } from '@/components/contents/ContentVersionHistory'
import { useAuthStore } from '@/stores/authStore'
import { buildSectionDraftUrl } from '@/lib/previewUrl'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type ContentItem,
  type ContentItemDraft,
  type ContentItemInput,
  type ContentPendingAutosave,
  type ContentSeo,
  type ContentStatus,
  EMPTY_SEO,
  flattenCategories,
  useAutosaveContentItem,
  useContentVersions,
  useDiscardContentAutosave,
  usePreviewContentItem,
  useContentCategories,
  useContentItem,
  useContentTags,
  useContentUsage,
  useCreateContentCategory,
  useCreateContentItem,
  useUpdateContentItem,
} from '@/hooks/useContentItems'
import { type ContentType, useContentType, useContentTypes } from '@/hooks/useContentTypes'
import {
  type ContentDraft,
  clearContentDraft,
  contentDraftKey,
  readContentDraft,
  writeContentDraft,
} from '@/lib/contentDraft'
import {
  type CustomValues,
  initialCustomValues,
  toCustomData,
  validateCustomValues,
} from '@/lib/customFields'
import { pickErrorField, pickErrorMessage } from '@/lib/errorMessages'

const TITLE_MAX = 100
const SUMMARY_MAX = 300
// 입력을 멈추고 이만큼 지나면 보관한다 — 새 콘텐츠는 브라우저, 저장한 콘텐츠는 서버 (T-279)
const AUTOSAVE_DELAY_MS = 2000
const SERVER_AUTOSAVE_DELAY_MS = 3000

/** 유형 칸 → 게시판 칸 모양 (입력칸 · 값 검사를 게시글과 함께 쓴다) */
const asBoardFields = (type: ContentType): BoardField[] =>
  type.fields.map((f) => ({
    id: f.id,
    board_id: type.id,
    field_key: f.field_key,
    label: f.label,
    field_type: f.field_type,
    is_required: f.is_required,
    is_visible: true,
    help_text: f.help_text,
    placeholder: f.placeholder,
    default_value: f.default_value,
    options: f.field_options.choices ?? [],
    min: f.field_options.min ?? null,
    max: f.field_options.max ?? null,
    target_type_id: f.field_options.target_type_id ?? null,
    multiple: f.field_options.multiple ?? false,
    sub_fields: f.field_options.sub_fields ?? [],
    show_in_list: false,
    display_order: f.display_order,
    deleted_at: null,
    value_count: 0,
  }))

/** 콘텐츠 작성 · 수정 (T-256, 기획서 CM-02) — /admin/contents/new?type= · /admin/contents/{id} */
export function ContentItemEditPage() {
  const { itemId } = useParams()
  const [params, setParams] = useSearchParams()
  const item = useContentItem(itemId)
  const types = useContentTypes().data
  const typeId = item.data?.type.id ?? params.get('type') ?? ''
  const type = useContentType(typeId || undefined)
  // 되돌리기 뒤 폼을 새 내용으로 다시 그린다
  const [reloadKey, setReloadKey] = useState(0)

  const back = (
    <Link
      to="/admin/contents"
      className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      콘텐츠 목록
    </Link>
  )

  if (itemId && item.isError) {
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        <p className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          콘텐츠를 찾을 수 없습니다. 목록에서 다시 골라 주세요.
        </p>
      </div>
    )
  }

  // 쓸 수 있는 유형이 없으면 빈 선택 목록 대신 유형부터 만들라고 안내 (T-351, 고객 QA 2026-12-18)
  const activeTypes = types?.types.filter((t) => t.is_active) ?? []
  if (!itemId && !typeId && types && activeTypes.length === 0) {
    const hasOff = types.types.length > 0
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        <h1 className="text-2xl font-bold text-slate-900">콘텐츠 작성</h1>
        <section
          aria-label="콘텐츠 유형 안내"
          className="max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <p className="text-sm font-medium text-slate-900">
            {hasOff ? '켜 둔 콘텐츠 유형이 없어요.' : '먼저 콘텐츠 유형을 만들어 주세요.'}
          </p>
          <p className="text-sm text-slate-600">
            {hasOff
              ? '콘텐츠 유형 화면에서 쓸 유형을 켜면 여기서 바로 쓸 수 있어요.'
              : '메뉴 · 서비스 · 자주 묻는 질문처럼 어떤 콘텐츠를 쓸지 유형을 정하면, 그 칸에 맞춰 콘텐츠를 쓸 수 있어요. 시작용 유형을 고르면 바로 만들어져요.'}
          </p>
          <Link
            to="/admin/contents/types"
            className="inline-flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
          >
            {hasOff ? '콘텐츠 유형 켜기' : '첫 콘텐츠 유형 만들기'}
          </Link>
        </section>
      </div>
    )
  }

  if (!itemId && !typeId) {
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        <h1 className="text-2xl font-bold text-slate-900">콘텐츠 작성</h1>
        <label className="block max-w-sm text-sm">
          <span className="mb-1 block font-medium text-slate-700">어떤 콘텐츠를 쓸까요?</span>
          <select
            aria-label="유형 고르기"
            defaultValue=""
            onChange={(e) =>
              setParams((p) => {
                p.set('type', e.target.value)
                return p
              })
            }
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="" disabled>
              유형을 골라 주세요
            </option>
            {/* 끈 유형에는 새 콘텐츠를 만들 수 없다 (T-277) */}
            {types?.types
              .filter((t) => t.is_active)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
      </div>
    )
  }

  if ((itemId && !item.data) || !type.data) {
    return (
      <div className="space-y-6 p-6 md:p-8">
        {back}
        {type.isError ? (
          <p className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            콘텐츠 유형을 찾을 수 없습니다.
          </p>
        ) : (
          <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      {back}
      {!type.data.is_active && (
        <p
          className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
          role="note"
        >
          {item.data
            ? '이 유형은 꺼져 있어 홈페이지에 보이지 않아요. 고친 내용은 유형을 다시 켜면 보여요.'
            : '꺼 둔 유형이라 새 콘텐츠를 만들 수 없어요. 콘텐츠 유형 화면에서 먼저 켜 주세요.'}
        </p>
      )}
      <ContentForm
        key={`${item.data?.id ?? 'new'}-${reloadKey}`}
        type={type.data}
        item={item.data}
        onReload={async () => {
          await item.refetch()
          setReloadKey((k) => k + 1)
        }}
      />
    </div>
  )
}

interface ContentFormProps {
  type: ContentType
  item?: ContentItem
  onReload: () => Promise<void>
}

function ContentForm({ type, item, onReload }: ContentFormProps) {
  const navigate = useNavigate()
  const canEdit = useCanEdit()
  const create = useCreateContentItem()
  const update = useUpdateContentItem()
  const fields = useMemo(() => asBoardFields(type), [type])
  const categories = flattenCategories(useContentCategories(type.id).data ?? [])
  const createCategory = useCreateContentCategory(type.id)
  const tagNames = (useContentTags().data ?? []).map((t) => t.name)
  const usage = useContentUsage('items', item?.id).data ?? []

  const [title, setTitle] = useState(item?.title ?? '')
  const [summary, setSummary] = useState(item?.summary ?? '')
  const [thumbnail, setThumbnail] = useState(item?.thumbnail_url ?? '')
  const [categoryId, setCategoryId] = useState(item?.category_id ?? '')
  const [tags, setTags] = useState<string[]>(item?.tags.map((t) => t.name) ?? [])
  const [body, setBody] = useState<BodyNode[]>(item?.body ?? [])
  const [editorInitial, setEditorInitial] = useState<BodyNode[]>(item?.body ?? [])
  const [editorKey, setEditorKey] = useState(0)
  const [errors, setErrors] = useState<{ title?: string; thumbnail?: string }>({})
  const [dirty, setDirty] = useState(false)
  const [autosavedAt, setAutosavedAt] = useState<string>()
  const [seo, setSeo] = useState<ContentSeo>(item?.seo ?? EMPTY_SEO)
  const [seoError, setSeoError] = useState<string>()
  const [showHistory, setShowHistory] = useState(false)
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const preview = usePreviewContentItem()
  // 서버 자동저장 (T-279) — 저장한 콘텐츠만. 저장한 내용보다 새 자동저장이 있으면 먼저 묻는다
  const versions = useContentVersions(item?.id)
  const serverAutosave = useAutosaveContentItem()
  const discardServer = useDiscardContentAutosave()
  const [serverDecided, setServerDecided] = useState(false)
  const [autosaveFailed, setAutosaveFailed] = useState(false)
  const pendingServer: ContentPendingAutosave | null =
    item && !serverDecided ? (versions.data?.pending_autosave ?? null) : null
  const serverReady = Boolean(item) && versions.isFetched && !pendingServer
  const custom = useForm<CustomValues>({
    defaultValues: initialCustomValues(fields, item ? item.data : null),
  })

  // 브라우저 보관본 — 그 뒤 다른 곳에서 저장했으면 보관본이 더 낡았다
  const storageKey = contentDraftKey(type.id, item?.id)
  const [pendingDraft, setPendingDraft] = useState<ContentDraft | null>(() => {
    const draft = readContentDraft(storageKey)
    // 저장한 콘텐츠는 서버에 자동저장한다 — 예전 브라우저 보관본은 치운다
    if (draft && item) {
      clearContentDraft(storageKey)
      return null
    }
    return draft
  })
  const [customTick, setCustomTick] = useState(0)
  // 새 콘텐츠를 저장하면 그 주소로 — 저장 안 한 변경 확인이 풀린 뒤에 옮긴다
  const [savedPath, setSavedPath] = useState<string | null>(null)

  useEffect(() => {
    if (savedPath && !dirty) navigate(savedPath, { replace: true })
  }, [savedPath, dirty, navigate])

  useEffect(() => {
    const subscription = custom.watch((_values, { type: changeType }) => {
      if (changeType === 'change') setDirty(true)
      setCustomTick((tick) => tick + 1)
    })
    return () => subscription.unsubscribe()
  }, [custom])

  const currentDraft = (): ContentItemDraft => ({
    title: title.trim(),
    summary: summary.trim(),
    body,
    data: toCustomData(fields, custom.getValues()),
    thumbnail_url: thumbnail || null,
    category_id: categoryId || null,
    tags,
    seo,
  })

  useEffect(() => {
    if (!item || !canEdit || !dirty || !serverReady) return undefined
    const timer = setTimeout(() => {
      serverAutosave.mutate(
        { id: item.id, draft: currentDraft() },
        {
          onSuccess: ({ saved_at }) => {
            // 내가 쓴 자동저장을 다시 묻지 않게
            setServerDecided(true)
            setAutosaveFailed(false)
            setAutosavedAt(saved_at)
          },
          onError: () => setAutosaveFailed(true),
        }
      )
    }, SERVER_AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
    // currentDraft 는 아래 값들로 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    item,
    canEdit,
    dirty,
    serverReady,
    title,
    summary,
    body,
    thumbnail,
    categoryId,
    tags,
    seo,
    customTick,
  ])

  useEffect(() => {
    if (item || !canEdit || !dirty || pendingDraft) return undefined
    const timer = setTimeout(() => {
      const savedAt = new Date().toISOString()
      const draft: ContentDraft = {
        saved_at: savedAt,
        title,
        summary,
        body,
        thumbnail_url: thumbnail,
        category_id: categoryId,
        tags,
        data: custom.getValues(),
      }
      if (writeContentDraft(storageKey, draft)) setAutosavedAt(savedAt)
    }, AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [
    item,
    canEdit,
    dirty,
    pendingDraft,
    title,
    summary,
    body,
    thumbnail,
    categoryId,
    tags,
    customTick,
    custom,
    storageKey,
  ])

  const touch =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setDirty(true)
    }

  const restoreDraft = (draft: ContentDraft) => {
    setTitle(draft.title)
    setSummary(draft.summary)
    setThumbnail(draft.thumbnail_url)
    setCategoryId(draft.category_id)
    setTags(draft.tags)
    setBody(draft.body)
    setEditorInitial(draft.body)
    setEditorKey((k) => k + 1)
    custom.reset({ ...custom.getValues(), ...draft.data })
    setPendingDraft(null)
    setDirty(true)
  }

  const discardDraft = () => {
    clearContentDraft(storageKey)
    setPendingDraft(null)
  }

  const restoreServer = (pending: ContentPendingAutosave) => {
    const draft = pending.data
    setTitle(draft.title ?? title)
    setSummary(draft.summary ?? '')
    setThumbnail(draft.thumbnail_url ?? '')
    setCategoryId(draft.category_id ?? '')
    setTags(draft.tags ?? [])
    setSeo({ ...EMPTY_SEO, ...(draft.seo ?? {}) })
    const nextBody = draft.body ?? []
    setBody(nextBody)
    setEditorInitial(nextBody)
    setEditorKey((k) => k + 1)
    custom.reset(initialCustomValues(fields, draft.data ?? {}))
    setServerDecided(true)
    setDirty(true)
  }

  const discardServerDraft = () => {
    if (!item) return
    setServerDecided(true)
    discardServer.mutate(item.id)
  }

  const openPreview = async () => {
    // 팝업 차단을 피하려고 누른 순간 탭을 먼저 연다
    const win = window.open('', '_blank')
    if (!win) {
      toast.error('새 탭이 차단되었습니다. 브라우저에서 팝업을 허용해주세요.')
      return
    }
    try {
      const { token, page_key } = await preview.mutateAsync({
        ...currentDraft(),
        type_id: type.id,
        ...(item ? { item_id: item.id } : {}),
      })
      win.opener = null
      win.location.href = buildSectionDraftUrl(tenantSlug, token, page_key)
    } catch (err) {
      win.close()
      toast.error(pickErrorMessage(err, '미리보기를 열지 못했어요.'))
    }
  }

  const published = item?.status === 'PUBLISHED'
  // 승인 흐름(T-286)이면 공개 · 공개 중 고치기는 발행자 · 관리자만
  const { canPublish } = usePermissions()
  const saving = create.isPending || update.isPending

  /** target 상태로 저장 — 성공하면 true */
  const save = async (target: ContentStatus): Promise<boolean> => {
    const nextErrors: typeof errors = {}
    if (!title.trim()) nextErrors.title = '제목을 입력해 주세요.'
    setErrors(nextErrors)
    const values = custom.getValues()
    const fieldErrors = validateCustomValues(fields, values, {
      publishing: target === 'PUBLISHED',
      first: true,
      stored: {},
    })
    custom.clearErrors()
    for (const [key, message] of Object.entries(fieldErrors)) custom.setError(key, { message })
    if (Object.keys(nextErrors).length || Object.keys(fieldErrors).length) {
      toast.error('입력한 내용을 확인해 주세요.')
      return false
    }
    const input: ContentItemInput = {
      title: title.trim(),
      summary: summary.trim(),
      body,
      data: toCustomData(fields, values),
      thumbnail_url: thumbnail || null,
      category_id: categoryId || null,
      tags,
      seo,
      status: target,
    }
    try {
      const saved = item
        ? await update.mutateAsync({ id: item.id, ...input })
        : await create.mutateAsync({ ...input, type_id: type.id })
      clearContentDraft(storageKey)
      setSeoError(undefined)
      setDirty(false)
      toast.success(target === 'PUBLISHED' ? '공개했어요.' : '초안으로 저장했어요.')
      if (!item) setSavedPath(`/admin/contents/${saved.id}`)
      return true
    } catch (err) {
      const field = pickErrorField(err)
      const message = pickErrorMessage(err, '저장하지 못했어요.')
      if (field?.startsWith('data.')) custom.setError(field.slice(5), { message })
      else if (field === 'title') setErrors({ title: message })
      else if (field === 'thumbnail_url') setErrors({ thumbnail: message })
      else if (field?.startsWith('seo')) setSeoError(message)
      toast.error(message)
      return false
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {item ? '콘텐츠 수정' : '콘텐츠 작성'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {type.name}
            {item && (published ? ' · 공개 중' : ' · 초안')}
            {autosavedAt &&
              (item
                ? ` · ${dayjs(autosavedAt).format('HH:mm')} 자동저장 (공개 내용은 그대로)`
                : ` · 이 브라우저에 ${dayjs(autosavedAt).format('HH:mm')} 보관`)}
            {autosaveFailed && ' · 자동저장 실패 — [저장]으로 저장해 주세요'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {item && (
            <Button type="button" variant="ghost" onClick={() => setShowHistory(true)}>
              <History className="mr-1 h-4 w-4" aria-hidden="true" />
              버전 이력
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            loading={preview.isPending}
            onClick={() => void openPreview()}
          >
            <Eye className="mr-1 h-4 w-4" aria-hidden="true" />
            미리보기
          </Button>
          {canEdit && !canPublish && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500" title={PUBLISH_LOCKED_MESSAGE}>
                {published ? '공개본은 그대로 — 새 초안으로 저장해요' : '공개는 발행자 · 관리자만'}
              </span>
              <Button
                type="button"
                loading={saving}
                onClick={() => void save(published ? 'PUBLISHED' : 'DRAFT')}
              >
                {published ? '새 초안 저장' : '초안 저장'}
              </Button>
            </div>
          )}
          {canEdit && canPublish && (
            <div className="flex gap-2">
              {published ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => void save('DRAFT')}
                  >
                    초안으로 돌리기
                  </Button>
                  <Button type="button" loading={saving} onClick={() => void save('PUBLISHED')}>
                    저장
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => void save('DRAFT')}
                  >
                    초안 저장
                  </Button>
                  <Button type="button" loading={saving} onClick={() => void save('PUBLISHED')}>
                    공개
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {item && (
        <ContentReviewBar
          itemId={item.id}
          hasDraft={Boolean(item.has_draft)}
          isDraft={item.status === 'DRAFT'}
        />
      )}

      {pendingServer && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
          role="note"
        >
          <span>
            {dayjs(pendingServer.saved_at).format('MM.DD HH:mm')}에
            {pendingServer.author_email ? ` ${pendingServer.author_email} 님이` : ''} 자동저장한,
            저장하지 않은 내용이 있어요.
          </span>
          <span className="flex gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={discardServerDraft}>
              버리기
            </Button>
            <Button type="button" size="sm" onClick={() => restoreServer(pendingServer)}>
              불러오기
            </Button>
          </span>
        </div>
      )}

      {pendingDraft && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
          role="note"
        >
          <span>
            {dayjs(pendingDraft.saved_at).format('MM.DD HH:mm')}에 저장하지 않고 나간 내용이 이
            브라우저에 있어요.
          </span>
          <span className="flex gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={discardDraft}>
              버리기
            </Button>
            <Button type="button" size="sm" onClick={() => restoreDraft(pendingDraft)}>
              불러오기
            </Button>
          </span>
        </div>
      )}

      <fieldset
        disabled={!canEdit}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-5"
      >
        {canEdit && (
          <div className="-mb-2 flex flex-wrap justify-end gap-1" aria-label="AI 보조">
            <ContentPolishAssist
              typeId={type.id}
              title={title}
              summary={summary}
              body={body}
              onApply={(picked) => {
                if (picked.summary !== undefined) setSummary(picked.summary.slice(0, SUMMARY_MAX))
                if (picked.body) {
                  setBody(picked.body)
                  setEditorInitial(picked.body)
                  setEditorKey((k) => k + 1)
                }
                setDirty(true)
              }}
            />
            <ContentTagAssist
              typeId={type.id}
              title={title}
              summary={summary}
              body={body}
              tags={tags}
              onApply={(names) => {
                const have = new Set(tags.map((t) => t.replace(/\s+/g, '').toLowerCase()))
                setTags(
                  [
                    ...tags,
                    ...names.filter((n) => !have.has(n.replace(/\s+/g, '').toLowerCase())),
                  ].slice(0, 20)
                )
                setDirty(true)
              }}
            />
            <ContentCategoryAssist
              typeId={type.id}
              title={title}
              summary={summary}
              body={body}
              categoryId={categoryId}
              onApply={async (choice) => {
                if (choice.category_id) {
                  touch(setCategoryId)(choice.category_id)
                  return
                }
                const created = await createCategory.mutateAsync({
                  name: choice.name,
                  parent_id: choice.parent_id,
                })
                toast.success(`'${choice.path}' 카테고리를 만들었어요.`)
                touch(setCategoryId)(created.id)
              }}
            />
          </div>
        )}
        <Input
          label="제목"
          value={title}
          maxLength={TITLE_MAX}
          error={errors.title}
          onChange={(e) => touch(setTitle)(e.target.value)}
        />
        <Textarea
          label="요약"
          value={summary}
          maxLength={SUMMARY_MAX}
          rows={2}
          helperText="카드 · 목록에 보이는 짧은 설명이에요."
          onChange={(e) => touch(setSummary)(e.target.value)}
        />
        <div>
          <ImageUploadField
            label="대표 사진"
            value={thumbnail}
            context="board"
            onChange={touch(setThumbnail)}
          />
          {errors.thumbnail && (
            <p role="alert" className="mt-1.5 text-sm text-red-600">
              {errors.thumbnail}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">카테고리</span>
            <select
              value={categoryId}
              onChange={(e) => touch(setCategoryId)(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">카테고리 없음</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <TagInput
            value={tags}
            onChange={touch(setTags)}
            suggestions={tagNames}
            disabled={!canEdit}
          />
        </div>
        {fields.length > 0 && (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-700">{type.name} 칸</p>
            <CustomFieldInputs
              fields={fields}
              control={custom.control}
              errors={custom.formState.errors}
              clearError={custom.clearErrors}
              itemId={item?.id}
            />
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">본문</p>
          <RichTextEditor
            key={editorKey}
            initial={editorInitial}
            editable={canEdit}
            onChange={(next) => {
              // 편집기가 처음 알리는 값은 정리된 처음 내용 — 고친 것으로 보지 않는다
              if (JSON.stringify(next) !== JSON.stringify(body)) setDirty(true)
              setBody(next)
            }}
          />
        </div>
      </fieldset>

      <fieldset disabled={!canEdit}>
        <ContentSeoPanel
          value={seo}
          onChange={(next) => {
            setSeo(next)
            setSeoError(undefined)
            setDirty(true)
          }}
          fallback={{ title, description: summary, image: thumbnail }}
          error={seoError}
        />
      </fieldset>

      {item && showHistory && (
        <ContentVersionHistory
          itemId={item.id}
          title={item.title}
          dirty={dirty}
          canEdit={canEdit}
          onClose={() => setShowHistory(false)}
          onRolledBack={() => {
            setDirty(false)
            void onReload()
          }}
        />
      )}

      {item && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-semibold text-slate-900">홈페이지에서 보이는 곳</h2>
          {usage.length === 0 ? (
            <p className="mt-1 text-slate-500">
              아직 이 콘텐츠를 보여 주는 섹션이 없어요. 페이지에 &lsquo;콘텐츠 연결&rsquo; 섹션을
              넣고 이 유형을 골라 주세요.
            </p>
          ) : (
            <div className="mt-1 text-slate-600">
              <UsageList usage={usage} />
              {item.status !== 'PUBLISHED' && (
                <p className="mt-2 text-xs text-amber-700">초안이라 아직 홈페이지에는 안 보여요.</p>
              )}
            </div>
          )}
        </section>
      )}

      <LeaveGuard dirty={dirty} onSave={() => save(item?.status ?? 'DRAFT')} />
    </>
  )
}
