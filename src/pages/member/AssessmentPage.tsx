import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import type { AssessmentLayer } from '../../store/AppContext'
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

const LAYER_META: Record<Layer, { title: string; color: string; icon: string; key: AssessmentLayer }> = {
  ability: { title: '能力层', color: '#4C8DFF', icon: '💪', key: 'ability' },
  interest: { title: '兴趣层', color: '#FF9F43', icon: '🧭', key: 'interest' },
  collab: { title: '协作层', color: '#7C5CFC', icon: '🤝', key: 'collab' },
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

// 根据 questionIds 重建题目列表（恢复草稿用）
function restoreHolland(ids: string[]): HollandQuestion[] {
  const byId = new Map(HOLLAND_QUESTIONS.map((q) => [q.id, q]))
  return ids.map((id) => byId.get(id)).filter((q): q is HollandQuestion => !!q)
}

function restoreMbti(ids: string[]): MbtiQuestion[] {
  const byId = new Map(MBTI_QUESTIONS.map((q) => [q.id, q]))
  return ids.map((id) => byId.get(id)).filter((q): q is MbtiQuestion => !!q)
}

// 保存状态提示
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export default function AssessmentPage() {
  const {
    assessment,
    updateAssessment,
    saveMemberReport,
    loadAssessmentDraft,
    saveAssessmentDraft,
    submitAssessmentDraft,
    clearAssessmentDraft,
  } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const layerParam = params.get('layer') as Layer | null
  const [layer, setLayer] = useState<Layer>(layerParam && LAYER_META[layerParam] ? layerParam : 'ability')
  const [current, setCurrent] = useState(0)

  // 各层本地作答状态
  const [abilityAns, setAbilityAns] = useState<Record<string, number>>({})
  const [abilityProof, setAbilityProof] = useState<Record<string, string>>({})
  const [hollandAns, setHollandAns] = useState<Record<string, number>>({})
  const [mbtiAns, setMbtiAns] = useState<Record<string, number>>({})

  // 抽题结果（初始化时抽取；恢复草稿时用 questionIds 重建）
  const [hollandQuestions, setHollandQuestions] = useState<HollandQuestion[]>(() => pickHolland())
  const [mbtiQuestions, setMbtiQuestions] = useState<MbtiQuestion[]>(() => pickMbti())

  // 恢复弹窗与加载状态
  const [draftPending, setDraftPending] = useState<null | { layer: Layer; draft: { questionIds: string[]; answers: Record<string, unknown>; proofs?: Record<string, string>; currentIndex: number } }>(null)
  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')

  // 防抖 + 重试控制
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryCount = useRef(0)
  const saveInFlight = useRef(false)

  // 当前层已完成标记（提交后不允许再改）
  const layerDone = layer === 'ability' ? assessment.abilityDone : layer === 'interest' ? assessment.interestDone : assessment.collabDone

  // ------------------------------------------------------------------
  // 进入页面：先尝试恢复云端草稿
  // ------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false
    async function init() {
      setLoading(true)
      const draft = await loadAssessmentDraft(LAYER_META[layer].key)
      if (cancelled) return
      if (draft && draft.questionIds && draft.questionIds.length > 0) {
        // 有未提交草稿 → 弹窗询问
        setDraftPending({
          layer,
          draft: {
            questionIds: draft.questionIds,
            answers: draft.answers ?? {},
            proofs: draft.proofs,
            currentIndex: draft.currentIndex ?? 0,
          },
        })
      } else {
        // 无草稿 → 用已抽好的题（保持新题）
        restoreLocalState(layer)
      }
      setLoading(false)
    }
    init()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 从 assessment 恢复本地已保存的作答（初始化本地状态用）
  function restoreLocalState(l: Layer) {
    if (l === 'ability') {
      setAbilityAns(assessment.ability as Record<string, number>)
      setAbilityProof(assessment.abilityProof as Record<string, string>)
    } else if (l === 'interest') {
      setHollandAns(assessment.interest as Record<string, number>)
    } else {
      setMbtiAns(assessment.collab as Record<string, number>)
    }
  }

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
  const progress = total > 0 ? ((current + 1) / total) * 100 : 0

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

  function currentValue(): number | undefined {
    if (layer === 'ability') return abilityAns[`ability_${q.id}`]
    if (layer === 'interest') return hollandAns[q.id]
    return mbtiAns[q.id]
  }

  // ------------------------------------------------------------------
  // 自动保存：任一答案/切题变化 → 防抖写草稿
  // ------------------------------------------------------------------
  const currentAnswers = layer === 'ability' ? abilityAns : layer === 'interest' ? hollandAns : mbtiAns
  const currentQuestionIds = layer === 'ability' ? abilityQuestions.map((x) => x.id) : layer === 'interest' ? hollandQuestions.map((x) => x.id) : mbtiQuestions.map((x) => x.id)

  useEffect(() => {
    if (loading || draftPending) return
    // 提交后的状态不再作为草稿自动保存（由 save() 里写 done=true 归档）
    if (layerDone) return
    if (submittedRef.current) return

    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      void doSave()
    }, 600)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAnswers, current, abilityProof, layer, loading, draftPending])

  async function doSave() {
    if (saveInFlight.current) return
    if (submittedRef.current) return // 已提交，不再写草稿
    // 空草稿（无任何作答且在第 1 题）不落库，避免「重新开始」清空后又被写回
    const hasAnyAnswer = Object.keys(currentAnswers).length > 0 || (layer === 'ability' && Object.keys(abilityProof).length > 0)
    if (!hasAnyAnswer && current === 0) return
    saveInFlight.current = true
    setSaveStatus('saving')
    const draft = {
      questionIds: currentQuestionIds,
      answers: currentAnswers,
      proofs: layer === 'ability' ? abilityProof : undefined,
      currentIndex: current,
    }
    try {
      const ok = await saveAssessmentDraft(LAYER_META[layer].key, draft)
      if (ok) {
        setSaveStatus('saved')
        retryCount.current = 0
      } else {
        // 保存失败：静默重试（最多 3 次，指数退避）
        if (retryCount.current < 3) {
          retryCount.current += 1
          saveInFlight.current = false
          saveTimer.current = setTimeout(() => void doSave(), 1200 * retryCount.current)
          return
        }
        setSaveStatus('error')
        retryCount.current = 0
      }
    } catch {
      setSaveStatus('error')
      retryCount.current = 0
    } finally {
      saveInFlight.current = false
    }
  }

  // ------------------------------------------------------------------
  // 提交
  // ------------------------------------------------------------------
  const submittedRef = useRef(false)

  function save(andFinish: boolean) {
    if (andFinish) {
      submittedRef.current = true // 阻止提交后自动保存再写草稿
      if (saveTimer.current) {
        clearTimeout(saveTimer.current)
        saveTimer.current = null
      }
    }
    if (layer === 'ability') {
      updateAssessment({ ability: abilityAns, abilityProof })
      if (andFinish) {
        updateAssessment({ abilityDone: true })
        const items = buildAbility(abilityAns, abilityProof)
        const top = [...items].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
        void finishSubmit('ability', { result: { ability: abilityAns, proof: abilityProof } }, `能力层完成！你的最强能力是「${top?.name}」。`)
      }
    } else if (layer === 'interest') {
      updateAssessment({ interest: hollandAns })
      if (andFinish) {
        updateAssessment({ interestDone: true })
        const h = calcHolland(hollandAns, hollandQuestions)
        const map: Record<string, string> = { R: '实地动手', I: '研究分析', A: '创意表达', S: '沟通关怀', E: '统筹推动', C: '细致规范' }
        const top = h.code.split('-')[0]
        void finishSubmit('interest', { result: h as unknown as Record<string, unknown> }, `兴趣层完成！你的兴趣偏向「${map[top] ?? top}」（${h.code}）。`)
      }
    } else {
      updateAssessment({ collab: mbtiAns })
      if (andFinish) {
        updateAssessment({ collabDone: true })
        const m = calcMbti(mbtiAns, mbtiQuestions)
        void finishSubmit('collab', { result: m as unknown as Record<string, unknown> }, `协作层完成！协作上你偏${m.EI.toward === 'E' ? '外向讨论' : '独立思考'}。`)
      }
    }
  }

  // 提交完成：先归档（删除草稿），再提示 + 跳转
  async function finishSubmit(layerKey: AssessmentLayer, extra: { result: Record<string, unknown> }, msg: string) {
    await archiveDraft(layerKey, extra)
    alert(msg)
    checkAndBuildReport()
    navigate('/member')
  }

  // 提交后归档：写 done=true（正式结果），草稿不再改动
  async function archiveDraft(layerKey: AssessmentLayer, extra: { result: Record<string, unknown> }) {
    const ids = layerKey === 'ability' ? abilityQuestions.map((x) => x.id) : layerKey === 'interest' ? hollandQuestions.map((x) => x.id) : mbtiQuestions.map((x) => x.id)
    const answers = layerKey === 'ability' ? abilityAns : layerKey === 'interest' ? hollandAns : mbtiAns
    const draft = {
      questionIds: ids,
      answers,
      proofs: layerKey === 'ability' ? abilityProof : undefined,
      currentIndex: current,
      result: extra.result,
    }
    await submitAssessmentDraft(layerKey, draft)
  }

  function checkAndBuildReport() {
    const abilityDone = layer === 'ability' ? true : assessment.abilityDone
    const interestDone = layer === 'interest' ? true : assessment.interestDone
    const collabDone = layer === 'collab' ? true : assessment.collabDone
    if (abilityDone && interestDone && collabDone) {
      const ability = buildAbility(abilityAns, abilityProof)
      const holland = calcHolland(hollandAns, hollandQuestions)
      const mbti = calcMbti(mbtiAns, mbtiQuestions)
      const summary = generateSummary({ ability, holland, mbti, recommendedRoles: [] })
      const matches = calcMatch({ ability, holland, mbti, summary, recommendedRoles: [] })
      const recommendedRoles = matches.slice(0, 3).map((m) => m.roleName)
      const finalReport = { ability, holland, mbti, summary, recommendedRoles }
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
    setLayer(l)
    setCurrent(0)
  }

  // 恢复弹窗：继续 / 重新开始
  function handleResume() {
    const d = draftPending
    if (!d) return
    if (d.layer === 'interest') {
      const restored = restoreHolland(d.draft.questionIds)
      if (restored.length > 0) setHollandQuestions(restored)
      setHollandAns(d.draft.answers as Record<string, number>)
    } else if (d.layer === 'collab') {
      const restored = restoreMbti(d.draft.questionIds)
      if (restored.length > 0) setMbtiQuestions(restored)
      setMbtiAns(d.draft.answers as Record<string, number>)
    } else {
      setAbilityAns(d.draft.answers as Record<string, number>)
      setAbilityProof(d.draft.proofs ?? {})
    }
    setCurrent(Math.min(d.draft.currentIndex, (d.layer === 'ability' ? ABILITY_QUESTIONS.length : d.layer === 'interest' ? restoreHolland(d.draft.questionIds).length : restoreMbti(d.draft.questionIds).length) - 1))
    setDraftPending(null)
  }

  async function handleRestart() {
    const d = draftPending
    if (!d) return
    // 清除可能 pending 的自动保存定时器，避免清空后又写回旧草稿
    if (saveTimer.current) {
      clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    await clearAssessmentDraft(LAYER_META[d.layer].key)
    // 重抽一套新题，清空作答
    if (d.layer === 'interest') {
      setHollandQuestions(pickHolland())
      setHollandAns({})
    } else if (d.layer === 'collab') {
      setMbtiQuestions(pickMbti())
      setMbtiAns({})
    } else {
      setAbilityAns({})
      setAbilityProof({})
    }
    setCurrent(0)
    setDraftPending(null)
  }

  const val = currentValue()

  // 恢复弹窗（覆盖层）
  if (draftPending) {
    return (
      <div className="max-w-md mx-auto mt-20">
        <div className="card p-6 text-center">
          <div className="text-4xl mb-3">📝</div>
          <h2 className="text-lg font-semibold text-ink mb-2">你有未完成的测评</h2>
          <p className="text-sm text-sub mb-6">
            上次「{LAYER_META[draftPending.layer].title}」答到第 {draftPending.draft.currentIndex + 1} 题，是否继续上次作答？
          </p>
          <div className="flex gap-3 justify-center">
            <button className="btn-primary" onClick={handleResume}>
              继续上次作答
            </button>
            <button className="btn-ghost" onClick={handleRestart}>
              重新开始
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return <div className="text-center text-sub py-20">加载中…</div>
  }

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
          <div className="flex items-center gap-3">
            <span className="text-xs text-sub">
              {saveStatus === 'saving' && '保存中…'}
              {saveStatus === 'saved' && '已自动保存'}
              {saveStatus === 'error' && '保存失败，稍后重试'}
            </span>
            <span className="text-sm text-sub">
              {current + 1} / {total}
            </span>
          </div>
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
          <span className="text-xs text-sub">答题将自动保存，可随时退出</span>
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
    </div>
  )
}
