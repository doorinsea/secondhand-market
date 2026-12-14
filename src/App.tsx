import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { ToastProvider } from './components/Toast'
import { Spinner } from './components/ui/Spinner'
import { ItemsProvider } from './store/ItemsContext'

const Home = lazy(() => import('./pages/Home').then((module) => ({ default: module.Home })))
const ItemDetail = lazy(() =>
  import('./pages/ItemDetail').then((module) => ({ default: module.ItemDetail })),
)
const Messages = lazy(() =>
  import('./pages/Messages').then((module) => ({ default: module.Messages })),
)
const Chat = lazy(() => import('./pages/Chat').then((module) => ({ default: module.Chat })))
const UserProfile = lazy(() =>
  import('./pages/UserProfile').then((module) => ({ default: module.UserProfile })),
)
const Publish = lazy(() =>
  import('./pages/Publish').then((module) => ({ default: module.Publish })),
)
const Mine = lazy(() => import('./pages/Mine').then((module) => ({ default: module.Mine })))

function AppFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f4f4f5]">
      <Spinner />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <ItemsProvider>
          <Suspense fallback={<AppFallback />}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/item/:id" element={<ItemDetail />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/chat/:id" element={<Chat />} />
                <Route path="/user/:id" element={<UserProfile />} />
                <Route path="/publish" element={<Publish />} />
                <Route path="/mine" element={<Mine />} />
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </Suspense>
        </ItemsProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
