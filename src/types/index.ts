// 全局类型定义

// 角色：teacher（老师）/ member（学生）。mentor 为历史别名，统一映射为 teacher。
export type Role = 'member' | 'teacher'
export type MentorRole = 'mentor' // 兼容旧代码

export interface User {
  id: string
  username: string // 登录账号（邮箱或手机号）
  password: string // 已加密（SHA-256 哈希），非明文
  name: string // 显示名
  role: Role
  teamId: string // 归属团队（老师为自己创建的团队；学生为加入的团队，空字符串表示未加入）
  joined: boolean
}

// 团队
export interface Team {
  id: string
  name: string
  joinCode: string // 6 位数字/字母加入码
  mentorId: string // 创建该团队的老师账号 id
  createdAt: number
}

// 能力层（12项，1-5分）
export interface AbilityItem {
  id: string
  name: string
  score: number | null // 1-5
  proof: string // 真实经历证明
}

// 兴趣层：霍兰德六型
export type HollandType = 'R' | 'I' | 'A' | 'S' | 'E' | 'C'

// 协作层：MBTI 四维
export type MbtiDimension = 'EI' | 'SN' | 'TF' | 'JP'

export interface AnswerRecord {
  // 能力层：ability_<id> -> 分值
  // 兴趣层：H1..H24 -> 1-5
  // 协作层：M1..M20 -> 1-5
  [key: string]: number | string
}

export interface AbilityProofRecord {
  [key: string]: string
}

export interface AssessmentState {
  // 各层完成情况
  abilityDone: boolean
  interestDone: boolean
  collabDone: boolean
  // 各层答题记录
  ability: AnswerRecord
  abilityProof: AbilityProofRecord
  interest: AnswerRecord
  collab: AnswerRecord
  // 各层草稿元数据（自动保存/恢复用）
  // 抽到的题目 id 列表（含顺序），恢复时据此重建同一套题
  abilityQuestionIds?: string[]
  interestQuestionIds?: string[]
  collabQuestionIds?: string[]
  // 当前进行到第几题（0-based）
  abilityCurrent?: number
  interestCurrent?: number
  collabCurrent?: number
}

// 单层草稿的云端存储结构（写入 assessments.data jsonb）
export interface AssessmentDraft {
  questionIds: string[] // 抽到的题目 id（含顺序）
  answers: AnswerRecord // 已答题目 { 题id: 分值 }（能力层 key 带 ability_ 前缀）
  proofs?: AbilityProofRecord // 能力层专属：真实经历证明
  currentIndex: number // 当前进行到第几题（0-based）
  result?: Record<string, unknown> | null // 提交后的结果快照（归档用）
}

export interface HollandResult {
  R: number
  I: number
  A: number
  S: number
  E: number
  C: number
  code: string // 前三字母
  unstable: boolean
}

export interface MbtiResult {
  EI: { toward: 'E' | 'I'; e: number; i: number; pct: string; mid?: boolean }
  SN: { toward: 'S' | 'N'; s: number; n: number; pct: string; mid?: boolean }
  TF: { toward: 'T' | 'F'; t: number; f: number; pct: string; mid?: boolean }
  JP: { toward: 'J' | 'P'; j: number; p: number; pct: string; mid?: boolean }
  unstable: boolean
}

export interface MemberReport {
  ability: AbilityItem[]
  holland: HollandResult | null // null 表示未测评（待测评）
  mbti: MbtiResult | null // null 表示未测评（待测评）
  summary: string // 一句话总结
  recommendedRoles: string[] // 推荐志愿角色
}

// Excel 导入的成员档案（来自《成员信息库.xlsx》「成员信息」工作表）
export interface MemberProfile {
  gender: string
  major: string
  grade: string
  advantage: string // 一句话优势
  avoid: string // 不擅长/希望避免
  weeklyHours: string // 每周可投入时间
  courses: string // 相关课程及成绩
  competitions: string // 竞赛获奖
  research: string // 科研或论文经历
  certificates: string // 证书与资质
  elderlyExp: string // 与养老相关经历
}

export interface Member {
  id: string
  name: string
  teamId: string
  report: MemberReport | null
  mentorNote: string // 导师校准备注
  calibrations: { [roleId: string]: number } // 导师校准分（可选覆盖）
  volunteerRoles: string[] // 成员自选最想承担
  avoidRoles: string[] // 成员自选希望避免
  profile?: MemberProfile // Excel 导入的档案
}

export interface RoleDef {
  id: string
  name: string
  keyAbilities: string[] // 看重的能力
  keyHolland: HollandType[] // 看重的兴趣
  keyMbti: string[] // 看重的协作倾向（如 ['I','N']）
  description: string
}

export interface MatchResult {
  roleId: string
  roleName: string
  score: number // 0-100
  reason: string[]
}

export interface Session {
  userId: string
  role: Role
  teamId?: string // 老师当前正在管理的团队 id（多团队支持）
}

// 个人敏感信息（仅本人与其所属团队的老师可见）
export interface PersonalProfile {
  realName: string // 真实姓名
  phone: string // 手机号（11 位）
  email: string // 邮箱（找回密码）
  wechat: string // 微信号
  school: string // 学校全称
  studentNo: string // 学号
  grade: string // 年级（大一/大二/大三/大四）
  major: string // 专业全称
}
