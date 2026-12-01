import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { marketApi } from '../api/market'
import { productErrorMessage } from '../api/products'
import { useProductQuery } from '../store/useProductQuery'
import { timeAgo } from '../utils'

export function AccountProfile() {
  const { id = '' } = useParams()
  const load = useCallback((signal: AbortSignal) => marketApi.profile(id, signal), [id])
  const { data, loading, error, retry } = useProductQuery(load)
  return (
    <>
      <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-5 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Link to="/" className="text-xs font-semibold">← 首页</Link>
        <h1 className="mt-1 break-all text-lg font-extrabold">{data?.username ?? '用户主页'}</h1>
      </header>
      <div className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">收到的评价</h2>
        {loading && <p role="status" className="text-sm text-neutral-600">正在加载评价…</p>}
        {error ? (
          <div className="rounded-2xl bg-white p-4 text-sm">
            <p role="alert" className="text-red-700">{productErrorMessage(error)}</p>
            <button type="button" onClick={retry} className="mt-2 underline">重新加载</button>
          </div>
        ) : data && (
          data.reviews.length === 0 ? <p className="rounded-2xl bg-white p-4 text-sm text-neutral-600">暂无评价</p> :
            data.reviews.map((review) => (
              <article key={review.orderId} className="space-y-2 rounded-2xl bg-white p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <Link className="break-all font-semibold hover:underline" to={'/user/' + review.reviewerId}>{review.reviewerUsername}</Link>
                  <span className="shrink-0 font-semibold text-amber-700">{review.rating} / 5 分</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm">{review.content}</p>
                <p className="text-xs text-neutral-500">{review.itemTitle} · {timeAgo(review.createdAt)}</p>
              </article>
            ))
        )}
      </div>
    </>
  )
}
