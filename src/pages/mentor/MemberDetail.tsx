import { useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import Chart, { CHART_COLORS, baseGrid, baseTextStyle } from '../../components/Chart'
import { Card, Tag, Avatar, EmptyState } from '../../components/ui'
import { HOLLAND_NAMES } from '../../data/questions'
import { MEMBER_COLORS } from '../../data/mock'
import type { HollandType } from '../../types'

const MBTI_LABELS: Record<string, string> = {
  EI: '外向(E) ↔ 内向(I)',
  SN: '注重细节(S) ↔ 宏观想象(N)',
  TF: '逻辑分析(T) ↔ 共情体谅(F)',
  JP: '按计划(J) ↔ 灵活应变(P)',
}

export default function MemberDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { teamMembers, updateMember } = useApp()

  const member = teamMembers.find((m) => m.id === id)
  const [note, setNote] = useState(member?.mentorNote ?? '')

  const report = member?.report

  if (!member) {
    return (
      <div className="max-w-3xl mx-auto">
        <EmptyState text="未找到该成员" />
      </div>
    )
  }

  if (!report) {
    return (
      <div className="max-w-3xl mx-auto">
        <EmptyState text="该成员尚未录入测评数据" />
      </div>
    )
  }

  const color = MEMBER_COLORS[member.name] || CHART_COLORS.brand

  // 蛛网图：仅能力层（兴趣/协作未测评时不显示对应维度）
  const hasHolland = !!report.holland
  const hasMbti = !!report.mbti
  const radarIndicators = [
    ...report.ability.map((a) => ({ name: a.name, max: 5 })),
    ...(hasHolland
      ? (['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]).map((t) => ({ name: `兴趣·${HOLLAND_NAMES[t]}`, max: 20 }))
      : []),
    ...(hasMbti ? [{ name: 'E', max: 25 }, { name: 'S', max: 25 }, { name: 'T', max: 25 }, { name: 'J', max: 25 }] : []),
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
      legend: { bottom: 0, textStyle: baseTextStyle(), data: seriesData.map((s) => s.name) },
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

  // 能力自评分条形图（横向，全称标签）
  const abilityBar = useMemo(() => {
    const data = report.ability.map((a) => ({ name: a.name, score: a.score ?? 0 }))
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 8, right: 40, top: 10, bottom: 8, containLabel: true },
      xAxis: { type: 'value', max: 5, minInterval: 1, splitLine: { lineStyle: { color: CHART_COLORS.grid } }, axisLabel: { color: CHART_COLORS.text, fontSize: 11 } },
      yAxis: {
        type: 'category',
        data: data.map((d) => d.name).reverse(),
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, margin: 10 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          barWidth: 14,
          data: data.map((d) => d.score).reverse().map((v) => ({
            value: v,
            itemStyle: { color: CHART_COLORS.ability, borderRadius: [0, 6, 6, 0] },
          })),
          label: { show: true, position: 'right', color: CHART_COLORS.text, fontSize: 11 },
        },
      ],
    }
  }, [report])

  function saveNote() {
    updateMember(member!.id, { mentorNote: note })
  }

  const prof = member.profile

  return (
    <div className="space-y-6">
      <button className="text-sm text-sub hover:text-brand transition" onClick={() => navigate(-1)}>
        ← 返回看板
      </button>

      {/* 头部 */}
      <div className="card p-5 flex items-center gap-4" style={{ borderLeft: `4px solid ${color}` }}>
        <Avatar name={member.name} size={56} color={color} />
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-ink">{member.name}</h1>
            {prof && (
              <Tag color={color}>{prof.major} · {prof.grade}</Tag>
            )}
            <Tag color="#2ECC8B">能力已录入</Tag>
          </div>
          <p className="text-sm text-sub mt-1">{report.summary}</p>
          {!hasHolland && !hasMbti && (
            <p className="text-xs text-warn mt-1.5">兴趣层（霍兰德）、协作层（MBTI）尚未测评</p>
          )}
        </div>
      </div>

      {/* 基本信息 + 一句话优势 */}
      {prof && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card title="一句话优势">
            <p className="text-sm text-ink">{prof.advantage || '—'}</p>
          </Card>
          <Card title="不擅长 / 希望避免">
            <p className="text-sm text-ink">{prof.avoid || '—'}</p>
          </Card>
          <Card title="每周可投入时间">
            <p className="text-sm text-ink">{prof.weeklyHours || '—'}</p>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="个人能力画像" subtitle="12 项能力自评（兴趣、协作待测评时不显示对应维度）">
          <Chart option={radarOption} height={420} />
        </Card>

        <Card title="12 项能力自评" subtitle="1-5 分">
          <Chart option={abilityBar} height={360} />
        </Card>
      </div>

      {/* 学术背景与经历（来自 Excel） */}
      {prof && (
        <Card title="学术背景与经历" subtitle="来自成员信息库">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <Field label="相关课程及成绩" value={prof.courses} />
            <Field label="证书与资质" value={prof.certificates} />
            <Field label="竞赛获奖" value={prof.competitions} />
            <Field label="科研或论文经历" value={prof.research} />
            <Field label="相关实践经历" value={prof.elderlyExp} />
          </div>
        </Card>
      )}

      {/* 兴趣层（待测评） */}
      <Card title="兴趣层（霍兰德六型）" subtitle="现实型 / 研究型 / 艺术型 / 社会型 / 企业型 / 常规型">
        {hasHolland ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {(['R', 'I', 'A', 'S', 'E', 'C'] as HollandType[]).map((t) => (
              <div key={t} className="rounded-lg border border-line p-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink">{HOLLAND_NAMES[t]}</span>
                  <span className="text-sub">{report.holland![t]}/20</span>
                </div>
                <div className="h-1.5 bg-grid rounded-full overflow-hidden">
                  <div className="h-full bg-interest rounded-full" style={{ width: `${(report.holland![t] / 20) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <PendingNote text="该成员尚未完成霍兰德兴趣测评" />
        )}
      </Card>

      {/* 协作层（待测评） */}
      <Card title="协作层（MBTI 协作偏好）" subtitle="外向(E)↔内向(I) · 注重细节(S)↔宏观想象(N) · 逻辑分析(T)↔共情体谅(F) · 按计划(J)↔灵活应变(P)">
        {hasMbti ? (
          <div className="space-y-3">
            {(['EI', 'SN', 'TF', 'JP'] as const).map((dim) => {
              const d = report.mbti![dim]
              const total = (d as any).e !== undefined ? (d as any).e + (d as any).i : (d as any).s !== undefined ? (d as any).s + (d as any).n : (d as any).t !== undefined ? (d as any).t + (d as any).f : (d as any).j + (d as any).p
              const aVal = (d as any).e ?? (d as any).s ?? (d as any).t ?? (d as any).j
              const aPct = Math.round((aVal / (total || 1)) * 100)
              return (
                <div key={dim}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-ink">{MBTI_LABELS[dim]}</span>
                    <span className="text-sub">{aPct}% / {100 - aPct}%</span>
                  </div>
                  <div className="flex h-2 bg-grid rounded-full overflow-hidden">
                    <div className="h-full" style={{ width: `${aPct}%`, backgroundColor: CHART_COLORS.collab }} />
                    <div className="h-full" style={{ width: `${100 - aPct}%`, backgroundColor: '#C9B8FF' }} />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <PendingNote text="该成员尚未完成 MBTI 协作偏好测评" />
        )}
      </Card>

      {/* 志愿与回避 */}
      <Card title="志愿与回避角色">
        <div className="space-y-4">
          <div>
            <p className="text-xs text-sub mb-2">推荐分工角色</p>
            <div className="flex flex-wrap gap-2">
              {report.recommendedRoles.length ? (
                report.recommendedRoles.map((r) => <Tag key={r} color={color}>{r}</Tag>)
              ) : (
                <span className="text-xs text-sub">未生成</span>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-sub mb-2">✗ 不擅长 / 希望避免</p>
            <div className="flex flex-wrap gap-2">
              {member.avoidRoles.length ? (
                member.avoidRoles.map((r) => <Tag key={r} color="#F59E0B">{r}</Tag>)
              ) : (
                <span className="text-xs text-sub">未填写</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* 导师校准备注 */}
      <Card title="导师校准备注" subtitle="不覆盖原分，仅作参考">
        <textarea
          className="input"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="例如：该成员问卷设计能力强，建议优先承担问卷设计与定量分析…"
        />
        <button className="btn-primary mt-3" onClick={saveNote}>
          保存备注
        </button>
      </Card>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-sub mb-1">{label}</p>
      <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed">{value || '—'}</p>
    </div>
  )
}

function PendingNote({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 py-6 text-sub">
      <span className="text-xl">⏳</span>
      <span className="text-sm">{text}</span>
      <span className="text-xs bg-surface px-2 py-0.5 rounded-full">待测评</span>
    </div>
  )
}
