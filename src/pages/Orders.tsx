import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { marketApi, type Order } from '../api/market'
import { productErrorMessage } from '../api/products'
import { AccountGate } from '../components/AccountGate'
import { useProductQuery } from '../store/useProductQuery'
import { formatPrice, timeAgo } from '../utils'

const statusLabel = { pending: '待双方确认', completed: '已完成', cancelled: '已取消' }
const mainButton = 'rounded-full bg-brand px-4 py-2 text-sm font-semibold disabled:opacity-50'
const lightButton = 'rounded-full border border-neutral-200 px-4 py-2 text-sm font-semibold disabled:opacity-50'

export function Orders() {
  return (
    <>
      <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Link to="/mine" className="text-xs font-semibold">← 我的</Link>
        <h1 className="mt-1 text-lg font-extrabold">我的订单</h1>
      </header>
      <AccountGate>{(userId) => <OrderList key={userId} userId={userId} />}</AccountGate>
    </>
  )
}

function OrderList({ userId }: { userId: string }) {
  const { data: orders = [], loading, error, retry } = useProductQuery(marketApi.orders)
  const pending = orders.some((order) => order.status === 'pending')

  useEffect(() => {
    window.addEventListener('focus', retry)
    const timer = pending ? window.setInterval(retry, 3000) : undefined
    return () => {
      window.removeEventListener('focus', retry)
      window.clearInterval(timer)
    }
  }, [pending, retry])

  return (
    <div className="space-y-3 p-4">
      <div className="flex justify-end">
        <button onClick={retry} type="button" className="text-sm font-semibold underline">刷新订单</button>
      </div>
      {loading && <p role="status" className="text-sm text-neutral-600">正在加载订单…</p>}
      {error ? <p role="alert" className="rounded-2xl bg-white p-4 text-sm text-red-700">{productErrorMessage(error)}</p> : (
        !loading && !orders.length ? <p className="rounded-2xl bg-white p-5 text-sm text-neutral-600">你还没有订单</p> :
          orders.map((order) => <OrderCard key={order.id} order={order} userId={userId} refresh={retry} />)
      )}
    </div>
  )
}

function OrderCard({ order, userId, refresh }: { order: Order; userId: string; refresh: () => void }) {
  const buying = userId === order.buyerId
  const otherId = buying ? order.sellerId : order.buyerId
  const otherUsername = buying ? order.sellerUsername : order.buyerUsername
  const confirmed = buying ? order.buyerConfirmedAt : order.sellerConfirmedAt
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [rating, setRating] = useState(0)
  const [content, setContent] = useState('')

  async function submit(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (error) {
      setError(productErrorMessage(error))
    } finally {
      refresh()
      setBusy(false)
    }
  }

  function submitReview(event: FormEvent) {
    event.preventDefault()
    if (!rating) {
      setError('请选择星级')
      return
    }
    if (!content.trim()) {
      setError('请填写评价内容')
      return
    }
    void submit(async () => {
      await marketApi.review(order.id, rating, content.trim())
      setReviewing(false)
    })
  }

  return (
    <article className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs text-neutral-500">{buying ? '我买的' : '我卖的'} · {timeAgo(order.createdAt)}</p>
          <Link to={'/item/' + order.itemId} className="break-words font-semibold hover:underline">{order.itemTitle}</Link>
        </div>
        <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold">{statusLabel[order.status]}</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <Link to={'/user/' + otherId} className="break-all text-neutral-600 underline">{buying ? '卖家' : '买家'} {otherUsername}</Link>
        <span className="shrink-0 font-bold text-price">¥{formatPrice(order.priceCents / 100)}</span>
      </div>
      {order.status === 'pending' && (
        <>
          <p className="text-xs text-neutral-500">
            买家{order.buyerConfirmedAt ? '已确认' : '待确认'} · 卖家{order.sellerConfirmedAt ? '已确认' : '待确认'}
          </p>
          <div className="flex flex-wrap gap-2">
            {!confirmed && <button type="button" className={mainButton} disabled={busy}
              onClick={() => void submit(async () => { await marketApi.orderAction(order.id, 'confirm') })}>确认交易</button>}
            <button type="button" className={lightButton} disabled={busy}
              onClick={() => void submit(async () => { await marketApi.orderAction(order.id, 'cancel') })}>取消订单</button>
          </div>
        </>
      )}
      {order.status === 'completed' && (
        order.reviewed ? <p className="text-sm font-medium text-emerald-700">已评价</p> :
          reviewing ? (
            <form onSubmit={submitReview} className="space-y-2 rounded-xl bg-neutral-50 p-3">
              <fieldset disabled={busy}>
                <legend className="mb-1 text-sm font-medium">星级评分</legend>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <label key={score} className="cursor-pointer" title={score + ' 星'}>
                      <input type="radio" name={'rating-' + order.id} value={score} checked={rating === score}
                        onChange={() => setRating(score)} required className="peer sr-only" />
                      <span className="sr-only">{score} 星</span>
                      <span aria-hidden="true" className={'flex size-10 items-center justify-center rounded-lg text-2xl transition hover:bg-amber-100 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-700 ' +
                        (score <= rating ? 'text-amber-700' : 'text-neutral-500')}>
                        {score <= rating ? '★' : '☆'}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <textarea aria-label="评价内容" required maxLength={500} rows={3} value={content}
                onChange={(event) => setContent(event.target.value)} placeholder="写下你的交易体验"
                className="w-full rounded-lg border border-neutral-200 bg-white p-2 text-sm" />
              <div className="flex gap-2">
                <button className={mainButton} disabled={busy || !rating}>提交评价</button>
                <button type="button" className={lightButton} disabled={busy} onClick={() => setReviewing(false)}>取消</button>
              </div>
            </form>
          ) : <button type="button" className={mainButton} onClick={() => setReviewing(true)}>评价对方</button>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </article>
  )
}
