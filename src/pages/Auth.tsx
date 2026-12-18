import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { authApi, authErrorMessage } from '../api/auth'
import { useAuth } from '../store/AuthContext'

const fieldClass = 'w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-base outline-none focus-visible:border-neutral-800 focus-visible:ring-2 focus-visible:ring-brand'
const switchLinkClass = 'ml-2 font-semibold text-neutral-900 underline decoration-brand-deep decoration-2 underline-offset-4'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, loading, login, register } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const requested: unknown = state?.returnTo
  const destination = typeof requested === 'string' && /^\/(?:publish|orders|messages|item\/[\w-]+|chat\/[\w-]+)$/.test(requested)
    ? requested
    : '/mine'
  const registering = mode === 'register'
  const registeredUsername = !registering && typeof state?.registeredUsername === 'string'
    ? state.registeredUsername
    : undefined
  const [username, setUsername] = useState(registeredUsername ?? '')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (user) return <Navigate to={destination} replace />

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || submitting) return
    setError('')

    if (registering && password !== confirmation) {
      setError('两次输入的密码不一致')
      return
    }

    setSubmitting(true)
    try {
      const name = username.trim()
      if (registering) {
        await register(name, password)
        navigate(destination, { replace: true })
      } else {
        await login(name, password)
        navigate(destination, { replace: true })
      }
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-6 pb-20 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        <Link to="/" className="inline-block rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold">
          ← 返回首页
        </Link>
        <p className="mt-8 text-sm font-bold">闲置换换</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          {registering ? '创建账号' : '登录账号'}
        </h1>
      </header>

      <div className="relative -mt-12 px-4 pb-8">
        <section className="rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.08)] sm:p-6">
          {registeredUsername && (
            <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800">
              注册成功，请登录。
            </p>
          )}

          {loading ? (
            <p role="status" className="py-5 text-center text-sm text-neutral-600">正在检查登录状态…</p>
          ) : (
            <form onSubmit={onSubmit} aria-busy={submitting} className="space-y-4">
              <div>
                <label htmlFor="auth-username" className="mb-1.5 block text-sm font-semibold">用户名</label>
                <input
                  className={fieldClass}
                  id="auth-username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  aria-describedby={registering ? 'username-hint' : undefined}
                  readOnly={submitting}
                />
                {registering && <p id="username-hint" className="mt-1.5 text-xs text-neutral-600">2–24 个字母、数字、下划线或连字符，可用中文。</p>}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-sm font-semibold">密码</label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="text-xs font-medium text-neutral-500 underline underline-offset-2"
                    aria-pressed={showPassword}
                  >
                    {showPassword ? '隐藏密码' : '显示密码'}
                  </button>
                </div>
                <input
                  className={fieldClass}
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  minLength={registering ? 8 : undefined}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={registering ? 'password-hint' : undefined}
                  readOnly={submitting}
                />
                {registering && <p id="password-hint" className="mt-1.5 text-xs text-neutral-600">8–128 个字符。</p>}
              </div>

              {registering && (
                <div>
                  <label htmlFor="auth-confirmation" className="mb-1.5 block text-sm font-semibold">确认密码</label>
                  <input
                    className={fieldClass}
                    id="auth-confirmation"
                    name="confirmation"
                    type="password"
                    autoComplete="new-password"
                    maxLength={128}
                    required
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    readOnly={submitting}
                  />
                </div>
              )}

              {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
              <button type="submit" disabled={submitting} className="min-h-12 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-black hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60">
                {submitting ? '提交中…' : registering ? '注册' : '登录'}
              </button>
            </form>
          )}
          <p className="mt-5 text-center text-sm text-neutral-600">
            {registering ? '已有账号？' : '还没有账号？'}
            <Link className={switchLinkClass} to={registering ? '/login' : '/register'} state={{ returnTo: destination }}>
              {registering ? '去登录' : '去注册'}
            </Link>
          </p>
        </section>
      </div>
    </div>
  )
}
