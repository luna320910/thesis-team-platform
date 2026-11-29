import type { RoleDef, HollandType } from '../types'

// 10 个论文角色，标注最看重的能力与兴趣类型
export const ROLES: RoleDef[] = [
  {
    id: 'R1',
    name: '选题与框架设计',
    keyAbilities: ['学术写作', '文献综述写作'],
    keyHolland: ['I'],
    keyMbti: ['N'],
    description: '负责论文选题论证与研究框架搭建',
  },
  {
    id: 'R2',
    name: '文献检索与综述',
    keyAbilities: ['文献检索', '文献综述写作', '英文文献阅读'],
    keyHolland: ['I'],
    keyMbti: [],
    description: '负责文献检索、筛选与综述撰写',
  },
  {
    id: 'R3',
    name: '问卷设计与定量分析',
    keyAbilities: ['定量分析', '问卷设计'],
    keyHolland: ['I', 'S'],
    keyMbti: [],
    description: '负责问卷编制、数据采集与统计分析',
  },
  {
    id: 'R4',
    name: '质性访谈与编码',
    keyAbilities: ['质性访谈与编码', '田野调研沟通'],
    keyHolland: ['S'],
    keyMbti: ['F'],
    description: '负责访谈实施与质性资料编码分析',
  },
  {
    id: 'R5',
    name: '案例调研与田野',
    keyAbilities: ['田野调研沟通'],
    keyHolland: ['R', 'S', 'E'],
    keyMbti: [],
    description: '负责实地走访、案例收集与一手资料',
  },
  {
    id: 'R6',
    name: '数据可视化与图表',
    keyAbilities: ['数据可视化'],
    keyHolland: ['A', 'S'],
    keyMbti: [],
    description: '负责研究数据的图表化呈现',
  },
  {
    id: 'R7',
    name: '论文写作与润色',
    keyAbilities: ['学术写作', '文献综述写作'],
    keyHolland: ['I'],
    keyMbti: ['N'],
    description: '负责论文正文撰写与文字润色',
  },
  {
    id: 'R8',
    name: '排版与参考文献规范',
    keyAbilities: ['排版与参考文献规范'],
    keyHolland: ['C'],
    keyMbti: ['J'],
    description: '负责格式排版与参考文献校对',
  },
  {
    id: 'R9',
    name: 'PPT 与答辩汇报',
    keyAbilities: ['PPT 与答辩'],
    keyHolland: ['E', 'A'],
    keyMbti: [],
    description: '负责汇报 PPT 制作与答辩陈述',
  },
  {
    id: 'R10',
    name: '统筹与进度管理',
    keyAbilities: ['组织统筹'],
    keyHolland: ['E'],
    keyMbti: ['J'],
    description: '负责任务统筹、进度把控与对外协调',
  },
]

export const HOLLAND_TYPE_NAMES: Record<HollandType, string> = {
  R: '现实型',
  I: '研究型',
  A: '艺术型',
  S: '社会型',
  E: '企业型',
  C: '常规型',
}

// MBTI 倾向标签
export const MBTI_POLE_NAMES: Record<string, string> = {
  E: '外倾 E',
  I: '内倾 I',
  S: '实感 S',
  N: '直觉 N',
  T: '思考 T',
  F: '情感 F',
  J: '判断 J',
  P: '知觉 P',
}
