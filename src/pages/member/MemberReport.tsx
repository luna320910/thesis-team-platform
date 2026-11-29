import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import Chart, { CHART_COLORS } from '../../components/Chart'
import { Card, Tag, EmptyState } from '../../components/ui'
import { calcMatch } from '../../utils/scoring'
import { HOLLAND_NAMES } from '../../data/questions'
import type { HollandType } from '../../types'

export default function MemberReport() {
  const { user, members, updateMember } = useApp()
  const navigate = useNavigate()

  const member = members.find((m) => m.id === user?.id)
  const report = member?.report

  const [volunteer, setVolunteer] = useState<string[]>(member?.volunteerRoles ?? [])
  const [avoid, setAvoid] = useState<string[]>(member?.avoidRoles ?? [])

  const matches = useMemo(() => (report ? calcMatch(report, volunteer, avoid) : []), [report, volunteer, avoid])

  if (!report) {
    return (
      <div className="max-w-3xl mx-auto">
        <EmptyState text="你还没有完成全部三层测评，无法生成报告" />
        <div className="text-center">
          <button className="btn-primary" onClick={() => navigate('/member')}>
            去完成测评
          </button>
        </div>
      </div>
    )
  }

  // 蛛网图数据：12 能力 + 6 兴趣 + 4 协作，用不同颜色区分（兴趣/协作未测评时仅显示能力）
  const hasHolland = !!report.holland
  const hasMbti = !!report.mbti
  const radarIndicators = [
    ...report.ability.map((a) => ({ name: a.name, max: 5 })),
    ...(hasHolland ? (['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]).map((t) => ({ name: `兴趣·${HOLLAND_NAMES[t]}`, max: 20 })) : []),
    ...(hasMbti ? [{ name: 'E(外倾)', max: 25 }, { name: 'S(实感)', max: 25 }, { name: 'T(思考)', max: 25 }, { name: 'J(判断)', max: 25 }] : []),
  ]
  const radarOption = useMemo(() => {
    const seriesData: any[] = [
      {
        name: '能力',
        value: [
          ...report.ability.map((a) => a.score ?? 0),
          ...(hasHolland ? [0, 0, 0, 0, 0, 0] : []),
          ...(hasMbti ? [0, 0, 0, 0] : []),
        ],
        lineStyle: { color: CHART_COLORS.ability, width: 2 },
        itemStyle: { color: CHART_COLORS.ability },
        areaStyle: { color: CHART_COLORS.ability, opacity: 0.08 },
      },
    ]
    if (hasHolland) {
      seriesData.push({
        name: '兴趣',
        value: [
          ...[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          ...(['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]).map((t) => report.holland![t]),
          ...(hasMbti ? [0, 0, 0, 0] : []),
        ],
        lineStyle: { color: CHART_COLORS.interest, width: 2 },
        itemStyle: { color: CHART_COLORS.interest },
        areaStyle: { color: CHART_COLORS.interest, opacity: 0.08 },
      })
    }
    if (hasMbti) {
      seriesData.push({
        name: '协作',
        value: [
          ...[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          ...(hasHolland ? [0, 0, 0, 0, 0, 0] : []),
          report.mbti!.EI.e, report.mbti!.SN.s, report.mbti!.TF.t, report.mbti!.JP.j,
        ],
        lineStyle: { color: CHART_COLORS.collab, width: 2 },
        itemStyle: { color: CHART_COLORS.collab },
        areaStyle: { color: CHART_COLORS.collab, opacity: 0.08 },
      })
    }
    return {
      tooltip: { trigger: 'item' },
      legend: {
        bottom: 0,
        textStyle: { color: CHART_COLORS.text, fontSize: 12 },
        data: seriesData.map((s) => s.name),
      },
      radar: {
        indicator: radarIndicators,
        radius: '62%',
        axisName: { color: CHART_COLORS.text, fontSize: 10 },
        splitLine: { lineStyle: { color: CHART_COLORS.grid } },
        splitArea: { areaStyle: { color: ['#fff', '#fafbfd'] } },
        axisLine: { lineStyle: { color: CHART_COLORS.grid } },
      },
      series: [{ type: 'radar', data: seriesData }],
    }
  }, [report, hasHolland, hasMbti, radarIndicators])

  function toggleRole(list: string[], role: string): string[] {
    return list.includes(role) ? list.filter((r) => r !== role) : [...list, role]
  }

  function handleVolunteer(role: string) {
    const next = toggleRole(volunteer, role)
    setVolunteer(next)
    updateMember(user!.id, { volunteerRoles: next })
  }
  function handleAvoid(role: string) {
    const next = toggleRole(avoid, role)
    setAvoid(next)
    updateMember(user!.id, { avoidRoles: next })
  }

  return (
    <div className="space-y-6">
      {/* 一句话总结 */}
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand to-brand-light px-6 py-6 text-white">
          <h2 className="text-lg font-bold mb-1">你的个人特色</h2>
          <p className="text-sm leading-relaxed opacity-95">{report.summary}</p>
        </div>
      </div>

      {/* 蛛网图 */}
      <Card title="个人能力画像" subtitle="能力(蓝) · 兴趣(橙) · 协作(紫) 三层对比">
        <Chart option={radarOption} height={520} />
      </Card>

      {/* 三层分项得分卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 能力层 */}
        <Card title="能力层" subtitle="12 项自评 (1-5)">
          <div className="space-y-2">
            {report.ability.slice(0, 6).map((a) => (
              <AbilityRow key={a.id} name={a.name} score={a.score} color={CHART_COLORS.ability} />
            ))}
            <details className="text-xs text-brand cursor-pointer">
              <summary>查看全部 12 项</summary>
              <div className="space-y-2 mt-2">
                {report.ability.slice(6).map((a) => (
                  <AbilityRow key={a.id} name={a.name} score={a.score} color={CHART_COLORS.ability} />
                ))}
              </div>
            </details>
          </div>
        </Card>

        {/* 兴趣层 */}
        <Card title="兴趣层" subtitle={hasHolland ? `霍兰德代码 ${report.holland!.code}` : '霍兰德职业兴趣'}>
          {hasHolland ? (
            <>
              <div className="space-y-2">
                {(['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]).map((t) => (
                  <AbilityRow
                    key={t}
                    name={HOLLAND_NAMES[t]}
                    score={report.holland![t]}
                    color={CHART_COLORS.interest}
                    max={20}
                  />
                ))}
              </div>
              {report.holland!.unstable && <Tag color="#F59E0B">作答不稳定</Tag>}
            </>
          ) : (
            <div className="flex items-center gap-3 py-6 text-sub">
              <span className="text-xl">⏳</span>
              <span className="text-sm">尚未完成霍兰德兴趣测评</span>
            </div>
          )}
        </Card>

        {/* 协作层 */}
        <Card title="协作层" subtitle="MBTI 协作偏好">
          {hasMbti ? (
            <>
              <div className="space-y-3">
                <MbtiRow label="能量 E/I" a="E" av={report.mbti!.EI.e} b="I" bv={report.mbti!.EI.i} toward={report.mbti!.EI.toward} />
                <MbtiRow label="信息 S/N" a="S" av={report.mbti!.SN.s} b="N" bv={report.mbti!.SN.n} toward={report.mbti!.SN.toward} />
                <MbtiRow label="决策 T/F" a="T" av={report.mbti!.TF.t} b="F" bv={report.mbti!.TF.f} toward={report.mbti!.TF.toward} />
                <MbtiRow label="生活 J/P" a="J" av={report.mbti!.JP.j} b="P" bv={report.mbti!.JP.p} toward={report.mbti!.JP.toward} />
              </div>
              {report.mbti!.unstable && <Tag color="#F59E0B">作答不稳定</Tag>}
            </>
          ) : (
            <div className="flex items-center gap-3 py-6 text-sub">
              <span className="text-xl">⏳</span>
              <span className="text-sm">尚未完成 MBTI 协作偏好测评</span>
            </div>
          )}
        </Card>
      </div>

      {/* 推荐志愿角色 */}
      <Card title="推荐分工角色" subtitle="结合能力与兴趣自动匹配，你可勾选最想承担与希望回避的角色">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {matches.slice(0, 6).map((m) => (
            <div
              key={m.roleId}
              className={`rounded-lg border p-4 transition ${
                volunteer.includes(m.roleName) ? 'border-ok bg-ok/5' : 'border-line'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-ink text-sm">{m.roleName}</span>
                <span className="text-xs font-semibold" style={{ color: m.score >= 70 ? CHART_COLORS.ok : CHART_COLORS.warn }}>
                  {m.score}
                </span>
              </div>
              <div className="mt-2 h-1.5 bg-grid rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${m.score}%`, backgroundColor: CHART_COLORS.brand }} />
              </div>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => handleVolunteer(m.roleName)}
                  className={`text-xs px-2 py-1 rounded ${volunteer.includes(m.roleName) ? 'bg-ok text-white' : 'bg-surface text-sub'}`}
                >
                  {volunteer.includes(m.roleName) ? '✓ 想承担' : '想承担'}
                </button>
                <button
                  onClick={() => handleAvoid(m.roleName)}
                  className={`text-xs px-2 py-1 rounded ${avoid.includes(m.roleName) ? 'bg-warn text-white' : 'bg-surface text-sub'}`}
                >
                  {avoid.includes(m.roleName) ? '✗ 回避' : '希望回避'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function AbilityRow({ name, score, color, max = 5 }: { name: string; score: number | null; color: string; max?: number }) {
  const s = score ?? 0
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-ink">{name}</span>
        <span className="text-sub font-medium">
          {score ?? '-'} / {max}
        </span>
      </div>
      <div className="h-1.5 bg-grid rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${(s / max) * 100}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function MbtiRow({
  label,
  a,
  av,
  b,
  bv,
  toward,
}: {
  label: string
  a: string
  av: number
  b: string
  bv: number
  toward: string
}) {
  const total = av + bv || 1
  const aPct = Math.round((av / total) * 100)
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-ink">{label}</span>
        <span className="text-sub">
          {aPct}% {a} / {100 - aPct}% {b}
        </span>
      </div>
      <div className="flex h-2 bg-grid rounded-full overflow-hidden">
        <div className="h-full" style={{ width: `${aPct}%`, backgroundColor: CHART_COLORS.collab }} />
        <div className="h-full" style={{ width: `${100 - aPct}%`, backgroundColor: '#D8DBE4' }} />
      </div>
      <p className="text-[11px] text-sub mt-1">
        {Math.abs(av - bv) <= 3 ? '中间型，按任务灵活安排' : `偏 ${toward} 型`}
      </p>
    </div>
  )
}
