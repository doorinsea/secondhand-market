import { Mark } from '../components/Mark'
import { useCallback, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { marketApi, subscribeToChat } from '../api/market'
import { useAuth } from '../store/AuthContext'
import { useProductQuery } from '../store/useProductQuery'

export function BottomNav({ wide = false }: { wide?: boolean }) {
  const { user } = useAuth()
  const userId = user?.id
  const load = useCallback((signal: AbortSignal) => userId ? marketApi.unread(signal) : Promise.resolve({ count: 0 }), [userId])
  const { data, retry } = useProductQuery(load)
  const unread = data?.count ?? 0

  useEffect(() => {
    if (userId) return subscribeToChat(retry)
  }, [userId, retry])

  return (
    <nav
      aria-label="主导航" className={wide ? 'market-nav wide-nav' : 'market-nav'}
    >
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `flex flex-1 flex-col items-center gap-0.5 py-1 ${
            isActive ? 'text-black' : 'text-neutral-400'
          }`
        }
      >
        <span className="text-xl" aria-hidden>
          <Mark name="home" />
        </span>
        <span className="text-[11px]">首页</span>
      </NavLink>

      <NavLink
        to="/messages"
        className={({ isActive }) =>
          `flex flex-1 flex-col items-center gap-0.5 py-1 ${
            isActive ? 'text-black' : 'text-neutral-400'
          }`
        }
      >
        <span className="relative text-xl" aria-hidden>
          <Mark name="messages" />
          {unread > 0 && (
            <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-semibold leading-none text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
        <span className="text-[11px]">消息</span>
      </NavLink>

      <NavLink to="/publish" className="flex flex-1 flex-col items-center gap-0.5">
        <Mark name="publish" />
        <span className="text-[11px] text-neutral-500">发布</span>
      </NavLink>

      <NavLink
        to="/mine"
        className={({ isActive }) =>
          `flex flex-1 flex-col items-center gap-0.5 py-1 ${
            isActive ? 'text-black' : 'text-neutral-400'
          }`
        }
      >
        <span className="text-xl" aria-hidden>
          <Mark name="mine" />
        </span>
        <span className="text-[11px]">我的</span>
      </NavLink>
    </nav>
  )
}
