// Excel 导入解析（前端运行时，使用 xlsx 库）
// 读取「成员信息」和「能力—角色匹配」两个工作表
// 解析失败或表头不匹配时抛出明确错误，不静默丢数据

import * as XLSX from 'xlsx'
import type { MemberReport, MemberProfile } from '../types'

// 12 项能力列名（Excel 表头顺序，与「成员信息」工作表第 15-26 列一致）
export const EXCEL_ABILITY_NAMES = [
  '文献检索', '文献综述写作', '定量分析', '质性访谈与编码', '问卷设计',
  '数据可视化', '学术写作', '排版与参考文献', '田野调研沟通', 'PPT与答辩',
  '英文文献阅读', '组织统筹',
]

// 系统内能力名（规范化，与题库/角色清单一致）
export const SYSTEM_ABILITY_NAMES = [
  '文献检索', '文献综述写作', '定量分析', '质性访谈与编码', '问卷设计',
  '数据可视化', '学术写作', '排版与参考文献规范', '田野调研沟通', 'PPT 与答辩',
  '英文文献阅读', '组织统筹',
]

export interface ImportedMember {
  name: string
  gender: string
  major: string
  grade: string
  advantage: string
  avoid: string
  weeklyHours: string
  courses: string
  competitions: string
  research: string
  certificates: string
  elderlyExp: string
  ability: Record<string, number | null> // A1..A12
}

export interface ImportedAssignment {
  role: string
  recommend: string
  recommendScore: number
  backup: string
  backupScore: number
  duty: string
}

export interface ImportedMatchMatrix {
  role: string
  scores: Record<string, number>
}

export interface ImportResult {
  members: ImportedMember[]
  assignment: ImportedAssignment[]
  matchMatrix: ImportedMatchMatrix[]
}

/**
 * 解析上传的 Excel 文件。
 * 返回成员列表、分工推荐、匹配度矩阵。
 * 表头或格式不对时抛出 Error，由调用方展示。
 */
export async function parseMemberExcel(file: File): Promise<ImportResult> {
  const buf = await file.arrayBuffer()
  let wb: XLSX.WorkBook
  try {
    wb = XLSX.read(buf, { type: 'array' })
  } catch {
    throw new Error('无法解析该文件，请确认是有效的 .xlsx 文件')
  }

  if (!wb.SheetNames.includes('成员信息')) {
    throw new Error(`未找到「成员信息」工作表，现有工作表：${wb.SheetNames.join('、')}`)
  }

  const ws1 = wb.Sheets['成员信息']
  const d1 = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: '' }) as unknown[][]

  // 校验表头：第 3 行（索引 2）应包含「姓名」和「一句话优势」等关键列
  const header = d1[2] as unknown[]
  if (!header || header.length < 30) {
    throw new Error('「成员信息」工作表表头不完整（列数不足），请使用标准模板')
  }
  const nameColIdx = findHeaderIndex(header, '姓名')
  const advantageColIdx = findHeaderIndex(header, '一句话优势')
  if (nameColIdx < 0 || advantageColIdx < 0) {
    throw new Error('「成员信息」工作表表头缺少「姓名」或「一句话优势」列，表头对不上')
  }

  const members: ImportedMember[] = []
  // 从第 4 行（索引 3）开始读取成员数据
  for (let r = 3; r < d1.length; r++) {
    const row = d1[r]
    if (!row || !String(row[1] ?? '').trim()) continue // 姓名列为空则跳过（空行）
    const ability: Record<string, number | null> = {}
    for (let k = 0; k < 12; k++) {
      const v = row[15 + k]
      ability['A' + (k + 1)] = v === '' || v == null ? null : Number(v)
    }
    members.push({
      name: String(row[1]).trim(),
      gender: String(row[2] ?? '').trim(),
      major: String(row[4] ?? '').trim(),
      grade: String(row[5] ?? '').trim(),
      advantage: String(row[14] ?? '').trim(),
      avoid: String(row[28] ?? '').trim(),
      weeklyHours: String(row[29] ?? '').trim(),
      courses: String(row[9] ?? '').trim(),
      competitions: String(row[10] ?? '').trim(),
      research: String(row[11] ?? '').trim(),
      certificates: String(row[12] ?? '').trim(),
      elderlyExp: String(row[13] ?? '').trim(),
      ability,
    })
  }

  if (members.length === 0) {
    throw new Error('「成员信息」工作表中未解析到任何成员，请检查姓名列是否填写')
  }

  // 能力—角色匹配表（可选，缺该表时仅导入成员信息，不影响）
  let assignment: ImportedAssignment[] = []
  let matchMatrix: ImportedMatchMatrix[] = []
  if (wb.SheetNames.includes('能力—角色匹配')) {
    const ws2 = wb.Sheets['能力—角色匹配']
    const d2 = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: '' }) as unknown[][]

    // 匹配度矩阵：查找含「角色」或「成员」的表头行，动态定位
    const matrixHeaderRow = findRowWith(d2, '角色', '成员')
    if (matrixHeaderRow >= 0) {
      const mHeader = d2[matrixHeaderRow] as unknown[]
      const mNames = mHeader.slice(1).map((s) => String(s).trim()).filter((s) => s && s !== '匹配度' && s !== '')
      for (let r = matrixHeaderRow + 1; r < d2.length; r++) {
        const row = d2[r]
        if (!row || !String(row[0] ?? '').trim()) continue
        if (String(row[0]).includes('分工') || String(row[0]).includes('推荐')) break
        const scores: Record<string, number> = {}
        mNames.forEach((name, i) => {
          const v = row[1 + i]
          scores[name] = v === '' || v == null ? 0 : Number(v)
        })
        matchMatrix.push({ role: String(row[0]).trim(), scores })
      }
    }

    // 分工推荐：查找含「推荐」和「备选」的表头行
    const assignHeaderRow = findRowWith(d2, '推荐', '备选')
    if (assignHeaderRow >= 0) {
      for (let r = assignHeaderRow + 1; r < d2.length; r++) {
        const row = d2[r]
        if (!row || !String(row[0] ?? '').trim()) continue
        assignment.push({
          role: String(row[0]).trim(),
          recommend: String(row[1] ?? '').trim(),
          recommendScore: Number(row[2]) || 0,
          backup: String(row[3] ?? '').trim(),
          backupScore: Number(row[4]) || 0,
          duty: String(row[5] ?? '').trim(),
        })
      }
    }
  }

  return { members, assignment, matchMatrix }
}

function findHeaderIndex(header: unknown[], keyword: string): number {
  return header.findIndex((h) => String(h ?? '').includes(keyword))
}

function findRowWith(rows: unknown[][], ...keywords: string[]): number {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (!row) continue
    const joined = row.map((c) => String(c ?? '')).join(' ')
    if (keywords.every((k) => joined.includes(k))) return i
  }
  return -1
}

// 将导入的成员数据转换为系统 MemberReport（兴趣/协作未测评 → null，禁止编造）
export function toMemberReport(imp: ImportedMember): MemberReport {
  const ability = SYSTEM_ABILITY_NAMES.map((sysName, i) => ({
    id: `A${i + 1}`,
    name: sysName,
    score: imp.ability['A' + (i + 1)] ?? null,
    proof: '',
  }))
  return {
    ability,
    holland: null,
    mbti: null,
    summary: imp.advantage || '能力自评已录入，兴趣与协作层待测评。',
    recommendedRoles: [],
  }
}

export function toMemberProfile(imp: ImportedMember): MemberProfile {
  return {
    gender: imp.gender,
    major: imp.major,
    grade: imp.grade,
    advantage: imp.advantage,
    avoid: imp.avoid,
    weeklyHours: imp.weeklyHours,
    courses: imp.courses,
    competitions: imp.competitions,
    research: imp.research,
    certificates: imp.certificates,
    elderlyExp: imp.elderlyExp,
  }
}
