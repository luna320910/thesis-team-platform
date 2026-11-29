import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import type { Session, User, Member, AssessmentState, MemberReport, Team, Role } from '../types'
import { db } from './db'
import { MOCK_MEMBERS, TEAM_ID } from '../data/mock'
import { hashPassword, isValidAccount, isValidPassword, isValidName } from '../utils/auth'
import { generateTeamCode, normalizeJoinCode } from '../utils/teamCode'
import { parseMemberExcel, toMemberReport, toMemberProfile } from '../utils/excelImport'
import { supabase, isSupabaseConfigured, REDIRECT_URL } from '../lib/supabase'
import * as repo from '../lib/repository'

// 预计算 '123456' 的 SHA-256（演示账号密码）
const DEMO_PASSWORD_HASH = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92'

interface StoredAccount {
  id: string
  username: string
  password: string // 已哈希
  name: string
  role: Role
  teamId: string
  joined: boolean
}

// 认证相关返回类型
export interface AuthResult {
  ok: boolean
  msg?: string
  role?: Role
  needsProfile?: boolean
}

interface AppState {
  session: Session | null
  user: User | null
  // 认证
  login: (account: string, password: string) => Promise<AuthResult>
  loginWithEmailOtp: (email: string) => Promise<AuthResult>
  verifyEmailOtp: (email: string, code: string) => Promise<AuthResult>
  register: (name: string, account: string, password: string, role: Role, email: string) => Promise<AuthResult>
  sendRegisterEmailCode: (email: string) => Promise<AuthResult>
  requestPasswordReset: (identifier: string) => Promise<AuthResult>
  resetPassword: (newPassword: string) => Promise<AuthResult>
  accountExists: (account: string) => boolean
  logout: () => void
  authLoading: boolean
  // 团队
  joinTeam: (code: string) => Promise<{ ok: boolean; msg?: string }>
  teams: Team[]
  myTeams: Team[]
  currentTeam: Team | null
  createTeam: (name: string) => Promise<{ ok: boolean; msg?: string; team?: Team }>
  setCurrentTeam: (teamId: string | null) => void
  deleteTeam: (teamId: string) => Promise<{ ok: boolean; msg?: string }>
  importMembersFromExcel: (file: File) => Promise<{ ok: boolean; msg?: string; count?: number }>
  teamMembers: Member[]
  searchStudent: (keyword: string) => { id: string; username: string; name: string; teamId: string } | null
  addMemberToTeam: (accountId: string) => Promise<{ ok: boolean; msg?: string }>
  removeMemberFromTeam: (memberId: string) => Promise<{ ok: boolean; msg?: string }>
  // 测评
  assessment: AssessmentState
  updateAssessment: (patch: Partial<AssessmentState>) => void
  saveMemberReport: (report: MemberReport) => void
  members: Member[]
  updateMember: (id: string, patch: Partial<Member>) => void
}

const emptyAssessment: AssessmentState = {
  abilityDone: false,
  interestDone: false,
  collabDone: false,
  ability: {},
  abilityProof: {},
  interest: {},
  collab: {},
}

// 内置演示账号（仅本地演示模式使用）
const BUILTIN_ACCOUNTS: StoredAccount[] = [
  { id: 'u-gao', username: '12345678912', password: DEMO_PASSWORD_HASH, name: '高老师', role: 'teacher', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-1', username: 'member01', password: DEMO_PASSWORD_HASH, name: '杨鹏凯', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-2', username: 'member02', password: DEMO_PASSWORD_HASH, name: '董楠楠', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-3', username: 'member03', password: DEMO_PASSWORD_HASH, name: '李磊', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-4', username: 'member04', password: DEMO_PASSWORD_HASH, name: '杨宝柳', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-5', username: 'member05', password: DEMO_PASSWORD_HASH, name: '鲁冠辰', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-6', username: 'member06', password: DEMO_PASSWORD_HASH, name: '张扬帆', role: 'member', teamId: TEAM_ID, joined: true },
]

// 内置团队（本地演示模式）
const BUILTIN_TEAM: Team = {
  id: TEAM_ID,
  name: '论文团队课题组',
  joinCode: 'THESIS26',
  mentorId: 'u-gao',
  createdAt: Date.now(),
}

function initAccounts(): StoredAccount[] {
  const saved = db.read<StoredAccount[]>('accounts', [])
  const custom = saved.filter((a) => a.id.startsWith('u-custom-'))
  const normalized = custom.map((a) => ({
    ...a,
    role: a.role === ('mentor' as Role) ? ('teacher' as Role) : a.role,
  }))
  return [...BUILTIN_ACCOUNTS, ...normalized]
}

function initTeams(): Team[] {
  const saved = db.read<Team[]>('teams', [])
  if (saved.some((t) => t.id === BUILTIN_TEAM.id)) return saved
  return [BUILTIN_TEAM, ...saved]
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<StoredAccount[]>(initAccounts)
  const [teams, setTeams] = useState<Team[]>(initTeams)
  const [session, setSession] = useState<Session | null>(() => {
    const saved = db.read<Session | null>('session', null)
    if (!saved) return null
    const acc = initAccounts().find((a) => a.id === saved.userId)
    if (!acc) return null
    return { userId: saved.userId, role: acc.role }
  })
  const [members, setMembers] = useState<Member[]>(() => {
    const saved = db.read<Member[]>('members', [])
    const custom = saved.filter((m) => m.id.startsWith('u-custom-') || m.id.startsWith('u-imp-'))
    return [...MOCK_MEMBERS, ...custom]
  })
  const [assessmentMap, setAssessmentMap] = useState<Record<string, AssessmentState>>(() =>
    db.read<Record<string, AssessmentState>>('assessment', {}),
  )
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)

  // ------------------------------------------------------------------
  // Supabase 会话恢复：应用启动时恢复登录态，刷新不掉线
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return
    }

    let cancelled = false

    async function restore() {
      const { data } = await supabase!.auth.getSession()
      if (cancelled) return
      if (data.session?.user) {
        const uid = data.session.user.id
        try {
          const dbUser = await repo.getUserById(uid)
          if (dbUser) setSession({ userId: uid, role: dbUser.role })
          else setSession({ userId: uid, role: 'member' })
        } catch {
          setSession({ userId: uid, role: 'member' })
        }
      }
      setAuthLoading(false)
    }

    restore()

    const { data: authListener } = supabase.auth.onAuthStateChange((event, supabaseSession) => {
      if (event === 'SIGNED_OUT') {
        setSession(null)
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        const uid = supabaseSession?.user?.id
        if (uid) {
          setSession((prev) => (prev ? { ...prev, userId: uid } : { userId: uid, role: 'member' }))
        }
      }
    })

    return () => {
      cancelled = true
      authListener.subscription.unsubscribe()
    }
  }, [])

  // 本地模式：会话持久化到 localStorage
  useEffect(() => {
    if (!isSupabaseConfigured) {
      if (session) db.write('session', session)
      else db.remove('session')
    }
  }, [session])

  // 由 session 派生 user
  const user: User | null = session
    ? (() => {
        const acc = accounts.find((a) => a.id === session.userId)
        if (!acc) return null
        return {
          id: acc.id,
          username: acc.username,
          password: acc.password,
          name: acc.name,
          role: acc.role,
          teamId: acc.teamId,
          joined: acc.joined,
        }
      })()
    : null

  const assessment: AssessmentState = user ? assessmentMap[user.id] ?? emptyAssessment : emptyAssessment

  const myTeams: Team[] = user?.role === 'teacher'
    ? teams.filter((t) => t.mentorId === user.id)
    : []

  const currentTeam: Team | null = user?.role === 'teacher'
    ? (myTeams.find((t) => t.id === session?.teamId) ?? myTeams[0] ?? null)
    : null

  const teamMembers: Member[] = user
    ? members.filter((m) => {
        const teamId = user.role === 'teacher' ? currentTeam?.id : user.teamId
        return teamId ? m.teamId === teamId : false
      })
    : []

  // 本地模式：持久化
  useEffect(() => {
    if (!isSupabaseConfigured) db.write('accounts', accounts)
  }, [accounts])

  useEffect(() => {
    if (!isSupabaseConfigured) db.write('teams', teams)
  }, [teams])

  useEffect(() => {
    if (!isSupabaseConfigured) db.write('members', members)
  }, [members])

  useEffect(() => {
    if (!isSupabaseConfigured) db.write('assessment', assessmentMap)
  }, [assessmentMap])

  // ------------------------------------------------------------------
  // 认证
  // ------------------------------------------------------------------

  async function login(account: string, password: string): Promise<AuthResult> {
    const username = account.trim()
    if (!username) return { ok: false, msg: '请输入手机号' }
    if (!password) return { ok: false, msg: '请输入密码' }

    // 内置演示账号（如高老师 12345678912）无论在云端还是本地模式，都走本地账号校验，
    // 这样公网部署后也能用演示账号登录，并看到内置的 6 名成员数据。
    const builtinAcc = BUILTIN_ACCOUNTS.find((a) => a.username === username)
    if (builtinAcc) {
      const hash = await hashPassword(password)
      if (builtinAcc.password !== hash) return { ok: false, msg: '账号或密码错误' }
      setSession({ userId: builtinAcc.id, role: builtinAcc.role })
      return { ok: true, role: builtinAcc.role }
    }

    // 云端模式：手机号映射为 Auth 邮箱做密码登录
    if (supabase && isSupabaseConfigured) {
      const email = phoneToAuthEmail(username)
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { ok: false, msg: authErrorMsg(error.message) }
      return await finalizeAuthSession()
    }

    // 本地演示模式
    const acc = accounts.find((a) => a.username === username)
    if (!acc) return { ok: false, msg: '账号不存在，请先注册' }
    const hash = await hashPassword(password)
    if (acc.password !== hash) return { ok: false, msg: '账号或密码错误' }
    setSession({ userId: acc.id, role: acc.role })
    return { ok: true, role: acc.role }
  }

  async function loginWithEmailOtp(email: string): Promise<AuthResult> {
    if (!supabase) return { ok: false, msg: '邮件服务未配置' }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: REDIRECT_URL },
    })
    if (error) return { ok: false, msg: authErrorMsg(error.message) }
    return { ok: true, msg: '验证码已发送到邮箱，请查收' }
  }

  async function verifyEmailOtp(email: string, code: string): Promise<AuthResult> {
    if (!supabase) return { ok: false, msg: '邮件服务未配置' }
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    })
    if (error) return { ok: false, msg: authErrorMsg(error.message) }
    return await finalizeAuthSession()
  }

  async function sendRegisterEmailCode(email: string): Promise<AuthResult> {
    if (!supabase) return { ok: false, msg: '邮件服务未配置' }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: REDIRECT_URL },
    })
    if (error) return { ok: false, msg: authErrorMsg(error.message) }
    return { ok: true, msg: '验证码已发送，请查收邮箱' }
  }

  async function register(
    name: string,
    account: string,
    password: string,
    role: Role,
    email: string,
  ): Promise<AuthResult> {
    const username = account.trim()
    if (!name.trim()) return { ok: false, msg: '请输入姓名' }
    if (!isValidName(name)) return { ok: false, msg: '姓名需为2-20个中文或英文字符' }
    if (!isValidAccount(username)) return { ok: false, msg: '请输入正确的11位手机号' }
    if (!isValidPassword(password)) return { ok: false, msg: '密码需6-20位，且同时包含字母和数字' }
    if (!email.trim()) return { ok: false, msg: '请填写邮箱用于验证' }

    if (supabase && isSupabaseConfigured) {
      const authEmail = phoneToAuthEmail(username)
      const { data, error } = await supabase.auth.signUp({
        email: authEmail,
        password,
        options: {
          data: { name: name.trim(), role, phone: username, real_email: email.trim() },
        },
      })
      if (error) return { ok: false, msg: authErrorMsg(error.message) }

      const uid = data.user?.id
      if (!uid) return { ok: false, msg: '注册失败，请重试' }

      try {
        await repo.createUser({ id: uid, phone: username, name: name.trim(), role, joined: false })
        await repo.upsertProfile(uid, { real_name: name.trim(), phone: username, email: email.trim() })
      } catch {
        return { ok: false, msg: '账号创建失败，请稍后重试' }
      }

      if (data.session) {
        setSession({ userId: uid, role })
        return { ok: true, role }
      }
      return { ok: true, msg: '注册成功，请前往邮箱确认后登录', role }
    }

    // 本地演示模式
    if (accounts.some((a) => a.username === username)) return { ok: false, msg: '该账号已注册' }
    const hash = await hashPassword(password)
    const newAcc: StoredAccount = {
      id: 'u-custom-' + Date.now(),
      username,
      password: hash,
      name: name.trim(),
      role,
      teamId: '',
      joined: false,
    }
    setAccounts((prev) => [...prev, newAcc])
    if (role === 'member') {
      setMembers((prev) => [
        ...prev,
        {
          id: newAcc.id,
          name: newAcc.name,
          teamId: '',
          report: null,
          mentorNote: '',
          calibrations: {},
          volunteerRoles: [],
          avoidRoles: [],
        },
      ])
    }
    setSession({ userId: newAcc.id, role: newAcc.role })
    return { ok: true, role: newAcc.role }
  }

  async function requestPasswordReset(identifier: string): Promise<AuthResult> {
    const id = identifier.trim()
    if (!id) return { ok: false, msg: '请输入注册手机号或邮箱' }

    if (supabase && isSupabaseConfigured) {
      const email = isValidAccount(id) ? phoneToAuthEmail(id) : id
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${REDIRECT_URL}/reset-password`,
      })
      if (error) return { ok: false, msg: authErrorMsg(error.message) }
      return { ok: true, msg: '重置邮件已发送，请查收邮箱' }
    }

    const acc = accounts.find((a) => a.username === id)
    if (!acc) return { ok: false, msg: '未找到该账号' }
    return { ok: true, msg: '演示模式：请联系管理员重置密码' }
  }

  async function resetPassword(newPassword: string): Promise<AuthResult> {
    if (!isValidPassword(newPassword)) return { ok: false, msg: '密码需6-20位，且同时包含字母和数字' }
    if (supabase && isSupabaseConfigured) {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) return { ok: false, msg: authErrorMsg(error.message) }
      return { ok: true, msg: '密码已重置，请重新登录' }
    }
    return { ok: false, msg: '演示模式不支持重置密码' }
  }

  async function finalizeAuthSession(): Promise<AuthResult> {
    if (!supabase) return { ok: false, msg: '登录失败' }
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user?.id
    if (!uid) return { ok: false, msg: '登录失败' }

    let role: Role = 'member'
    try {
      const dbUser = await repo.getUserById(uid)
      if (dbUser) role = dbUser.role
    } catch {
      // users 表无记录时默认为 member
    }
    setSession({ userId: uid, role })
    return { ok: true, role }
  }

  function accountExists(account: string): boolean {
    return accounts.some((a) => a.username === account.trim())
  }

  function logout() {
    if (supabase && isSupabaseConfigured) {
      supabase.auth.signOut()
    }
    setSession(null)
  }

  function phoneToAuthEmail(phone: string): string {
    return `${phone}@thesis.local`
  }

  function authErrorMsg(msg: string): string {
    const map: Record<string, string> = {
      'Invalid login credentials': '账号或密码错误',
      'Email not confirmed': '邮箱尚未验证，请先完成邮箱确认',
      'User already registered': '该账号已注册',
      'Email rate limit exceeded': '发送过于频繁，请稍后再试',
      'Token has expired or is invalid': '验证码已过期或无效',
      'For security purposes, you can only request this after': '操作过于频繁，请稍后再试',
    }
    return map[msg] || msg
  }

  // ------------------------------------------------------------------
  // 团队
  // ------------------------------------------------------------------

  async function joinTeam(code: string): Promise<{ ok: boolean; msg?: string }> {
    if (!user) return { ok: false, msg: '请先登录' }
    const normalized = normalizeJoinCode(code)
    if (!normalized) return { ok: false, msg: '请输入加入码' }

    if (supabase && isSupabaseConfigured) {
      try {
        const team = await repo.getTeamByJoinCode(normalized)
        if (!team) return { ok: false, msg: '加入码错误，请核对老师提供的加入码' }
        const existingTeamId = await repo.getMemberTeamId(user.id)
        if (existingTeamId && existingTeamId !== team.id) {
          return { ok: false, msg: '你已加入其他团队，请先退出原团队' }
        }
        await repo.addTeamMember(team.id, user.id)
        await repo.updateUser(user.id, { joined: true })
        setSession((prev) => (prev ? { ...prev, role: prev.role } : prev))
        return { ok: true, msg: `已加入团队「${team.name}」` }
      } catch {
        return { ok: false, msg: '加入团队失败，请稍后重试' }
      }
    }

    const team = teams.find((t) => normalizeJoinCode(t.joinCode) === normalized)
    if (!team) return { ok: false, msg: '加入码错误，请核对老师提供的加入码' }
    setAccounts((prev) => prev.map((a) => (a.id === user.id ? { ...a, teamId: team.id, joined: true } : a)))
    setSession((prev) => (prev ? { ...prev, role: prev.role } : prev))
    setMembers((prev) => prev.map((m) => (m.id === user.id ? { ...m, teamId: team.id } : m)))
    return { ok: true, msg: `已加入团队「${team.name}」` }
  }

  async function createTeam(name: string): Promise<{ ok: boolean; msg?: string; team?: Team }> {
    if (!user || user.role !== 'teacher') return { ok: false, msg: '仅老师可创建团队' }
    if (!name.trim()) return { ok: false, msg: '请输入团队名称' }

    if (supabase && isSupabaseConfigured) {
      try {
        let code = generateTeamCode()
        let existing = await repo.getTeamByJoinCode(code)
        while (existing) {
          code = generateTeamCode()
          existing = await repo.getTeamByJoinCode(code)
        }
        const dbTeam = await repo.createTeam({ name: name.trim(), join_code: code, mentor_id: user.id })
        const team: Team = { id: dbTeam.id, name: dbTeam.name, joinCode: dbTeam.join_code, mentorId: dbTeam.mentor_id, createdAt: Date.now() }
        setTeams((prev) => [...prev, team])
        setSession((prev) => (prev ? { ...prev, teamId: team.id } : prev))
        return { ok: true, team }
      } catch {
        return { ok: false, msg: '创建团队失败，请稍后重试' }
      }
    }

    let code = generateTeamCode()
    while (teams.some((t) => normalizeJoinCode(t.joinCode) === code)) {
      code = generateTeamCode()
    }
    const team: Team = {
      id: 'team-' + Date.now(),
      name: name.trim(),
      joinCode: code,
      mentorId: user.id,
      createdAt: Date.now(),
    }
    setTeams((prev) => [...prev, team])
    setSession((prev) => (prev ? { ...prev, teamId: team.id } : prev))
    return { ok: true, team }
  }

  function setCurrentTeam(teamId: string | null) {
    if (!user || user.role !== 'teacher') return
    setSession((prev) => (prev ? { ...prev, teamId: teamId ?? undefined } : prev))
  }

  async function deleteTeam(teamId: string): Promise<{ ok: boolean; msg?: string }> {
    if (!user || user.role !== 'teacher') return { ok: false, msg: '仅老师可删除团队' }
    const team = teams.find((t) => t.id === teamId)
    if (!team || team.mentorId !== user.id) return { ok: false, msg: '无权操作该团队' }

    if (supabase && isSupabaseConfigured) {
      try {
        await repo.deleteTeam(teamId)
        setTeams((prev) => prev.filter((t) => t.id !== teamId))
        setSession((prev) => {
          if (prev && prev.teamId === teamId) return { ...prev, teamId: undefined }
          return prev
        })
        return { ok: true, msg: `已删除团队「${team.name}」` }
      } catch {
        return { ok: false, msg: '删除团队失败，请稍后重试' }
      }
    }

    setTeams((prev) => prev.filter((t) => t.id !== teamId))
    setAccounts((prev) => prev.map((a) => (a.teamId === teamId ? { ...a, teamId: '', joined: false } : a)))
    setMembers((prev) => prev.map((m) => (m.teamId === teamId ? { ...m, teamId: '' } : m)))
    setSession((prev) => {
      if (prev && prev.teamId === teamId) return { ...prev, teamId: undefined }
      return prev
    })
    return { ok: true, msg: `已删除团队「${team.name}」` }
  }

  async function importMembersFromExcel(file: File): Promise<{ ok: boolean; msg?: string; count?: number }> {
    if (!user || user.role !== 'teacher') return { ok: false, msg: '仅老师可导入成员' }
    if (!currentTeam) return { ok: false, msg: '请先创建并选择一个团队' }

    let result
    try {
      result = await parseMemberExcel(file)
    } catch (e) {
      return { ok: false, msg: e instanceof Error ? e.message : '解析失败' }
    }

    const imported: Member[] = result.members.map((imp, i) => ({
      id: 'u-imp-' + Date.now() + '-' + i,
      name: imp.name,
      teamId: currentTeam.id,
      report: toMemberReport(imp),
      mentorNote: '',
      calibrations: {},
      volunteerRoles: [],
      avoidRoles: imp.avoid ? [imp.avoid] : [],
      profile: toMemberProfile(imp),
    }))

    setMembers((prev) => {
      const rest = prev.filter(
        (m) => !(m.teamId === currentTeam.id && imported.some((x) => x.name === m.name)),
      )
      return [...rest, ...imported]
    })

    if (supabase && isSupabaseConfigured) {
      try {
        await repo.createImport({
          team_id: currentTeam.id,
          imported_by: user.id,
          file_name: file.name,
          member_count: imported.length,
          raw_data: { members: result.members.map((m) => ({ name: m.name, major: m.major, grade: m.grade })) },
        })
      } catch {
        // 导入日志失败不影响主流程
      }
    }

    return { ok: true, count: imported.length }
  }

  function searchStudent(keyword: string): { id: string; username: string; name: string; teamId: string } | null {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return null
    const acc = accounts.find(
      (a) => a.role === 'member' && (a.username.toLowerCase() === kw || a.name.toLowerCase() === kw),
    )
    if (!acc) return null
    return { id: acc.id, username: acc.username, name: acc.name, teamId: acc.teamId }
  }

  async function addMemberToTeam(accountId: string): Promise<{ ok: boolean; msg?: string }> {
    if (!user || user.role !== 'teacher') return { ok: false, msg: '仅老师可添加成员' }
    if (!currentTeam) return { ok: false, msg: '请先创建并选择一个团队' }

    const acc = accounts.find((a) => a.id === accountId)
    if (!acc) return { ok: false, msg: '未找到该用户' }
    if (acc.role !== 'member') return { ok: false, msg: '只能添加学生账号' }
    if (acc.teamId && acc.teamId !== currentTeam.id) {
      const otherTeam = teams.find((t) => t.id === acc.teamId)
      return { ok: false, msg: `该学生已在团队「${otherTeam?.name ?? '其他团队'}」，请先移出原团队` }
    }
    if (acc.teamId === currentTeam.id) return { ok: false, msg: '该学生已在本团队' }

    if (supabase && isSupabaseConfigured) {
      try {
        await repo.addTeamMember(currentTeam.id, accountId)
        await repo.updateUser(accountId, { joined: true })
      } catch {
        return { ok: false, msg: '添加成员失败，请稍后重试' }
      }
    }

    setAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, teamId: currentTeam.id, joined: true } : a)))
    setMembers((prev) => {
      const exists = prev.some((m) => m.id === accountId)
      if (exists) return prev.map((m) => (m.id === accountId ? { ...m, teamId: currentTeam.id } : m))
      return [...prev, { id: accountId, name: acc.name, teamId: currentTeam.id, report: null, mentorNote: '', calibrations: {}, volunteerRoles: [], avoidRoles: [] }]
    })
    return { ok: true, msg: `已将「${acc.name}」加入本团队` }
  }

  async function removeMemberFromTeam(memberId: string): Promise<{ ok: boolean; msg?: string }> {
    if (!user || user.role !== 'teacher') return { ok: false, msg: '仅老师可移出成员' }
    if (!currentTeam) return { ok: false, msg: '请先创建并选择一个团队' }

    const member = members.find((m) => m.id === memberId)
    if (!member || member.teamId !== currentTeam.id) return { ok: false, msg: '该成员不在本团队' }

    if (supabase && isSupabaseConfigured) {
      try {
        await repo.removeTeamMember(currentTeam.id, memberId)
        await repo.updateUser(memberId, { joined: false })
      } catch {
        return { ok: false, msg: '移出成员失败，请稍后重试' }
      }
    }

    setAccounts((prev) => prev.map((a) => (a.id === memberId ? { ...a, teamId: '', joined: false } : a)))
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, teamId: '' } : m)))
    return { ok: true, msg: `已将「${member.name}」移出本团队` }
  }

  function updateAssessment(patch: Partial<AssessmentState>) {
    if (!user) return
    setAssessmentMap((prev) => {
      const cur = prev[user.id] ?? emptyAssessment
      const next = { ...cur, ...patch }
      if (supabase && isSupabaseConfigured) {
        void persistAssessment(user.id, next)
      }
      return { ...prev, [user.id]: next }
    })
  }

  async function persistAssessment(userId: string, state: AssessmentState) {
    try {
      await repo.upsertAssessment(userId, 'ability', state.ability, state.abilityDone)
      await repo.upsertAssessment(userId, 'interest', state.interest, state.interestDone)
      await repo.upsertAssessment(userId, 'collab', state.collab, state.collabDone)
    } catch {
      // 落库失败不影响本地状态
    }
  }

  function saveMemberReport(report: MemberReport) {
    if (!user) return
    setMembers((prev) => prev.map((m) => (m.id === user.id ? { ...m, report } : m)))
  }

  function updateMember(id: string, patch: Partial<Member>) {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  return (
    <AppContext.Provider
      value={{
        session,
        user,
        login,
        loginWithEmailOtp,
        verifyEmailOtp,
        register,
        sendRegisterEmailCode,
        requestPasswordReset,
        resetPassword,
        accountExists,
        logout,
        authLoading,
        joinTeam,
        teams,
        myTeams,
        currentTeam,
        createTeam,
        setCurrentTeam,
        deleteTeam,
        importMembersFromExcel,
        teamMembers,
        searchStudent,
        addMemberToTeam,
        removeMemberFromTeam,
        assessment,
        updateAssessment,
        saveMemberReport,
        members,
        updateMember,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
