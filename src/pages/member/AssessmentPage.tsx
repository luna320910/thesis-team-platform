import { useMemo, useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import {
  ABILITY_QUESTIONS,
  ABILITY_LEVELS,
  HOLLAND_QUESTIONS,
  MBTI_QUESTIONS,
  LIKERT_OPTIONS,
} from '../../data/questions'
import { buildAbility, calcHolland, calcMbti, generateSummary, calcMatch } from '../../utils/scoring'
import { ProgressBar } from '../../components/ui'
import type { HollandQuestion, MbtiQuestion, AbilityQuestion, HollandKey, MbtiDim } from '../../data/questions'

type Layer = 'ability' | 'interest' | 'collab'

const LAYER_META: Record<Layer, { title: string; color: string; icon: string }> = {
  ability: { title: '能力层', color: '#4C8DFF', icon: '💪' },
  interest: { title: '兴趣层', color: '#FF9F43', icon: '🧭' },
  collab: { title: '协作层', color: '#7C5CFC', icon: '🤝' },
}

// 通用 Fisher-Yates 洗牌（返回新数组）
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 霍兰德抽题：每类随机抽 4 题（共 24 题），并整体打乱顺序
function pickHolland(): HollandQuestion[] {
  const keys: HollandKey[] = ['R', 'I', 'A', 'S', 'E', 'C']
  const picked: HollandQuestion[] = []
  keys.forEach((k) => {
    const pool = HOLLAND_QUESTIONS.filter((q) => q.type === k)
    picked.push(...shuffle(pool).slice(0, 4))
  })
  return shuffle(picked)
}

// MBTI 抽题：每维随机抽 5 题（共 20 题），并整体打乱顺序
function pickMbti(): MbtiQuestion[] {
  const dims: MbtiDim[] = ['EI', 'SN', 'TF', 'JP']
  const picked: MbtiQuestion[] = []
  dims.forEach((d) => {
    const pool = MBTI_QUESTIONS.filter((q) => q.dim === d)
    picked.push(...shuffle(pool).slice(0, 5))
  })
  return shuffle(picked)
}

export default function AssessmentPage() {
  const { assessment, updateAssessment, saveMemberReport } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const layerParam = params.get('layer') as Layer | null
  const [layer, setLayer] = useState<Layer>(layerParam && LAYER_META[layerParam] ? layerParam : 'ability')
  const [current, setCurrent] = useState(0) // 当前题序号（分页，每页 1 题）

  // 各层本地作答状态（初始化自已保存的 assessment）
  const [abilityAns, setAbilityAns] = useState<Record<string, number>>({})
  const [abilityProof, setAbilityProof] = useState<Record<string, string>>({})
  const [hollandAns, setHollandAns] = useState<Record<string, number>>({})
  const [mbtiAns, setMbtiAns] = useState<Record<string, number>>({})

  // 每次进入页面重新随机抽题（不缓存，同一人多次测题目不同）
  const [hollandQuestions, setHollandQuestions] = useState<HollandQuestion[]>(() => pickHolland())
  const [mbtiQuestions, setMbtiQuestions] = useState<MbtiQuestion[]>(() => pickMbti())

  // 初始化
  useEffect(() => {
    setAbilityAns(assessment.ability as Record<string, number>)
    setAbilityProof(assessment.abilityProof as Record<string, string>)
    setHollandAns(assessment.interest as Record<string, number>)
    setMbtiAns(assessment.collab as Record<string, number>)
  }, [])

  // 切换 layer
  useEffect(() => {
    if (layerParam && LAYER_META[layerParam]) setLayer(layerParam)
    setCurrent(0)
  }, [layerParam])

  const abilityQuestions = ABILITY_QUESTIONS

  const meta = LAYER_META[layer]
  const questions: AbilityQuestion[] | HollandQuestion[] | MbtiQuestion[] =
    layer === 'ability'
      ? abilityQuestions
      : layer === 'interest'
        ? hollandQuestions
        : mbtiQuestions

  const total = questions.length
  const progress = ((current + 1) / total) * 100

  // 当前题
  const q = questions[current] as any

  function answerAbility(value: number) {
    setAbilityAns((prev) => ({ ...prev, [`ability_${q.id}`]: value }))
  }
  function answerProof(text: string) {
    setAbilityProof((prev) => ({ ...prev, [`proof_${q.id}`]: text }))
  }
  function answerLikert(value: number) {
    if (layer === 'interest') setHollandAns((prev) => ({ ...prev, [q.id]: value }))
    else setMbtiAns((prev) => ({ ...prev, [q.id]: value }))
  }

  // 当前题的已选值
  function currentValue(): number | undefined {
    if (layer === 'ability') return abilityAns[`ability_${q.id}`]
    if (layer === 'interest') return hollandAns[q.id]
    return mbtiAns[q.id]
  }

  function save(andFinish: boolean) {
    if (layer === 'ability') {
      updateAssessment({ ability: abilityAns, abilityProof })
      if (andFinish) {
        updateAssessment({ abilityDone: true })
        // 即时反馈
        const items = buildAbility(abilityAns, abilityProof)
        const top = [...items].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
        alert(`能力层完成！你的最强能力是「${top?.name}」。`)
      }
    } else if (layer === 'interest') {
      updateAssessment({ interest: hollandAns })
      if (andFinish) {
        updateAssessment({ interestDone: true })
        const h = calcHolland(hollandAns, hollandQuestions)
        const map: Record<string, string> = { R: '实地动手', I: '研究分析', A: '创意表达', S: '沟通关怀', E: '统筹推动', C: '细致规范' }
        const top = h.code.split('-')[0]
        alert(`兴趣层完成！你的兴趣偏向「${map[top] ?? top}」（${h.code}）。`)
      }
    } else {
      updateAssessment({ collab: mbtiAns })
      if (andFinish) {
        updateAssessment({ collabDone: true })
        const m = calcMbti(mbtiAns, mbtiQuestions)
        alert(`协作层完成！协作上你偏${m.EI.toward === 'E' ? '外向讨论' : '独立思考'}。`)
      }
    }

    if (andFinish) {
      // 检查是否三层全完成，生成报告
      checkAndBuildReport()
      navigate('/member')
    }
  }

  function checkAndBuildReport() {
    // 判断三层是否全部完成（基于最新本地状态）
    const abilityDone = layer === 'ability' ? true : assessment.abilityDone
    const interestDone = layer === 'interest' ? true : assessment.interestDone
    const collabDone = layer === 'collab' ? true : assessment.collabDone
    if (abilityDone && interestDone && collabDone) {
      const ability = buildAbility(abilityAns, abilityProof)
      const holland = calcHolland(hollandAns, hollandQuestions)
      const mbti = calcMbti(mbtiAns, mbtiQuestions)
      const summary = generateSummary({ ability, holland, mbti, recommendedRoles: [] })
      // 计算推荐角色（匹配度前3名）
      const matches = calcMatch({ ability, holland, mbti, summary, recommendedRoles: [] })
      const recommendedRoles = matches.slice(0, 3).map((m) => m.roleName)
      const finalReport = {
        ability,
        holland,
        mbti,
        summary,
        recommendedRoles,
      }
      saveMemberReport(finalReport)
    }
  }

  function next() {
    if (current < total - 1) setCurrent(current + 1)
    else save(true)
  }
  function prev() {
    if (current > 0) setCurrent(current - 1)
  }

  function changeLayer(l: Layer) {
    // 先保存当前层
    save(false)
    setLayer(l)
    setCurrent(0)
  }

  const val = currentValue()

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* 层切换 + 进度 */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-2">
            {(Object.keys(LAYER_META) as Layer[]).map((l) => (
              <button
                key={l}
                onClick={() => changeLayer(l)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                  layer === l ? 'text-white' : 'text-sub bg-surface hover:bg-grid'
                }`}
                style={layer === l ? { backgroundColor: LAYER_META[l].color } : {}}
              >
                {LAYER_META[l].icon} {LAYER_META[l].title}
              </button>
            ))}
          </div>
          <span className="text-sm text-sub">
            {current + 1} / {total}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-sub whitespace-nowrap">进度</span>
          <ProgressBar percent={progress} color={meta.color} />
          <span className="text-xs text-sub whitespace-nowrap">{Math.round(progress)}%</span>
        </div>
      </div>

      {/* 题目卡片 */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <span
            className="text-xs font-medium px-2 py-0.5 rounded-full text-white"
            style={{ backgroundColor: meta.color }}
          >
            {meta.icon} {meta.title}
          </span>
          <span className="text-xs text-sub">第 {current + 1} 题</span>
        </div>

        <h2 className="text-lg font-semibold text-ink leading-relaxed mb-1">
          {layer === 'ability' ? (q as any).name : (q as HollandQuestion | MbtiQuestion).text}
        </h2>

        {/* 能力层：行为锚定说明 */}
        {layer === 'ability' && (
          <p className="text-sm text-sub mt-1 mb-5">{(q as any).anchors.join(' · ')}</p>
        )}

        {/* 选项 */}
        {layer === 'ability' ? (
          <div className="space-y-2 mt-4">
            {ABILITY_LEVELS.map((lv) => (
              <button
                key={lv.score}
                onClick={() => answerAbility(lv.score)}
                className={`w-full text-left rounded-lg border p-3 transition ${
                  val === lv.score ? 'border-brand bg-brand/5' : 'border-line hover:border-brand/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      val === lv.score ? 'bg-brand text-white' : 'bg-surface text-sub'
                    }`}
                  >
                    {lv.score}
                  </span>
                  <div>
                    <p className={`text-sm font-medium ${val === lv.score ? 'text-brand' : 'text-ink'}`}>
                      {lv.label}
                    </p>
                    <p className="text-xs text-sub">{lv.desc}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2 mt-4">
            {LIKERT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => answerLikert(opt.value)}
                className={`w-full text-left rounded-lg border p-3 transition ${
                  val === opt.value ? 'border-brand bg-brand/5' : 'border-line hover:border-brand/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      val === opt.value ? 'bg-brand text-white' : 'bg-surface text-sub'
                    }`}
                  >
                    {opt.value}
                  </span>
                  <span className={`text-sm ${val === opt.value ? 'text-brand font-medium' : 'text-ink'}`}>
                    {opt.label}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* 能力层：真实经历证明（可选） */}
        {layer === 'ability' && (
          <div className="mt-5">
            <label className="block text-sm text-ink mb-1.5">
              真实经历证明（可选）
            </label>
            <textarea
              className="input"
              rows={2}
              value={abilityProof[`proof_${q.id}`] || ''}
              onChange={(e) => answerProof(e.target.value)}
              placeholder="例如：是否做过问卷、是否写过综述…"
            />
          </div>
        )}

        {/* 底部操作 */}
        <div className="flex items-center justify-between mt-6">
          <button className="btn-ghost" onClick={() => save(false)}>
            保存进度
          </button>
          <div className="flex gap-3">
            {current > 0 && (
              <button className="btn-ghost" onClick={prev}>
                上一题
              </button>
            )}
            <button className="btn-primary" onClick={next} disabled={val === undefined}>
              {current === total - 1 ? '完成本层' : '下一题'}
            </button>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-sub">
        可随时点击「保存进度」，下次从测评首页继续填写
      </p>
    </div>
  )
}
