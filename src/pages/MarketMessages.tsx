import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { marketApi, subscribeToChat } from '../api/market'
import { productErrorMessage } from '../api/products'
import { AccountGate } from '../components/AccountGate'
import { useProductQuery } from '../store/useProductQuery'
import { formatListTime } from '../utils'

export function MarketMessages({ sidebar = false }: { sidebar?: boolean }) {
  return (
    <div className={sidebar ? "hidden lg:block" : "lg:grid lg:grid-cols-[32%_1fr] lg:min-h-[calc(100dvh-4rem)]"}>
      <div className="min-w-0 lg:border-r lg:border-neutral-200">
        <header className="bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
          <h1 className="text-lg font-extrabold">消息</h1>
        </header>
        <AccountGate>{(userId) => <ConversationList key={userId} userId={userId} />}</AccountGate>
      </div>
      {!sidebar && <p className="hidden lg:grid place-items-center bg-white text-neutral-500">选择左侧会话，查看聊天记录</p>}
    </div>
  )
}

function ConversationList({ userId }: { userId: string }) {
  const { id } = useParams()
  const { data: chats = [], loading, error, retry } = useProductQuery(marketApi.chats)
  useEffect(() => subscribeToChat(retry), [retry])

  return (
    <div className="space-y-3 p-4">
      {loading && <p role="status" className="text-sm text-neutral-600">正在加载会话…</p>}
      {error ? (
        <div className="rounded-2xl bg-white p-4 text-sm">
          <p role="alert" className="text-red-700">{productErrorMessage(error)}</p>
          <button type="button" onClick={retry} className="mt-2 underline">重新加载</button>
        </div>
      ) : !loading && (
        chats.length ? chats.map((chat) => (
          <Link aria-current={id === chat.id ? "page" : undefined} key={chat.id} to={'/chat/' + chat.id}
            className="block aria-[current=page]:ring-2 aria-[current=page]:ring-brand rounded-2xl bg-white p-4 shadow-sm focus-visible:outline-2">
            <div className="flex justify-between gap-3 text-sm">
              <span className="break-all font-semibold">{chat.buyerId === userId ? chat.sellerUsername : chat.buyerUsername}</span>
              <span className="shrink-0 text-xs text-neutral-500">{formatListTime(chat.updatedAt)}</span>
            </div>
            <p className="mt-1 truncate text-xs text-neutral-500">{chat.itemTitle}</p>
            <div className="mt-1 flex justify-between gap-2">
              <span className="truncate text-sm text-neutral-700">{chat.lastText ?? '暂无消息'}</span>
              {chat.unread > 0 && <span className="shrink-0 rounded-full bg-red-500 px-1.5 text-xs font-semibold text-white">{chat.unread > 99 ? '99+' : chat.unread}</span>}
            </div>
          </Link>
        )) : (
          <div className="rounded-2xl bg-white p-5 text-sm">
            <p className="font-medium">还没有对话</p>
            <p className="mt-1 text-neutral-600">可在在售商品详情里联系卖家。</p>
          </div>
        )
      )}
    </div>
  )
}
