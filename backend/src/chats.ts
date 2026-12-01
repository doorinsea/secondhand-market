import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { Router, type Request, type Response } from 'express'
import { requireUser, sessionUser } from './auth.ts'
import { ApiError } from './http.ts'

const unread = `
  SELECT count(*) FROM messages m
  WHERE m.conversation_id = c.id AND m.sender_id <> ?
    AND m.id > CASE WHEN c.buyer_id = ? THEN c.buyer_read_id ELSE c.seller_read_id END
`
const selectChat = `
  SELECT c.id, c.item_id AS itemId, i.title AS itemTitle, i.price_cents AS priceCents,
    c.buyer_id AS buyerId, b.username AS buyerUsername,
    c.seller_id AS sellerId, s.username AS sellerUsername,
    (SELECT m.text FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastText,
    COALESCE((SELECT m.created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1), c.created_at) AS updatedAt,
    (` + unread + `) AS unread
  FROM conversations c JOIN items i ON i.id = c.item_id
  JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id
`

interface ChatRow { id: string; buyerId: string; sellerId: string }

export function createChatsRouter(db: DatabaseSync) {
  const router = Router()
  const connections = new Map<string, Set<{ request: Request; response: Response }>>()
  const forUser = db.prepare(selectChat + ' WHERE c.buyer_id = ? OR c.seller_id = ? ORDER BY updatedAt DESC, c.rowid DESC')
  const oneChat = db.prepare(selectChat + ' WHERE c.id = ? AND (c.buyer_id = ? OR c.seller_id = ?)')
  const unreadForUser = db.prepare(`
    SELECT COALESCE(SUM((` + unread + `)), 0) AS count
    FROM conversations c WHERE c.buyer_id = ? OR c.seller_id = ?
  `)
  const itemForChat = db.prepare('SELECT seller_id AS sellerId, status FROM items WHERE id = ?')
  const matchingChat = db.prepare('SELECT id FROM conversations WHERE item_id = ? AND buyer_id = ?')
  const addChat = db.prepare(`
    INSERT INTO conversations (id, item_id, buyer_id, seller_id, created_at)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(item_id, buyer_id) DO NOTHING
  `)
  const history = db.prepare(`
    SELECT id, sender_id AS senderId, text, created_at AS createdAt
    FROM messages WHERE conversation_id = ? ORDER BY id
  `)
  const addMessage = db.prepare(`
    INSERT INTO messages (conversation_id, sender_id, text, created_at) VALUES (?, ?, ?, ?)
    RETURNING id, sender_id AS senderId, text, created_at AS createdAt
  `)
  const hasMessage = db.prepare('SELECT 1 FROM messages WHERE conversation_id = ? AND id = ?')
  const markBuyer = db.prepare('UPDATE conversations SET buyer_read_id = ? WHERE id = ? AND buyer_read_id < ?')
  const markSeller = db.prepare('UPDATE conversations SET seller_read_id = ? WHERE id = ? AND seller_read_id < ?')

  function chatFor(userId: string, id: string) {
    const chat = oneChat.get(userId, userId, id, userId, userId) as unknown as ChatRow | undefined
    if (!chat) throw new ApiError(404, 'CHAT_NOT_FOUND', '找不到这个会话')
    return chat
  }

  function publish(...users: string[]) {
    for (const id of users) {
      for (const { request, response } of connections.get(id) ?? []) {
        if (response.writableNeedDrain || !sessionUser(db, request)) response.end()
        else response.write('data: update\n\n')
      }
    }
  }

  router.get('/chat/events', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' })
    res.flushHeaders()
    res.write('data: ready\n\n')
    const listeners = connections.get(user.id) ?? new Set()
    connections.set(user.id, listeners)
    const listener = { request: req, response: res }
    listeners.add(listener)
    const heartbeat = setInterval(() => {
      if (res.writableNeedDrain || !sessionUser(db, req)) res.end()
      else res.write(': heartbeat\n\n')
    }, 20_000)
    heartbeat.unref()
    res.once('close', () => {
      clearInterval(heartbeat)
      listeners.delete(listener)
      if (listeners.size === 0) connections.delete(user.id)
    })
  })

  router.get('/chat/unread', (req, res) => {
    const user = requireUser(db, req, res)
    if (user) res.set('Cache-Control', 'no-store').json(unreadForUser.get(user.id, user.id, user.id, user.id))
  })

  router.get('/chats', (req, res) => {
    const user = requireUser(db, req, res)
    if (user) res.set('Cache-Control', 'no-store').json(forUser.all(user.id, user.id, user.id, user.id))
  })

  router.post('/chats', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const itemId: unknown = req.body?.itemId
    if (typeof itemId !== 'string' || !itemId) throw new ApiError(400, 'INVALID_ITEM', '请先选择商品')
    const item = itemForChat.get(itemId) as { sellerId: string; status: string } | undefined
    if (!item) throw new ApiError(404, 'ITEM_NOT_FOUND', '找不到该商品')
    if (item.sellerId === user.id) throw new ApiError(403, 'SELF_CHAT', '不能联系自己')
    const existing = matchingChat.get(itemId, user.id) as { id: string } | undefined
    if (existing) return res.json(chatFor(user.id, existing.id))
    if (item.status !== 'available') throw new ApiError(409, 'ITEM_UNAVAILABLE', '商品已被占用或售出')
    const id = randomUUID()
    const created = addChat.run(id, itemId, user.id, item.sellerId, Date.now()).changes > 0
    const saved = matchingChat.get(itemId, user.id) as { id: string }
    if (created) publish(user.id, item.sellerId)
    res.status(created ? 201 : 200).json(chatFor(user.id, saved.id))
  })

  router.get('/chats/:id', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const chat = chatFor(user.id, req.params.id)
    res.set('Cache-Control', 'no-store').json({ ...chat, messages: history.all(chat.id) })
  })

  router.post('/chats/:id/messages', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const chat = chatFor(user.id, req.params.id)
    const input: unknown = req.body?.text
    const text = typeof input === 'string' ? input.trim() : ''
    if (!text || text.length > 1000) throw new ApiError(400, 'INVALID_MESSAGE', '请输入 1–1000 个字符的消息')
    const message = addMessage.get(chat.id, user.id, text, Date.now())
    publish(chat.buyerId, chat.sellerId)
    res.status(201).json(message)
  })

  router.post('/chats/:id/read', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const chat = chatFor(user.id, req.params.id)
    const messageId: unknown = req.body?.messageId
    if (typeof messageId !== 'number' || !Number.isSafeInteger(messageId) || !hasMessage.get(chat.id, messageId)) {
      throw new ApiError(400, 'INVALID_MESSAGE', '找不到要标记的消息')
    }
    const mark = user.id === chat.buyerId ? markBuyer : markSeller
    if (mark.run(messageId, chat.id, messageId).changes > 0) publish(user.id)
    res.json({ read: true })
  })

  return router
}
