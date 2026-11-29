import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../store/AppContext'
import Logo from '../components/Logo'
import type { Role } from '../types'
import { isValidName, isValidPhone, isValidPassword, isValidEmail } from '../utils/auth'

interface FieldErrors {
  name?: string
  account?: string
  password?: string
  confirm?: string
  email?: string
  code?: string
  resetId?: string
}

type Mode = 'login' | 'register' | 'forgot'

export default function Login() {
  const { login, loginWithEmailOtp, verifyEmailOtp, register, sendRegisterEmailCode, requestPasswordReset, accountExists } = useApp()
  const navigate = useNavigate()

  const [mode, setMode] = useState<Mode>('login')
  const [loginTab, setLoginTab] = useState<'password' | 'otp'>('password')

  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [serverMsg, setServerMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const [otpSent, setOtpSent] = useState(false)
  const [regCodeSent, setRegCodeSent] = useState(false)

  function switchMode(m: Mode) {
    setMode(m)
    setErrors({})
    setServerError('')
    setServerMsg('')
    setConfirm('')
    setOtpSent(false)
    setRegCodeSent(false)
  }

  function validateField(field: keyof FieldErrors, value: string): string | undefined {
    if (field === 'name') {
      if (!value.trim()) return '请填写真实姓名'
      if (!isValidName(value)) return '姓名需为2-20个中文或英文字符，不含空格和特殊符号'
      return undefined
    }
    if (field === 'account') {
      if (!value.trim()) return '请输入手机号'
      if (mode === 'login') {
        if (!accountExists(value) && !isValidPhone(value)) return '请输入正确的11位手机号'
      } else {
        if (!isValidPhone(value)) return '请输入正确的11位手机号'
      }
      return undefined
    }
    if (field === 'password') {
      if (!value) return '请输入密码'
      if (!isValidPassword(value)) return '密码需6-20位，且同时包含字母和数字'
      return undefined
    }
    if (field === 'confirm') {
      if (!value) return '请再次输入密码'
      if (value !== password) return '两次密码不一致'
      return undefined
    }
    if (field === 'email') {
      if (!value.trim()) return '请填写邮箱'
      if (!isValidEmail(value)) return '请输入正确的邮箱格式'
      return undefined
    }
    if (field === 'code') {
      if (!value.trim()) return '请输入验证码'
      if (!/^\d{6}$/.test(value.trim())) return '验证码为6位数字'
      return undefined
    }
    if (field === 'resetId') {
      if (!value.trim()) return '请输入注册手机号或邮箱'
      return undefined
    }
    return undefined
  }

  function handleFieldChange(field: keyof FieldErrors, value: string) {
    if (field === 'name') setName(value)
    else if (field === 'account') setAccount(value)
    else if (field === 'password') setPassword(value)
    else if (field === 'confirm') setConfirm(value)
    else if (field === 'email') setEmail(value)
    else if (field === 'code') setCode(value)
    const err = validateField(field, value)
    setErrors((prev) => ({ ...prev, [field]: err }))
    if (field === 'password' && confirm) {
      setErrors((prev) => ({ ...prev, confirm: validateField('confirm', confirm) }))
    }
  }

  async function handlePasswordLogin() {
    setServerError('')
    setServerMsg('')
    const newErrors: FieldErrors = {}
    if (!account.trim()) newErrors.account = '请输入手机号'
    else if (!accountExists(account) && !isValidPhone(account)) newErrors.account = '请输入正确的11位手机号'
    if (!password) newErrors.password = '请输入密码'
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    setLoading(true)
    try {
      const r = await login(account.trim(), password)
      if (!r.ok) {
        setServerError(r.msg || '登录失败')
        return
      }
      navigate(r.role === 'teacher' ? '/mentor' : '/member', { replace: true })
    } finally {
      setLoading(false)
    }
  }

  async function handleSendOtp() {
    setServerError('')
    setServerMsg('')
    if (!email.trim() || !isValidEmail(email)) {
      setErrors((prev) => ({ ...prev, email: '请输入正确的邮箱格式' }))
      return
    }
    setLoading(true)
    try {
      const r = await loginWithEmailOtp(email.trim())
      if (!r.ok) {
        setServerError(r.msg || '发送失败')
        return
      }
      setOtpSent(true)
      setServerMsg(r.msg || '验证码已发送')
    } finally {
      setLoading(false)
    }
  }

  async function handleOtpVerify() {
    setServerError('')
    setServerMsg('')
    if (!email.trim()) {
      setErrors((prev) => ({ ...prev, email: '请输入邮箱' }))
      return
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setErrors((prev) => ({ ...prev, code: '请输入6位数字验证码' }))
      return
    }
    setLoading(true)
    try {
      const r = await verifyEmailOtp(email.trim(), code.trim())
      if (!r.ok) {
        setServerError(r.msg || '验证失败')
        return
      }
      navigate(r.role === 'teacher' ? '/mentor' : '/member', { replace: true })
    } finally {
      setLoading(false)
    }
  }

  async function handleSendRegCode() {
    setServerError('')
    setServerMsg('')
    if (!email.trim() || !isValidEmail(email)) {
      setErrors((prev) => ({ ...prev, email: '请输入正确的邮箱格式' }))
      return
    }
    setLoading(true)
    try {
      const r = await sendRegisterEmailCode(email.trim())
      if (!r.ok) {
        setServerError(r.msg || '发送失败')
        return
      }
      setRegCodeSent(true)
      setServerMsg(r.msg || '验证码已发送')
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister() {
    setServerError('')
    setServerMsg('')
    const newErrors: FieldErrors = {}
    if (!name.trim()) newErrors.name = '请填写真实姓名'
    else if (!isValidName(name)) newErrors.name = '姓名需为2-20个中文或英文字符，不含空格和特殊符号'
    if (!account.trim()) newErrors.account = '请输入手机号'
    else if (!isValidPhone(account)) newErrors.account = '请输入正确的11位手机号'
    if (!password) newErrors.password = '请输入密码'
    else if (!isValidPassword(password)) newErrors.password = '密码需6-20位，且同时包含字母和数字'
    if (!confirm) newErrors.confirm = '请再次输入密码'
    else if (confirm !== password) newErrors.confirm = '两次密码不一致'
    if (!email.trim()) newErrors.email = '请填写邮箱'
    else if (!isValidEmail(email)) newErrors.email = '请输入正确的邮箱格式'
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    setLoading(true)
    try {
      const r = await register(name.trim(), account.trim(), password, role, email.trim())
      if (!r.ok) {
        setServerError(r.msg || '注册失败')
        return
      }
      if (r.msg && !r.role) {
        setServerMsg(r.msg)
        return
      }
      navigate(r.role === 'teacher' ? '/mentor' : '/member', { replace: true })
    } finally {
      setLoading(false)
    }
  }

  async function handleForgot() {
    setServerError('')
    setServerMsg('')
    if (!account.trim()) {
      setErrors((prev) => ({ ...prev, resetId: '请输入注册手机号或邮箱' }))
      return
    }
    setLoading(true)
    try {
      const r = await requestPasswordReset(account.trim())
      if (!r.ok) {
        setServerError(r.msg || '发送失败')
        return
      }
      setServerMsg(r.msg || '重置邮件已发送')
    } finally {
      setLoading(false)
    }
  }

  const inputErrCls = (hasErr: boolean) => (hasErr ? 'input input-error' : 'input')

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-brand/5 via-surface to-brand/5" />
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-brand/10 blur-3xl" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-brand-light/10 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-4">
            <Logo size={56} showText={false} />
          </div>
          <h1 className="text-2xl font-bold text-ink">论文团队分工与测评平台</h1>
          <p className="text-sm text-sub mt-2">能力 · 兴趣 · 协作 三层测评，人岗匹配辅助分工</p>
        </div>

        <div className="card p-6">
          <div className="flex rounded-lg bg-surface p-1 mb-6">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
                  mode === m ? 'bg-white text-brand shadow-sm' : 'text-sub'
                }`}
              >
                {m === 'login' ? '登录' : '注册'}
              </button>
            ))}
          </div>

          {mode === 'login' && (
            <>
              <div className="flex gap-2 mb-4">
                {([['password', '手机号密码'], ['otp', '邮箱验证码']] as const).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => { setLoginTab(k); setServerError(''); setServerMsg('') }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                      loginTab === k ? 'bg-brand/10 text-brand' : 'text-sub hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {loginTab === 'password' ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-ink mb-1.5">
                      账号<span className="ml-1 text-xs text-sub">11位手机号</span>
                    </label>
                    <input
                      className={inputErrCls(!!errors.account)}
                      value={account}
                      onChange={(e) => handleFieldChange('account', e.target.value)}
                      placeholder="手机号（登录账号）"
                      inputMode="numeric"
                      maxLength={11}
                    />
                    {errors.account && <p className="text-xs text-warn mt-1">{errors.account}</p>}
                  </div>
                  <div>
                    <label className="block text-sm text-ink mb-1.5">密码</label>
                    <input
                      className={inputErrCls(!!errors.password)}
                      type="password"
                      value={password}
                      onChange={(e) => handleFieldChange('password', e.target.value)}
                      placeholder="请输入密码"
                    />
                    {errors.password && <p className="text-xs text-warn mt-1">{errors.password}</p>}
                  </div>
                  <div className="flex justify-end">
                    <button type="button" className="text-xs text-brand hover:underline" onClick={() => switchMode('forgot')}>
                      忘记密码？
                    </button>
                  </div>
                  <button className="btn-primary w-full py-2.5" onClick={handlePasswordLogin} disabled={loading}>
                    {loading ? '登录中…' : '登录'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-ink mb-1.5">
                      邮箱<span className="ml-1 text-xs text-sub">用于接收验证码</span>
                    </label>
                    <input
                      className={inputErrCls(!!errors.email)}
                      value={email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      placeholder="请输入邮箱"
                      type="email"
                    />
                    {errors.email && <p className="text-xs text-warn mt-1">{errors.email}</p>}
                  </div>
                  {otpSent && (
                    <div>
                      <label className="block text-sm text-ink mb-1.5">验证码</label>
                      <input
                        className={inputErrCls(!!errors.code)}
                        value={code}
                        onChange={(e) => handleFieldChange('code', e.target.value)}
                        placeholder="6位数字验证码"
                        inputMode="numeric"
                        maxLength={6}
                      />
                      {errors.code && <p className="text-xs text-warn mt-1">{errors.code}</p>}
                    </div>
                  )}
                  {!otpSent ? (
                    <button className="btn-primary w-full py-2.5" onClick={handleSendOtp} disabled={loading}>
                      {loading ? '发送中…' : '发送验证码'}
                    </button>
                  ) : (
                    <button className="btn-primary w-full py-2.5" onClick={handleOtpVerify} disabled={loading}>
                      {loading ? '验证中…' : '验证并登录'}
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {mode === 'register' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-ink mb-1.5">
                  姓名<span className="ml-1 text-xs text-sub">请填写本人真实姓名</span>
                </label>
                <input
                  className={inputErrCls(!!errors.name)}
                  value={name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  placeholder="真实姓名"
                />
                {errors.name && <p className="text-xs text-warn mt-1">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink mb-1.5">
                  手机号<span className="ml-1 text-xs text-sub">11位，作为登录账号</span>
                </label>
                <input
                  className={inputErrCls(!!errors.account)}
                  value={account}
                  onChange={(e) => handleFieldChange('account', e.target.value)}
                  placeholder="11位手机号"
                  inputMode="numeric"
                  maxLength={11}
                />
                {errors.account && <p className="text-xs text-warn mt-1">{errors.account}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink mb-1.5">密码</label>
                <input
                  className={inputErrCls(!!errors.password)}
                  type="password"
                  value={password}
                  onChange={(e) => handleFieldChange('password', e.target.value)}
                  placeholder="6-20位，需含字母和数字"
                />
                {errors.password && <p className="text-xs text-warn mt-1">{errors.password}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink mb-1.5">确认密码</label>
                <input
                  className={inputErrCls(!!errors.confirm)}
                  type="password"
                  value={confirm}
                  onChange={(e) => handleFieldChange('confirm', e.target.value)}
                  placeholder="再次输入密码"
                />
                {errors.confirm && <p className="text-xs text-warn mt-1">{errors.confirm}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink mb-1.5">
                  邮箱<span className="ml-1 text-xs text-sub">用于找回密码，注册后需验证</span>
                </label>
                <div className="flex gap-2">
                  <input
                    className={inputErrCls(!!errors.email)}
                    value={email}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    placeholder="请输入邮箱"
                    type="email"
                  />
                  <button
                    type="button"
                    className="btn-ghost whitespace-nowrap text-sm"
                    onClick={handleSendRegCode}
                    disabled={loading}
                  >
                    {regCodeSent ? '已发送' : '发验证码'}
                  </button>
                </div>
                {errors.email && <p className="text-xs text-warn mt-1">{errors.email}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink mb-1.5">身份</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { v: 'member' as Role, label: '学生', desc: '加入老师团队，参与测评' },
                    { v: 'teacher' as Role, label: '老师', desc: '创建团队，管理成员分工' },
                  ].map((r) => (
                    <button
                      type="button"
                      key={r.v}
                      onClick={() => setRole(r.v)}
                      className={`py-2 rounded-lg border text-sm transition ${
                        role === r.v ? 'border-brand bg-brand/5 text-brand' : 'border-line text-sub hover:border-brand/50'
                      }`}
                    >
                      <span className="block font-medium">{r.label}</span>
                      <span className="block text-[10px] mt-0.5">{r.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
              <button className="btn-primary w-full py-2.5" onClick={handleRegister} disabled={loading}>
                {loading ? '注册中…' : '注册并登录'}
              </button>
            </div>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              <p className="text-sm text-sub">输入注册时填写的手机号或邮箱，我们将发送重置邮件</p>
              <div>
                <label className="block text-sm text-ink mb-1.5">手机号或邮箱</label>
                <input
                  className={inputErrCls(!!errors.resetId)}
                  value={account}
                  onChange={(e) => { setAccount(e.target.value); setErrors((prev) => ({ ...prev, resetId: undefined })) }}
                  placeholder="手机号 / 邮箱"
                />
                {errors.resetId && <p className="text-xs text-warn mt-1">{errors.resetId}</p>}
              </div>
              <button className="btn-primary w-full py-2.5" onClick={handleForgot} disabled={loading}>
                {loading ? '发送中…' : '发送重置邮件'}
              </button>
              <button type="button" className="text-xs text-brand hover:underline" onClick={() => switchMode('login')}>
                ← 返回登录
              </button>
            </div>
          )}

          {serverError && <div className="text-sm text-warn bg-warn/10 rounded-lg px-3 py-2 mt-4">{serverError}</div>}
          {serverMsg && <div className="text-sm text-ok bg-ok/10 rounded-lg px-3 py-2 mt-4">{serverMsg}</div>}
        </div>

        <div className="mt-4 card p-4 text-xs text-sub">
          <p className="font-medium text-ink mb-2">演示账号（本地演示模式）</p>
          <div className="space-y-1">
            <p>学生：<span className="text-brand font-mono">member01</span> / 123456</p>
            <p>老师：<span className="text-brand font-mono">12345678912</span> / 123456（高老师）</p>
          </div>
          <p className="mt-2 text-[11px]">配置 Supabase 后切换为真实邮箱验证码注册/登录、密码找回。</p>
        </div>

        <p className="mt-5 text-center text-xs text-sub leading-relaxed px-2">
          本平台结合能力自评、霍兰德职业兴趣测试与MBTI协作偏好测试三类科学测评，从能力、兴趣、协作风格三个维度量化团队成员，为论文团队提供人岗匹配的分工参考，帮助团队科学分工、高效协作。测评结果仅作分工辅助参考，不构成人格诊断。
        </p>
      </div>
    </div>
  )
}
