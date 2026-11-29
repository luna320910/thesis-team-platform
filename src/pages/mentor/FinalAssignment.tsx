import { useMemo } from 'react'
import { useApp } from '../../store/AppContext'
import { Card, EmptyState, Tag } from '../../components/ui'
import { EXCEL_ASSIGNMENT, MEMBER_COLORS } from '../../data/mock'
import { CHART_COLORS } from '../../components/Chart'

export default function FinalAssignment() {
  const { teamMembers } = useApp()

  const members = teamMembers

  const plan = useMemo(() => {
    return EXCEL_ASSIGNMENT.map((a) => {
      const member = members.find((m) => m.name === a.recommend)
      return { ...a, member }
    })
  }, [members])

  if (plan.length === 0) {
    return <EmptyState text="暂无分工推荐数据" />
  }

  function exportCsv() {
    const rows = [
      ['角色', '推荐人选', '匹配度', '备选人选', '备选匹配度', '角色职责'],
      ...plan.map((p) => [
        p.role,
        p.recommend,
        String(Math.round(p.recommendScore)),
        p.backup,
        String(Math.round(p.backupScore)),
        p.duty,
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '论文团队分工表.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">最终分工表</h1>
          <p className="text-sm text-sub mt-1">分工推荐来自《成员信息库》「能力—角色匹配」工作表</p>
        </div>
        <button className="btn-primary" onClick={exportCsv}>
          导出 CSV
        </button>
      </div>

      <Card noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface text-left text-sub">
                <th className="px-5 py-3 font-medium">角色</th>
                <th className="px-5 py-3 font-medium">推荐人选</th>
                <th className="px-5 py-3 font-medium">匹配度</th>
                <th className="px-5 py-3 font-medium">备选人选</th>
                <th className="px-5 py-3 font-medium">角色职责</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((p) => {
                const color = MEMBER_COLORS[p.recommend] || CHART_COLORS.brand
                return (
                  <tr key={p.role} className="border-t border-line hover:bg-surface/50">
                    <td className="px-5 py-3">
                      <span className="font-medium text-ink">{p.role}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: color }} />
                        <span className="font-medium text-ink">{p.recommend}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold" style={{ color: p.recommendScore >= 70 ? CHART_COLORS.ok : CHART_COLORS.warn }}>
                          {Math.round(p.recommendScore)}
                        </span>
                        <div className="w-20 h-1.5 bg-grid rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${p.recommendScore}%`, backgroundColor: color }} />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sub">{p.backup}（{Math.round(p.backupScore)}）</td>
                    <td className="px-5 py-3 text-sub text-xs max-w-xs">{p.duty}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="card p-4 flex items-start gap-3">
        <span className="text-lg">💡</span>
        <p className="text-xs text-sub leading-relaxed">
          以上分工推荐来自《成员信息库》「能力—角色匹配」工作表（按 12 项能力权重自动计算，原样导入）。
          导师可在「分工匹配」页手动调整，最终分工以导师确认为准。
        </p>
      </div>
    </div>
  )
}
