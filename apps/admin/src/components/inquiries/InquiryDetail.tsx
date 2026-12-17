import { useCanEdit } from '@/hooks/useCanEdit'
import { useEffect, useState } from 'react'
import dayjs from 'dayjs'
import { ArrowRight, Copy, Trash2 } from 'lucide-react'
import { Button, Textarea, toast } from '@cms/ui'
import {
  type InquiryStatus,
  useDeleteInquiry,
  useInquiry,
  useUpdateInquiry,
} from '@/hooks/useInquiries'
import { InquiryReplyPanel } from './InquiryReplyPanel'
import { MemberReservationPanel } from './MemberReservationPanel'
import { STATUS_OPTIONS, StatusBadge, TYPE_LABELS } from './StatusBadge'

interface InquiryDetailProps {
  inquiryId: string
  /** 삭제한 뒤 — 상세 페이지는 목록으로 돌아간다 */
  onDeleted: () => void
}

/**
 * 문의 상세 내용 (T-345) — 상세 페이지 본문. 왼쪽은 문의 · 답변, 오른쪽은 처리(상태 · 메모 · 저장).
 * 예전에는 모달이었으나 목록에서는 간략 미리보기 모달, 전체 내용은 이 페이지로 나눴다.
 */
export function InquiryDetail({ inquiryId, onDeleted }: InquiryDetailProps) {
  const canEdit = useCanEdit()
  const inquiryQuery = useInquiry(inquiryId)
  const updateMutation = useUpdateInquiry()
  const deleteMutation = useDeleteInquiry()

  const [memo, setMemo] = useState('')
  const [status, setStatus] = useState<InquiryStatus>('PENDING')
  const [answer, setAnswer] = useState('')
  const [replyOpen, setReplyOpen] = useState(false)

  // 데이터 도착 시 폼 동기화 + 자동 읽음 처리
  useEffect(() => {
    setReplyOpen(false)
    if (!inquiryQuery.data) return
    setMemo(inquiryQuery.data.admin_memo ?? '')
    setStatus(inquiryQuery.data.status)
    setAnswer(inquiryQuery.data.answer ?? '')

    // 미확인이면 백그라운드로 읽음 처리
    if (!inquiryQuery.data.is_read) {
      updateMutation.mutate({
        id: inquiryQuery.data.id,
        payload: { is_read: true },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquiryQuery.data?.id])

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label}을(를) 복사했습니다.`)
    } catch {
      toast.error('복사에 실패했습니다.')
    }
  }

  const handleSave = async () => {
    if (!inquiryId) return
    try {
      await updateMutation.mutateAsync({
        id: inquiryId,
        payload: {
          status,
          admin_memo: memo || null,
          // 상담 게시판 글만 답변 저장 (답변하면 서버가 '완료'로 바꾼다)
          ...(inquiryQuery.data?.is_board ? { answer } : {}),
        },
      })
      toast.success('문의를 저장했습니다.')
    } catch {
      toast.error('저장에 실패했습니다.')
    }
  }

  const handleDelete = async () => {
    if (!inquiryId) return
    if (!window.confirm('이 문의를 삭제하시겠습니까? 복구할 수 없습니다.')) return
    try {
      await deleteMutation.mutateAsync(inquiryId)
      toast.success('문의를 삭제했습니다.')
      onDeleted()
    } catch {
      toast.error('삭제에 실패했습니다.')
    }
  }

  return (
    <>
      {inquiryQuery.isLoading && (
        <div className="space-y-3 py-4">
          <div className="h-6 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="h-24 animate-pulse rounded bg-slate-100" />
        </div>
      )}

      {inquiryQuery.isError && (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          문의를 찾을 수 없어요. 이미 삭제되었을 수 있어요.
        </p>
      )}

      {inquiryQuery.data && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 md:p-6">
            {/* 메타 영역 */}
            <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <Field
                label="이름"
                value={inquiryQuery.data.name}
                onCopy={() => handleCopy(inquiryQuery.data.name, '이름')}
              />
              <Field
                label="유형"
                value={
                  TYPE_LABELS[inquiryQuery.data.inquiry_type] ?? inquiryQuery.data.inquiry_type
                }
              />
              <Field
                label="연락처"
                value={inquiryQuery.data.phone}
                onCopy={() => handleCopy(inquiryQuery.data.phone, '연락처')}
              />
              <Field
                label="이메일"
                value={inquiryQuery.data.email ?? '-'}
                onCopy={
                  inquiryQuery.data.email
                    ? () => handleCopy(inquiryQuery.data!.email!, '이메일')
                    : undefined
                }
              />
              <Field
                label="접수 시각"
                value={dayjs(inquiryQuery.data.created_at).format('YYYY-MM-DD HH:mm')}
              />
              {inquiryQuery.data.subject && (
                <Field label="제목" value={inquiryQuery.data.subject} />
              )}
              {inquiryQuery.data.reserved_date && (
                <Field
                  label="희망 예약 일시"
                  value={`${inquiryQuery.data.reserved_date} ${inquiryQuery.data.reserved_time ?? ''}`.trim()}
                />
              )}
              {inquiryQuery.data.is_board && (
                <Field
                  label="상담 게시판"
                  value={inquiryQuery.data.is_secret ? '비밀글 (작성자 비밀번호로 열람)' : '공개글'}
                />
              )}
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-500">현재 상태</span>
                <div>
                  <StatusBadge status={inquiryQuery.data.status} />
                </div>
              </div>
            </div>

            {/* 업종별 추가 정보 (T-051-A) */}
            {inquiryQuery.data.detail_items && inquiryQuery.data.detail_items.length > 0 && (
              <section aria-label="추가 정보">
                <h3 className="mb-1.5 text-sm font-medium text-slate-700">추가 정보</h3>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  {inquiryQuery.data.detail_items.map((item) => (
                    <div key={item.label} className="flex gap-2">
                      <dt className="shrink-0 text-slate-500">{item.label}</dt>
                      <dd className="text-slate-900">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* 회원 정보 · 회원 예약 처리 (T-115) */}
            <MemberReservationPanel
              inquiry={inquiryQuery.data}
              onChanged={(updated) => {
                // 예약 처리로 바뀐 문의 상태 · 메모를 폼에 반영 (그대로 저장해도 되돌아가지 않게)
                setStatus(updated.status)
                setMemo(updated.admin_memo ?? '')
              }}
            />

            {/* 메시지 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">문의 내용</label>
              <div className="whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-800">
                {inquiryQuery.data.message}
              </div>
            </div>

            {/* 상담 게시판 답변 — 홈페이지 상담 상세에 공개 */}
            {inquiryQuery.data.is_board && (
              <div>
                <label
                  htmlFor="inquiry-answer"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  답변 (홈페이지 상담 게시판에 표시)
                </label>
                <Textarea
                  disabled={!canEdit}
                  id="inquiry-answer"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={6}
                  placeholder="고객에게 보일 답변을 작성하세요. 저장하면 '답변완료'로 표시됩니다."
                />
                {inquiryQuery.data.answered_at && (
                  <p className="mt-1 text-xs text-slate-500">
                    답변일 {dayjs(inquiryQuery.data.answered_at).format('YYYY-MM-DD HH:mm')}
                  </p>
                )}
              </div>
            )}

            {/* 알림톡으로 답장 (T-203) — 보낸 기록 · 입력란 */}
            <InquiryReplyPanel
              inquiry={inquiryQuery.data}
              open={replyOpen}
              onClose={() => setReplyOpen(false)}
              onSent={(updated) => setStatus(updated.status)}
            />
          </div>

          {/* 처리 — 상태 · 메모 · 저장 (넓은 화면에서는 오른쪽에 고정) */}
          <aside
            aria-label="문의 처리"
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6"
          >
            {/* 상태 변경 */}
            <div>
              <label
                htmlFor="inquiry-status"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                상태 변경
              </label>
              <select
                disabled={!canEdit}
                id="inquiry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as InquiryStatus)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 관리자 메모 */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">관리자 메모</label>
              <Textarea
                disabled={!canEdit}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                rows={4}
                placeholder="내부 메모를 남기세요. 고객에게는 표시되지 않습니다."
              />
            </div>

            {/* 액션 */}
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <Button
                type="button"
                className="w-full"
                onClick={handleSave}
                disabled={!canEdit || updateMutation.isPending}
              >
                {updateMutation.isPending ? '저장 중...' : '저장'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setReplyOpen(true)}
                disabled={!canEdit || replyOpen}
              >
                알림톡으로 답장
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-rose-600 hover:bg-rose-50"
                onClick={handleDelete}
                disabled={!canEdit || deleteMutation.isPending}
              >
                <Trash2 className="h-3.5 w-3.5" />
                문의 삭제
              </Button>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}

interface FieldProps {
  label: string
  value: string
  onCopy?: () => void
}

function Field({ label, value, onCopy }: FieldProps) {
  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <div className="flex items-center gap-2">
        <span className="truncate text-sm font-medium text-slate-900">{value}</span>
        {onCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={`${label} 복사`}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
