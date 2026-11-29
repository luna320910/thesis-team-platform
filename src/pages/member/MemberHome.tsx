import { useNavigate } from 'react-router-dom'
import { useApp } from '../../store/AppContext'
import { Card, Tag, ProgressBar } from '../../components/ui'

const LAYERS = [
  {
    key: 'ability' as const,
    title: '能力层',
    desc: '12 项能力自评，行为锚定打分',
    color: '#4C8DFF',
    icon: '💪',
    questions: 12,
  },
  {
    key: 'interest' as const,
    title: '兴趣层',
    desc: '霍兰德职业兴趣，24 题',
    color: '#FF9F43',
    icon: '🧭',
    questions: 24,
  },
  {
    key: 'collab' as const,
    title: '协作层',
    desc: 'MBTI 协作偏好，20 题',
    color: '#7C5CFC',
    icon: '🤝',
    questions: 20,
  },
]

export default function MemberHome() {
  const { assessment, user } = useApp()
  const navigate = useNavigate()

  const doneCount = [assessment.abilityDone, assessment.interestDone, assessment.collabDone].filter(Boolean).length
  const allDone = doneCount === 3

  return (
    <div className="space-y-6">
      {/* 顶部欢迎 Banner */}
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand to-brand-light px-6 py-8 text-white">
          <h1 className="text-xl font-bold">你好，{user?.name}</h1>
          <p className="text-sm opacity-90 mt-1">
            完成三层测评，生成你的个人能力画像，为论文分工提供参考。
          </p>
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span>测评进度</span>
              <span className="font-medium">
                {doneCount} / 3 完成
              </span>
            </div>
            <div className="h-2.5 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / 3) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 三层卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {LAYERS.map((layer) => {
          const done = assessment[`${layer.key}Done` as 'abilityDone']
          return (
            <Card key={layer.key} className="flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center text-xl"
                  style={{ backgroundColor: layer.color + '1a' }}
                >
                  {layer.icon}
                </div>
                {done && <Tag color="#2ECC8B">已完成</Tag>}
              </div>
              <h3 className="font-semibold text-ink text-lg">{layer.title}</h3>
              <p className="text-sm text-sub mt-1 flex-1">{layer.desc}</p>
              <p className="text-xs text-sub mt-3">共 {layer.questions} 题 · 支持中途保存</p>
              <button
                className="btn-primary w-full mt-4"
                onClick={() => navigate(`/member/assessment?layer=${layer.key}`)}
              >
                {done ? '重新填写' : '开始填写'}
              </button>
            </Card>
          )
        })}
      </div>

      {/* 报告入口 */}
      {allDone && (
        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="text-3xl">📊</div>
              <div>
                <h3 className="font-semibold text-ink">测评已完成</h3>
                <p className="text-sm text-sub mt-0.5">查看你的个人画像报告与推荐分工角色</p>
              </div>
            </div>
            <button className="btn-primary" onClick={() => navigate('/member/report')}>
              查看个人报告
            </button>
          </div>
        </Card>
      )}
    </div>
  )
}
