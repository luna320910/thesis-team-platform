import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Avatar } from '../../components/ui'
import Logo from '../../components/Logo'

export default function MentorLayout() {
  const { user, currentTeam, logout } = useApp()
  const navigate = useNavigate()

  const nav = [
    { to: '/mentor/teams', label: '我的团队', end: false },
    { to: '/mentor/team', label: '团队管理', end: false },
    { to: '/mentor/dashboard', label: '团队看板', end: false },
    { to: '/mentor/match', label: '分工匹配', end: false },
    { to: '/mentor/assignment', label: '最终分工', end: false },
  ]

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-line">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Logo size={32} showText={true} text="论文团队分工与测评平台" />
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm whitespace-nowrap transition ${
                    isActive ? 'text-brand bg-brand/10 font-medium' : 'text-sub hover:text-ink'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentTeam && (
              <span className="hidden md:inline-flex items-center text-xs text-brand bg-brand/10 px-2 py-0.5 rounded-full">
                当前：{currentTeam.name}
              </span>
            )}
            <div className="flex items-center gap-2">
              <Avatar name={user?.name || '?'} size={32} />
              <span className="text-sm text-ink hidden sm:block">{user?.name}</span>
              <span className="text-xs text-white bg-brand-dark px-2 py-0.5 rounded-full">老师</span>
            </div>
            <button onClick={handleLogout} className="text-sm text-sub hover:text-brand transition">
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
