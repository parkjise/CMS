import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { InquiryDetail } from '@/components/inquiries/InquiryDetail'
import { PageTitle } from '@/components/layout/PageTitle'

/** 문의 상세 페이지 (T-345, 2026-12-17 사용자 요청 — 상세보기는 페이지로) */
export function InquiryDetailPage() {
  const { inquiryId = '' } = useParams()
  const navigate = useNavigate()
  return (
    <div className="space-y-5 p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle
          title="문의 상세"
          description="문의 내용을 보고 상태 · 메모 · 답변을 처리하세요."
        />
        <Link
          to="/admin/inquiries"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          목록으로
        </Link>
      </div>
      <InquiryDetail
        inquiryId={inquiryId}
        onDeleted={() => navigate('/admin/inquiries', { replace: true })}
      />
    </div>
  )
}
