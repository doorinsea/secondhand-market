import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Layout } from './components/Layout'
import { ToastProvider } from './components/Toast'
import { Spinner } from './components/ui/Spinner'
import { AuthProvider } from './store/AuthContext'
import { ItemsProvider } from './store/ItemsContext'

const Home = lazy(() => import('./pages/Home').then((module) => ({ default: module.Home })))
const ItemDetail = lazy(() =>
  import('./pages/ItemDetail').then((module) => ({ default: module.ItemDetail })),
)
const DemoItemDetail = lazy(() =>
  import('./pages/ItemDetail').then((module) => ({ default: module.DemoItemDetail })),
)
const Messages = lazy(() =>
  import('./pages/Messages').then((module) => ({ default: module.Messages })),
)
const Chat = lazy(() => import('./pages/Chat').then((module) => ({ default: module.Chat })))
const UserProfile = lazy(() =>
  import('./pages/UserProfile').then((module) => ({ default: module.UserProfile })),
)
const MarketMessages = lazy(() =>
  import('./pages/MarketMessages').then((module) => ({ default: module.MarketMessages })),
)
const MarketChat = lazy(() =>
  import('./pages/MarketChat').then((module) => ({ default: module.MarketChat })),
)
const AccountProfile = lazy(() =>
  import('./pages/AccountProfile').then((module) => ({ default: module.AccountProfile })),
)
const Orders = lazy(() => import('./pages/Orders').then((module) => ({ default: module.Orders })))
const Publish = lazy(() =>
  import('./pages/Publish').then((module) => ({ default: module.Publish })),
)
const Mine = lazy(() => import('./pages/Mine').then((module) => ({ default: module.Mine })))
const AuthPage = lazy(() =>
  import('./pages/Auth').then((module) => ({ default: module.AuthPage })),
)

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
        <AuthProvider>
          <ItemsProvider>
            <Suspense fallback={<AppFallback />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/item/:id" element={<ItemDetail />} />
                  <Route path="/demo/item/:id" element={<DemoItemDetail />} />
                  <Route path="/messages" element={<MarketMessages />} />
                  <Route path="/chat/:id" element={<MarketChat />} />
                  <Route path="/user/:id" element={<AccountProfile />} />
                  <Route path="/orders" element={<Orders />} />
                  <Route path="/demo/messages" element={<Messages />} />
                  <Route path="/demo/chat/:id" element={<Chat />} />
                  <Route path="/demo/user/:id" element={<UserProfile />} />
                  <Route path="/publish" element={<Publish />} />
                  <Route path="/mine" element={<Mine />} />
                  <Route path="/login" element={<AuthPage key="login" mode="login" />} />
                  <Route path="/register" element={<AuthPage key="register" mode="register" />} />
                  <Route path="*" element={<Home />} />
                </Route>
              </Routes>
            </Suspense>
          </ItemsProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
