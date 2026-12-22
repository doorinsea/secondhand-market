import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { OfflineBanner } from './OfflineBanner'
import { Spinner } from './ui/Spinner'

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner />
    </div>
  )
}

export function Layout() {
  const { pathname } = useLocation()
  const hideNav = pathname.startsWith('/item/') || pathname.startsWith('/demo/item/') || pathname.startsWith('/chat/') || pathname.startsWith('/demo/chat/')
    || pathname === '/login' || pathname === '/register'
  const auth = pathname === '/login' || pathname === '/register'

  return (
    <div
      className={`relative mx-auto flex min-h-dvh w-full flex-col bg-[#f4f4f5] shadow-[0_0_40px_rgba(0,0,0,0.08)] ${
        auth ? 'max-w-[480px]' : 'market-width'
      }`}
    >
      <OfflineBanner />
      {!hideNav && <BottomNav />}
      <main className={`flex-1 ${hideNav ? '' : 'pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-[calc(4rem+env(safe-area-inset-bottom))]'}`}>
        <Suspense fallback={<RouteFallback />}>
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
    </div>
  )
}
