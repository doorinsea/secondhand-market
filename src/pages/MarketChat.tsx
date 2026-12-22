import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { marketApi, subscribeToChat } from '../api/market'
import { aiApi } from '../api/ai'
import { productErrorMessage } from '../api/products'
import { MarketMessages } from './MarketMessages'
import { AccountGate } from '../components/AccountGate'
import { useProductQuery } from '../store/useProductQuery'
import { QUICK_REPLIES } from '../types'
import { formatClock, formatPrice } from '../utils'

export function MarketChat() {
  const { id = '' } = useParams()
  return <AccountGate>{(userId) => <ChatRoom key={userId + id} id={id} userId={userId} />}</AccountGate>
}

function ChatRoom({ id, userId }: { id: string; userId: string }) {
  const load = useCallback((signal: AbortSignal) => marketApi.chat(id, signal), [id])
  const { data: chat, loading, error, retry } = useProductQuery(load)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiLines, setAiLines] = useState<string[]>([])
  const end = useRef<HTMLDivElement>(null)
  const lastId = chat?.messages.at(-1)?.id
  const unread = chat?.unread ?? 0
  const other = chat && (chat.buyerId === userId ? chat.sellerUsername : chat.buyerUsername)

  useEffect(() => subscribeToChat(retry), [retry])
  useEffect(() => {
    if (lastId) end.current?.scrollIntoView({ block: 'end' })
  }, [lastId])
  useEffect(() => {
    if (!lastId || unread === 0) return
    function markVisible() {
      if (document.visibilityState === 'visible' && lastId) {
        void marketApi.markRead(id, lastId).catch(() => {})
      }
    }
    markVisible()
    document.addEventListener('visibilitychange', markVisible)
    return () => document.removeEventListener('visibilitychange', markVisible)
  }, [id, lastId, unread])

  async function generateBargain() {
    if (!chat || aiLoading) return
    setAiLoading(true)
    try {
      const role = chat.buyerId === userId ? 'buyer' : 'seller'
      const result = await aiApi.bargain({
        title: chat.itemTitle,
        price: chat.priceCents / 100,
        role,
      })
      setAiLines(result.lines)
    } catch {
      // 失败时保留原有快捷话术
    } finally {
      setAiLoading(false)
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    if (sending || !draft.trim()) return
    setSending(true)
    setSendError('')
    try {
      await marketApi.send(id, draft.trim())
      setDraft('')
      retry()
    } catch (error) {
      setSendError(productErrorMessage(error))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="lg:grid lg:grid-cols-[32%_minmax(0,1fr)] lg:h-dvh">
      <aside className="hidden lg:block overflow-y-auto"><MarketMessages sidebar /></aside>
      <div className="flex min-h-dvh flex-col lg:min-h-0 lg:h-dvh">
        <header className="sticky top-0 z-10 bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/messages" className="text-xs font-semibold">← 消息</Link>
          <h1 className="mt-1 break-all text-base font-extrabold">{other ?? '会话'}</h1>
        </header>
        {loading && <p role="status" className="p-4 text-sm text-neutral-600">正在加载会话…</p>}
        {error ? (
          <div className="m-4 rounded-2xl bg-white p-4 text-sm">
            <p role="alert" className="text-red-700">{productErrorMessage(error)}</p>
            <button type="button" onClick={retry} className="mt-2 underline">重新加载</button>
          </div>
        ) : chat && (
          <>
            <Link to={'/item/' + chat.itemId} className="mx-3 mt-3 flex justify-between gap-3 rounded-2xl bg-white p-3 text-sm">
              <span className="break-words font-semibold">{chat.itemTitle}</span>
              <span className="shrink-0 font-bold text-price">¥{formatPrice(chat.priceCents / 100)}</span>
            </Link>
            <section aria-label="聊天记录" className="flex-1 space-y-2 px-3 py-4 lg:overflow-y-auto">
              {!chat.messages.length && <p className="text-center text-sm text-neutral-500">还没有消息</p>}
              {chat.messages.map((message) => (
                <div key={message.id} className={'flex flex-col ' + (message.senderId === userId ? 'items-end' : 'items-start')}>
                  <span className="mb-1 text-[10px] text-neutral-500">{formatClock(message.createdAt)}</span>
                  <p className={'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ' +
                    (message.senderId === userId ? 'bg-brand' : 'bg-white')}>{message.text}</p>
                </div>
              ))}
              <div ref={end} />
            </section>
            <form onSubmit={send} className="sticky bottom-0 space-y-2 border-t border-neutral-100 bg-white px-3 py-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
              {sendError && <p role="alert" className="text-sm text-red-700">{sendError}</p>}
              <div className="flex gap-1 overflow-x-auto">
                {QUICK_REPLIES.map((text) => (
                  <button key={text} type="button" onClick={() => setDraft(text)} disabled={sending}
                    className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs">{text}</button>
                ))}
                <button type="button" onClick={() => void generateBargain()} disabled={aiLoading || sending}
                  className="shrink-0 rounded-full bg-gradient-to-r from-violet-500 to-sky-500 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50">
                  {aiLoading ? '生成中…' : '✨ AI 话术'}
                </button>
                {aiLines.map((line) => (
                  <button key={line} type="button" onClick={() => setDraft(line)} disabled={sending}
                    className="shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-xs text-sky-700">{line}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <input aria-label="发消息" placeholder="输入消息" maxLength={1000} value={draft} readOnly={sending}
                  onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 rounded-xl bg-neutral-100 px-3 py-2 text-sm" />
                <button disabled={sending || !draft.trim()} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold disabled:opacity-50">发送</button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
