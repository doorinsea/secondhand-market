import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CategoryTabs } from '../components/CategoryTabs'
import { ItemCard } from '../components/ItemCard'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { useItems } from '../store/ItemsContext'
import { categoryMeta, type Category } from '../types'

export function Home() {
  const { items, loading, error, refresh } = useItems()
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return items
      .filter((item) => category === 'all' || item.category === category)
      .filter(
        (item) =>
          !keyword ||
          item.title.toLowerCase().includes(keyword) ||
          item.description.toLowerCase().includes(keyword),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [items, category, query])

  const heading = category === 'all' ? '最新上架' : `${categoryMeta(category).label}好物`

  return (
    <div>
      <header className="sticky top-0 z-30 bg-gradient-to-b from-brand to-[#ffe95c] px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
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
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜一搜：iPad、教材、落地灯…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="shrink-0 text-xs text-neutral-400"
            >
              清空
            </button>
          )}
        </div>
      </header>

      <div className="pt-3">
        <CategoryTabs value={category} onChange={setCategory} />
      </div>

      <section className="px-4 pb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-800">{heading}</h2>
          <span className="text-[11px] text-neutral-400">{filtered.length} 件</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, index) => (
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
            title={error}
            description="检查一下网络，然后重试"
            action={
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white"
              >
                重新加载
              </button>
            }
          />
        ) : filtered.length === 0 ? (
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
          <div className="grid grid-cols-2 gap-3">
            {filtered.map((item, index) => (
              <div
                key={item.id}
                className="card-enter"
                style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
              >
                <ItemCard item={item} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
