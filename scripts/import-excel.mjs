// 解析《养老论文小组_成员信息库.xlsx》，生成 src/data/excelData.ts
// 运行方式：node scripts/import-excel.mjs
import XLSX from 'xlsx'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const EXCEL_PATH = 'C:/Users/Lenovo/Desktop/养老论文小组_成员信息库.xlsx'
const OUT_PATH = path.join(__dirname, '..', 'src', 'data', 'excelData.ts')

const wb = XLSX.readFile(EXCEL_PATH)

// ===== 成员信息 =====
const ws1 = wb.Sheets['成员信息']
const d1 = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: '' })

const abilityNames = [
  '文献检索', '文献综述写作', '定量分析', '质性访谈与编码', '问卷设计',
  '数据可视化', '学术写作', '排版与参考文献', '田野调研沟通', 'PPT与答辩',
  '英文文献阅读', '组织统筹',
]

const members = []
for (let r = 3; r <= 8; r++) {
  const row = d1[r]
  if (!row || !String(row[1]).trim()) continue
  const ability = {}
  for (let k = 0; k < 12; k++) {
    const v = row[15 + k]
    ability['A' + (k + 1)] = (v === '' || v == null) ? null : Number(v)
  }
  members.push({
    seq: Number(row[0]),
    name: String(row[1]).trim(),
    gender: String(row[2]).trim(),
    studentNo: String(row[3]).trim(),
    major: String(row[4]).trim(),
    grade: String(row[5]).trim(),
    phone: String(row[6]),
    wechat: String(row[7]).trim(),
    email: String(row[8]).trim(),
    advantage: String(row[14]).trim(),
    avoid: String(row[28]).trim(),
    weeklyHours: String(row[29]).trim(),
    courses: String(row[9]).trim(),
    competitions: String(row[10]).trim(),
    research: String(row[11]).trim(),
    certificates: String(row[12]).trim(),
    elderlyExp: String(row[13]).trim(),
    ability,
  })
}

// ===== 能力—角色匹配 =====
const ws2 = wb.Sheets['能力—角色匹配']
const d2 = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: '' })

// 角色权重表（第一节，行3表头，行4-13数据）
const roleWeights = []
for (let r = 4; r <= 13; r++) {
  const row = d2[r]
  if (!row[0]) continue
  const w = {}
  for (let k = 0; k < 12; k++) w[abilityNames[k]] = Number(row[1 + k]) || 0
  roleWeights.push({ role: String(row[0]).trim(), weights: w })
}

// 个人-角色匹配度矩阵（第二节，行16表头，行17-26数据）
const matchMatrix = []
const matrixMemberNames = d2[16].slice(1, 7).map((s) => String(s).trim())
for (let r = 17; r <= 26; r++) {
  const row = d2[r]
  if (!row[0]) continue
  const scores = {}
  matrixMemberNames.forEach((name, i) => {
    scores[name] = Number(row[1 + i]) || 0
  })
  matchMatrix.push({ role: String(row[0]).trim(), scores })
}

// 分工推荐（第三节，行29表头，行30-39数据）
const assignment = []
for (let r = 30; r <= 39; r++) {
  const row = d2[r]
  if (!row[0]) continue
  assignment.push({
    role: String(row[0]).trim(),
    recommend: String(row[1]).trim(),
    recommendScore: Number(row[2]) || 0,
    backup: String(row[3]).trim(),
    backupScore: Number(row[4]) || 0,
    duty: String(row[5]).trim(),
  })
}

// 个人能力画像（第四节，行43-49）
const profile = []
for (let r = 43; r <= 48; r++) {
  const row = d2[r]
  if (!row[0] || row[0] === '成员7') continue
  profile.push({
    name: String(row[0]).trim(),
    avgScore: row[1] === '' ? null : Number(row[1]),
    topAbility: String(row[2]).trim(),
    secondAbility: String(row[4]).trim(),
    bestRole: String(row[6]).trim(),
  })
}

// ===== 生成 TS 文件 =====
const memberNameToId = {}
members.forEach((m, i) => {
  memberNameToId[m.name] = 'u-excel-' + (i + 1)
})

const ts = `// 本文件由 scripts/import-excel.mjs 自动解析生成
// 数据来源：《养老论文小组_成员信息库.xlsx》
//   · 工作表「成员信息」：6 名成员档案 + 12 项能力自评
//   · 工作表「能力—角色匹配」：角色权重、个人-角色匹配度矩阵、分工推荐、个人能力画像
// 注意：兴趣层（霍兰德）与协作层（MBTI）6 人均未作答，一律显示「待测评」，禁止编造。

// 成员固定区分色（用于导师看板热力图等）
export const MEMBER_COLORS: Record<string, string> = {
  杨鹏凯: '#4C8DFF', // 蓝
  董楠楠: '#FF9F43', // 橙
  李磊: '#2ECC8B', // 青绿
  杨宝柳: '#E14EC3', // 紫红
  鲁冠辰: '#F59E0B', // 琥珀
  张扬帆: '#334E68', // 藏青
}

export interface ExcelMemberProfile {
  seq: number
  name: string
  gender: string
  studentNo: string
  major: string
  grade: string
  phone: string
  wechat: string
  email: string
  advantage: string
  avoid: string
  weeklyHours: string
  courses: string
  competitions: string
  research: string
  certificates: string
  elderlyExp: string
  ability: Record<string, number | null>
}

export const EXCEL_MEMBERS: ExcelMemberProfile[] = ${JSON.stringify(members, null, 2)}

// 角色权重表
export interface RoleWeight { role: string; weights: Record<string, number> }
export const ROLE_WEIGHTS: RoleWeight[] = ${JSON.stringify(roleWeights, null, 2)}

// 个人—角色匹配度矩阵（原样导入，不重算）
export interface MatchMatrixRow { role: string; scores: Record<string, number> }
export const MATCH_MATRIX: MatchMatrixRow[] = ${JSON.stringify(matchMatrix, null, 2)}

// 分工推荐（原样导入）
export interface AssignmentRow {
  role: string
  recommend: string
  recommendScore: number
  backup: string
  backupScore: number
  duty: string
}
export const EXCEL_ASSIGNMENT: AssignmentRow[] = ${JSON.stringify(assignment, null, 2)}

// 个人能力画像（原样导入）
export interface ProfileRow {
  name: string
  avgScore: number | null
  topAbility: string
  secondAbility: string
  bestRole: string
}
export const EXCEL_PROFILE: ProfileRow[] = ${JSON.stringify(profile, null, 2)}
`

fs.writeFileSync(OUT_PATH, ts, 'utf8')
console.log('已生成:', OUT_PATH)
console.log('成员数:', members.length)
console.log('匹配矩阵角色数:', matchMatrix.length)
console.log('分工推荐数:', assignment.length)
console.log('画像数:', profile.length)
