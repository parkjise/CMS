import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Bell,
  Building2,
  CreditCard,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Palette,
  ToggleRight,
  Wallet,
  X,
} from 'lucide-react'
import { useSuperAuthStore } from '@/stores/superAuthStore'

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: '대시보드' },
  { to: '/tenants', icon: Building2, label: '테넌트 관리' },
  { to: '/features', icon: ToggleRight, label: '기능 배포' },
  { to: '/templates', icon: Palette, label: '템플릿 관리' },
  { to: '/announcements', icon: Bell, label: '공지 관리' },
  { to: '/monitoring', icon: LineChart, label: '모니터링' },
  { to: '/revenue', icon: Wallet, label: '수익 관리' },
  { to: '/billing', icon: CreditCard, label: '결제 현황' },
]

export function SuperAdminLayout() {
  const navigate = useNavigate()
  const clearAuth = useSuperAuthStore((s) => s.clearAuth)
  const user = useSuperAuthStore((s) => s.user)
  // 1024px 미만은 메뉴를 접어 둔다 — 좁은 화면에서 본문이 밀려 가로 스크롤이 생기던 것 (T-320)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const handleLogout = () => {
    clearAuth()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="super-admin-menu"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <span className="text-base font-bold">CMS 슈퍼 어드민</span>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="rounded p-1 text-slate-300 hover:bg-slate-800 lg:hidden"
            aria-label="메뉴 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 p-3">
          <p className="mb-2 truncate px-3 text-xs text-slate-400">
            {user?.email ?? '운영자'}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            로그아웃
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="메뉴 열기"
            aria-expanded={menuOpen}
            aria-controls="super-admin-menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900">CMS 슈퍼 어드민</span>
        </header>
        {/* min-w-0: 넓은 표는 표 상자 안에서만 가로로 밀린다 */}
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
