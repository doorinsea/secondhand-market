import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { aiApi } from '../api/ai'
import { productApi, productErrorMessage } from '../api/products'
import { CategoryTabs } from '../components/CategoryTabs'
import { ItemCard } from '../components/ItemCard'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { categoryMeta, type Category, type Item } from '../types'

const PAGE_SIZE = 8

interface AiFilter {
  category: Category | null
  keyword: string
  minPrice: number
  maxPrice: number
}

export function Home() {
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [query, setQuery] = useState('')
  const [aiFilter, setAiFilter] = useState<AiFilter | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const keyword = query.trim()

  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [hasMore, setHasMore] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  const more = useRef<AbortController | null>(null)
  const minPrice = aiFilter?.minPrice || undefined
  const maxPrice = aiFilter?.maxPrice || undefined

  useEffect(() => {
    const controller = new AbortController()
    more.current?.abort()
    setLoadingMore(false)
    setLoading(true)
    setError(null)
    productApi
      .list(
        { category, q: keyword, minPrice, maxPrice, limit: PAGE_SIZE, offset: 0 },
        controller.signal,
      )
      .then((data) => {
        if (controller.signal.aborted) return
        setItems(data)
        setHasMore(data.length === PAGE_SIZE)
      })
      .catch((cause) => {
        if (controller.signal.aborted) return
        if (cause instanceof DOMException && cause.name === 'AbortError') return
        setError(cause)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => {
      controller.abort()
      more.current?.abort()
    }
  }, [category, keyword, minPrice, maxPrice, reloadTick])

  const retry = useCallback(() => setReloadTick((tick) => tick + 1), [])

  async function loadMore() {
    if (loadingMore || !hasMore || loading) return
    const controller = new AbortController()
    more.current = controller
    setLoadingMore(true)
    try {
      const data = await productApi.list(
        { category, q: keyword, minPrice, maxPrice, limit: PAGE_SIZE, offset: items.length },
        controller.signal,
      )
      if (controller.signal.aborted) return
      setItems((prev) => {
        const seen = new Set(prev.map((entry) => entry.id))
        return [...prev, ...data.filter((entry) => !seen.has(entry.id))]
      })
      setHasMore(data.length === PAGE_SIZE)
    } catch {
      // 保留已有列表，用户可再次点击
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false)
    }
  }

  useEffect(() => {
    const feed = new EventSource('/api/listing-events')
    feed.onmessage = retry
    return () => feed.close()
  }, [retry])

  const heading = category === 'all' ? '最新上架' : `${categoryMeta(category).label}好物`

  const aiFilterLabel = aiFilter
    ? [
        aiFilter.category ? categoryMeta(aiFilter.category).label : null,
        aiFilter.keyword || null,
        aiFilter.minPrice > 0 && aiFilter.maxPrice > 0
          ? `¥${aiFilter.minPrice}–${aiFilter.maxPrice}`
          : aiFilter.maxPrice > 0
            ? `≤¥${aiFilter.maxPrice}`
            : aiFilter.minPrice > 0
              ? `≥¥${aiFilter.minPrice}`
              : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  async function handleAiSearch() {
    if (!keyword || aiLoading) return
    setAiLoading(true)
    try {
      const result = await aiApi.search(keyword)
      setAiFilter({
        category: result.category,
        keyword: result.keyword,
        minPrice: result.minPrice,
        maxPrice: result.maxPrice,
      })
      setCategory(result.category ?? 'all')
      setQuery(result.keyword || keyword)
    } catch {
      // 失败时保持普通关键词搜索
    } finally {
      setAiLoading(false)
    }
  }

  function clearAiFilter() {
    setAiFilter(null)
    setCategory('all')
    setQuery('')
  }

  return (
    <div>
      <header className="sticky top-0 lg:top-16 z-30 bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">闲置换换</h1>
            <p className="text-[11px] text-black/50">让闲置流动起来</p>
          </div>
          <Link
            to="/publish"
            className="pressable rounded-full bg-black px-3 py-1.5 text-xs font-medium text-white"
          >
            ＋ 发布闲置
          </Link>
        </div>

        <div className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2.5 shadow-sm">
          <span className="text-sm text-neutral-400" aria-hidden>
            🔍
          </span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setAiFilter(null)
            }}
            placeholder="搜一搜：iPad、教材、落地灯…"
            maxLength={100}
            className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setAiFilter(null)
              }}
              className="shrink-0 text-xs text-neutral-400"
            >
              清空
            </button>
          )}
        </div>

        {keyword && (
          <button
            type="button"
            onClick={() => void handleAiSearch()}
            disabled={aiLoading}
            className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/85 px-3 py-1 text-[11px] font-medium text-neutral-700 disabled:opacity-60"
          >
            {aiLoading ? '理解中…' : '✨ 用 AI 理解这句话'}
          </button>
        )}
      </header>

      <div className="pt-3">
        <CategoryTabs
          value={category}
          onChange={(value) => {
            setCategory(value)
            setAiFilter(null)
          }}
        />
      </div>

      {aiFilter && (
        <div className="flex items-center gap-2 px-4 pb-2">
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] text-neutral-600 shadow-sm">
            AI 理解：{aiFilterLabel}
          </span>
          <button
            type="button"
            onClick={clearAiFilter}
            className="text-[11px] text-neutral-400 underline"
          >
            清除
          </button>
        </div>
      )}

      <section className="px-4 pb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-800">{heading}</h2>
          {!loading && !error && (
            <span className="text-[11px] text-neutral-400">已显示 {items.length} 件</span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl bg-white">
                <Skeleton className="aspect-square w-full rounded-none" />
                <div className="space-y-2 p-2.5">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-5 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon="📡"
            title={productErrorMessage(error)}
            description="检查一下网络，然后重试"
            action={
              <button
                type="button"
                onClick={retry}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white"
              >
                重新加载
              </button>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={query ? '🔍' : '🫙'}
            title={query ? '没有找到相关闲置' : '这个分类还没有闲置'}
            description={query ? '换个关键词试试，或者发布一条求购' : '来发布第一件，占个沙发'}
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
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="card-enter"
                  style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                >
                  <ItemCard item={item} />
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-center">
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="pressable rounded-full bg-white px-5 py-2 text-xs font-semibold shadow-sm ring-1 ring-black/5 disabled:opacity-60"
                >
                  {loadingMore ? '加载中…' : '加载更多'}
                </button>
              ) : (
                <p className="text-[11px] text-neutral-400">已经到底了</p>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
