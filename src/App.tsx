import { Routes, Route, Navigate } from 'react-router-dom'
import { useApp } from './store/AppContext'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import MemberLayout from './pages/member/MemberLayout'
import MemberHome from './pages/member/MemberHome'
import AssessmentPage from './pages/member/AssessmentPage'
import MemberReport from './pages/member/MemberReport'
import TeamOverview from './pages/member/TeamOverview'
import MentorLayout from './pages/mentor/MentorLayout'
import MentorDashboard from './pages/mentor/MentorDashboard'
import MemberDetail from './pages/mentor/MemberDetail'
import MatchBoard from './pages/mentor/MatchBoard'
import FinalAssignment from './pages/mentor/FinalAssignment'
import TeamManage from './pages/mentor/TeamManage'
import TeamList from './pages/mentor/TeamList'

function RequireAuth({ children, role }: { children: JSX.Element; role?: 'member' | 'teacher' }) {
  const { session, authLoading } = useApp()
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="text-center text-sub">
          <div className="text-3xl mb-3 animate-pulse">⏳</div>
          <p className="text-sm">正在恢复登录状态…</p>
        </div>
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  if (role && session.role !== role) {
    return <Navigate to={session.role === 'teacher' ? '/mentor' : '/member'} replace />
  }
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* 成员端 */}
      <Route
        path="/member"
        element={
          <RequireAuth role="member">
            <MemberLayout />
          </RequireAuth>
        }
      >
        <Route index element={<MemberHome />} />
        <Route path="assessment" element={<AssessmentPage />} />
        <Route path="report" element={<MemberReport />} />
        <Route path="team" element={<TeamOverview />} />
      </Route>

      {/* 导师端 */}
      <Route
        path="/mentor"
        element={
          <RequireAuth role="teacher">
            <MentorLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/mentor/teams" replace />} />
        <Route path="teams" element={<TeamList />} />
        <Route path="team" element={<TeamManage />} />
        <Route path="dashboard" element={<MentorDashboard />} />
        <Route path="member/:id" element={<MemberDetail />} />
        <Route path="match" element={<MatchBoard />} />
        <Route path="assignment" element={<FinalAssignment />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
