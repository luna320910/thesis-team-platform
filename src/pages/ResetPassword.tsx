import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import Logo from '../components/Logo'
import { isValidPassword } from '../utils/auth'

// 通过「忘记密码」邮件中的重置链接进入本页（Supabase 已在 URL 中写入会话）。
export default function ResetPassword() {
  const { resetPassword } = useApp()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMsg('')
    if (!isValidPassword(password)) {
      setError('密码需6-20位，且同时包含字母和数字')
      return
    }
    if (password !== confirm) {
      setError('两次密码不一致')
      return
    }
    setLoading(true)
    try {
      const r = await resetPassword(password)
      if (!r.ok) {
        setError(r.msg || '重置失败')
        return
      }
      setMsg(r.msg || '密码已重置')
      setTimeout(() => navigate('/login', { replace: true }), 1500)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-brand/5 via-surface to-brand/5" />
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-4">
            <Logo size={56} showText={false} />
          </div>
          <h1 className="text-2xl font-bold text-ink">重设密码</h1>
          <p className="text-sm text-sub mt-2">设置一个新密码以继续使用</p>
        </div>

        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label className="block text-sm text-ink mb-1.5">新密码</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6-20位，需含字母和数字"
              />
            </div>
            <div>
              <label className="block text-sm text-ink mb-1.5">确认新密码</label>
              <input
                className="input"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="再次输入新密码"
              />
            </div>

            {error && <div className="text-sm text-warn bg-warn/10 rounded-lg px-3 py-2">{error}</div>}
            {msg && <div className="text-sm text-ok bg-ok/10 rounded-lg px-3 py-2">{msg}</div>}

            <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
              {loading ? '提交中…' : '确认重置'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
