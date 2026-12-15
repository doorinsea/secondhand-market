import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import { requireUser } from './auth.ts'
import { inTransaction } from './db.ts'
import { ApiError } from './http.ts'

interface OrderRow {
  id: string
  itemId: string
  buyerId: string
  sellerId: string
  status: 'pending' | 'completed' | 'cancelled'
  buyerConfirmedAt: number | null
  sellerConfirmedAt: number | null
}

const selectOrders = `
  SELECT o.id, o.item_id AS itemId, i.title AS itemTitle, i.category AS itemCategory,
         o.buyer_id AS buyerId, b.username AS buyerUsername,
         o.seller_id AS sellerId, s.username AS sellerUsername,
         o.price_cents AS priceCents, o.status, o.created_at AS createdAt,
         o.buyer_confirmed_at AS buyerConfirmedAt, o.seller_confirmed_at AS sellerConfirmedAt,
         o.completed_at AS completedAt, o.cancelled_at AS cancelledAt, o.cancelled_by AS cancelledBy,
         EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = o.id AND r.reviewer_id = ?) AS reviewed
  FROM orders o JOIN items i ON i.id = o.item_id
  JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id
`

export function createOrdersRouter(db: DatabaseSync, refreshListings: () => void) {
  const router = Router()
  const itemById = db.prepare('SELECT seller_id AS sellerId, price_cents AS priceCents, status FROM items WHERE id = ?')
  const list = db.prepare(selectOrders + ' WHERE o.buyer_id = ? OR o.seller_id = ? ORDER BY o.created_at DESC, o.rowid DESC')
  const byId = db.prepare(selectOrders + ' WHERE o.id = ? AND (o.buyer_id = ? OR o.seller_id = ?)')
  const insert = db.prepare(`
    INSERT INTO orders (id, item_id, buyer_id, seller_id, price_cents, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)
  `)
  const itemStatus = db.prepare('UPDATE items SET status = ? WHERE id = ?')
  const cancel = db.prepare("UPDATE orders SET status = 'cancelled', cancelled_at = ?, cancelled_by = ? WHERE id = ?")
  const confirm = db.prepare(`
    UPDATE orders SET buyer_confirmed_at = ?, seller_confirmed_at = ?, status = ?, completed_at = ?
    WHERE id = ?
  `)

  function orderFor(userId: string, id: string) {
    const order = byId.get(userId, id, userId, userId) as unknown as OrderRow | undefined
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', '找不到该订单')
    return order
  }

  router.get('/orders', (req, res) => {
    const user = requireUser(db, req, res)
    if (user) res.set('Cache-Control', 'no-store').json(list.all(user.id, user.id, user.id))
  })

  router.post('/orders', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const itemId: unknown = req.body?.itemId
    const expectedPriceCents: unknown = req.body?.expectedPriceCents
    if (typeof itemId !== 'string' || typeof expectedPriceCents !== 'number' ||
        !Number.isSafeInteger(expectedPriceCents) || expectedPriceCents <= 0) {
      throw new ApiError(400, 'INVALID_ORDER', '请确认商品和价格')
    }

    const id = randomUUID()
    const order = inTransaction(db, () => {
      const item = itemById.get(itemId) as { sellerId: string; priceCents: number; status: string } | undefined
      if (!item) throw new ApiError(404, 'ITEM_NOT_FOUND', '找不到该商品')
      if (item.sellerId === user.id) throw new ApiError(403, 'SELF_PURCHASE', '不能购买自己的商品')
      if (item.status !== 'available') throw new ApiError(409, 'ITEM_UNAVAILABLE', '商品已被占用或售出')
      if (item.priceCents !== expectedPriceCents) throw new ApiError(409, 'PRICE_CHANGED', '卖家已修改价格，请核对新价格后重新下单')
      insert.run(id, itemId, user.id, item.sellerId, item.priceCents, Date.now())
      itemStatus.run('reserved', itemId)
      return orderFor(user.id, id)
    })
    res.status(201).json(order)
  })

  router.post('/orders/:id/cancel', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const order = inTransaction(db, () => {
      const current = orderFor(user.id, req.params.id)
      if (current.status === 'cancelled') return current
      if (current.status === 'completed') throw new ApiError(409, 'ORDER_COMPLETED', '已完成的订单不能取消')
      cancel.run(Date.now(), user.id, current.id)
      itemStatus.run('available', current.itemId)
      return orderFor(user.id, current.id)
    })
    res.json(order)
  })

  router.post('/orders/:id/confirm', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    let sold = false
    const order = inTransaction(db, () => {
      const current = orderFor(user.id, req.params.id)
      if (current.status === 'completed') return current
      if (current.status === 'cancelled') throw new ApiError(409, 'ORDER_CANCELLED', '订单已取消')
      const now = Date.now()
      const buyerTime = current.buyerConfirmedAt ?? (user.id === current.buyerId ? now : null)
      const sellerTime = current.sellerConfirmedAt ?? (user.id === current.sellerId ? now : null)
      const completed = buyerTime !== null && sellerTime !== null
      confirm.run(buyerTime, sellerTime, completed ? 'completed' : 'pending', completed ? now : null, current.id)
      if (completed) {
        itemStatus.run('sold', current.itemId)
        sold = true
      }
      return orderFor(user.id, current.id)
    })
    if (sold) refreshListings()
    res.json(order)
  })

  return router
}
