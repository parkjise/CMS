import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  Copy,
  ExternalLink,
  Eye,
  GitCompare,
  MoreHorizontal,
  Paintbrush,
  PencilLine,
  Send,
  Trash2,
} from 'lucide-react'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
import { usePagePreview } from '@/hooks/usePagePreview'
import { usePermissions } from '@/hooks/usePermissions'
import { usePublishFlow } from '@/hooks/usePublishFlow'
import { adminPagePath, designPagePath } from '@/lib/pageKey'
import { versionsPagePath } from '@/lib/pageVersions'

interface PageRowMenuProps {
  page: Page
  /** 이름 · 주소 바꾸기 = 설정 탭 — 페이지 직접 추가가 켜진 사업체만 (PageDetailPage 와 같다) */
  canRename: boolean
  onCopy?: (page: Page) => void
  onDelete?: (page: Page) => void
}

const ITEM_HEIGHT = 34

/** 버튼 아래 오른쪽 맞춤, 화면 아래가 모자라면 위로 */
const placeMenu = (rect: DOMRect, height: number) => ({
  top:
    rect.bottom + height > window.innerHeight
      ? Math.max(rect.top - height - 4, 8)
      : rect.bottom + 4,
  right: window.innerWidth - rect.right,
})

const ITEM =
  'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50'
const ICON = 'h-4 w-4 text-slate-400'

/**
 * 페이지 목록 행 작업 [⋯] (T-293, 원본 PM-01) — 디자인 편집 · 미리보기 · 화면에서 편집 · 발행 ·
 * 버전 보기 · 이름 바꾸기 · 복제 · 휴지통. 바깥을 누르거나 Esc · 스크롤하면 닫는다.
 */
export function PageRowMenu({ page, canRename, onCopy, onDelete }: PageRowMenuProps) {
  const canEdit = useCanEdit()
  // 승인 흐름(T-286)이면 발행은 발행자 · 관리자만 — [발행] 버튼과 같다
  const { canPublish } = usePermissions()
  const preview = usePagePreview(page)
  const publish = usePublishFlow(page)
  // 표가 가로 스크롤 상자 안이라 메뉴는 화면 기준(fixed)으로 띄운다 — 마지막 줄에서 잘리지 않게
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const open = pos !== null
  const ref = useRef<HTMLDivElement>(null)

  const close = () => setPos(null)
  const go = (fn: () => void) => () => {
    close()
    fn()
  }

  const items: [string, ReactNode][] = []
  const link = (to: string, icon: ReactNode, label: string) => (
    <Link role="menuitem" to={to} onClick={close} className={ITEM}>
      {icon}
      {label}
    </Link>
  )
  if (canEdit)
    items.push([
      'design',
      link(
        designPagePath(page.page_key),
        <Paintbrush className={ICON} aria-hidden />,
        '디자인 편집'
      ),
    ])
  if (canEdit)
    items.push([
      'preview',
      <button
        type="button"
        role="menuitem"
        disabled={preview.isPending}
        onClick={go(() => void preview.open())}
        title={page.is_public ? undefined : '숨김 페이지도 미리보기에서는 보여요'}
        className={ITEM}
      >
        <Eye className={ICON} aria-hidden />
        미리보기
      </button>,
    ])
  if (page.is_public)
    items.push([
      'site',
      <a
        role="menuitem"
        href={preview.siteUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={close}
        className={ITEM}
      >
        <ExternalLink className={ICON} aria-hidden />
        화면에서 편집
      </a>,
    ])
  if (canEdit && canPublish)
    items.push([
      'publish',
      <button
        type="button"
        role="menuitem"
        disabled={publish.busy}
        onClick={go(() => void publish.run())}
        className={ITEM}
      >
        <Send className={ICON} aria-hidden />
        발행
      </button>,
    ])
  items.push([
    'versions',
    link(versionsPagePath(page.page_key), <GitCompare className={ICON} aria-hidden />, '버전 보기'),
  ])
  if (canEdit && canRename)
    items.push([
      'rename',
      link(
        adminPagePath(page.page_key, '?tab=settings'),
        <PencilLine className={ICON} aria-hidden />,
        '이름 · 주소 바꾸기'
      ),
    ])
  if (onCopy)
    items.push([
      'copy',
      <button type="button" role="menuitem" onClick={go(() => onCopy(page))} className={ITEM}>
        <Copy className={ICON} aria-hidden />
        복제
      </button>,
    ])
  if (onDelete)
    items.push([
      'delete',
      <button
        type="button"
        role="menuitem"
        onClick={go(() => onDelete(page))}
        className={`${ITEM} text-rose-600 hover:bg-rose-50`}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        휴지통으로
      </button>,
    ])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setPos(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPos(null)
    }
    const onScroll = () => setPos(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  const toggle = () => {
    const rect = ref.current?.getBoundingClientRect()
    setPos(open || !rect ? null : placeMenu(rect, items.length * ITEM_HEIGHT + 8))
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${page.title} 메뉴`}
        className="rounded p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`${page.title} 메뉴`}
          className="fixed z-50 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          // 버튼 위치에서 계산한 값 그대로
          style={pos}
        >
          {items.map(([key, node]) => (
            <Fragment key={key}>{node}</Fragment>
          ))}
        </div>
      )}
      {/* 발행 전 검사 창 — 메뉴가 닫혀도 남는다 */}
      {publish.dialog}
    </div>
  )
}
