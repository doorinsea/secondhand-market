import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'

export function AccountGate({ children }: { children: (userId: string) => ReactNode }) {
  const { user, loading, sessionError } = useAuth()
  const { pathname } = useLocation()
  if (user) return children(user.id)
  return (
    <section className="m-4 rounded-2xl bg-white p-5 text-sm">
      {loading ? <p role="status">正在检查登录状态…</p> : (
        <>
          {sessionError && <p role="alert" className="mb-3 text-red-700">{sessionError}</p>}
          <Link to="/login" state={{ returnTo: pathname }} className="rounded-full bg-brand px-4 py-2 font-semibold">
            登录后查看
          </Link>
        </>
      )}
    </section>
  )
}
