import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import { requireUser } from './auth.ts'
import { sendError } from './http.ts'

const categoryCovers = { life: '🏠', digital: '📱', study: '📚', other: '📦' }
const conditions = new Set(['new', 'like-new', 'good', 'fair'])
const imagePattern = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/

interface ItemRow {
  id: string
  title: string
  description: string
  priceCents: number
  category: keyof typeof categoryCovers
  condition: string
  imagesJson: string
  cover: string
  seller: string
  sellerId: string
  likes: number
  status: 'available' | 'reserved' | 'sold'
  contact: string | null
  createdAt: number
}

const selectItems = `
  SELECT i.id, i.title, i.description, i.price_cents AS priceCents, i.category,
         i.condition, i.images_json AS imagesJson, i.cover, u.username AS seller,
         i.seller_id AS sellerId, i.likes, i.status, i.contact, i.created_at AS createdAt
  FROM items i JOIN users u ON u.id = i.seller_id
`
const newestFirst = 'ORDER BY i.created_at DESC, i.rowid DESC'

function toItem({ imagesJson, priceCents, contact, ...item }: ItemRow) {
  return {
    ...item,
    price: priceCents / 100,
    images: JSON.parse(imagesJson) as string[],
    sellerAvatar: '🙂',
    contact: contact ?? undefined,
  }
}

function isCategory(value: unknown): value is keyof typeof categoryCovers {
  return typeof value === 'string' && Object.hasOwn(categoryCovers, value)
}

function isJpegDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1024 * 1024) return false
  const encoded = imagePattern.exec(value)?.[1]
  return Boolean(encoded && encoded.length % 4 === 0 && encoded.startsWith('/9j/'))
}

function readItem(fields: Record<string, unknown>) {
  const { title, description, price, category, condition, images, cover, contact } = fields
  const cleanTitle = typeof title === 'string' ? title.trim() : ''
  if (cleanTitle.length < 1 || cleanTitle.length > 40) return null
  if (typeof description !== 'string' || description.trim().length > 500) return null
  if (!isCategory(category) || typeof condition !== 'string' || !conditions.has(condition)) return null
  if (typeof price !== 'number' || price <= 0) return null
  const priceCents = Math.round(price * 100)
  if (!Number.isSafeInteger(priceCents) || priceCents / 100 !== price) return null
  if (!Array.isArray(images) || images.length > 9 || !images.every(isJpegDataUrl)) return null
  if (cover !== undefined && (typeof cover !== 'string' || cover.length > 16)) return null
  if (contact !== undefined && (typeof contact !== 'string' || contact.length > 40)) return null

  return {
    title: cleanTitle,
    description: description.trim(),
    priceCents,
    category,
    condition,
    images,
    cover: cover?.trim() || categoryCovers[category],
    contact: contact?.trim() || null,
  }
}

export function createItemsRouter(db: DatabaseSync) {
  const router = Router()
  const findById = db.prepare(`${selectItems} WHERE i.id = ?`)
  const findBySeller = db.prepare(`${selectItems} WHERE i.seller_id = ? ${newestFirst}`)
  const searchItems = db.prepare(`
    ${selectItems}
    WHERE (? IS NULL OR i.category = ?)
    AND (? = '' OR instr(fold_case(i.title), ?) > 0 OR instr(fold_case(i.description), ?) > 0)
    ${newestFirst}
  `)
  const insertItem = db.prepare(`
    INSERT INTO items (id, seller_id, title, description, price_cents, category, condition,
                       images_json, cover, contact, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  router.get('/items', (req, res) => {
    const { q, category } = req.query
    if (q !== undefined && (typeof q !== 'string' || q.length > 100)) {
      return sendError(res, 400, 'INVALID_QUERY', '搜索关键词必须是最多 100 字符的文本')
    }
    if (category !== undefined && category !== 'all' && !isCategory(category)) {
      return sendError(res, 400, 'INVALID_CATEGORY', '分类无效')
    }
    const keyword = q?.trim().toLowerCase() ?? ''
    const filter = isCategory(category) ? category : null
    const rows = searchItems.all(filter, filter, keyword, keyword, keyword) as unknown as ItemRow[]
    res.json(rows.map(toItem))
  })

  router.get('/items/:id', (req, res) => {
    const row = findById.get(req.params.id) as unknown as ItemRow | undefined
    if (!row) return sendError(res, 404, 'ITEM_NOT_FOUND', '找不到该商品')
    res.json(toItem(row))
  })

  router.post('/items', (req, res) => {
    const seller = requireUser(db, req, res)
    if (!seller) return
    const item = readItem(req.body ?? {})
    if (!item) return sendError(res, 400, 'INVALID_ITEM', '请检查标题、描述、价格、分类、成色、图片或联系方式')

    const id = randomUUID()
    const createdAt = Date.now()
    insertItem.run(id, seller.id, item.title, item.description, item.priceCents,
      item.category, item.condition, JSON.stringify(item.images), item.cover, item.contact, createdAt)
    const row = findById.get(id) as unknown as ItemRow
    res.status(201).location(`/api/items/${id}`).json(toItem(row))
  })

  router.get('/me/items', (req, res) => {
    res.set('Cache-Control', 'no-store')
    const user = requireUser(db, req, res)
    if (!user) return
    const rows = findBySeller.all(user.id) as unknown as ItemRow[]
    res.json(rows.map(toItem))
  })

  return router
}
