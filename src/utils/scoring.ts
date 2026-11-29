import type {
  AbilityItem,
  AnswerRecord,
  HollandResult,
  MbtiResult,
  MemberReport,
  MatchResult,
} from '../types'
import { ABILITY_QUESTIONS } from '../data/questions'
import { ROLES } from '../data/roles'

// ============ 能力层：将作答记录转为 AbilityItem[] ============
export function buildAbility(ability: AnswerRecord, proofs: Record<string, string>): AbilityItem[] {
  return ABILITY_QUESTIONS.map((q) => ({
    id: q.id,
    name: q.name,
    score: typeof ability[`ability_${q.id}`] === 'number' ? (ability[`ability_${q.id}`] as number) : null,
    proof: proofs[`proof_${q.id}`] ?? '',
  }))
}

// ============ 兴趣层：霍兰德计分 ============
export function calcHolland(answers: AnswerRecord): HollandResult {
  const res: Record<string, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }
  const keys = ['R', 'I', 'A', 'S', 'E', 'C'] as const
  // 每类 4 题：H1-H4=R, H5-H8=I, ...
  const typeOf: Record<string, string> = {}
  for (let i = 1; i <= 24; i++) {
    const typeIdx = Math.floor((i - 1) / 4)
    typeOf[`H${i}`] = keys[typeIdx]
  }
  for (let i = 1; i <= 24; i++) {
    const id = `H${i}`
    const v = answers[id]
    if (typeof v === 'number') res[typeOf[id]] += v
  }
  const sorted = [...keys].sort((a, b) => res[b] - res[a])
  const code = sorted.slice(0, 3).join('-')

  // 一致性校验：H3 与 H4 若一端 4-5、另一端 1-2
  const h3 = answers['H3'] as number | undefined
  const h4 = answers['H4'] as number | undefined
  let unstable = false
  if (typeof h3 === 'number' && typeof h4 === 'number') {
    const a = h3
    const b = h4
    if ((a >= 4 && b <= 2) || (b >= 4 && a <= 2)) unstable = true
  }

  return { R: res.R, I: res.I, A: res.A, S: res.S, E: res.E, C: res.C, code, unstable }
}

// ============ 协作层：MBTI 计分 ============
export function calcMbti(answers: AnswerRecord): MbtiResult {
  const dims = { EI: { e: 0, i: 0 }, SN: { s: 0, n: 0 }, TF: { t: 0, f: 0 }, JP: { j: 0, p: 0 } }
  // 每题高分偏向端（见题库），低分归对端
  const questionPoles: Record<string, { dim: 'EI' | 'SN' | 'TF' | 'JP'; pole: string }> = {
    M1: { dim: 'EI', pole: 'E' }, M2: { dim: 'EI', pole: 'E' }, M3: { dim: 'EI', pole: 'E' },
    M4: { dim: 'EI', pole: 'E' }, M5: { dim: 'EI', pole: 'E' },
    M6: { dim: 'SN', pole: 'S' }, M7: { dim: 'SN', pole: 'S' }, M8: { dim: 'SN', pole: 'S' },
    M9: { dim: 'SN', pole: 'S' }, M10: { dim: 'SN', pole: 'S' },
    M11: { dim: 'TF', pole: 'T' }, M12: { dim: 'TF', pole: 'T' }, M13: { dim: 'TF', pole: 'T' },
    M14: { dim: 'TF', pole: 'T' }, M15: { dim: 'TF', pole: 'T' },
    M16: { dim: 'JP', pole: 'J' }, M17: { dim: 'JP', pole: 'J' }, M18: { dim: 'JP', pole: 'J' },
    M19: { dim: 'JP', pole: 'J' }, M20: { dim: 'JP', pole: 'J' },
  }
  const opposite: Record<string, string> = { E: 'I', I: 'E', S: 'N', N: 'S', T: 'F', F: 'T', J: 'P', P: 'J' }

  for (let i = 1; i <= 20; i++) {
    const id = `M${i}`
    const v = answers[id]
    if (typeof v !== 'number') continue
    const { dim, pole } = questionPoles[id]
    const key = pole.toLowerCase()
    // 高分偏向端得分 = v，对端得分 = 6 - v（5点量表对称）
    const oppKey = opposite[pole].toLowerCase()
    ;(dims[dim] as Record<string, number>)[key] += v
    ;(dims[dim] as Record<string, number>)[oppKey] += 6 - v
  }

  const build = (toward: string, a: number, b: number) => {
    const total = a + b
    const pctA = Math.round((a / total) * 100)
    return { toward, pct: `${pctA}%` }
  }

  const EI = dims.EI.e >= dims.EI.i
    ? { toward: 'E' as const, e: dims.EI.e, i: dims.EI.i, pct: build('E', dims.EI.e, dims.EI.i).pct }
    : { toward: 'I' as const, e: dims.EI.e, i: dims.EI.i, pct: build('I', dims.EI.i, dims.EI.e).pct }
  const SN = dims.SN.s >= dims.SN.n
    ? { toward: 'S' as const, s: dims.SN.s, n: dims.SN.n, pct: build('S', dims.SN.s, dims.SN.n).pct }
    : { toward: 'N' as const, s: dims.SN.s, n: dims.SN.n, pct: build('N', dims.SN.n, dims.SN.s).pct }
  const TF = dims.TF.t >= dims.TF.f
    ? { toward: 'T' as const, t: dims.TF.t, f: dims.TF.f, pct: build('T', dims.TF.t, dims.TF.f).pct }
    : { toward: 'F' as const, t: dims.TF.t, f: dims.TF.f, pct: build('F', dims.TF.f, dims.TF.t).pct }
  const JP = dims.JP.j >= dims.JP.p
    ? { toward: 'J' as const, j: dims.JP.j, p: dims.JP.p, pct: build('J', dims.JP.j, dims.JP.p).pct }
    : { toward: 'P' as const, j: dims.JP.j, p: dims.JP.p, pct: build('P', dims.JP.p, dims.JP.j).pct }

  // 一致性校验：M1 与 M3
  const m1 = answers['M1'] as number | undefined
  const m3 = answers['M3'] as number | undefined
  let unstable = false
  if (typeof m1 === 'number' && typeof m3 === 'number') {
    const a = m1
    const b = m3
    if ((a >= 4 && b <= 2) || (b >= 4 && a <= 2)) unstable = true
  }

  return { EI, SN, TF, JP, unstable }
}

// ============ 生成一句话总结 ============
export function generateSummary(report: Omit<MemberReport, 'summary'>): string {
  const h = report.holland
  const m = report.mbti
  const topAbility = [...report.ability].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
  const parts: string[] = []
  if (h) {
    const hollandMap: Record<string, string> = { R: '实地动手', I: '研究分析', A: '创意表达', S: '沟通关怀', E: '统筹推动', C: '细致规范' }
    const topHolland = h.code.split('-')[0]
    parts.push(`兴趣偏向${hollandMap[topHolland] ?? '综合'}`)
  }
  parts.push(`最擅长${topAbility?.name ?? '综合能力'}`)
  if (m) parts.push(`协作上${m.EI.toward === 'E' ? '偏好讨论协作' : '偏好独立思考'}`)
  return parts.join('，') + '。'
}

// ============ 匹配度计算 ============
export function calcMatch(
  report: MemberReport,
  volunteerRoles: string[] = [],
  avoidRoles: string[] = [],
): MatchResult[] {
  const abilityMap: Record<string, number> = {}
  report.ability.forEach((a) => (abilityMap[a.name] = a.score ?? 0))

  const results: MatchResult[] = ROLES.map((role) => {
    const reasons: string[] = []
    // 1. 能力分（60%）
    let abilityScore = 0
    if (role.keyAbilities.length > 0) {
      const sum = role.keyAbilities.reduce((acc, k) => acc + (abilityMap[k] ?? 0), 0)
      abilityScore = sum / role.keyAbilities.length / 5 * 100 // 归一 0-100
      if (abilityScore >= 70) reasons.push(`核心能力「${role.keyAbilities.join('、')}」较强`)
    } else {
      abilityScore = 60
    }

    // 2. 兴趣匹配（25%）—— 未测评时按中性值 60 处理
    let interestScore = 60
    if (report.holland && role.keyHolland.length > 0) {
      const sum = role.keyHolland.reduce((acc, k) => acc + report.holland![k], 0)
      interestScore = sum / role.keyHolland.length / 20 * 100
      if (interestScore >= 60) reasons.push(`兴趣匹配「${role.keyHolland.join('、')}」型`)
    }

    // 3. 协作偏好匹配（15%）—— 未测评时按中性值 60 处理
    let collabScore = 60
    if (report.mbti && role.keyMbti.length > 0) {
      let hit = 0
      role.keyMbti.forEach((k) => {
        if (k === 'N') hit += report.mbti!.SN.toward === 'N' ? 1 : 0
        if (k === 'S') hit += report.mbti!.SN.toward === 'S' ? 1 : 0
        if (k === 'F') hit += report.mbti!.TF.toward === 'F' ? 1 : 0
        if (k === 'T') hit += report.mbti!.TF.toward === 'T' ? 1 : 0
        if (k === 'J') hit += report.mbti!.JP.toward === 'J' ? 1 : 0
        if (k === 'P') hit += report.mbti!.JP.toward === 'P' ? 1 : 0
        if (k === 'E') hit += report.mbti!.EI.toward === 'E' ? 1 : 0
        if (k === 'I') hit += report.mbti!.EI.toward === 'I' ? 1 : 0
      })
      collabScore = (hit / role.keyMbti.length) * 100
      if (collabScore >= 70) reasons.push('协作偏好契合')
    }

    let score = abilityScore * 0.6 + interestScore * 0.25 + collabScore * 0.15

    // 志愿角色加分、回避角色扣分
    if (volunteerRoles.includes(role.name)) {
      score += 8
      reasons.push('成员主动志愿该角色')
    }
    if (avoidRoles.includes(role.name)) {
      score -= 10
      reasons.push('成员希望回避该角色')
    }

    score = Math.max(0, Math.min(100, Math.round(score)))
    return { roleId: role.id, roleName: role.name, score, reason: reasons }
  })

  return results.sort((a, b) => b.score - a.score)
}
