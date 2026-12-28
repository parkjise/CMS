import { Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { useAiAssistEnabled } from '@/hooks/useAiAssist'

/** 대시보드 — [AI 로 홈페이지 만들기] (스튜디오 기획 14.1 ②, T-394b). 편집 계정 · AI 기능이 켜졌을 때만 */
export function AiStartCard() {
  const enabled = useAiAssistEnabled('AI_COPY_SUGGEST')
  if (!enabled) return null
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-blue-100 text-blue-700">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-blue-900">AI 로 홈페이지 만들기</p>
          <p className="text-sm text-blue-800">
            가게 소개 한 줄이면 AI 가 템플릿과 페이지 · 블록 구성안을 만들어 드려요.
          </p>
        </div>
      </div>
      <Link
        to="/admin/ai-start"
        className="inline-flex h-10 flex-shrink-0 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
      >
        시작하기
      </Link>
    </div>
  )
}
