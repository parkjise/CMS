import type { ComponentType } from 'react'
import { Link } from 'react-router'
import {
  ArrowUpRight,
  FileText,
  Image,
  Layers,
  LayoutTemplate,
  Plus,
  SlidersHorizontal,
  SquarePlus,
  Sparkles,
  X,
} from 'lucide-react'
import { SITE_HOME } from '@/components/layout/navigation'
import { AiPanel } from '@/components/design/AiPanel'
import { LayerTree } from '@/components/design/LayerTree'
import { MediaPanel } from '@/components/design/MediaPanel'
import { PagesPanel } from '@/components/design/PagesPanel'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useSectionLimits } from '@/hooks/useSections'
import { type LeftPanel, useDesignStore } from '@/stores/designStore'

/** 세로 메뉴 7개 — 목업 RAIL 과 같은 순서 · 이름 */
const RAIL: { key: LeftPanel; label: string; title: string; icon: ComponentType<{ className?: string }> }[] = [
  { key: 'pages', label: '페이지', title: '페이지', icon: FileText },
  { key: 'design', label: '디자인', title: '디자인 라이브러리', icon: LayoutTemplate },
  { key: 'elem', label: '요소', title: '요소 추가', icon: SquarePlus },
  { key: 'layers', label: '레이어', title: '레이어', icon: Layers },
  { key: 'media', label: '미디어', title: '미디어', icon: Image },
  { key: 'ai', label: 'AI', title: 'AI 편집', icon: Sparkles },
  { key: 'admin', label: '관리', title: '관리', icon: SlidersHorizontal },
]

interface StudioLeftProps {
  page: Page
  sections: DraftSection[]
}

/**
 * 스튜디오 왼쪽 (T-377, 목업 · 기획 3장) — 세로 메뉴 7개와 옆 패널.
 * 메뉴를 누르면 패널이 열리고, 같은 메뉴를 다시 누르거나 ✕ 를 누르면 닫혀 캔버스가 넓어진다.
 * 좁은 화면(1024px 미만)은 세로 메뉴가 위쪽 가로 줄이 된다.
 */
export function StudioLeft({ page, sections }: StudioLeftProps) {
  const leftPanel = useDesignStore((s) => s.leftPanel)
  const toggle = useDesignStore((s) => s.toggleLeftPanel)
  const close = () => useDesignStore.getState().openLeftPanel(null)
  const current = RAIL.find((r) => r.key === leftPanel)

  return (
    <div className="flex h-full min-h-0 flex-col bg-white lg:flex-row">
      <nav
        aria-label="스튜디오 메뉴"
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#e6e6e6] px-2 py-1.5 lg:w-16 lg:flex-col lg:items-center lg:overflow-visible lg:border-b-0 lg:border-r lg:px-0 lg:py-3"
      >
        {RAIL.map(({ key, label, icon: Icon }) => {
          const on = leftPanel === key
          const ai = key === 'ai'
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(key)}
              title={label}
              className={`flex w-[52px] shrink-0 flex-col items-center gap-1 rounded-[9px] pb-1.5 pt-2 text-[11px] font-semibold ${
                on
                  ? ai
                    ? 'bg-[#f1edff] text-[#7b61ff]'
                    : 'bg-[#e5f4ff] text-[#005fb0]'
                  : ai
                    ? 'text-[#7b61ff] hover:bg-[#f2f3f7]'
                    : 'text-[#5c5f6a] hover:bg-[#f2f3f7]'
              }`}
            >
              <Icon className="h-[21px] w-[21px]" aria-hidden />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
      {current && (
        <section
          aria-label={current.title}
          className="flex min-h-0 flex-1 flex-col lg:w-[260px] lg:flex-none lg:border-r lg:border-[#e6e6e6]"
        >
          <div className="flex shrink-0 items-center gap-1.5 pb-2 pl-4 pr-3 pt-4">
            <h2 className="flex-1 text-base font-semibold tracking-[-0.35px] text-slate-900">{current.title}</h2>
            <button
              type="button"
              onClick={close}
              aria-label="패널 닫기"
              title="패널 닫기"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-[#f2f3f7]"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {leftPanel === 'pages' && <PagesPanel currentKey={page.page_key} />}
            {leftPanel === 'design' && <DesignPanel pageKey={page.page_key} />}
            {leftPanel === 'elem' && <ElementsPanel />}
            {leftPanel === 'layers' && <LayerTree page={page} sections={sections} />}
            {leftPanel === 'media' && <MediaPanel pageId={page.id} sections={sections} />}
            {leftPanel === 'ai' && <AiPanel pageId={page.id} pageTitle={page.title} sections={sections} />}
            {leftPanel === 'admin' && <AdminLinksPanel />}
          </div>
        </section>
      )}
    </div>
  )
}

const NOTE = 'rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600'

/** [디자인] — 디자인을 골라 넣는 라이브러리는 T-378. 지금은 블록 추가 창으로 */
function DesignPanel({ pageKey }: { pageKey: string }) {
  const canEdit = useCanEdit()
  const limits = useSectionLimits(pageKey)
  const requestAdd = useDesignStore((s) => s.requestAdd)
  const canAdd = canEdit && Boolean(limits.data?.can_add)
  return (
    <div className="space-y-2 px-3 pb-3">
      {canAdd && (
        <button
          type="button"
          onClick={() => requestAdd()}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0d99ff] text-[13px] font-semibold text-white hover:bg-[#0b8ae6]"
        >
          <Plus className="h-4 w-4" aria-hidden />
          블록 추가
        </button>
      )}
      <p className={NOTE}>
        종류별 디자인을 미리 보고 골라 넣거나 바꾸는 라이브러리는 다음 단계에서 열려요. 지금은{' '}
        <b>블록 추가</b>로 넣어요.
      </p>
    </div>
  )
}

/** [요소] — 기본 요소 얹기(T-384) · 떠 있는 요소(T-380~382)는 다음 단계 */
function ElementsPanel() {
  return (
    <div className="space-y-2 px-3 pb-3">
      <p className={NOTE}>
        제목 · 텍스트 · 버튼 · 이미지 같은 요소를 섹션 위에 얹고 끌어서 옮기는 기능, 전화 · 상담 버튼과 퀵메뉴
        같은 떠 있는 요소는 다음 단계에서 열려요.
      </p>
      <p className={NOTE}>
        사진 + 글 · 카드 · 지도 같은 완성 블록은 아래 도구 막대의 <b>＋ 블록</b>으로 넣어요.
      </p>
    </div>
  )
}

const ADMIN_LINKS: { to: string; name: string; desc: string }[] = [
  { to: '/admin/contents', name: '콘텐츠', desc: '메뉴 · 소개 · 직원 같은 글' },
  { to: '/admin/boards', name: '게시판', desc: '공지 · 후기 · 자유 게시판' },
  { to: '/admin/inquiries', name: '문의', desc: '받은 문의 확인 · 답변' },
  { to: SITE_HOME, name: '사이트 설정', desc: '도메인 · 연락처 · SNS' },
  { to: '/admin/site/seo', name: '검색 노출', desc: '구글 서치 콘솔 · 검색 설정' },
]

/** [관리] — 목록으로 다루는 일은 관리자 화면에서, 새 탭으로 */
function AdminLinksPanel() {
  return (
    <div className="space-y-1.5 px-3 pb-3">
      <p className={NOTE}>글 · 게시판 · 문의 같은 목록은 관리자 화면에서 다뤄요. 누르면 새 탭으로 열려요.</p>
      {ADMIN_LINKS.map(({ to, name, desc }) => (
        <Link
          key={to}
          to={to}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg border border-[#e6e6e6] px-3 py-2 hover:bg-[#f7f8fa]"
        >
          <span className="min-w-0 flex-1">
            <b className="block text-[13px] text-slate-900">{name}</b>
            <small className="block truncate text-xs text-slate-500">{desc}</small>
          </span>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">(새 탭)</span>
        </Link>
      ))}
    </div>
  )
}
