import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { ChevronDown, X, ExternalLink, LogOut, Layers } from 'lucide-react'
import { REPORTS_PATH, isChildActive } from './navigation'
import type { LucideIcon } from 'lucide-react'
import { useReportedPosts } from '@/hooks/useBoards'
import { useAuthStore } from '@/stores/authStore'
import { type NavBadge, useNavBadge, useVisibleNavigation } from '@/lib/navItems'
import { appPath } from '@/lib/appPath'

const CLIENT_BASE_URL = import.meta.env.VITE_CLIENT_BASE_URL ?? 'http://localhost:3000'

interface NavChild {
  to: string
  label: string
  /** 마우스를 올리면 보이는 한 줄 설명 (T-230) */
  hint?: string
}

interface NavItem {
  to: string
  icon: LucideIcon
  label: string
  /** 있으면 눌러서 펼치는 2뎁스 메뉴 — 항목 자체는 이동하지 않는다 */
  children?: NavChild[]
}

interface SidebarProps {
  onClose?: () => void
}

const itemClass = (isActive: boolean) =>
  [
    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
    isActive
      ? 'bg-blue-50 text-blue-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  ].join(' ')

/** 기능 배포 표시 — 2뎁스 메뉴에도 (T-221, SEO 설정이 사이트 관리 아래로) */
function Badge({ badge }: { badge: NavBadge }) {
  if (badge === 'BETA')
    return (
      <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
        BETA
      </span>
    )
  if (badge === 'NEW')
    return (
      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
        NEW
      </span>
    )
  return null
}

/** 처리하지 않은 신고 수 (T-229) — 신고된 글 메뉴 옆 */
function CountBadge({ count }: { count: number }) {
  return (
    <span className="min-w-5 rounded-full bg-rose-100 px-1.5 py-0.5 text-center text-[10px] font-semibold text-rose-700">
      {count > 99 ? '99+' : count}
      <span className="sr-only">건 처리 필요</span>
    </span>
  )
}

interface NavGroupProps {
  item: NavItem
  children: NavChild[]
  /** 펼침은 사이드바가 하나만 정한다 (T-323) */
  open: boolean
  onToggle: () => void
  onNavigate?: () => void
}

const isInside = (pathname: string, children: NavChild[]) =>
  children.some(({ to }) => pathname === to || pathname.startsWith(`${to}/`))

/** 지금 화면이 들어 있는 펼침 메뉴 */
const groupOf = (pathname: string, items: NavItem[]): string | null =>
  items.find((item) => item.children && isInside(pathname, item.children))?.to ?? null

/** 눌러서 펼치는 메뉴 — 한 번에 하나만 펼친다 */
function NavGroup({ item, children, open, onToggle, onNavigate }: NavGroupProps) {
  const { pathname } = useLocation()
  const badgeOf = useNavBadge()
  const reportCount = useReportedPosts(item.to === '/admin/boards').data?.length ?? 0
  const inside = isInside(pathname, children)
  const Icon = item.icon
  const listId = `nav-group-${item.to.replaceAll('/', '-')}`

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
        className={`w-full ${itemClass(false)}${inside ? ' !text-blue-700' : ''}`}
      >
        <Icon size={18} aria-hidden="true" />
        <span className="flex-1 text-left">{item.label}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <ul id={listId} className="mt-0.5 space-y-0.5">
          {children.map(({ to, label, hint }) => (
            <li key={to}>
              {/* NavLink 는 주소 앞부분만 맞아도 켜져서, 켜짐은 isChildActive 로만 정한다 (T-187) */}
              <Link
                to={to}
                title={hint}
                onClick={onNavigate}
                aria-current={isChildActive(pathname, to, children) ? 'page' : undefined}
                className={[
                  'flex items-center gap-2 rounded-lg py-2 pl-10 pr-3 text-sm transition-colors',
                  isChildActive(pathname, to, children)
                    ? 'bg-blue-50 font-medium text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                ].join(' ')}
              >
                <span className="flex-1">{label}</span>
                <Badge badge={badgeOf(to)} />
                {to === REPORTS_PATH && reportCount > 0 && <CountBadge count={reportCount} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Sidebar({ onClose }: SidebarProps) {
  const user = useAuthStore((s) => s.user)
  const tenantSlug = useAuthStore((s) => s.tenantSlug)
  const logout = useAuthStore((s) => s.logout)
  const badgeOf = useNavBadge()

  const homepageUrl = tenantSlug ? `${CLIENT_BASE_URL}/${tenantSlug}` : null
  const visibleItems = useVisibleNavigation()
  const { pathname } = useLocation()
  // 펼친 메뉴는 하나 — 다른 메뉴를 펼치면 앞의 것은 닫히고,
  // 화면을 옮기면 그 화면이 든 메뉴만 펼친다 (T-323)
  const currentGroup = groupOf(pathname, visibleItems)
  const [openGroup, setOpenGroup] = useState<string | null>(currentGroup)
  useEffect(() => {
    setOpenGroup(currentGroup)
  }, [pathname, currentGroup])

  const handleLogout = async () => {
    await logout()
    window.location.href = appPath('/login')
  }

  return (
    <aside className="admin-sidebar w-64 flex flex-col h-full min-h-0 bg-white border-r border-slate-200">
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white">
            <Layers size={21} />
          </span>
          <div>
            <span className="text-lg font-bold tracking-tight text-blue-600">CMS</span>
            <p className="text-[10px] tracking-widest text-slate-400">TENANT ADMIN</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="사이드바 닫기"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1">
        <p className="mb-3 px-3 text-[10px] font-semibold tracking-widest text-slate-400">
          WORKSPACE
        </p>
        {visibleItems.map((item) => {
          const { to, icon: Icon, label, children } = item
          if (children)
            return (
              <NavGroup
                key={to}
                item={item}
                children={children}
                open={openGroup === to}
                onToggle={() => setOpenGroup((cur) => (cur === to ? null : to))}
                onNavigate={onClose}
              />
            )
          const badge = badgeOf(to)
          return (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) => itemClass(isActive)}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <Badge badge={badge} />
            </NavLink>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-100 space-y-1 shrink-0">
        {homepageUrl && (
          <a
            href={homepageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <ExternalLink size={16} aria-hidden="true" />내 홈페이지 바로가기
          </a>
        )}
        <div className="px-3 py-1">
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut size={16} aria-hidden="true" />
          로그아웃
        </button>
      </div>
    </aside>
  )
}
