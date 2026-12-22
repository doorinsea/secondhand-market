import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../api/auth'
import { productApi, productErrorMessage } from '../api/products'
import { ItemCard } from '../components/ItemCard'
import { useToast } from '../components/Toast'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { useAuth } from '../store/AuthContext'
import { useProductQuery } from '../store/useProductQuery'
import {
  CATEGORIES,
  CONDITIONS,
  type Category,
  type Condition,
  type Item,
} from '../types'

export function Mine() {
  const { user, loading, sessionError } = useAuth()

  return (
    <div>
      <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-8 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <h1 className="text-lg font-extrabold">我的</h1>
      </header>

      {user ? (
        <SignedInMine key={user.id} userId={user.id} username={user.username} />
      ) : (
        <section className="relative mx-4 -mt-5 sm:mx-auto sm:max-w-lg rounded-2xl bg-white p-5 shadow-sm">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
          ) : (
            <>
              <h2 className="text-base font-semibold">登录账号</h2>
              {sessionError && (
                <p role="alert" className="mt-2 text-sm text-red-800">
                  {sessionError}
                </p>
              )}
              <div className="mt-4 flex gap-3">
                <Link
                  to="/login"
                  className="pressable rounded-full bg-brand px-5 py-2 text-sm font-bold text-black"
                >
                  登录
                </Link>
                <Link
                  to="/register"
                  className="pressable rounded-full border border-neutral-300 px-5 py-2 text-sm font-semibold"
                >
                  注册
                </Link>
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
  const { show } = useToast()
  const { data: items = [], loading, error, retry } = useProductQuery(productApi.mine)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)

  async function handleLogout() {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await logout()
    } catch (cause) {
      setLogoutError(authErrorMessage(cause))
    } finally {
      setLoggingOut(false)
    }
  }

  async function toggleStatus(item: Item) {
    if (busyId) return
    setBusyId(item.id)
    try {
      await productApi.update(item.id, {
        status: item.status === 'sold' ? 'available' : 'sold',
      })
      show(item.status === 'sold' ? '已重新上架' : '已标记为售出')
      retry()
    } catch (cause) {
      show(productErrorMessage(cause))
    } finally {
      setBusyId(null)
    }
  }

  async function removeItem(item: Item) {
    if (busyId) return
    if (!window.confirm(`确定删除「${item.title}」吗？`)) return
    setBusyId(item.id)
    try {
      await productApi.remove(item.id)
      show('已删除')
      retry()
    } catch (cause) {
      show(productErrorMessage(cause))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mine-layout -mt-5 px-4 pb-6">
      <section className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-2xl"
          aria-hidden
        >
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
      {logoutError && (
        <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {logoutError}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/orders"
          className="pressable rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm"
        >
          我的订单
        </Link>
        <Link
          to={'/user/' + userId}
          className="pressable rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm"
        >
          收到的评价
        </Link>
      </div>

      <section className="mt-4" aria-labelledby="my-products">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="my-products" className="text-sm font-semibold">
            我的发布
          </h2>
          <Link
            to="/publish"
            className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold"
          >
            发布闲置
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl bg-white">
                <Skeleton className="aspect-square w-full rounded-none" />
                <div className="space-y-2 p-2.5">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-5 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon="📡"
            title={productErrorMessage(error)}
            action={
              <button
                type="button"
                onClick={retry}
                className="rounded-full bg-brand px-4 py-2 text-xs font-semibold"
              >
                重新加载
              </button>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="📦"
            title="你还没有发布商品"
            description="拍张照片、写个标题，就能上架"
            action={
              <Link
                to="/publish"
                className="inline-block rounded-full bg-brand px-5 py-2 text-sm font-semibold text-black"
              >
                去发布
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {items.map((item, index) => {
              const busy = busyId === item.id
              const locked = item.status === 'reserved' || item.completedSale
              return (
                <div
                  key={item.id}
                  className="card-enter space-y-1.5"
                  style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                >
                  <ItemCard item={item} />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() => setEditing(item)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-600 ring-1 ring-black/5 disabled:opacity-50"
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() => void toggleStatus(item)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-600 ring-1 ring-black/5 disabled:opacity-50"
                    >
                      {item.status === 'sold' ? '重新上架' : '标记售出'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || locked}
                      onClick={() => void removeItem(item)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 ring-1 ring-black/5 disabled:opacity-50"
                    >
                      删除
                    </button>
                  </div>
                  {locked && (
                    <p className="text-[10px] text-amber-600">
                      {item.completedSale ? '已成交，不能修改或重新上架' : '交易中，暂不能修改'}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {editing && (
        <EditItemModal
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            show('已保存修改')
            retry()
          }}
        />
      )}
    </div>
  )
}

function EditItemModal({
  item,
  onClose,
  onSaved,
}: {
  item: Item
  onClose: () => void
  onSaved: () => void
}) {
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description)
  const [price, setPrice] = useState(String(item.price))
  const [category, setCategory] = useState<Category>(item.category)
  const [condition, setCondition] = useState<Condition>(item.condition)
  const [contact, setContact] = useState(item.contact ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    if (!title.trim()) {
      setError('请填写标题')
      return
    }
    const priceText = price.trim()
    const priceValue = Number(priceText)
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(priceText) ||
      priceValue <= 0 ||
      !Number.isSafeInteger(Math.round(priceValue * 100))
    ) {
      setError('请填写大于 0、最多两位小数的价格')
      return
    }
    setSaving(true)
    setError('')
    try {
      await productApi.update(item.id, {
        title: title.trim(),
        description: description.trim(),
        price: priceValue,
        category,
        condition,
        contact,
      })
      onSaved()
    } catch (cause) {
      setError(productErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4"
      >
        <h2 className="text-base font-semibold">编辑商品</h2>

        <label className="block text-sm">
          <span className="text-xs font-medium text-neutral-500">标题</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={40}
            className="mt-1 w-full rounded-xl bg-neutral-50 px-3 py-2 text-sm outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="text-xs font-medium text-neutral-500">描述</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={500}
            className="mt-1 w-full resize-none rounded-xl bg-neutral-50 px-3 py-2 text-sm outline-none"
          />
        </label>

        <label className="block text-sm">
          <span className="text-xs font-medium text-neutral-500">价格（元）</span>
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            className="mt-1 w-full rounded-xl bg-neutral-50 px-3 py-2 text-sm outline-none"
          />
        </label>

        <div>
          <span className="text-xs font-medium text-neutral-500">分类</span>
          <div className="mt-1 grid grid-cols-4 gap-1.5">
            {CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCategory(entry.id)}
                className={`rounded-lg border py-1.5 text-xs ${
                  category === entry.id
                    ? 'border-black bg-black text-white'
                    : 'border-black/10 text-neutral-600'
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-xs font-medium text-neutral-500">成色</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {CONDITIONS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCondition(entry.id)}
                className={`rounded-full border px-2.5 py-1 text-xs ${
                  condition === entry.id
                    ? 'border-black bg-black text-white'
                    : 'border-black/10 text-neutral-600'
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm">
          <span className="text-xs font-medium text-neutral-500">联系方式（可选）</span>
          <input
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            maxLength={40}
            placeholder="微信 / 手机号"
            className="mt-1 w-full rounded-xl bg-neutral-50 px-3 py-2 text-sm outline-none"
          />
        </label>

        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-full border border-black/10 py-2 text-sm text-neutral-600"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-full bg-brand py-2 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </div>
  )
}
