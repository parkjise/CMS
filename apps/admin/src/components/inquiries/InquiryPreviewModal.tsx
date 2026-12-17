import { useEffect } from 'react'
import { Link } from 'react-router'
import dayjs from 'dayjs'
import { ArrowRight } from 'lucide-react'
import { Button, Modal } from '@cms/ui'
import { useInquiry, useUpdateInquiry } from '@/hooks/useInquiries'
import { StatusBadge, TYPE_LABELS } from './StatusBadge'

interface InquiryPreviewModalProps {
  inquiryId: string | null
  onClose: () => void
}

/**
 * 문의 미리보기 (T-345, 2026-12-17 사용자 요청) — 목록에서 누르면 간략 정보만 모달로.
 * 상태 변경 · 메모 · 답변 등 전체 내용은 [상세보기] 페이지에서.
 */
export function InquiryPreviewModal({ inquiryId, onClose }: InquiryPreviewModalProps) {
  const inquiryQuery = useInquiry(inquiryId)
  const updateMutation = useUpdateInquiry()
  const inquiry = inquiryQuery.data

  // 미리보기로 열어 봐도 읽음 처리 (예전 상세 모달과 같게)
  useEffect(() => {
    if (inquiry && !inquiry.is_read) {
      updateMutation.mutate({ id: inquiry.id, payload: { is_read: true } })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquiry?.id])

  return (
    <Modal open={Boolean(inquiryId)} onClose={onClose} title="문의 미리보기" size="md">
      {inquiryQuery.isLoading && (
        <div className="space-y-3 py-2">
          <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="h-20 animate-pulse rounded bg-slate-100" />
        </div>
      )}
      {inquiry && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-slate-900">{inquiry.name}</span>
            <StatusBadge status={inquiry.status} />
            <span className="text-xs text-slate-500">
              {TYPE_LABELS[inquiry.inquiry_type] ?? inquiry.inquiry_type}
            </span>
          </div>
          <dl className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-slate-500">연락처</dt>
            <dd className="text-slate-900">{inquiry.phone}</dd>
            {inquiry.email && (
              <>
                <dt className="text-slate-500">이메일</dt>
                <dd className="truncate text-slate-900">{inquiry.email}</dd>
              </>
            )}
            <dt className="text-slate-500">접수</dt>
            <dd className="text-slate-900">
              {dayjs(inquiry.created_at).format('YYYY-MM-DD HH:mm')}
            </dd>
            {inquiry.subject && (
              <>
                <dt className="text-slate-500">제목</dt>
                <dd className="truncate text-slate-900">{inquiry.subject}</dd>
              </>
            )}
          </dl>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">문의 내용</p>
            {/* 간략히 — 길면 6줄까지만, 전체는 상세보기에서 */}
            <div className="rounded-lg bg-slate-50 p-3">
              <p
                data-testid="inquiry-preview-message"
                className="line-clamp-6 whitespace-pre-wrap text-sm text-slate-800"
              >
                {inquiry.message}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              닫기
            </Button>
            <Link
              to={`/admin/inquiries/${inquiry.id}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              상세보기
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </Modal>
  )
}
