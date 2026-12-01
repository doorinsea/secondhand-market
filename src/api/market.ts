import type { Category, Item } from '../types'
import { request } from './products'

export interface Order {
  id: string
  itemId: string
  itemTitle: string
  itemCategory: Category
  buyerId: string
  buyerUsername: string
  sellerId: string
  sellerUsername: string
  priceCents: number
  status: 'pending' | 'completed' | 'cancelled'
  buyerConfirmedAt: number | null
  sellerConfirmedAt: number | null
  createdAt: number
  completedAt: number | null
  cancelledAt: number | null
  cancelledBy: string | null
  reviewed: 0 | 1
}

export interface MarketConversation {
  id: string
  itemId: string
  itemTitle: string
  priceCents: number
  buyerId: string
  buyerUsername: string
  sellerId: string
  sellerUsername: string
  lastText: string | null
  updatedAt: number
  unread: number
}

export interface MarketMessage {
  id: number
  senderId: string
  text: string
  createdAt: number
}

export interface AccountProfile {
  id: string
  username: string
  reviews: {
    orderId: string
    reviewerId: string
    reviewerUsername: string
    itemTitle: string
    rating: number
    content: string
    createdAt: number
  }[]
}

function write<T>(path: string, body: object, method = 'POST') {
  return request<T>(path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
}

const orderPath = (id: string) => '/orders/' + encodeURIComponent(id)
const chatPath = (id: string) => '/chats/' + encodeURIComponent(id)

export const marketApi = {
  orders: (signal: AbortSignal) => request<Order[]>('/orders', { signal }),
  buy: (itemId: string, expectedPriceCents: number) => write<Order>('/orders', { itemId, expectedPriceCents }),
  changePrice: (id: string, priceCents: number) => write<Item>('/items/' + encodeURIComponent(id) + '/price', { priceCents }, 'PATCH'),
  orderAction: (id: string, action: 'confirm' | 'cancel') => write<Order>(orderPath(id) + '/' + action, {}),
  review: (id: string, rating: number, content: string) => write(orderPath(id) + '/reviews', { rating, content }),
  profile: (id: string, signal: AbortSignal) => request<AccountProfile>('/profiles/' + encodeURIComponent(id), { signal }),
  chats: (signal: AbortSignal) => request<MarketConversation[]>('/chats', { signal }),
  unread: (signal: AbortSignal) => request<{ count: number }>('/chat/unread', { signal }),
  startChat: (itemId: string) => write<MarketConversation>('/chats', { itemId }),
  chat: (id: string, signal: AbortSignal) => request<MarketConversation & { messages: MarketMessage[] }>(chatPath(id), { signal }),
  send: (id: string, text: string) => write<MarketMessage>(chatPath(id) + '/messages', { text }),
  markRead: (id: string, messageId: number) => write(chatPath(id) + '/read', { messageId }),
}

let events: EventSource | undefined
let reconnectTimer: number | undefined
let reconnectDelay = 1000
const subscribers = new Set<() => void>()

function connectToChat() {
  if (events || reconnectTimer !== undefined || !subscribers.size) return
  const stream = new EventSource('/api/chat/events')
  events = stream
  stream.onopen = () => { reconnectDelay = 1000 }
  stream.onmessage = () => {
    for (const refresh of subscribers) refresh()
  }
  stream.onerror = () => {
    // EventSource retries ordinary disconnects, but stops after some HTTP errors.
    if (events !== stream || stream.readyState !== EventSource.CLOSED) return
    events = undefined
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined
      connectToChat()
    }, reconnectDelay)
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000)
  }
}

export function subscribeToChat(callback: () => void) {
  subscribers.add(callback)
  connectToChat()
  return () => {
    subscribers.delete(callback)
    if (!subscribers.size) {
      events?.close()
      events = undefined
      window.clearTimeout(reconnectTimer)
      reconnectTimer = undefined
      reconnectDelay = 1000
    }
  }
}
