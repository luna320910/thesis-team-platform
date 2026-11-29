import { useMemo } from 'react'
import { useApp } from '../../store/AppContext'
import { Card, Tag } from '../../components/ui'
import { ROLES } from '../../data/roles'
import { HOLLAND_NAMES } from '../../data/questions'
import type { HollandType } from '../../types'

export default function TeamOverview() {
  const { teamMembers, user } = useApp()

  // 只统计当前用户所在团队的成员，且只有完成了报告的成员计入统计
  const completed = useMemo(() => teamMembers.filter((m) => m.report), [teamMembers])
  const total = completed.length

  const stats = useMemo(() => {
    // 擅长定量分析（能力"定量分析" >= 4）
    const quantitative = completed.filter((m) => {
      const a = m.report!.ability.find((x) => x.name === '定量分析')
      return (a?.score ?? 0) >= 4
    }).length

    // 愿意实地调研（兴趣 R >= 14 或能力"田野调研沟通" >= 4）
    const field = completed.filter((m) => {
      const a = m.report!.ability.find((x) => x.name === '田野调研沟通')
      return (m.report!.holland?.R ?? 0) >= 14 || (a?.score ?? 0) >= 4
    }).length

    // 擅长写作（能力"学术写作" >= 4）
    const writing = completed.filter((m) => {
      const a = m.report!.ability.find((x) => x.name === '学术写作')
      return (a?.score ?? 0) >= 4
    }).length

    // 兴趣分布（未测评的成员不计入）
    const interestDist: Record<string, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }
    completed.forEach((m) => {
      if (!m.report!.holland) return
      const code = m.report!.holland.code.split('-')[0] as HollandType
      interestDist[code]++
    })

    return { quantitative, field, writing, interestDist }
  }, [completed])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink">团队概览</h1>
        <p className="text-sm text-sub mt-1">仅展示团队整体聚合分布，不显示任何成员的个人分数</p>
      </div>

      {/* 总人数 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="团队总人数" value={total} unit="人" />
        <StatCard label="擅长定量分析" value={stats.quantitative} unit="人" />
        <StatCard label="愿意实地调研" value={stats.field} unit="人" />
        <StatCard label="擅长学术写作" value={stats.writing} unit="人" />
      </div>

      {/* 兴趣分布 */}
      <Card title="团队兴趣倾向分布" subtitle="按成员最高兴趣类型统计">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {(Object.keys(stats.interestDist) as HollandType[]).map((t) => {
            const count = stats.interestDist[t]
            const pct = total ? Math.round((count / total) * 100) : 0
            return (
              <div key={t} className="rounded-lg border border-line p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-ink">
                    {t} · {HOLLAND_NAMES[t]}
                  </span>
                  <span className="text-sm font-semibold text-brand">{count} 人</span>
                </div>
                <div className="h-2 bg-grid rounded-full overflow-hidden">
                  <div className="h-full bg-interest rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-sub mt-2">{pct}%</p>
              </div>
            )
          })}
        </div>
      </Card>

      {/* 提示 */}
      <div className="card p-4 flex items-start gap-3">
        <span className="text-lg">🔒</span>
        <p className="text-xs text-sub leading-relaxed">
          为保护成员隐私，本页仅展示团队聚合统计。成员个人的能力分、兴趣类型、作答明细等数据仅本人与导师可见。
        </p>
      </div>
    </div>
  )
}

function StatCard({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <Card className="text-center">
      <p className="text-3xl font-bold text-brand">{value}</p>
      <p className="text-xs text-sub mt-1">{label}</p>
    </Card>
  )
}
