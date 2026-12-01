import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { marketApi } from '../api/market'
import { ProductError, productErrorMessage } from '../api/products'
import { useAuth } from '../store/AuthContext'
import type { Item } from '../types'
import { formatPrice } from '../utils'

const primary = 'rounded-full bg-brand px-4 py-2.5 text-sm font-semibold disabled:opacity-50'
const secondary = 'rounded-full border border-neutral-200 px-4 py-2.5 text-sm font-semibold disabled:opacity-50'

export function ItemTradeActions({ item, refresh }: { item: Item; refresh: () => void }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [price, setPrice] = useState(() => formatPrice(item.price))
  const [editing, setEditing] = useState(false)

  async function perform(action: () => Promise<void>) {
    if (busy) return
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await action()
    } catch (error) {
      setError(productErrorMessage(error))
      if (error instanceof ProductError && error.status === 409) refresh()
    } finally {
      setBusy(false)
    }
  }

  function savePrice(event: FormEvent) {
    event.preventDefault()
    const nextPrice = price.trim()
    const cents = Math.round(Number(nextPrice) * 100)
    if (!/^\d+(?:\.\d{1,2})?$/.test(nextPrice) || !Number.isSafeInteger(cents) || cents <= 0) {
      setError('请填写大于 0、最多两位小数的价格')
      return
    }
    void perform(async () => {
      await marketApi.changePrice(item.id, cents)
      setEditing(false)
      setNotice('价格已更新')
      refresh()
    })
  }

  if (loading) return null
  const available = item.status === 'available'
  if (!user && !available) return null
  const ownItem = user?.id === item.sellerId

  return (
    <section aria-label="交易操作" className="sticky bottom-0 space-y-2 border-t border-neutral-100 bg-white px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {!user ? (
        <Link to="/login" state={{ returnTo: pathname }} className={primary + ' inline-block'}>登录后联系或购买</Link>
      ) : ownItem ? (
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/orders" className={secondary}>查看订单</Link>
          {available && !editing && (
            <button type="button" className={primary} onClick={() => {
              setPrice(formatPrice(item.price))
              setEditing(true)
              setError('')
            }}>修改价格</button>
          )}
          {available && editing && (
            <form onSubmit={savePrice} className="flex w-full flex-wrap items-center gap-2">
              <label htmlFor="new-price" className="text-sm font-medium">新价格（元）</label>
              <input id="new-price" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal"
                maxLength={18} required className="w-24 rounded-lg border border-neutral-200 p-2 text-sm" />
              <button disabled={busy} className={primary}>保存价格</button>
              <button type="button" disabled={busy} className={secondary} onClick={() => setEditing(false)}>取消</button>
            </form>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {available ? (
            <>
              <button disabled={busy} className={secondary} onClick={() => void perform(async () => {
                const chat = await marketApi.startChat(item.id)
                navigate('/chat/' + chat.id)
              })}>联系卖家</button>
              <button disabled={busy} className={primary} onClick={() => void perform(async () => {
                await marketApi.buy(item.id, Math.round(item.price * 100))
                navigate('/orders')
              })}>¥{formatPrice(item.price)} 下单</button>
            </>
          ) : <Link to="/orders" className={secondary}>查看我的订单</Link>}
        </div>
      )}
    </section>
  )
}
