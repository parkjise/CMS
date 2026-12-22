import { Eye } from 'lucide-react'
import { PreviewBarHeight } from './PreviewBarHeight'

interface PreviewBannerProps {
  /** 미리보는 템플릿 이름 */
  templateName?: string
  /** 지금 내용 중 이 템플릿에서 보이지 않는 섹션 수 (T-057-A) */
  hiddenCount?: number
  /** 저장 전 미리보기 — 관리자 섹션 편집의 [미리보기] (T-206) */
  draft?: boolean
  /** 지금 홈페이지에 적용 중인 템플릿 (T-317) */
  applied?: boolean
  /** 코드형 미리보기 — 템플릿 예시 내용 / 내 내용 전환 (T-317) */
  contentLinks?: PreviewContentLinks
  /** 템플릿 전환안 미리보기 (T-361) — 전환안 버전 */
  transition?: { version?: string }
}

export interface PreviewContentLinks {
  current: 'sample' | 'mine'
  sampleHref: string
  mineHref: string
}

const toggleClass = (active: boolean) =>
  `rounded-full px-3 py-0.5 text-xs font-medium transition ${
    active ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
  }`

/**
 * 미리보기 모드 상단 고정 배너 (T-057).
 * 실제 사이트가 아니라 미리보기임을 명확히 알린다.
 */
export function PreviewBanner({
  templateName,
  hiddenCount = 0,
  draft = false,
  applied = false,
  contentLinks,
  transition,
}: PreviewBannerProps) {
  return (
    <div
      id="preview-bar"
      role="status"
      // 템플릿 헤더(oliva z 900)보다 위 — 헤더는 --preview-bar-h 만큼 내려온다 (T-317)
      className="sticky top-0 z-[1000] flex flex-col items-center justify-center gap-0.5 bg-slate-900 px-4 py-2 text-center text-sm font-medium text-white"
    >
      <span className="flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" aria-hidden />
        {transition ? (
          <span>
            전환안 미리보기{transition.version ? ` · 버전 ${transition.version}` : ''} — 아직 바뀌지
            않았어요. 문의 · 예약 · 결제는 실제로 보내지 않아요.
          </span>
        ) : draft ? (
          <span>저장 전 미리보기 — 아직 홈페이지에 반영되지 않았습니다. (10분 동안 볼 수 있어요)</span>
        ) : applied ? (
          <span>
            미리보기 모드
            {templateName ? ` · ${templateName}` : ''} — 지금 홈페이지에 적용 중인 템플릿입니다.
          </span>
        ) : (
          <span>
            미리보기 모드
            {templateName ? ` · ${templateName}` : ''} — 실제 사이트에는 아직
            적용되지 않았습니다.
          </span>
        )}
      </span>
      {contentLinks && (
        <nav aria-label="미리보기 내용" className="mt-1 flex items-center gap-1 rounded-full bg-slate-800 p-0.5">
          <a
            href={contentLinks.sampleHref}
            aria-current={contentLinks.current === 'sample' ? 'page' : undefined}
            className={toggleClass(contentLinks.current === 'sample')}
          >
            예시 내용
          </a>
          <a
            href={contentLinks.mineHref}
            aria-current={contentLinks.current === 'mine' ? 'page' : undefined}
            className={toggleClass(contentLinks.current === 'mine')}
          >
            내 내용
          </a>
        </nav>
      )}
      {hiddenCount > 0 && (
        <span className="text-xs font-normal text-amber-300" data-testid="preview-hidden-notice">
          지금 내용 중 {hiddenCount}개 섹션은 이 템플릿에서 보이지 않습니다. (내용은 지워지지
          않으며, 다시 맞는 템플릿으로 바꾸면 그대로 보입니다)
        </span>
      )}
      <PreviewBarHeight targetId="preview-bar" />
    </div>
  )
}
