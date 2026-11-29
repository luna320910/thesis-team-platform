// 三层测评题库（正式题目，严格按题号与计分方向实现）

// ============ 模块1：能力层（12项，1-5分自评） ============
export interface AbilityQuestion {
  id: string
  name: string
  anchors: string[] // 行为锚定说明
}

export const ABILITY_QUESTIONS: AbilityQuestion[] = [
  { id: 'A1', name: '文献检索', anchors: ['能使用知网/Google Scholar 等数据库', '会用关键词、主题词、引文追踪'] },
  { id: 'A2', name: '文献综述写作', anchors: ['能梳理前人研究脉络', '能归纳争议点与研究缺口'] },
  { id: 'A3', name: '定量分析', anchors: ['会用 SPSS/Excel/Stata', '能做描述统计、相关与回归'] },
  { id: 'A4', name: '质性访谈与编码', anchors: ['能设计访谈提纲', '能对转录文本做主题编码'] },
  { id: 'A5', name: '问卷设计', anchors: ['能设计量表与题项', '懂信效度与预测试'] },
  { id: 'A6', name: '数据可视化', anchors: ['会用 Excel/ECharts 制图', '能选对图表类型讲清数据'] },
  { id: 'A7', name: '学术写作', anchors: ['能写论文正文各章节', '逻辑清晰、语言规范'] },
  { id: 'A8', name: '排版与参考文献规范', anchors: ['熟悉 GB/T 7714', '会用 Word 样式与自动编号'] },
  { id: 'A9', name: '田野调研沟通', anchors: ['能预约、拜访、访谈', '能应对现场突发情况'] },
  { id: 'A10', name: 'PPT 与答辩', anchors: ['能制作汇报 PPT', '能清晰表达、应对提问'] },
  { id: 'A11', name: '英文文献阅读', anchors: ['能读懂英文摘要与全文', '能提炼核心观点'] },
  { id: 'A12', name: '组织统筹', anchors: ['能拆解任务、排期', '能协调成员、把控进度'] },
]

export const ABILITY_LEVELS = [
  { score: 1, label: '完全没接触', desc: '需要别人带' },
  { score: 2, label: '了解一点', desc: '看过但没实操' },
  { score: 3, label: '有人带能完成', desc: '可协作完成' },
  { score: 4, label: '能独立完成', desc: '可独当一面' },
  { score: 5, label: '能带别人做', desc: '可把控质量' },
]

// ============ 模块2：兴趣层（霍兰德，24题，5点量表，全部正向计分） ============
export type HollandKey = 'R' | 'I' | 'A' | 'S' | 'E' | 'C'

export interface HollandQuestion {
  id: string // H1..H24
  type: HollandKey
  text: string
}

export const HOLLAND_QUESTIONS: HollandQuestion[] = [
  { id: 'H1', type: 'R', text: '我愿意去养老院或社区做实地走访，亲手记录现场看到的情况。' },
  { id: 'H2', type: 'R', text: '我喜欢动手整理调研素材、拍照录像、核对现场记录这类具体事务。' },
  { id: 'H3', type: 'R', text: '比起坐在电脑前分析，我更愿意到真实场景里收集第一手资料。' },
  { id: 'H4', type: 'R', text: '我愿意承担跑腿、联系场地、搬运和布置调研物资这类实际工作。' },
  { id: 'H5', type: 'I', text: '我喜欢查阅大量文献，梳理前人研究并提出自己的分析。' },
  { id: 'H6', type: 'I', text: '面对一个问题，我习惯先查资料、找数据、用逻辑把它论证清楚。' },
  { id: 'H7', type: 'I', text: '我享受做数据统计、变量分析、写理论推导这类动脑的工作。' },
  { id: 'H8', type: 'I', text: '我愿意反复推敲概念、证据和逻辑，直到论证站得住脚。' },
  { id: 'H9', type: 'A', text: '我喜欢设计图表、排版画面，让研究结果看起来清楚又好看。' },
  { id: 'H10', type: 'A', text: '我愿意打磨PPT、案例叙述和表达，让汇报更有感染力。' },
  { id: 'H11', type: 'A', text: '我擅长用图文、比喻或故事把复杂内容讲得吸引人。' },
  { id: 'H12', type: 'A', text: '我愿意为了视觉效果和表达效果反复调整细节。' },
  { id: 'H13', type: 'S', text: '我愿意面对面访谈老人，耐心倾听他们讲述自己的经历。' },
  { id: 'H14', type: 'S', text: '与人沟通时，我会主动照顾对方的感受和情绪。' },
  { id: 'H15', type: 'S', text: '我愿意向受访者解释问卷、协助他们理解并填写。' },
  { id: 'H16', type: 'S', text: '看到别人被理解和帮助，会让我很有成就感。' },
  { id: 'H17', type: 'E', text: '我愿意牵头协调进度、推动大家按节点完成任务。' },
  { id: 'H18', type: 'E', text: '我愿意对外联系老师、机构或其他团队，负责沟通对接。' },
  { id: 'H19', type: 'E', text: '我愿意上台汇报、答辩，代表团队表达观点。' },
  { id: 'H20', type: 'E', text: '我喜欢做决策、安排分工，并对结果负责。' },
  { id: 'H21', type: 'C', text: '我愿意核对论文格式、逐条校对参考文献和注释。' },
  { id: 'H22', type: 'C', text: '我擅长把资料、文件、数据分类整理得井井有条。' },
  { id: 'H23', type: 'C', text: '面对重复性的细致工作，我有耐心做到准确无误。' },
  { id: 'H24', type: 'C', text: '我愿意负责归档、检查清单、查漏补缺这类保障性工作。' },
]

export const HOLLAND_NAMES: Record<HollandKey, string> = {
  R: '现实型',
  I: '研究型',
  A: '艺术型',
  S: '社会型',
  E: '企业型',
  C: '常规型',
}

export const HOLLAND_DESC: Record<HollandKey, string> = {
  R: '愿意实地走访、动手整理一手资料',
  I: '喜欢查文献、做分析、讲逻辑',
  A: '喜欢设计图表、打磨表达',
  S: '愿意访谈、倾听、照顾感受',
  E: '愿意协调、沟通、汇报、决策',
  C: '愿意核对、整理、细致校对',
}

// ============ 模块3：协作层（MBTI，20题，5点量表，每题高分偏向已标注） ============
export type MbtiDim = 'EI' | 'SN' | 'TF' | 'JP'
export type MbtiPole = 'E' | 'I' | 'S' | 'N' | 'T' | 'F' | 'J' | 'P'

export interface MbtiQuestion {
  id: string // M1..M20
  dim: MbtiDim
  pole: MbtiPole // 高分偏向端
  text: string
}

export const MBTI_QUESTIONS: MbtiQuestion[] = [
  { id: 'M1', dim: 'EI', pole: 'E', text: '组队做任务时，我更愿意和大家一起讨论着推进，而不是一个人闷头做。' },
  { id: 'M2', dim: 'EI', pole: 'E', text: '完成一段高强度合作后，我更需要和人交流来恢复精力。' },
  { id: 'M3', dim: 'EI', pole: 'E', text: '遇到问题时，我习惯先说出来和大家讨论，而不是先自己安静想清楚。' },
  { id: 'M4', dim: 'EI', pole: 'E', text: '我更愿意在公开场合表达观点，而不是只在小组内部发言。' },
  { id: 'M5', dim: 'EI', pole: 'E', text: '长时间独自工作会让我感到疲惫，我需要人际互动充电。' },
  { id: 'M6', dim: 'SN', pole: 'S', text: '做论文时，我更关注具体事实、数据和细节是否准确。' },
  { id: 'M7', dim: 'SN', pole: 'S', text: '我更愿意先把现有材料和事实弄扎实，再谈整体设想。' },
  { id: 'M8', dim: 'SN', pole: 'S', text: '我喜欢研究可落地、可验证的内容，而不是抽象的新想法。' },
  { id: 'M9', dim: 'SN', pole: 'S', text: '我习惯从一个个具体案例出发，而不是先构想宏大框架。' },
  { id: 'M10', dim: 'SN', pole: 'S', text: '我更在意方案是否现实可行，而不是它是否新颖有创意。' },
  { id: 'M11', dim: 'TF', pole: 'T', text: '分析材料时，我优先看逻辑是否严谨、证据是否客观。' },
  { id: 'M12', dim: 'TF', pole: 'T', text: '做决定时，我更看重道理和对错，而不是大家的情绪感受。' },
  { id: 'M13', dim: 'TF', pole: 'T', text: '即使会让别人不舒服，我也愿意指出逻辑上的问题。' },
  { id: 'M14', dim: 'TF', pole: 'T', text: '我习惯用客观标准衡量成果，而不是照顾每个人的面子。' },
  { id: 'M15', dim: 'TF', pole: 'T', text: '讨论分歧时，我更想把道理辩清楚，而不是维持气氛和谐。' },
  { id: 'M16', dim: 'JP', pole: 'J', text: '我喜欢提前列好计划和节点，按计划一步步完成。' },
  { id: 'M17', dim: 'JP', pole: 'J', text: '任务开始前，我会先定好目标和截止时间并严格执行。' },
  { id: 'M18', dim: 'JP', pole: 'J', text: '我喜欢事情有确定安排，不喜欢临时频繁变动。' },
  { id: 'M19', dim: 'JP', pole: 'J', text: '我倾向于先把任务完成，再留出时间放松。' },
  { id: 'M20', dim: 'JP', pole: 'J', text: '我希望提前定稿、留足检查时间，而不是边做边改。' },
]

export const MBTI_DIM_NAMES: Record<MbtiDim, string> = {
  EI: '能量来源 (E/I)',
  SN: '信息获取 (S/N)',
  TF: '决策方式 (T/F)',
  JP: '生活方式 (J/P)',
}

// 5点量表选项（兴趣层与协作层共用）
export const LIKERT_OPTIONS = [
  { value: 1, label: '非常不符合' },
  { value: 2, label: '不太符合' },
  { value: 3, label: '一般' },
  { value: 4, label: '比较符合' },
  { value: 5, label: '非常符合' },
]

// 一致性校验题对（语义相近，前后差异过大标记不稳定）
export const CONSISTENCY_CHECKS: { layer: 'holland' | 'mbti'; a: string; b: string }[] = [
  { layer: 'holland', a: 'H3', b: 'H4' },
  { layer: 'mbti', a: 'M1', b: 'M3' },
]
