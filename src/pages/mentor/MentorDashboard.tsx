import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import Chart, { CHART_COLORS, baseGrid, baseTextStyle } from '../../components/Chart'
import { Card, Avatar, Tag, EmptyState } from '../../components/ui'
import { HOLLAND_NAMES } from '../../data/questions'
import { MEMBER_COLORS, EXCEL_PROFILE } from '../../data/mock'
import type { HollandType } from '../../types'

// 协作层（MBTI）中文标签
const MBTI_LABELS = [
  { key: 'EI', label: '外向(E) ↔ 内向(I)' },
  { key: 'SN', label: '注重细节(S) ↔ 宏观想象(N)' },
  { key: 'TF', label: '逻辑分析(T) ↔ 共情体谅(F)' },
  { key: 'JP', label: '按计划(J) ↔ 灵活应变(P)' },
]

// 兴趣六型中文全称
const HOLLAND_FULL: Record<HollandType, string> = {
  R: '现实型(R)',
  I: '研究型(I)',
  A: '艺术型(A)',
  S: '社会型(S)',
  E: '企业型(E)',
  C: '常规型(C)',
}

export default function MentorDashboard() {
  const { teamMembers } = useApp()
  const navigate = useNavigate()

  const members = teamMembers

  // 有报告（能力已导入）的成员
  const withReport = useMemo(() => members.filter((m) => m.report), [members])
  // 已完成兴趣测评的成员数（判断兴趣层是否可展示）
  const hollandDoneCount = useMemo(
    () => members.filter((m) => m.report?.holland).length,
    [members],
  )
  // 已完成协作测评的成员数
  const mbtiDoneCount = useMemo(
    () => members.filter((m) => m.report?.mbti).length,
    [members],
  )

  const abilityNames = [
    '文献检索', '文献综述写作', '定量分析', '质性访谈与编码', '问卷设计',
    '数据可视化', '学术写作', '排版与参考文献规范', '田野调研沟通', 'PPT 与答辩',
    '英文文献阅读', '组织统筹',
  ]

  // 团队能力结构：横向堆叠条形图（每项能力分数段人数分布）
  const abilityStack = useMemo(() => {
    const levels = [5, 4, 3, 2, 1]
    const levelColors: Record<number, string> = {
      5: '#5B3FD6',
      4: '#7C5CFC',
      3: '#4C8DFF',
      2: '#9D8BFF',
      1: '#D8DBE4',
    }
    const seriesData = levels.map((lv) => ({
      name: `${lv} 分`,
      type: 'bar' as const,
      stack: 'total',
      barWidth: 18,
      data: abilityNames.map((name) => {
        return withReport.filter((m) => {
          const a = m.report!.ability.find((x) => x.name === name)
          return (a?.score ?? 0) === lv
        }).length
      }),
      itemStyle: { color: levelColors[lv], borderRadius: lv === 5 ? [0, 4, 4, 0] : 0 },
      label: {
        show: true,
        position: 'inside',
        color: '#fff',
        fontSize: 10,
        formatter: (p: any) => (p.value > 0 ? p.value : ''),
      },
    }))
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, right: 0, textStyle: baseTextStyle(), itemWidth: 14, itemHeight: 10 },
      grid: { left: 8, right: 40, top: 36, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: CHART_COLORS.grid } },
        axisLabel: { color: CHART_COLORS.text, fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: abilityNames.slice().reverse(),
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, margin: 12 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      series: seriesData,
    }
  }, [withReport, abilityNames])

  // 团队兴趣六型分布（未测评时显示待测评占位）
  const interestBar = useMemo(() => {
    if (hollandDoneCount === 0) return null
    const types = ['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]
    const done = members.filter((m) => m.report?.holland)
    const data = types.map((t) => {
      const sum = done.reduce((acc, m) => acc + m.report!.holland![t], 0)
      return done.length ? Math.round((sum / done.length) * 10) / 10 : 0
    })
    return {
      tooltip: { trigger: 'axis' },
      grid: baseGrid(),
      xAxis: {
        type: 'category',
        data: types.map((t) => HOLLAND_FULL[t]),
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, interval: 0, margin: 10 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        max: 20,
        splitLine: { lineStyle: { color: CHART_COLORS.grid } },
        axisLabel: { color: CHART_COLORS.text, fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          data: data.map((v) => ({ value: v, itemStyle: { color: CHART_COLORS.interest, borderRadius: [6, 6, 0, 0] } })),
          barWidth: 32,
          label: { show: true, position: 'top', color: CHART_COLORS.text, fontSize: 11 },
        },
      ],
    }
  }, [members, hollandDoneCount])

  // 团队协作偏好分布（未测评时显示待测评占位）
  const collabDist = useMemo(() => {
    if (mbtiDoneCount === 0) return null
    const done = members.filter((m) => m.report?.mbti)
    const data = MBTI_LABELS.map((d) => {
      const dim = d.key as 'EI' | 'SN' | 'TF' | 'JP'
      const towardA = done.filter((m) => m.report!.mbti![dim].toward === dim[0]).length
      return { name: d.label, a: towardA, b: done.length - towardA }
    })
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: baseTextStyle() },
      grid: baseGrid(),
      xAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: CHART_COLORS.grid } },
        axisLabel: { color: CHART_COLORS.text, fontSize: 11 },
      },
      yAxis: {
        type: 'category',
        data: data.map((d) => d.name),
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, margin: 12 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      series: [
        { name: '偏左端', type: 'bar', stack: 'total', barWidth: 18, data: data.map((d) => d.a), itemStyle: { color: CHART_COLORS.collab, borderRadius: [4, 0, 0, 4] } },
        { name: '偏右端', type: 'bar', stack: 'total', barWidth: 18, data: data.map((d) => d.b), itemStyle: { color: '#C9B8FF', borderRadius: [0, 4, 4, 0] } },
      ],
    }
  }, [members, mbtiDoneCount])

  if (withReport.length === 0) {
    return <EmptyState text="暂无可展示的成员测评数据，等待成员完成测评" />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">团队看板</h1>
          <p className="text-sm text-sub mt-1">
            共 {members.length} 名成员，{withReport.length} 人已录入能力自评
            {hollandDoneCount === 0 && ' · 兴趣层、协作层待测评'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="团队能力结构" subtitle="各能力项分数段人数分布（1-5 分）">
          <Chart option={abilityStack} height={400} />
        </Card>

        <Card title="团队兴趣六型分布" subtitle="现实型 / 研究型 / 艺术型 / 社会型 / 企业型 / 常规型">
          {interestBar ? (
            <Chart option={interestBar} height={400} />
          ) : (
            <PendingPlaceholder text="6 名成员尚未完成霍兰德兴趣测评，暂无可展示数据" />
          )}
        </Card>
      </div>

      <Card
        title="团队协作偏好分布"
        subtitle="外向(E)↔内向(I) · 注重细节(S)↔宏观想象(N) · 逻辑分析(T)↔共情体谅(F) · 按计划(J)↔灵活应变(P)"
      >
        {collabDist ? (
          <Chart option={collabDist} height={280} />
        ) : (
          <PendingPlaceholder text="6 名成员尚未完成 MBTI 协作偏好测评，暂无可展示数据" />
        )}
      </Card>

      {/* 成员列表卡片 */}
      <div>
        <h2 className="text-lg font-semibold text-ink mb-3">成员列表</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => {
            const color = MEMBER_COLORS[m.name] || CHART_COLORS.brand
            const prof = EXCEL_PROFILE.find((p) => p.name === m.name)
            const avg = prof?.avgScore
            return (
              <div
                key={m.id}
                className="card p-4 cursor-pointer hover:shadow-lg transition"
                style={{ borderLeft: `3px solid ${color}` }}
                onClick={() => navigate(`/mentor/member/${m.id}`)}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} size={44} color={color} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-xs text-sub truncate">
                      {m.profile?.major} · {m.profile?.grade}
                    </p>
                  </div>
                  <Tag color={color}>{m.report?.holland ? '已测评' : '能力已录'}</Tag>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-sub">
                  <p>能力均分 <span className="text-ink font-medium">{avg ?? '—'}</span></p>
                  <p className="truncate">优势：{m.profile?.advantage || '—'}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.report?.recommendedRoles?.slice(0, 2).map((r) => (
                    <span key={r} className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: color + '1a', color }}>
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function PendingPlaceholder({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-sub">
      <div className="text-3xl mb-3">⏳</div>
      <p className="text-sm">{text}</p>
      <span className="mt-2 text-xs bg-surface px-3 py-1 rounded-full text-sub">待测评</span>
    </div>
  )
}
