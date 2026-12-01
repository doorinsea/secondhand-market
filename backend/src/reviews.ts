import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import { requireUser } from './auth.ts'
import { ApiError } from './http.ts'

export function createReviewsRouter(db: DatabaseSync) {
  const router = Router()
  const orderFor = db.prepare(`
    SELECT buyer_id AS buyerId, seller_id AS sellerId, status
    FROM orders WHERE id = ? AND (buyer_id = ? OR seller_id = ?)
  `)
  const insert = db.prepare(`
    INSERT INTO reviews (order_id, reviewer_id, recipient_id, rating, content, created_at)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (order_id, reviewer_id) DO NOTHING
  `)
  const profile = db.prepare('SELECT id, username FROM users WHERE id = ?')
  const reviews = db.prepare(`
    SELECT r.order_id AS orderId, r.reviewer_id AS reviewerId, u.username AS reviewerUsername,
           i.title AS itemTitle, r.rating, r.content, r.created_at AS createdAt
    FROM reviews r JOIN users u ON u.id = r.reviewer_id
    JOIN orders o ON o.id = r.order_id JOIN items i ON i.id = o.item_id
    WHERE r.recipient_id = ? ORDER BY r.created_at DESC, r.rowid DESC
  `)

  router.post('/orders/:id/reviews', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const order = orderFor.get(req.params.id, user.id, user.id) as { buyerId: string; sellerId: string; status: string } | undefined
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', '找不到该订单')
    if (order.status !== 'completed') throw new ApiError(409, 'ORDER_NOT_COMPLETED', '双方确认完成交易后才能评价')
    const rating: unknown = req.body?.rating
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() as string : ''
    if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5 || !content || content.length > 500) {
      throw new ApiError(400, 'INVALID_REVIEW', '请选择 1–5 分并填写 1–500 个字符的评价')
    }
    const recipientId = user.id === order.buyerId ? order.sellerId : order.buyerId
    const createdAt = Date.now()
    if (insert.run(req.params.id, user.id, recipientId, rating, content, createdAt).changes === 0) {
      throw new ApiError(409, 'ALREADY_REVIEWED', '你已经评价过这笔订单')
    }
    res.status(201).json({ orderId: req.params.id, reviewerId: user.id, recipientId, rating, content, createdAt })
  })

  router.get('/profiles/:id', (req, res) => {
    const account = profile.get(req.params.id)
    if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', '找不到该账号')
    res.json({ ...account, reviews: reviews.all(req.params.id) })
  })

  return router
}
