import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Avatar } from '../../components/ui'
import Logo from '../../components/Logo'

export default function MemberLayout() {
  const { user, logout, joinTeam, teams } = useApp()
  const navigate = useNavigate()
  const [showJoin, setShowJoin] = useState(false)
  const [code, setCode] = useState('')
  const [joinMsg, setJoinMsg] = useState('')
  const [joinErr, setJoinErr] = useState('')

  const nav = [
    { to: '/member', label: '测评首页', end: true },
    { to: '/member/report', label: '个人报告' },
    { to: '/member/team', label: '团队概览' },
  ]

  // 用户加入的团队
  const joinedTeam = user?.teamId ? teams.find((t) => t.id === user.teamId) : null

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  async function handleJoin() {
    setJoinErr('')
    setJoinMsg('')
    const r = await joinTeam(code)
    if (r.ok) {
      setJoinMsg(r.msg || '已加入团队 ✓')
      setTimeout(() => setShowJoin(false), 1200)
    } else {
      setJoinErr(r.msg || '加入码错误')
    }
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Logo size={32} showText={true} />
          </div>

          <nav className="flex items-center gap-1">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm transition ${
                    isActive ? 'text-brand bg-brand/10 font-medium' : 'text-sub hover:text-ink'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Avatar name={user?.name || '?'} size={32} />
              <span className="text-sm text-ink hidden sm:block">{user?.name}</span>
              <span className="text-xs text-brand bg-brand/10 px-2 py-0.5 rounded-full">学生</span>
            </div>
            <button onClick={handleLogout} className="text-sm text-sub hover:text-brand transition">
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* 团队加入提示 */}
        {!user?.joined && (
          <div className="mb-6 card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xl">🔑</span>
              <div>
                <p className="text-sm font-medium text-ink">你还没有加入团队</p>
                <p className="text-xs text-sub">输入老师提供的团队加入码即可加入</p>
              </div>
            </div>
            <button className="btn-primary" onClick={() => setShowJoin(true)}>
              加入团队
            </button>
          </div>
        )}

        {user?.joined && joinedTeam && (
          <div className="mb-6 card px-4 py-2.5 flex items-center gap-2 text-xs text-sub">
            <span className="text-ok">✓</span>
            已加入团队：<span className="text-ink font-medium">{joinedTeam.name}</span>
          </div>
        )}

        {showJoin && (
          <div className="mb-6 card p-5">
            <p className="text-sm font-medium text-ink mb-3">输入团队加入码</p>
            <div className="flex gap-3">
              <input
                className="input flex-1 uppercase"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="例如 A3K9X2"
              />
              <button className="btn-primary" onClick={handleJoin}>
                确认加入
              </button>
            </div>
            {joinMsg && <p className="text-xs mt-2 text-ok">{joinMsg}</p>}
            {joinErr && <p className="text-xs mt-2 text-warn">{joinErr}</p>}
            <p className="text-xs text-sub mt-3">加入码由老师在其「团队管理」页生成，请向老师索取。</p>
          </div>
        )}

        <Outlet />
      </main>
    </div>
  )
}
