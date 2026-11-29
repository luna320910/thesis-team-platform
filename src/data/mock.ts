import type { User, Member, MemberReport } from '../types'
import { EXCEL_MEMBERS, EXCEL_ASSIGNMENT, MATCH_MATRIX, EXCEL_PROFILE, ROLE_WEIGHTS, MEMBER_COLORS } from './excelData'

// 团队邀请码
export const TEAM_CODE = 'THESIS2026'
export const TEAM_ID = 'team-thesis-01'
export const TEAM_NAME = '论文团队课题组'

// 12 项能力名（与题库/角色清单保持一致）
export const ABILITY_NAMES = [
  '文献检索', '文献综述写作', '定量分析', '质性访谈与编码', '问卷设计',
  '数据可视化', '学术写作', '排版与参考文献规范', '田野调研沟通', 'PPT 与答辩',
  '英文文献阅读', '组织统筹',
]

// Excel 能力列名 → 系统能力名映射（Excel 用「排版与参考文献」「PPT与答辩」，系统用规范名）
const ABILITY_NAME_MAP: Record<string, string> = {
  '文献检索': '文献检索',
  '文献综述写作': '文献综述写作',
  '定量分析': '定量分析',
  '质性访谈与编码': '质性访谈与编码',
  '问卷设计': '问卷设计',
  '数据可视化': '数据可视化',
  '学术写作': '学术写作',
  '排版与参考文献': '排版与参考文献规范',
  '田野调研沟通': '田野调研沟通',
  'PPT与答辩': 'PPT 与答辩',
  '英文文献阅读': '英文文献阅读',
  '组织统筹': '组织统筹',
}

// 演示账号（老师 + 成员测评演示账号）
export const DEMO_ACCOUNTS: User[] = [
  // 老师演示账号：高老师（账号 12345678912 / 密码 123456）
  { id: 'u-gao', username: '12345678912', password: '123456', name: '高老师', role: 'teacher', teamId: TEAM_ID, joined: true },
  // 成员测评演示账号（id 与 Excel 成员对齐，登录后可直接看到对应成员的数据）
  { id: 'u-excel-1', username: 'member01', password: '123456', name: '杨鹏凯', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-2', username: 'member02', password: '123456', name: '董楠楠', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-3', username: 'member03', password: '123456', name: '李磊', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-4', username: 'member04', password: '123456', name: '杨宝柳', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-5', username: 'member05', password: '123456', name: '鲁冠辰', role: 'member', teamId: TEAM_ID, joined: true },
  { id: 'u-excel-6', username: 'member06', password: '123456', name: '张扬帆', role: 'member', teamId: TEAM_ID, joined: true },
]

// 由 Excel「成员信息」构建成员数据：能力自评导入，兴趣/协作层未测评（待测评）
function buildMemberFromExcel(idx: number): Member {
  const p = EXCEL_MEMBERS[idx]
  const ability = ABILITY_NAMES.map((sysName, i) => {
    const excelName = Object.keys(ABILITY_NAME_MAP).find((k) => ABILITY_NAME_MAP[k] === sysName)!
    // Excel 里能力按列 A1..A12 顺序存储
    const score = p.ability['A' + (i + 1)]
    return { id: `A${i + 1}`, name: sysName, score: score ?? null, proof: '' }
  })

  // 由个人画像生成一句话总结（结合优势 + 最强能力 + 最适配角色）
  const prof = EXCEL_PROFILE.find((x) => x.name === p.name)
  const summary = `${p.advantage || '综合能力均衡'}，${prof?.topAbility ? `最擅长${prof.topAbility}` : ''}${prof?.bestRole ? `，适配「${prof.bestRole}」` : ''}。`

  // 推荐角色 = Excel 分工推荐里该成员作为「推荐人选」或「备选人选」的角色（按匹配度）
  const recRoles: string[] = []
  EXCEL_ASSIGNMENT.forEach((a) => {
    if (a.recommend === p.name) recRoles.push(a.role)
  })
  const recRoles2 = recRoles.slice(0, 3)

  const report: MemberReport = {
    ability,
    holland: null, // 未测评
    mbti: null, // 未测评
    summary,
    recommendedRoles: recRoles2,
  }

  return {
    id: `u-excel-${p.seq}`,
    name: p.name,
    teamId: TEAM_ID,
    mentorNote: '',
    calibrations: {},
    volunteerRoles: [],
    avoidRoles: p.avoid ? [p.avoid] : [],
    report,
    profile: {
      gender: p.gender,
      major: p.major,
      grade: p.grade,
      advantage: p.advantage,
      avoid: p.avoid,
      weeklyHours: p.weeklyHours,
      courses: p.courses,
      competitions: p.competitions,
      research: p.research,
      certificates: p.certificates,
      elderlyExp: p.elderlyExp,
    },
  }
}

// 预置成员数据（导师看板展示 Excel 6 人）
export const MOCK_MEMBERS: Member[] = EXCEL_MEMBERS.map((_, i) => buildMemberFromExcel(i))

// 重导出 Excel 数据，方便组件直接引用
export { EXCEL_MEMBERS, EXCEL_ASSIGNMENT, MATCH_MATRIX, EXCEL_PROFILE, ROLE_WEIGHTS, MEMBER_COLORS }

export function getMockUser(username: string, password: string): User | null {
  const u = DEMO_ACCOUNTS.find((a) => a.username === username)
  if (u && u.password === password) return u
  return null
}
