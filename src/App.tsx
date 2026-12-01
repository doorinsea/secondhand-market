import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ToastProvider } from './components/Toast'
import { AuthPage } from './pages/Auth'
import { AccountProfile } from './pages/AccountProfile'
import { Chat } from './pages/Chat'
import { Home } from './pages/Home'
import { DemoItemDetail, ItemDetail } from './pages/ItemDetail'
import { Messages } from './pages/Messages'
import { MarketChat } from './pages/MarketChat'
import { MarketMessages } from './pages/MarketMessages'
import { Mine } from './pages/Mine'
import { Orders } from './pages/Orders'
import { Publish } from './pages/Publish'
import { UserProfile } from './pages/UserProfile'
import { AuthProvider } from './store/AuthContext'
import { ItemsProvider } from './store/ItemsContext'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <ItemsProvider>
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
        </ItemsProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
