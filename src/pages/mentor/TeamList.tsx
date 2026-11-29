import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Card, EmptyState } from '../../components/ui'

function formatDate(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export default function TeamList() {
  const { myTeams, members, createTeam, setCurrentTeam, deleteTeam } = useApp()
  const navigate = useNavigate()
  const [teamName, setTeamName] = useState('')
  const [createMsg, setCreateMsg] = useState('')
  const [createErr, setCreateErr] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  async function handleCreate() {
    setCreateErr('')
    setCreateMsg('')
    const r = await createTeam(teamName)
    if (!r.ok) {
      setCreateErr(r.msg || '创建失败')
      return
    }
    setCreateMsg('团队创建成功')
    setTeamName('')
    setShowCreate(false)
    // 切到新团队的管理页
    if (r.team) {
      setCurrentTeam(r.team.id)
      navigate(`/mentor/team`)
    }
  }

  function copyCode(code: string, id: string) {
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(id)
        setTimeout(() => setCopied(null), 1500)
      },
      () => window.prompt('复制加入码（请手动复制）：', code),
    )
  }

  async function handleDelete(teamId: string) {
    setConfirmDelete(null)
    const r = await deleteTeam(teamId)
    if (!r.ok) {
      setCreateErr(r.msg || '删除失败')
    } else {
      setCreateMsg(r.msg || '已删除')
    }
  }

  function enterTeam(teamId: string) {
    setCurrentTeam(teamId)
    navigate('/mentor/team')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">我的团队</h1>
          <p className="text-sm text-sub mt-1">管理你创建的所有团队，点击卡片进入对应团队</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          + 创建团队
        </button>
      </div>

      {showCreate && (
        <Card title="新建团队">
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-ink mb-1.5">团队名称</label>
              <input
                className="input"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="例如：论文团队课题组 A"
              />
            </div>
            <div className="flex gap-3">
              <button className="btn-primary" onClick={handleCreate}>
                创建
              </button>
              <button className="btn-ghost" onClick={() => setShowCreate(false)}>
                取消
              </button>
            </div>
          </div>
        </Card>
      )}

      {createMsg && <div className="text-sm text-ok bg-ok/10 rounded-lg px-3 py-2">{createMsg}</div>}
      {createErr && <div className="text-sm text-warn bg-warn/10 rounded-lg px-3 py-2">{createErr}</div>}

      {myTeams.length === 0 ? (
        <EmptyState text="还没有创建团队，点击右上角「创建团队」开始" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {myTeams.map((t) => {
            const teamMembers = members.filter((m) => m.teamId === t.id)
            const testedCount = teamMembers.filter((m) => m.report?.holland || m.report?.mbti).length
            return (
              <Card key={t.id} className="flex flex-col">
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-ink truncate">{t.name}</h3>
                    <p className="text-xs text-sub mt-1">创建于 {formatDate(t.createdAt)}</p>
                  </div>
                  {confirmDelete === t.id ? (
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        className="text-xs text-white bg-warn px-2 py-1 rounded"
                        onClick={() => handleDelete(t.id)}
                      >
                        确认删除
                      </button>
                      <button
                        className="text-xs text-sub px-2 py-1 rounded hover:bg-surface"
                        onClick={() => setConfirmDelete(null)}
                      >
                        取消
                      </button>
                    </span>
                  ) : (
                    <button
                      className="text-xs text-sub hover:text-warn shrink-0"
                      onClick={() => setConfirmDelete(t.id)}
                    >
                      删除
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span className="text-sm text-sub">加入码</span>
                  <span className="font-mono font-bold tracking-widest text-brand">{t.joinCode}</span>
                  <button className="text-xs text-brand hover:underline" onClick={() => copyCode(t.joinCode, t.id)}>
                    {copied === t.id ? '已复制' : '复制'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                  <div className="rounded-lg bg-surface px-3 py-2">
                    <p className="text-xs text-sub">成员人数</p>
                    <p className="font-semibold text-ink">{teamMembers.length} 人</p>
                  </div>
                  <div className="rounded-lg bg-surface px-3 py-2">
                    <p className="text-xs text-sub">测评完成</p>
                    <p className="font-semibold text-ink">{testedCount} 人</p>
                  </div>
                </div>

                <button className="btn-primary w-full mt-auto" onClick={() => enterTeam(t.id)}>
                  进入团队
                </button>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
