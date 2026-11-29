import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Card, Avatar, Tag, EmptyState } from '../../components/ui'
import { MEMBER_COLORS } from '../../data/mock'
import { CHART_COLORS } from '../../components/Chart'

// 计算成员能力均分（12 项能力自评，忽略 null）
function abilityAvg(m: { report?: { ability?: { score: number | null }[] } | null }): string {
  const list = m.report?.ability
  if (!list || list.length === 0) return '—'
  const scores = list.map((a) => a.score).filter((s): s is number => s != null)
  if (scores.length === 0) return '—'
  return (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)
}

export default function TeamManage() {
  const { currentTeam, importMembersFromExcel, teamMembers, searchStudent, addMemberToTeam, removeMemberFromTeam } = useApp()
  const navigate = useNavigate()
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const [importErr, setImportErr] = useState('')
  const [copied, setCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // 成员管理相关状态
  const [searchKeyword, setSearchKeyword] = useState('')
  const [searchResult, setSearchResult] = useState<{ id: string; username: string; name: string; teamId: string } | null>(null)
  const [searchDone, setSearchDone] = useState(false)
  const [manageMsg, setManageMsg] = useState('')
  const [manageErr, setManageErr] = useState('')
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null) // 待确认移出的成员 id

  function handleSearch() {
    setManageMsg('')
    setManageErr('')
    const kw = searchKeyword.trim()
    if (!kw) {
      setManageErr('请输入学生账号（邮箱/学号/用户名）')
      return
    }
    const r = searchStudent(kw)
    setSearchResult(r)
    setSearchDone(true)
    if (!r) setManageErr('未找到该用户')
  }

  async function handleAddToTeam() {
    if (!searchResult) return
    setManageMsg('')
    setManageErr('')
    const r = await addMemberToTeam(searchResult.id)
    if (r.ok) {
      setManageMsg(r.msg || '已加入团队')
      setSearchResult(null)
      setSearchDone(false)
      setSearchKeyword('')
    } else {
      setManageErr(r.msg || '操作失败')
    }
  }

  async function handleRemove(memberId: string) {
    setManageMsg('')
    setManageErr('')
    const r = await removeMemberFromTeam(memberId)
    if (r.ok) {
      setManageMsg(r.msg || '已移出团队')
    } else {
      setManageErr(r.msg || '操作失败')
    }
    setConfirmRemove(null)
  }

  function copyJoinCode() {
    if (!currentTeam) return
    navigator.clipboard?.writeText(currentTeam.joinCode).then(
      () => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      },
      () => {
        // 降级：手动选择
        window.prompt('复制加入码（请手动复制）：', currentTeam.joinCode)
      },
    )
  }

  async function handleImportFile(file: File) {
    setImportErr('')
    setImportMsg('')
    if (!file) return
    if (!/\.xlsx$/i.test(file.name)) {
      setImportErr('仅支持 .xlsx 文件')
      return
    }
    setImporting(true)
    try {
      const r = await importMembersFromExcel(file)
      if (r.ok) {
        setImportMsg(`成功导入 ${r.count} 名成员`)
      } else {
        setImportErr(r.msg || '导入失败')
      }
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  // 无当前团队时：引导去团队列表
  if (!currentTeam) {
    return (
      <div className="max-w-xl mx-auto text-center">
        <h1 className="text-xl font-bold text-ink">尚未选择团队</h1>
        <p className="text-sm text-sub mt-2 mb-4">请先在「我的团队」中创建或选择一个团队</p>
        <button className="btn-primary" onClick={() => navigate('/mentor/teams')}>
          前往我的团队
        </button>
      </div>
    )
  }

  const doneCount = teamMembers.filter((m) => m.report?.holland || m.report?.mbti).length

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <button
              className="text-sm text-brand hover:underline"
              onClick={() => navigate('/mentor/teams')}
            >
              ← 我的团队
            </button>
            <span className="text-sub">/</span>
            <span className="text-sm text-sub">团队管理</span>
          </div>
          <h1 className="text-xl font-bold text-ink mt-1">{currentTeam.name}</h1>
          <p className="text-sm text-sub mt-1">管理当前团队的加入码、成员与 Excel 导入</p>
        </div>
      </div>

      {/* 团队信息 + 加入码 */}
      <Card title="团队信息">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="text-sm text-sub mb-1">团队名称</p>
            <p className="text-lg font-semibold text-ink">{currentTeam.name}</p>
          </div>
          <div className="flex-1">
            <p className="text-sm text-sub mb-1">团队加入码</p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold tracking-widest text-brand font-mono">{currentTeam.joinCode}</span>
              <button className="btn-ghost text-sm" onClick={copyJoinCode}>
                {copied ? '已复制 ✓' : '复制'}
              </button>
            </div>
            <p className="text-xs text-sub mt-1">把加入码发给学生，学生登录后输入即可加入本团队</p>
          </div>
        </div>
      </Card>

      {/* 导入成员 */}
      <Card
        title="导入成员 Excel"
        subtitle="读取「成员信息」「能力—角色匹配」工作表，兴趣与协作层未测评时显示待测评"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => e.target.files && handleImportFile(e.target.files[0])}
          />
          <button className="btn-primary" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? '解析中…' : '上传 .xlsx 文件'}
          </button>
          <p className="text-xs text-sub">支持 .xlsx 格式，解析失败或表头不匹配时会给出明确提示</p>
        </div>
        {importMsg && <p className="text-sm text-ok mt-3">{importMsg}</p>}
        {importErr && (
          <div className="text-sm text-warn bg-warn/10 rounded-lg px-3 py-2 mt-3">{importErr}</div>
        )}
      </Card>

      {/* 成员管理 */}
      <Card title="成员管理" subtitle="搜索已注册学生并拉入团队，或移出已有成员">
        {/* 搜索添加 */}
        <div className="mb-4 pb-4 border-b border-line">
          <label className="block text-sm text-ink mb-1.5">搜索学生账号（邮箱 / 学号 / 用户名）</label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              className="input flex-1"
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value)
                setSearchDone(false)
                setSearchResult(null)
                setManageErr('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch()
              }}
              placeholder="例如：member01 或 学生姓名"
            />
            <button className="btn-primary" onClick={handleSearch}>
              搜索
            </button>
          </div>

          {searchDone && searchResult && (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 card p-3">
              <Avatar name={searchResult.name} size={36} />
              <div className="flex-1">
                <p className="text-sm font-medium text-ink">{searchResult.name}</p>
                <p className="text-xs text-sub">{searchResult.username}</p>
              </div>
              {searchResult.teamId === currentTeam.id ? (
                <Tag color="#2ECC8B">已在本团队</Tag>
              ) : searchResult.teamId ? (
                <Tag color="#F59E0B">已在其他团队</Tag>
              ) : (
                <button className="btn-primary" onClick={handleAddToTeam}>
                  加入团队
                </button>
              )}
            </div>
          )}
        </div>

        {/* 提示信息 */}
        {manageMsg && <div className="text-sm text-ok bg-ok/10 rounded-lg px-3 py-2 mb-3">{manageMsg}</div>}
        {manageErr && <div className="text-sm text-warn bg-warn/10 rounded-lg px-3 py-2 mb-3">{manageErr}</div>}

        {/* 成员列表 */}
        <p className="text-sm text-sub mb-2">
          共 {teamMembers.length} 人，{doneCount} 人已完成兴趣/协作测评
        </p>
        {teamMembers.length === 0 ? (
          <EmptyState text="暂无成员，可通过搜索添加学生、邀请码邀请，或导入 Excel" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface text-left text-sub">
                  <th className="px-4 py-3 font-medium">成员</th>
                  <th className="px-4 py-3 font-medium">专业 / 年级</th>
                  <th className="px-4 py-3 font-medium">能力均分</th>
                  <th className="px-4 py-3 font-medium">测评状态</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {teamMembers.map((m) => {
                  const color = MEMBER_COLORS[m.name] || CHART_COLORS.brand
                  const tested = !!(m.report?.holland || m.report?.mbti)
                  return (
                    <tr key={m.id} className="border-t border-line hover:bg-surface/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={m.name} size={32} color={color} />
                          <div>
                            <div className="font-medium text-ink">{m.name}</div>
                            <div className="text-xs text-sub">{m.id.startsWith('u-imp-') ? 'Excel 导入' : '注册成员'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sub">
                        {m.profile?.major || '—'} · {m.profile?.grade || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-ink">{abilityAvg(m)}</span>
                      </td>
                      <td className="px-4 py-3">
                        {tested ? <Tag color="#2ECC8B">已测评</Tag> : <Tag color="#F59E0B">待测评</Tag>}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          className="text-xs text-brand hover:underline mr-3"
                          onClick={() => navigate(`/mentor/member/${m.id}`)}
                        >
                          查看详情
                        </button>
                        {confirmRemove === m.id ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="text-xs text-warn">确定将 {m.name} 移出本团队？</span>
                            <button
                              className="text-xs text-white bg-warn px-2 py-1 rounded"
                              onClick={() => handleRemove(m.id)}
                            >
                              确认
                            </button>
                            <button
                              className="text-xs text-sub px-2 py-1 rounded hover:bg-surface"
                              onClick={() => setConfirmRemove(null)}
                            >
                              取消
                            </button>
                          </span>
                        ) : (
                          <button
                            className="text-xs text-warn hover:underline"
                            onClick={() => setConfirmRemove(m.id)}
                          >
                            移出团队
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
