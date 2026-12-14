import { useSortable } from '@dnd-kit/sortable'
import { useFeatureOn } from '@/lib/navItems'
import { CSS } from '@dnd-kit/utilities'
import {
  Briefcase,
  Calendar,
  ChevronRight,
  FileText,
  FolderOpen,
  GripVertical,
  HelpCircle,
  type LucideIcon,
  Image as ImageIcon,
  Images,
  Layout,
  Library,
  MapPin,
  Newspaper,
  Phone,
  Trash2,
  Users,
  Type,
  LayoutGrid,
  MousePointerClick,
} from 'lucide-react'
import { Link } from 'react-router'
import { Toggle } from '@cms/ui'
import type { SectionType } from '@cms/types'
import type { Section } from '@/hooks/useSections'
import { sampleKeys } from '@/lib/sampleContent'
import { adminPagePath } from '@/lib/pageKey'

const SECTION_ICONS: Record<string, LucideIcon> = {
  HERO_BANNER: ImageIcon,
  INTRO: FileText,
  SERVICES: Briefcase,
  GALLERY: Images,
  RESERVATION: Calendar,
  CONTACT: Phone,
  MAP: MapPin,
  PORTFOLIO: FolderOpen,
  TEAM: Users,
  FAQ: HelpCircle,
  BOARD_LATEST: Newspaper,
  CONTENT_LIST: Library,
  // 새 위젯 (T-273)
  TEXT: Type,
  CARD_GRID: LayoutGrid,
  CTA: MousePointerClick,
}

// 화면에 보이는 섹션 종류 이름 — 모든 종류를 채워 내부 코드(HERO_SLIDER 등)가 보이지 않게 (T-319a)
const SECTION_TYPE_LABELS: Record<string, string> = {
  HERO_BANNER: '히어로 배너',
  INTRO: '소개',
  SERVICES: '서비스/진료',
  GALLERY: '갤러리',
  RESERVATION: '예약 안내',
  CONTACT: '연락처',
  MAP: '지도',
  PORTFOLIO: '포트폴리오',
  TEAM: '팀 소개',
  FAQ: 'FAQ',
  BOARD_LATEST: '게시판 연결',
  CONTENT_LIST: '콘텐츠 연결',
  TEXT: '텍스트',
  CARD_GRID: '카드 그리드',
  CTA: '행동 유도 (CTA)',
  // 코드형 템플릿 섹션
  HERO_SLIDER: '메인 비주얼',
  VIDEO_PLAYLIST: '영상 목록',
  STATS: '숫자 카드',
  NOTICE_LATEST: '공지 최신 글',
  SUB_HERO: '페이지 상단',
  CONTENT_BLOCK: '콘텐츠 블록',
  HISTORY_TIMELINE: '연혁',
  BOARD: '게시판',
} satisfies Record<SectionType, string> & Record<string, string>

interface SectionListItemProps {
  section: Section
  onToggle: (id: string) => void
  isToggling: boolean
  /** 있으면 삭제 버튼 노출 — 요금제 · 템플릿이 허용할 때만 (T-037-A) */
  onDelete?: (section: Section) => void
}

export function SectionListItem({
  section,
  onToggle,
  isToggling,
  onDelete,
}: SectionListItemProps) {
  const dragEnabled = useFeatureOn('DRAG_SECTION_ORDER')
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id, disabled: !dragEnabled })

  const sampleCount = sampleKeys(section).length
  // 모바일 설정 → 휴대폰에서 숨기기 (T-037-D)
  const mobileHidden = section.settings.some(
    (s) => s.field_key === 'mobile_hidden' && s.field_value === 'true',
  )
  const Icon = SECTION_ICONS[section.section_type] ?? Layout
  const typeLabel =
    SECTION_TYPE_LABELS[section.section_type] ?? '섹션'

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm ${
        isDragging ? 'z-10 opacity-70 shadow-md' : ''
      } ${section.is_active ? '' : 'opacity-60'}`}
    >
      {/* 드래그 핸들 — 순서 변경 기능이 꺼지면 숨긴다 (T-138) */}
      {dragEnabled && (
        <button
          type="button"
          className="cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
          aria-label={`${section.label} 순서 변경`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      {/* 타입 아이콘 */}
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
        <Icon className="h-4 w-4" />
      </span>

      {/* 라벨 + 타입 (클릭 시 상세 편집으로) */}
      <Link
        to={adminPagePath(section.page_key ?? 'home', `/sections/${section.id}`)}
        className="group flex min-w-0 flex-1 items-center gap-2 hover:text-blue-600"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-slate-900 group-hover:text-blue-600">
              {section.label}
            </span>
            {sampleCount > 0 && (
              <span
                className="flex-shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700"
                title="템플릿 샘플 문구·이미지가 그대로 남아 있어요"
              >
                샘플 {sampleCount}
              </span>
            )}
            {mobileHidden && (
              <span
                className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                title="휴대폰에서는 이 섹션이 보이지 않아요 (모바일 설정)"
              >
                📱 휴대폰 숨김
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{typeLabel}</div>
        </div>
        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-500" />
      </Link>

      {/* 활성화 토글 */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-500">
          {section.is_active ? '노출' : '숨김'}
        </span>
        <Toggle
          checked={section.is_active}
          onChange={() => onToggle(section.id)}
          disabled={isToggling}
          aria-label={`${section.label} 활성화 토글`}
        />
      </div>

      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(section)}
          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          aria-label={`${section.label} 삭제`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  )
}
