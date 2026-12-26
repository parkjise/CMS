import { useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button, Input, Modal, Toggle, toast } from '@cms/ui'
import { FormField } from '@/components/content/forms/FormField'
import { ImageUploadField } from '@/components/content/forms/ImageUploadField'
import { SITE_CARD, SitePage } from '@/components/site/SitePage'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  MAX_POPUPS,
  type Popup,
  type PopupInput,
  type PopupStatus,
  popupStatus,
  useDeletePopup,
  usePopups,
  useReorderPopups,
  useSavePopup,
} from '@/hooks/usePopups'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fromSeoulInput, seoulDateTime, toSeoulInput } from '@/lib/seoulTime'

const TITLE_MAX = 100

const STATUS_LABEL: Record<PopupStatus, string> = {
  live: '노출 중',
  scheduled: '예약',
  ended: '기간 끝',
  off: '꺼짐',
}

const STATUS_CLASS: Record<PopupStatus, string> = {
  live: 'bg-emerald-50 text-emerald-700',
  scheduled: 'bg-blue-50 text-blue-700',
  ended: 'bg-slate-100 text-slate-500',
  off: 'bg-slate-100 text-slate-500',
}

const periodText = (popup: Pick<Popup, 'starts_at' | 'ends_at'>) => {
  if (!popup.starts_at && !popup.ends_at) return '기간 제한 없음'
  const from = popup.starts_at ? seoulDateTime(popup.starts_at) : '지금부터'
  const to = popup.ends_at ? seoulDateTime(popup.ends_at) : '계속'
  return `${from} ~ ${to}`
}

interface FormState {
  title: string
  image_url: string
  link_url: string
  new_window: boolean
  starts_at: string
  ends_at: string
  is_active: boolean
}

const EMPTY: FormState = {
  title: '',
  image_url: '',
  link_url: '',
  new_window: false,
  starts_at: '',
  ends_at: '',
  is_active: true,
}

const toForm = (popup: Popup): FormState => ({
  title: popup.title,
  image_url: popup.image_url,
  link_url: popup.link_url ?? '',
  new_window: popup.new_window,
  starts_at: toSeoulInput(popup.starts_at),
  ends_at: toSeoulInput(popup.ends_at),
  is_active: popup.is_active,
})

const toInput = (form: FormState): PopupInput => ({
  title: form.title.trim(),
  image_url: form.image_url,
  link_url: form.link_url.trim() || null,
  new_window: form.new_window,
  starts_at: fromSeoulInput(form.starts_at),
  ends_at: fromSeoulInput(form.ends_at),
  is_active: form.is_active,
})

/** 저장 전 확인 — 서버도 같은 규칙으로 막는다 */
const formProblem = (form: FormState): string | null => {
  if (!form.title.trim()) return '팝업 이름을 입력해 주세요.'
  if (!form.image_url) return '팝업 사진을 올려 주세요.'
  if (form.starts_at && form.ends_at && form.ends_at <= form.starts_at)
    return '끝나는 시각은 시작 시각보다 뒤여야 해요.'
  return null
}

interface PopupFormProps {
  popup: Popup | null
  onClose: () => void
}

export const PopupForm = ({ popup, onClose }: PopupFormProps) => {
  const [form, setForm] = useState<FormState>(popup ? toForm(popup) : EMPTY)
  const save = useSavePopup()
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async () => {
    const problem = formProblem(form)
    if (problem) {
      toast.error(problem)
      return
    }
    try {
      await save.mutateAsync({ id: popup?.id, input: toInput(form) })
      toast.success(popup ? '팝업을 고쳤어요.' : '팝업을 추가했어요.')
      onClose()
    } catch (error) {
      toast.error(pickErrorMessage(error, '팝업을 저장하지 못했어요.'))
    }
  }

  return (
    <div className="space-y-4">
      <FormField label="팝업 이름" hint="관리자 목록 이름이자 사진 설명(대체 글)으로 쓰여요.">
        <Input
          aria-label="팝업 이름"
          value={form.title}
          maxLength={TITLE_MAX}
          placeholder="예: 12월 휴진 안내"
          onChange={(e) => set('title', e.target.value)}
        />
      </FormField>
      <ImageUploadField
        label="팝업 사진"
        context="site"
        value={form.image_url}
        onChange={(url) => set('image_url', url)}
        hint="세로형(가로:세로 = 1:1.2) 사진이 가장 잘 맞아요. 예: 760 × 912px"
      />
      <FormField
        label="누르면 갈 주소 (선택)"
        hint="https:// 로 시작하는 주소나 /notice 처럼 사이트 안 주소"
      >
        <Input
          aria-label="누르면 갈 주소"
          value={form.link_url}
          placeholder="/notice"
          onChange={(e) => set('link_url', e.target.value)}
        />
      </FormField>
      <Toggle
        label="새 창으로 열기"
        checked={form.new_window}
        disabled={!form.link_url.trim()}
        onChange={(e) => set('new_window', e.target.checked)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="보이기 시작 (선택)" hint="비우면 바로">
          <Input
            type="datetime-local"
            aria-label="보이기 시작"
            value={form.starts_at}
            onChange={(e) => set('starts_at', e.target.value)}
          />
        </FormField>
        <FormField label="보이기 끝 (선택)" hint="비우면 끌 때까지">
          <Input
            type="datetime-local"
            aria-label="보이기 끝"
            value={form.ends_at}
            onChange={(e) => set('ends_at', e.target.value)}
          />
        </FormField>
      </div>
      <Toggle
        label="홈페이지에 보이기"
        checked={form.is_active}
        onChange={(e) => set('is_active', e.target.checked)}
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button onClick={submit} disabled={save.isPending}>
          {save.isPending ? '저장 중…' : '저장'}
        </Button>
      </div>
    </div>
  )
}

/**
 * 사이트 관리 › 팝업 관리 (T-299) — 홈페이지 메인 화면에 뜨는 사진 팝업.
 * 여러 장이면 순서대로 넘겨 보이고, 방문자는 '오늘 하루 보지 않기'로 닫을 수 있다.
 */
export const PopupsPage = () => {
  const canEdit = useCanEdit()
  const { data: popups = [], isLoading, isError } = usePopups()
  const reorder = useReorderPopups()
  const remove = useDeletePopup()
  const save = useSavePopup()
  // undefined = 닫힘, null = 새 팝업
  const [editing, setEditing] = useState<Popup | null | undefined>(undefined)
  const [deleting, setDeleting] = useState<Popup | null>(null)

  const move = (index: number, step: -1 | 1) => {
    const ids = popups.map((p) => p.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + step, 0, moved)
    reorder.mutate(ids, {
      onError: (error) => toast.error(pickErrorMessage(error, '순서를 바꾸지 못했어요.')),
    })
  }

  const toggleActive = (popup: Popup) => {
    save.mutate(
      { id: popup.id, input: { ...toInput(toForm(popup)), is_active: !popup.is_active } },
      { onError: (error) => toast.error(pickErrorMessage(error, '바꾸지 못했어요.')) }
    )
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('팝업을 지웠어요.')
      setDeleting(null)
    } catch (error) {
      toast.error(pickErrorMessage(error, '팝업을 지우지 못했어요.'))
    }
  }

  const full = popups.length >= MAX_POPUPS
  const liveCount = popups.filter((p) => popupStatus(p) === 'live').length

  return (
    <SitePage
      title="팝업 관리"
      summary="홈페이지 첫 화면에 뜨는 사진 팝업"
      description="이벤트 · 휴진 안내처럼 방문자에게 먼저 알릴 내용을 올리세요. 여러 장이면 순서대로 넘겨 보이고, 방문자는 '오늘 하루 보지 않기'로 닫을 수 있어요. 지금은 다이나 템플릿에서 보여요."
    >
      <section className={SITE_CARD} aria-label="팝업 목록">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            {popups.length > 0
              ? `팝업 ${popups.length}개 · 지금 보이는 팝업 ${liveCount}개`
              : '팝업 목록'}
          </p>
          {canEdit && (
            <Button
              size="sm"
              onClick={() => setEditing(null)}
              disabled={full}
              title={full ? `팝업은 ${MAX_POPUPS}개까지 만들 수 있어요.` : undefined}
            >
              <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
              팝업 추가
            </Button>
          )}
        </div>

        {isLoading && <p className="text-sm text-slate-400">불러오는 중…</p>}
        {isError && <p className="text-sm text-red-600">팝업 목록을 불러오지 못했어요.</p>}

        {!isLoading && !isError && popups.length === 0 && (
          <EmptyState
            bare
            icon={Megaphone}
            title="아직 팝업이 없어요."
            description="이벤트 · 휴진 안내처럼 방문자에게 먼저 알릴 내용을 사진 팝업으로 올려 보세요."
          />
        )}

        {popups.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {popups.map((popup, index) => {
              const status = popupStatus(popup)
              return (
                <li
                  key={popup.id}
                  className="flex flex-wrap items-center gap-4 py-3"
                  aria-label={popup.title}
                >
                  <img
                    src={popup.image_url}
                    alt=""
                    className="h-20 w-16 flex-none rounded-md border border-slate-200 object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-slate-900">{popup.title}</span>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[status]}`}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{periodText(popup)}</p>
                    {popup.link_url && (
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                        <ExternalLink className="h-3 w-3 flex-none" aria-hidden="true" />
                        {popup.link_url}
                        {popup.new_window && ' (새 창)'}
                      </p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex flex-none items-center gap-1">
                      <Toggle
                        size="sm"
                        aria-label={`${popup.title} 보이기`}
                        checked={popup.is_active}
                        onChange={() => toggleActive(popup)}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${popup.title} 위로`}
                        disabled={index === 0 || reorder.isPending}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${popup.title} 아래로`}
                        disabled={index === popups.length - 1 || reorder.isPending}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${popup.title} 고치기`}
                        onClick={() => setEditing(popup)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${popup.title} 지우기`}
                        onClick={() => setDeleting(popup)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? '팝업 고치기' : '팝업 추가'}
        size="lg"
        closeOnBackdrop={false}
      >
        {editing !== undefined && (
          <PopupForm
            key={editing?.id ?? 'new'}
            popup={editing}
            onClose={() => setEditing(undefined)}
          />
        )}
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="팝업 지우기"
        size="sm"
      >
        <p className="text-sm text-slate-600">
          ‘{deleting?.title}’ 팝업을 지울까요? 홈페이지에서 바로 사라져요.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            취소
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={remove.isPending}>
            지우기
          </Button>
        </div>
      </Modal>
    </SitePage>
  )
}
