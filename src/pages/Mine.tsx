import { useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../api/auth'
import { productApi, productErrorMessage } from '../api/products'
import { ItemCard } from '../components/ItemCard'
import { useAuth } from '../store/AuthContext'
import { useProductQuery } from '../store/useProductQuery'

export function Mine() {
  const { user, loading, sessionError } = useAuth()

  return (
    <div>
      <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-8 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <h1 className="text-lg font-extrabold">我的</h1>
      </header>
      {user ? <SignedInMine key={user.id} userId={user.id} username={user.username} /> : (
        <section className="relative mx-4 -mt-5 rounded-2xl bg-white p-5 shadow-sm">
          {loading ? (
            <p role="status" className="text-sm text-neutral-600">正在检查登录状态…</p>
          ) : (
            <>
              <h2 className="text-base font-semibold">登录账号</h2>
              {sessionError && <p role="alert" className="mt-2 text-sm text-red-800">{sessionError}</p>}
              <div className="mt-4 flex gap-3">
                <Link to="/login" className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-black">登录</Link>
                <Link to="/register" className="rounded-full border border-neutral-300 px-5 py-2 text-sm font-semibold">注册</Link>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

function SignedInMine({ userId, username }: { userId: string; username: string }) {
  const { logout } = useAuth()
  const { data: items = [], loading, error, retry } = useProductQuery(productApi.mine)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function handleLogout() {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await logout()
    } catch (error) {
      setLogoutError(authErrorMessage(error))
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="-mt-5 px-4 pb-6">
      <section className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-2xl" aria-hidden>
          🙂
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-all text-base font-semibold">{username}</p>
          <p className="mt-0.5 text-xs text-neutral-500">已登录</p>
        </div>
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="shrink-0 rounded-full border border-neutral-300 px-3 py-2 text-xs font-semibold disabled:opacity-60"
        >
          {loggingOut ? '退出中…' : '退出登录'}
        </button>
      </section>
      {logoutError && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{logoutError}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/orders" className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm">我的订单</Link>
        <Link to={'/user/' + userId} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm">收到的评价</Link>
      </div>

      <section className="mt-4" aria-labelledby="my-products">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="my-products" className="text-sm font-semibold">我的发布</h2>
          <Link to="/publish" className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold">发布闲置</Link>
        </div>
        {loading ? (
          <p role="status" className="rounded-2xl bg-white p-5 text-sm text-neutral-600">正在加载商品…</p>
        ) : error ? (
          <div className="rounded-2xl bg-white p-5 text-sm">
            <p role="alert">{productErrorMessage(error)}</p>
            <button type="button" onClick={retry} className="mt-2 rounded-full bg-brand px-3 py-1.5 font-semibold">重新加载</button>
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-neutral-600">你还没有发布商品</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {items.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </section>
    </div>
  )
}
