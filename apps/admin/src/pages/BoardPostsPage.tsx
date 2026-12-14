import { useState } from 'react'
import dayjs from 'dayjs'
import { ChevronLeft, ChevronRight, ExternalLink, Paperclip, Pin, Plus } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { useBackState } from '@/hooks/useBackState'
import type { PostListItem } from '@cms/types'
import { Button, toast } from '@cms/ui'
import { statusBadge } from '@/lib/postStatus'
import { trashNote } from '@/lib/trash'
import { ColumnResizeHandle } from '@/components/boards/ColumnResizeHandle'
import { PostSearchBar } from '@/components/boards/PostSearchBar'
import { PostTableLayoutControls } from '@/components/boards/PostTableLayoutControls'
import { BoardDetailHeader } from '@/components/boards/BoardDetailHeader'
import { useBoardCategories } from '@/hooks/useBoardCategories'
import { useBoardFields } from '@/hooks/useBoardFields'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type PostFilters,
  useBoards,
  useClearSamples,
  useDeletePost,
  usePosts,
  usePurgePost,
  useRestorePost,
  useUpdatePost,
} from '@/hooks/useBoards'
import { usePostTableLayoutSync } from '@/hooks/usePostTableLayoutSync'
import { categoryLabel } from '@/lib/categoryTree'
import { fieldValueLabel, isEmptyValue } from '@/lib/customFields'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useAuthStore } from '@/stores/authStore'
import {
  orderTableFields,
  postTableScope,
  tableColumnSize,
  TABLE_SIZE_CLASSES,
  tableColumnWidth,
  usePostTableLayoutStore,
} from '@/stores/postTableLayoutStore'

const CLIENT_BASE_URL = import.meta.env.VITE_CLIENT_BASE_URL ?? 'http://localhost:3000'

const PAGE_SIZE = 20

/** 글 관리 (게시판 모듈 기획서 BM-05 · BM-07 의 1단계 범위) */
export function BoardPostsPage() {
  const { boardId = '' } = useParams()
  const canEdit = useCanEdit()
  // 글을 열었다 뒤로 오면 같은 검색 조건 · 쪽으로 (T-319a)
  const [filters, setFilters] = useBackState<PostFilters>(`board-posts:${boardId}`, { page: 1, size: PAGE_SIZE })
  const [tableBoards, setTableBoards] = useState<Record<string, boolean>>({})

  const boardsQuery = useBoards()
  const board = boardsQuery.data?.find((b) => b.id === boardId)
  const isQna = board?.board_type === 'QNA'
  const tenantSlug = useAuthStore((st) => st.tenantSlug)
  const publishedId = (useLocation().state as { publishedId?: string } | null)?.publishedId
  // 사용 안 함 게시판은 열리지 않아 링크를 두지 않는다. 공지는 테마형도 /notice (T-176)
  const publishedUrl =
    publishedId && board && tenantSlug && board.status === 'ACTIVE'
      ? `${CLIENT_BASE_URL}/${tenantSlug}/${board.system_key ?? `b/${board.slug}`}/${publishedId}`
      : null
  const postsQuery = usePosts(boardId, filters)
  // 기본 게시판에는 칸 · 분류가 없다
  const categories =
    useBoardCategories(boardId, { enabled: Boolean(board && !board.system_key) }).data ?? []
  const categoryName = new Map(categories.map((c) => [c.id, categoryLabel(c, categories)]))
  const fieldsQuery = useBoardFields(boardId, { enabled: Boolean(board && !board.system_key) })
  const listFields = (
    fieldsQuery.isSuccess && board && !board.system_key ? (fieldsQuery.data ?? []) : []
  )
    .filter((field) => field.board_id === boardId && field.show_in_list && !field.deleted_at)
    .sort((a, b) => a.display_order - b.display_order)
  const showTable = Boolean(tableBoards[boardId] && listFields.length > 0)
  const currentUser = useAuthStore((state) => state.user)
  const tableScope = postTableScope(currentUser?.tenant_id, currentUser?.id, boardId)
  const tableLayout = usePostTableLayoutStore((state) =>
    tableScope ? state.layouts[tableScope] : undefined
  )
  const tableFields = orderTableFields(listFields, tableLayout)
  // 끄는 동안의 넓이 — 놓으면 저장하고 비운다 (T-215)
  const [dragWidths, setDragWidths] = useState<Record<string, number>>({})
  const columnWidth = (id: string) =>
    dragWidths[id] ?? (tableLayout?.widths?.[id] ? tableColumnWidth(tableLayout, id) : undefined)
  /** 열 넓이 — 끌어서 정했으면 그 px (동적이라 style), 아니면 크기 클래스 */
  const columnLook = (id: string) => {
    const px = columnWidth(id)
    return px
      ? { className: '', style: { width: px, minWidth: px, maxWidth: px } }
      : { className: TABLE_SIZE_CLASSES[tableColumnSize(tableLayout, id)], style: undefined }
  }
  // 열 설정은 계정에도 저장 — 다른 브라우저에서도 같게 (T-181)
  const layoutSync = usePostTableLayoutSync(boardId, tableScope, listFields.length > 0)
  /** 끌어서 정한 넓이를 저장 — null 이면 그 열은 원래 크기로 (T-215) */
  const saveWidth = (id: string, px: number | null) => {
    const base = tableLayout ?? {
      order: tableFields.map((field) => field.id),
      sizes: {},
    }
    const widths = { ...(base.widths ?? {}) }
    if (px === null) delete widths[id]
    else widths[id] = px
    const { widths: _old, ...rest } = base
    layoutSync.persist(Object.keys(widths).length ? { ...rest, widths } : rest)
    setDragWidths((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }
  const updatePost = useUpdatePost(boardId)
  const deletePost = useDeletePost(boardId)
  const restorePost = useRestorePost(boardId)
  const purgePost = usePurgePost(boardId)
  const clearSamples = useClearSamples()

  const fail = (fallback: string) => (error: unknown) =>
    toast.error(pickErrorMessage(error, fallback))

  const togglePin = (post: PostListItem) =>
    updatePost.mutate(
      { id: post.id, payload: { is_pinned: !post.is_pinned } },
      { onError: fail('상단 고정을 바꾸지 못했습니다.') }
    )

  const toggleVisible = (post: PostListItem) =>
    updatePost.mutate(
      { id: post.id, payload: { status: post.status === 'PUBLISHED' ? 'PRIVATE' : 'PUBLISHED' } },
      { onError: fail('공개 여부를 바꾸지 못했습니다.') }
    )

  const handleDelete = (post: PostListItem) =>
    deletePost.mutate(post.id, {
      onSuccess: () => toast.success('휴지통으로 옮겼습니다.'),
      onError: fail('삭제하지 못했습니다.'),
    })

  const handleRestore = (post: PostListItem) =>
    restorePost.mutate(post.id, {
      onSuccess: () => toast.success('글을 복원했습니다.'),
      onError: fail('복원하지 못했습니다.'),
    })

  const handlePurge = (post: PostListItem) => {
    if (!window.confirm(`'${post.title}' 글을 영구 삭제할까요? 되돌릴 수 없습니다.`)) return
    purgePost.mutate(post.id, {
      onSuccess: () => toast.success('글을 영구 삭제했습니다.'),
      onError: fail('영구 삭제하지 못했습니다.'),
    })
  }

  const handleClearSamples = () => {
    if (!window.confirm('홈페이지에 보이는 샘플 공지를 지웁니다. 되돌릴 수 없습니다.')) return
    clearSamples.mutate(undefined, {
      onSuccess: () => toast.success('샘플 글을 지웠습니다.'),
      onError: fail('샘플 글을 지우지 못했습니다.'),
    })
  }

  const data = postsQuery.data
  const page = filters.page
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  // 두 보기에서 같은 제목/상태/작성자와 작업 동작을 사용한다.
  const postInfo = (post: PostListItem, showFields: boolean) => (
    <div className="min-w-0 flex-1 basis-60">
      <div className="flex items-center gap-2">
        {post.is_pinned && (
          <Pin className="h-4 w-4 shrink-0 text-blue-600" aria-label="상단 고정" />
        )}
        {post.deleted_at ? (
          <span className="truncate font-medium text-slate-500">{post.title}</span>
        ) : (
          <Link
            to={`/admin/boards/${boardId}/posts/${post.id}/edit`}
            className="truncate font-medium text-slate-900 hover:underline"
          >
            {post.title}
          </Link>
        )}
        {post.has_attachments && (
          <Paperclip
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
            aria-label="첨부 파일"
            role="img"
          />
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className={`rounded px-1.5 py-0.5 ${statusBadge(post).className}`}>
          {statusBadge(post).label}
        </span>
        {post.is_secret && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">비밀글</span>
        )}
        {isQna && (
          // 문의형 답변 상태 (T-219)
          <span
            className={`rounded px-1.5 py-0.5 ${
              post.answered_at ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {post.answered_at ? '답변 완료' : '답변 대기'}
          </span>
        )}
        {post.guest_name && (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">
            비회원 · {post.guest_name}
          </span>
        )}
        {post.author_member_id && (
          <span className="rounded bg-violet-50 px-1.5 py-0.5 text-violet-700">
            회원 작성{post.author_member_name ? ` · ${post.author_member_name}` : ''}
          </span>
        )}
        {post.category_id && categoryName.has(post.category_id) && (
          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">
            {categoryName.get(post.category_id)}
          </span>
        )}
        {post.deleted_at && <span className="text-amber-700">{trashNote(post)}</span>}
        <time dateTime={post.published_at ?? post.created_at}>
          {dayjs(post.published_at ?? post.created_at).format('YYYY.MM.DD')}
        </time>
      </div>
      {showFields &&
        listFields.some((field) => !isEmptyValue(post.custom_data?.[field.field_key])) && (
          <dl className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
            {listFields
              .filter((field) => !isEmptyValue(post.custom_data?.[field.field_key]))
              .map((field) => (
                <div key={field.id} className="flex min-w-0 gap-1">
                  <dt className="shrink-0">{field.label}:</dt>
                  <dd className="truncate text-slate-700">
                    {fieldValueLabel(field, post.custom_data?.[field.field_key])}
                  </dd>
                </div>
              ))}
          </dl>
        )}
    </div>
  )
  const postActions = (post: PostListItem) => (
    <>
      {canEdit && post.deleted_at && (
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="secondary" size="sm" onClick={() => handleRestore(post)}>
            복원
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-red-600"
            onClick={() => handlePurge(post)}
          >
            영구 삭제
          </Button>
        </div>
      )}
      {canEdit && !post.deleted_at && (
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => togglePin(post)}>
            {post.is_pinned ? '고정 해제' : '상단 고정'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => toggleVisible(post)}>
            {post.status === 'PUBLISHED' ? '비공개로' : '공개하기'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(post)}>
            삭제
          </Button>
        </div>
      )}
    </>
  )

  return (
    <div className="space-y-6 p-6 md:p-8">
      <BoardDetailHeader
        boardId={boardId}
        actions={
          canEdit && (
            <Link
              to={`/admin/boards/${boardId}/posts/new`}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden />
              글쓰기
            </Link>
          )
        }
      />

      {publishedUrl && (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          글을 공개했습니다.
          <a
            href={publishedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium underline"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            홈페이지에서 보기
          </a>
        </p>
      )}

      {board?.has_samples && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">
            홈페이지에는 지금 샘플 공지가 보입니다. 글을 공개하면 샘플은 자동으로 사라집니다.
          </p>
          {canEdit && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={clearSamples.isPending}
              onClick={handleClearSamples}
            >
              샘플 글 지우기
            </Button>
          )}
        </div>
      )}


      {board && !board.system_key && (
        <div className="space-y-2">
          <label className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
            추가 정보 표시
            <select
              aria-label="추가 정보 표시 방식"
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm disabled:opacity-50"
              value={showTable ? 'table' : 'inline'}
              disabled={!fieldsQuery.isSuccess || listFields.length === 0}
              onChange={(event) => {
                const table = event.target.value === 'table'
                setTableBoards((current) => ({ ...current, [boardId]: table }))
              }}
            >
              <option value="inline">제목 아래</option>
              <option value="table">표의 개별 열</option>
            </select>
          </label>
          <p className="text-xs text-slate-500">
            표시 방식은 이 화면에만 적용됩니다. 표 보기의 열 순서·크기는 따로 저장할 수 있습니다.
          </p>
          {fieldsQuery.isPending && (
            <p className="text-sm text-slate-500">칸 정보를 불러오는 중…</p>
          )}
          {fieldsQuery.isError && (
            <p role="alert" className="text-sm text-red-600">
              칸 정보를 불러오지 못했습니다.
              <button
                type="button"
                className="ml-2 underline"
                onClick={() => void fieldsQuery.refetch()}
              >
                다시 시도
              </button>
            </p>
          )}
          {fieldsQuery.isSuccess && listFields.length === 0 && (
            <p className="text-xs text-slate-500">목록 표시를 켠 추가 칸이 없습니다.</p>
          )}
        </div>
      )}

      {showTable && (
        <PostTableLayoutControls
          scope={tableScope}
          fields={tableFields}
          layout={tableLayout}
          onSave={layoutSync.persist}
          serverFailed={layoutSync.serverFailed}
          onRetryServer={layoutSync.retry}
        />
      )}

      {/* 검색 영역과 글 목록을 한 카드에 (T-214, 와이어프레임 v2 postsPage) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <PostSearchBar
          filters={filters}
          onChange={setFilters}
          categories={categories}
          pageSize={PAGE_SIZE}
          stateKey={`board-posts:${boardId}:search`}
        />
        {postsQuery.isLoading && (
          <p className="p-8 text-center text-sm text-slate-400">불러오는 중…</p>
        )}
        {postsQuery.isError && (
          <p className="p-8 text-center text-sm text-red-600">글을 불러오지 못했습니다.</p>
        )}
        {data?.items.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-400">
            {filters.trash ? '휴지통이 비어 있습니다.' : '글이 없습니다.'}
          </p>
        )}
        {showTable ? (
          <div
            role="region"
            aria-label="글 목록 표"
            tabIndex={0}
            className="overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            <table className="min-w-full text-left text-sm" aria-label="게시글과 추가 정보">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th scope="col" className="min-w-72 px-4 py-3">
                    게시글
                  </th>
                  {tableFields.map((field) => {
                    const look = columnLook(field.id)
                    return (
                      <th
                        key={field.id}
                        scope="col"
                        // 넓이 손잡이 이름이 열 이름에 섞이지 않게
                        aria-label={field.label}
                        className={`${look.className} relative px-4 py-3 [overflow-wrap:anywhere]`}
                        style={look.style}
                      >
                        {field.label}
                        <ColumnResizeHandle
                          label={field.label}
                          width={columnWidth(field.id) ?? tableColumnWidth(tableLayout, field.id)}
                          onPreview={(px) =>
                            setDragWidths((current) => ({ ...current, [field.id]: px }))
                          }
                          onCommit={(px) => saveWidth(field.id, px)}
                          onReset={() => saveWidth(field.id, null)}
                        />
                      </th>
                    )
                  })}
                  {canEdit && (
                    <th scope="col" className="min-w-60 px-4 py-3">
                      작업
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((post) => (
                  <tr key={post.id}>
                    <td className="px-4 py-3 align-top">
                      <div className="w-72">{postInfo(post, false)}</div>
                    </td>
                    {tableFields.map((field) => (
                      <td
                        key={field.id}
                        className={`${columnLook(field.id).className} ${columnWidth(field.id) ? '' : 'max-w-80'} whitespace-pre-wrap px-4 py-3 align-top text-slate-700 [overflow-wrap:anywhere]`}
                        style={columnLook(field.id).style}
                      >
                        {isEmptyValue(post.custom_data?.[field.field_key]) ? (
                          <span aria-label="값 없음">—</span>
                        ) : (
                          fieldValueLabel(field, post.custom_data?.[field.field_key])
                        )}
                      </td>
                    ))}
                    {canEdit && <td className="px-4 py-3 align-top">{postActions(post)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data?.items.map((post) => (
              <li key={post.id} className="flex flex-wrap items-center gap-3 p-4">
                {postInfo(post, true)}
                {postActions(post)}
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 border-t border-slate-100 p-3 text-sm text-slate-600">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="이전 페이지"
              disabled={page <= 1}
              onClick={() => setFilters({ ...filters, page: page - 1 })}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <span>
              {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="다음 페이지"
              disabled={page >= totalPages}
              onClick={() => setFilters({ ...filters, page: page + 1 })}
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
