import { createPortal } from 'react-dom'
import dayjs from 'dayjs'
import { useInquiry } from '@/hooks/useInquiries'
import { StatusBadge, TYPE_LABELS } from './StatusBadge'

interface InquiryHoverPreviewProps {
  inquiryId: string
  /** 마우스를 올린 이름의 위치 — 그 아래(자리가 없으면 위)에 띄운다 */
  anchor: DOMRect
}

const CARD_WIDTH = 320
const CARD_MAX_HEIGHT = 300

/**
 * 문의 미리보기 (T-346, 2026-12-17 사용자 요청) — 목록의 이름에 마우스를 올리면 간략 정보만.
 * 누르면 상세 페이지. 미리보기만으로는 읽음 처리하지 않는다(상세 페이지를 열 때 읽음).
 */
export function InquiryHoverPreview({ inquiryId, anchor }: InquiryHoverPreviewProps) {
  const inquiryQuery = useInquiry(inquiryId)
  const inquiry = inquiryQuery.data
  const below = anchor.bottom + 6 + CARD_MAX_HEIGHT <= window.innerHeight
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - CARD_WIDTH - 8))
  const position = below
    ? { top: anchor.bottom + 6, left }
    : { bottom: window.innerHeight - anchor.top + 6, left }

  return createPortal(
    <div
      role="tooltip"
      aria-label="문의 미리보기"
      data-testid="inquiry-hover-preview"
      style={{ ...position, width: CARD_WIDTH, maxHeight: CARD_MAX_HEIGHT }}
      className="pointer-events-none fixed z-50 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-lg"
    >
      {!inquiry ? (
        <div className="space-y-2">
          <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="h-14 animate-pulse rounded bg-slate-100" />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{inquiry.name}</span>
            <StatusBadge status={inquiry.status} />
            <span className="text-xs text-slate-500">
              {TYPE_LABELS[inquiry.inquiry_type] ?? inquiry.inquiry_type}
            </span>
          </div>
          <dl className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
            <dt className="text-slate-500">연락처</dt>
            <dd className="text-slate-800">{inquiry.phone}</dd>
            {inquiry.email && (
              <>
                <dt className="text-slate-500">이메일</dt>
                <dd className="truncate text-slate-800">{inquiry.email}</dd>
              </>
            )}
            <dt className="text-slate-500">접수</dt>
            <dd className="text-slate-800">
              {dayjs(inquiry.created_at).format('YYYY-MM-DD HH:mm')}
            </dd>
            {inquiry.subject && (
              <>
                <dt className="text-slate-500">제목</dt>
                <dd className="truncate text-slate-800">{inquiry.subject}</dd>
              </>
            )}
          </dl>
          {/* 내용은 4줄까지 — 전체는 누르면 상세 페이지 */}
          <div className="rounded-lg bg-slate-50 p-2.5">
            <p
              data-testid="inquiry-preview-message"
              className="line-clamp-4 whitespace-pre-wrap text-xs text-slate-700"
            >
              {inquiry.message}
            </p>
          </div>
          <p className="text-[11px] text-slate-400">누르면 상세 페이지로 이동해요.</p>
        </div>
      )}
    </div>,
    document.body
  )
}
