import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import Chart, { CHART_COLORS, baseGrid, baseTextStyle } from '../../components/Chart'
import { Card, Tag, EmptyState } from '../../components/ui'
import { MATCH_MATRIX, EXCEL_ASSIGNMENT, MEMBER_COLORS } from '../../data/mock'

export default function MatchBoard() {
  const { teamMembers } = useApp()
  const navigate = useNavigate()
  const [assignments, setAssignments] = useState<Record<string, string>>({}) // memberName -> roleName

  const members = teamMembers

  const memberNames = members.map((m) => m.name)

  // 热力图：直接使用 Excel 导入的匹配度矩阵（不重算）
  const heatmapOption = useMemo(() => {
    const roles = MATCH_MATRIX.map((r) => r.role)
    const data: [number, number, number][] = []
    MATCH_MATRIX.forEach((row, roleIdx) => {
      memberNames.forEach((name, memberIdx) => {
        data.push([memberIdx, roleIdx, Math.round(row.scores[name] || 0)])
      })
    })
    return {
      tooltip: {
        position: 'top',
        formatter: (p: any) => `${p.data[2]}`,
      },
      grid: { left: 10, right: 30, top: 20, bottom: 90, containLabel: true },
      xAxis: {
        type: 'category',
        data: memberNames,
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, interval: 0, margin: 10 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'category',
        data: roles,
        axisLabel: { color: CHART_COLORS.ink, fontSize: 12, margin: 10 },
        axisLine: { lineStyle: { color: CHART_COLORS.line } },
        axisTick: { show: false },
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        inRange: { color: ['#F0EBFF', '#9D8BFF', '#7C5CFC', '#5B3FD6'] },
        textStyle: { color: CHART_COLORS.text, fontSize: 11 },
      },
      series: [
        {
          type: 'heatmap',
          data,
          label: { show: true, color: '#fff', fontSize: 11, formatter: (p: any) => (p.data[2] >= 60 ? p.data[2] : '') },
          itemStyle: { borderRadius: 4 },
          emphasis: { itemStyle: { borderColor: '#1F2430', borderWidth: 2 } },
        },
      ],
    }
  }, [memberNames])

  // 各角色候选人排名（直接用匹配度矩阵）
  const roleRankingOptions = useMemo(() => {
    return MATCH_MATRIX.map((row) => {
      const candidates = memberNames
        .map((name) => ({ name, score: Math.round(row.scores[name] || 0) }))
        .sort((a, b) => b.score - a.score)
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: baseGrid(),
        xAxis: { type: 'value', max: 100, splitLine: { lineStyle: { color: CHART_COLORS.grid } }, axisLabel: { color: CHART_COLORS.text, fontSize: 11 } },
        yAxis: {
          type: 'category',
          data: candidates.map((c) => c.name).reverse(),
          axisLabel: { color: CHART_COLORS.ink, fontSize: 12 },
          axisLine: { lineStyle: { color: CHART_COLORS.line } },
          axisTick: { show: false },
        },
        series: [
          {
            type: 'bar',
            barWidth: 16,
            data: candidates.map((c) => ({
              value: c.score,
              itemStyle: { color: MEMBER_COLORS[c.name] || CHART_COLORS.brand, borderRadius: [0, 6, 6, 0] },
            })).reverse(),
            label: { show: true, position: 'right', color: CHART_COLORS.text, fontSize: 11 },
          },
        ],
      }
    })
  }, [memberNames])

  // 桑基图：成员流向推荐角色（直接用 Excel 分工推荐）
  const sankeyOption = useMemo(() => {
    const nodes: { name: string; itemStyle?: { color: string } }[] = memberNames.map((n) => ({
      name: n,
      itemStyle: { color: MEMBER_COLORS[n] || CHART_COLORS.brand },
    }))
    const roleNames = EXCEL_ASSIGNMENT.map((a) => a.role)
    roleNames.forEach((r) => nodes.push({ name: r }))
    const links = EXCEL_ASSIGNMENT.map((a) => ({
      source: a.recommend,
      target: a.role,
      value: Math.round(a.recommendScore || 0),
    }))
    return {
      tooltip: { trigger: 'item', triggerOn: 'mousemove' },
      series: [
        {
          type: 'sankey',
          layout: 'force',
          left: 60,
          right: 140,
          top: 10,
          bottom: 10,
          nodeWidth: 16,
          nodeGap: 16,
          data: nodes,
          links,
          lineStyle: { color: 'gradient', curveness: 0.5, opacity: 0.35 },
          itemStyle: { borderRadius: 4 },
          label: { color: CHART_COLORS.ink, fontSize: 11 },
          emphasis: { focus: 'adjacency' },
        },
      ],
    }
  }, [memberNames])

  // 蝶形图：成员自评分 vs 导师校准分（以「定量分析」能力为例）
  const butterflyOption = useMemo(() => {
    const selfScore = members.map((m) => {
      const a = m.report?.ability.find((x) => x.name === '定量分析')
      return a?.score ?? 0
    })
    const mentorScore = members.map((m) => {
      const cal = m.calibrations?.['R3']
      if (cal != null) return cal
      const a = m.report?.ability.find((x) => x.name === '定量分析')
      return a?.score ?? 0
    })
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: baseTextStyle() },
      grid: { left: 10, right: 30, top: 10, bottom: 40, containLabel: true },
      xAxis: { type: 'value', max: 5, min: -5, splitLine: { lineStyle: { color: CHART_COLORS.grid } }, axisLabel: { color: CHART_COLORS.text, fontSize: 11, formatter: (v: number) => Math.abs(v) } },
      yAxis: { type: 'category', data: memberNames, axisLabel: { color: CHART_COLORS.ink, fontSize: 12 }, axisLine: { lineStyle: { color: CHART_COLORS.line } }, axisTick: { show: false } },
      series: [
        { name: '成员自评', type: 'bar', stack: 'x', barWidth: 14, data: selfScore.map((v) => ({ value: -v, itemStyle: { color: CHART_COLORS.ability } })) },
        { name: '导师校准', type: 'bar', stack: 'x', barWidth: 14, data: mentorScore.map((v) => ({ value: v, itemStyle: { color: CHART_COLORS.collab } })) },
      ],
    }
  }, [members, memberNames])

  if (members.length === 0) {
    return <EmptyState text="暂无成员数据，无法进行分工匹配" />
  }

  // 推荐分工方案（直接用 Excel 分工推荐）
  const effectivePlan = EXCEL_ASSIGNMENT.map((a) => {
    const override = assignments[a.role]
    const finalRole = override || a.role
    const finalMember = override ? override : a.recommend
    return { ...a, finalRole, finalMember }
  })

  // 冲突检测
  const conflicts = useMemo(() => {
    const list: string[] = []
    const memberLoad: Record<string, number> = {}
    effectivePlan.forEach((p) => {
      memberLoad[p.finalMember] = (memberLoad[p.finalMember] || 0) + 1
    })
    Object.entries(memberLoad).forEach(([name, count]) => {
      if (count > 3) list.push(`⚠️ ${name} 承担 ${count} 个角色，负荷可能过高`)
    })
    // 匹配度 < 60 提示
    effectivePlan.forEach((p) => {
      if (p.recommendScore < 60) list.push(`⚠️ 「${p.role}」推荐人 ${p.recommend} 匹配度仅 ${Math.round(p.recommendScore)}，能力可能不足`)
    })
    return list
  }, [effectivePlan])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">分工匹配看板</h1>
          <p className="text-sm text-sub mt-1">匹配度来自《成员信息库》「能力—角色匹配」工作表，非前端重算</p>
        </div>
        <button className="btn-primary" onClick={() => navigate('/mentor/assignment')}>
          查看最终分工表
        </button>
      </div>

      {/* 成员配色图例 */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs text-sub">成员配色：</span>
        {memberNames.map((n) => (
          <span key={n} className="inline-flex items-center gap-1.5 text-xs text-ink">
            <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: MEMBER_COLORS[n] || CHART_COLORS.brand }} />
            {n}
          </span>
        ))}
      </div>

      {/* 热力图 */}
      <Card title="成员 × 角色匹配度热力图" subtitle="颜色越深匹配度越高（列头颜色对应成员区分色）">
        <Chart option={heatmapOption} height={MATCH_MATRIX.length * 42 + 140} />
      </Card>

      {/* 桑基图 */}
      <Card title="成员流向推荐角色（桑基图）" subtitle="按 Excel 分工推荐的推荐人选">
        <Chart option={sankeyOption} height={memberNames.length * 80 + 140} />
      </Card>

      {/* 蝶形图 */}
      <Card title="蝶形图：成员自评 vs 导师校准" subtitle="示例维度：定量分析能力">
        <Chart option={butterflyOption} height={memberNames.length * 52 + 80} />
      </Card>

      {/* 各角色候选人排名 */}
      <div>
        <h2 className="text-lg font-semibold text-ink mb-3">各角色候选人排名</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MATCH_MATRIX.map((row, idx) => (
            <Card key={row.role} title={row.role}>
              <Chart option={roleRankingOptions[idx]} height={memberNames.length * 46 + 40} />
            </Card>
          ))}
        </div>
      </div>

      {/* 推荐分工方案 */}
      <Card
        title="推荐分工方案"
        subtitle="来自 Excel 分工推荐，可手动调整"
        action={<button className="btn-ghost text-xs" onClick={() => setAssignments({})}>重置调整</button>}
      >
        <div className="space-y-2">
          {effectivePlan.map((p) => (
            <div key={p.role} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-line p-3">
              <span className="font-medium text-ink text-sm w-32 shrink-0">{p.role}</span>
              <div className="flex items-center gap-2 flex-1">
                <span className="text-xs text-sub">推荐：</span>
                <select
                  className="input flex-1"
                  value={p.finalMember}
                  onChange={(e) => setAssignments((prev) => ({ ...prev, [p.role]: e.target.value }))}
                >
                  {memberNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-sub">备选：{p.backup}（{Math.round(p.backupScore)}）</span>
              <span className="text-xs font-semibold shrink-0" style={{ color: p.recommendScore >= 70 ? CHART_COLORS.ok : CHART_COLORS.warn }}>
                匹配 {Math.round(p.recommendScore)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-sub">
          {EXCEL_ASSIGNMENT.map((a) => (
            <p key={a.role}><span className="text-ink font-medium">{a.role}</span>：{a.duty}</p>
          ))}
        </div>

        {/* 冲突提示 */}
        {conflicts.length > 0 && (
          <div className="mt-4 rounded-lg bg-warn/10 border border-warn/30 p-4">
            <p className="text-sm font-medium text-warn mb-2">冲突提示</p>
            <ul className="space-y-1">
              {conflicts.map((c, i) => (
                <li key={i} className="text-sm text-ink">{c}</li>
              ))}
            </ul>
          </div>
        )}
        {conflicts.length === 0 && (
          <div className="mt-4 rounded-lg bg-ok/10 border border-ok/30 p-4">
            <p className="text-sm text-ok">✓ 当前分工方案无冲突</p>
          </div>
        )}
      </Card>
    </div>
  )
}
