import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { chatApi, sellerApi } from '../api'
import { useToast } from '../components/Toast'
import { Skeleton } from '../components/ui/Skeleton'
import { useItems } from '../store/ItemsContext'
import { categoryMeta, CONDITION_LABEL, creditOf, type SellerProfile } from '../types'
import { formatPrice, timeAgo } from '../utils'

export function ItemDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { show } = useToast()
  const { items, loading, like } = useItems()
  const [active, setActive] = useState(0)
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [contacting, setContacting] = useState(false)

  const item = items.find((entry) => entry.id === id)

  useEffect(() => {
    if (!item?.sellerId) return
    let alive = true
    sellerApi
      .get(item.sellerId)
      .then((profile) => {
        if (alive) setSeller(profile ?? null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [item?.sellerId])

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col bg-white">
        <Skeleton className="aspect-square w-full rounded-none" />
        <div className="space-y-3 p-4">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-5 w-3/4" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-white px-6 text-center">
        <p className="text-4xl">🔍</p>
        <p className="text-sm text-neutral-600">这件闲置可能已经被卖掉了</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-full bg-brand px-5 py-2 text-sm font-semibold"
        >
          回首页逛逛
        </button>
      </div>
    )
  }

  const meta = categoryMeta(item.category)
  const images = item.images
  const sold = item.status === 'sold'
  const mine = item.sellerId === 'me'

  async function handleContact() {
    if (!item) return
    if (mine) {
      show('这是你自己发布的商品')
      return
    }
    if (contacting) return
    setContacting(true)
    try {
      const conversation = await chatApi.ensure(item.id)
      navigate(`/chat/${conversation.id}`)
    } catch {
      show('暂时无法发起对话')
      setContacting(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <div className={`relative aspect-square w-full bg-gradient-to-br ${meta.gradient}`}>
        {images.length > 0 ? (
          <div
            className="flex h-full w-full snap-x snap-mandatory overflow-x-auto"
            onScroll={(event) => {
              const track = event.currentTarget
              setActive(Math.round(track.scrollLeft / track.clientWidth))
            }}
          >
            {images.map((source, index) => (
              <img
                key={index}
                src={source}
                alt={`${item.title} 图片 ${index + 1}`}
                className="h-full w-full shrink-0 snap-center object-cover"
              />
            ))}
          </div>
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center text-[7rem] ${
              sold ? 'opacity-60 grayscale' : ''
            }`}
          >
            {item.cover}
          </div>
        )}

        {sold && (
          <>
            <div className="absolute inset-0 bg-black/25" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="-rotate-12 rounded-full border-4 border-red-500 bg-white/85 px-7 py-2 text-2xl font-black tracking-widest text-red-500 shadow-xl">
                已售出
              </span>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="absolute left-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur"
        >
          ←
        </button>

        {images.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all ${
                  index === active ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 space-y-5 px-4 py-4">
        <div>
          <div className="flex items-end gap-2">
            <span
              className={`text-2xl font-extrabold ${
                sold ? 'text-neutral-400 line-through' : 'text-price'
              }`}
            >
              <span className="text-sm">¥</span>
              {formatPrice(item.price)}
            </span>
            <span className="pb-1 text-xs text-neutral-400">
              {CONDITION_LABEL[item.condition]} · {item.likes} 人想要
            </span>
          </div>
          <h1 className="mt-2 text-lg font-semibold leading-7">{item.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span
            className={`rounded-full bg-gradient-to-r px-2.5 py-1 text-neutral-700 ${meta.gradient}`}
          >
            {meta.emoji} {meta.label}
          </span>
          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-neutral-600">
            {CONDITION_LABEL[item.condition]}
          </span>
          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-neutral-600">
            {timeAgo(item.createdAt)}发布
          </span>
          {sold && (
            <span className="rounded-full bg-red-50 px-2.5 py-1 font-medium text-red-500">
              已售出
            </span>
          )}
        </div>

        <section>
          <h2 className="mb-1.5 text-sm font-semibold">商品描述</h2>
          <p className="whitespace-pre-wrap text-sm leading-6 text-neutral-600">
            {item.description || '卖家很懒，什么都没写。'}
          </p>
        </section>

        <Link
          to={`/user/${item.sellerId}`}
          className="flex items-center gap-3 rounded-2xl bg-neutral-50 p-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg shadow-sm">
            {item.sellerAvatar}
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">{item.seller}</p>
            <p className="text-[11px] text-neutral-400">
              {seller
                ? `${creditOf(seller.stats).level} · 已售 ${seller.stats.soldCount} 单`
                : '个人卖家'}
            </p>
          </div>
          <span className="rounded-full border border-black/10 px-3 py-1.5 text-xs text-neutral-600">
            查看主页
          </span>
        </Link>

        {item.contact && (
          <p className="text-[11px] leading-5 text-neutral-400">
            卖家留下的联系方式：{item.contact}
            <span className="text-neutral-400">（建议优先使用站内私信）</span>
          </p>
        )}

        <p className="pb-2 text-[11px] leading-5 text-neutral-400">
          提示：同城优先当面交易，验货后再确认。不要脱离平台转账。
        </p>
      </div>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-black/5 bg-white/95 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur">
        <div className="flex-1">
          <p className="text-[11px] text-neutral-400">到手价</p>
          <p
            className={`text-xl font-extrabold ${
              sold ? 'text-neutral-400 line-through' : 'text-price'
            }`}
          >
            <span className="text-xs">¥</span>
            {formatPrice(item.price)}
          </p>
        </div>

        {!mine && (
          <button
            type="button"
            onClick={() => void handleContact()}
            disabled={contacting}
            className="rounded-full border border-black/10 px-4 py-2.5 text-sm font-medium disabled:opacity-60"
          >
            {contacting ? '打开中…' : '联系卖家'}
          </button>
        )}

        {sold ? (
          <button
            type="button"
            disabled
            className="rounded-full bg-neutral-200 px-6 py-2.5 text-sm font-semibold text-neutral-500"
          >
            已售出
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              void like(item.id)
              show('已加入想要，卖家会收到通知')
            }}
            className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold shadow-sm"
          >
            我想要
          </button>
        )}
      </div>
    </div>
  )
}
