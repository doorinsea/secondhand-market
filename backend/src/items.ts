import { randomUUID } from 'node:crypto'
import { mkdir, open, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import multer from 'multer'
import { requireUser } from './auth.ts'
import { inTransaction } from './db.ts'
import { ApiError, sendError } from './http.ts'

const categoryCovers = { life: '🏠', digital: '📱', study: '📚', other: '📦' }
const conditions = new Set(['new', 'like-new', 'good', 'fair'])
const imagePattern = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/
const imageFilename = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/
const maxImages = 9
const readPhotos = multer({
  storage: multer.memoryStorage(),
  limits: { files: maxImages, fileSize: 1024 * 1024, fields: 7, fieldSize: 4096, parts: 17 },
}).array('images', maxImages)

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

/** 分页参数：undefined 表示不限（limit）或从 0 开始（offset） */
function readPageNumber(value: unknown, max: number): number | null | 'invalid' {
  if (value === undefined) return null
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 'invalid'
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 0 || number > max) return 'invalid'
  return number
}

/** 价格筛选参数：元，最多两位小数；undefined 表示不限，'invalid' 表示格式错误 */
function readPriceQuery(value: unknown): number | null | 'invalid' {
  if (value === undefined) return null
  if (typeof value !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(value)) return 'invalid'
  const price = Number(value)
  if (!Number.isFinite(price)) return 'invalid'
  return Math.round(price * 100)
}

function isJpegDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1024 * 1024) return false
  const encoded = imagePattern.exec(value)?.[1]
  return Boolean(encoded && encoded.length % 4 === 0 && encoded.startsWith('/9j/'))
}

function readItem(fields: Record<string, unknown>) {
  const { title, description, price, category, condition, cover, contact } = fields
  const cleanTitle = typeof title === 'string' ? title.trim() : ''
  if (cleanTitle.length < 1 || cleanTitle.length > 40) return null
  if (typeof description !== 'string' || description.trim().length > 500) return null
  if (!isCategory(category) || typeof condition !== 'string' || !conditions.has(condition)) return null
  if (typeof price !== 'number' || price <= 0) return null
  const priceCents = Math.round(price * 100)
  if (!Number.isSafeInteger(priceCents) || priceCents / 100 !== price) return null
  if (cover !== undefined && (typeof cover !== 'string' || cover.length > 16)) return null
  if (contact !== undefined && (typeof contact !== 'string' || contact.length > 40)) return null

  return {
    title: cleanTitle,
    description: description.trim(),
    priceCents,
    category,
    condition,
    cover: cover?.trim() || categoryCovers[category],
    contact: contact?.trim() || null,
  }
}

function isJpegPhoto({ mimetype, buffer }: Express.Multer.File) {
  return mimetype === 'image/jpeg' && buffer.length > 4 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff &&
    buffer.at(-2) === 0xff && buffer.at(-1) === 0xd9
}

export function createItemsRouter(db: DatabaseSync, uploadsDirectory: string) {
  const router = Router()
  const findById = db.prepare(`${selectItems} WHERE i.id = ?`)
  const updatePrice = db.prepare('UPDATE items SET price_cents = ? WHERE id = ?')
  const findBySeller = db.prepare(`${selectItems} WHERE i.seller_id = ? ${newestFirst}`)
  const searchItems = db.prepare(`
    ${selectItems}
    WHERE (? IS NULL OR i.category = ?)
    AND (? = '' OR instr(fold_case(i.title), ?) > 0 OR instr(fold_case(i.description), ?) > 0)
    AND (? IS NULL OR i.price_cents >= ?)
    AND (? IS NULL OR i.price_cents <= ?)
    ${newestFirst}
    LIMIT ? OFFSET ?
  `)
  const insertItem = db.prepare(`
    INSERT INTO items (id, seller_id, title, description, price_cents, category, condition,
                       images_json, cover, contact, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const updateItem = db.prepare(`
    UPDATE items SET title = ?, description = ?, price_cents = ?, category = ?, condition = ?,
                     cover = ?, contact = ?, status = ?
    WHERE id = ?
  `)
  const deleteItem = db.prepare('DELETE FROM items WHERE id = ?')

  router.get('/items', (req, res) => {
    const { q, category, minPrice, maxPrice, limit, offset } = req.query
    if (q !== undefined && (typeof q !== 'string' || q.length > 100)) {
      return sendError(res, 400, 'INVALID_QUERY', '搜索关键词必须是最多 100 字符的文本')
    }
    if (category !== undefined && category !== 'all' && !isCategory(category)) {
      return sendError(res, 400, 'INVALID_CATEGORY', '分类无效')
    }
    const minCents = readPriceQuery(minPrice)
    const maxCents = readPriceQuery(maxPrice)
    if (minCents === 'invalid' || maxCents === 'invalid') {
      return sendError(res, 400, 'INVALID_PRICE_RANGE', '价格筛选需要是非负数字')
    }
    if (minCents !== null && maxCents !== null && minCents > maxCents) {
      return sendError(res, 400, 'INVALID_PRICE_RANGE', '最低价不能高于最高价')
    }
    const pageLimit = readPageNumber(limit, 100)
    const pageOffset = readPageNumber(offset, 1_000_000)
    if (pageLimit === 'invalid' || pageOffset === 'invalid') {
      return sendError(res, 400, 'INVALID_PAGE', '分页参数需要是整数')
    }
    const keyword = q?.trim().toLowerCase() ?? ''
    const filter = isCategory(category) ? category : null
    const rows = searchItems.all(
      filter,
      filter,
      keyword,
      keyword,
      keyword,
      minCents,
      minCents,
      maxCents,
      maxCents,
      pageLimit === null ? -1 : pageLimit,
      pageOffset ?? 0,
    ) as unknown as ItemRow[]
    res.json(rows.map(toItem))
  })

  router.get('/items/:id', (req, res) => {
    const row = findById.get(req.params.id) as unknown as ItemRow | undefined
    if (!row) return sendError(res, 404, 'ITEM_NOT_FOUND', '找不到该商品')
    res.json(toItem(row))
  })

  router.patch('/items/:id', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const body = (req.body ?? {}) as Record<string, unknown>
    const item = inTransaction(db, () => {
      const row = findById.get(req.params.id) as unknown as ItemRow | undefined
      if (!row) throw new ApiError(404, 'ITEM_NOT_FOUND', '找不到该商品')
      if (row.sellerId !== user.id) throw new ApiError(403, 'FORBIDDEN', '只有卖家可以修改商品')
      if (row.status === 'reserved') throw new ApiError(409, 'ITEM_TRADING', '商品交易中，暂不能修改')
      if (body.status !== undefined && body.status !== 'available' && body.status !== 'sold') {
        throw new ApiError(400, 'INVALID_STATUS', '商品状态只能是在售或已售出')
      }
      const next = readItem({
        title: body.title !== undefined ? body.title : row.title,
        description: body.description !== undefined ? body.description : row.description,
        price: body.price !== undefined ? body.price : row.priceCents / 100,
        category: body.category !== undefined ? body.category : row.category,
        condition: body.condition !== undefined ? body.condition : row.condition,
        cover: body.cover !== undefined ? body.cover : row.cover,
        contact: body.contact !== undefined ? body.contact : row.contact ?? undefined,
      })
      if (!next) throw new ApiError(400, 'INVALID_ITEM', '请检查标题、描述、价格、分类、成色或联系方式')
      const status = (body.status as string | undefined) ?? row.status
      const cover = next.category !== row.category ? categoryCovers[next.category] : next.cover
      updateItem.run(next.title, next.description, next.priceCents, next.category, next.condition, cover, next.contact, status, row.id)
      return findById.get(row.id) as unknown as ItemRow
    })
    res.json(toItem(item))
  })

  router.delete('/items/:id', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    inTransaction(db, () => {
      const row = findById.get(req.params.id) as unknown as ItemRow | undefined
      if (!row) throw new ApiError(404, 'ITEM_NOT_FOUND', '找不到该商品')
      if (row.sellerId !== user.id) throw new ApiError(403, 'FORBIDDEN', '只有卖家可以删除商品')
      const refs = db.prepare(`
        SELECT (SELECT COUNT(*) FROM orders WHERE item_id = ?) +
               (SELECT COUNT(*) FROM conversations WHERE item_id = ?) AS total
      `).get(row.id, row.id) as { total: number }
      if (refs.total > 0) {
        throw new ApiError(409, 'ITEM_IN_USE', '该商品有交易或聊天记录，不能删除，可以改为已售出')
      }
      deleteItem.run(row.id)
    })
    res.sendStatus(204)
  })

  router.patch('/items/:id/price', (req, res) => {
    const user = requireUser(db, req, res)
    if (!user) return
    const priceCents: unknown = req.body?.priceCents
    if (typeof priceCents !== 'number' || !Number.isSafeInteger(priceCents) || priceCents <= 0) {
      throw new ApiError(400, 'INVALID_PRICE', '请填写有效的商品价格')
    }
    const item = inTransaction(db, () => {
      const row = findById.get(req.params.id) as unknown as ItemRow | undefined
      if (!row) throw new ApiError(404, 'ITEM_NOT_FOUND', '找不到该商品')
      if (row.sellerId !== user.id) throw new ApiError(403, 'FORBIDDEN', '只有卖家可以修改价格')
      if (row.status !== 'available') throw new ApiError(409, 'PRICE_LOCKED', '商品在售时才能改价')
      updatePrice.run(priceCents, row.id)
      return toItem({ ...row, priceCents })
    })
    res.json(item)
  })

  router.get('/media/:filename', (req, res, next) => {
    const { filename } = req.params
    if (!imageFilename.test(filename)) return next()
    res.sendFile(filename, {
      root: uploadsDirectory,
      headers: { 'X-Content-Type-Options': 'nosniff' },
    }, (error) => {
      if (!error) return
      if ('status' in error && error.status === 404) return next()
      next(error)
    })
  })

  router.post('/items', async (req, res) => {
    const seller = requireUser(db, req, res)
    if (!seller) return

    const multipart = Boolean(req.is('multipart/form-data'))
    if (multipart) {
      try {
        await new Promise<void>((resolve, reject) => {
          readPhotos(req, res, (error) => error ? reject(error) : resolve())
        })
      } catch (error) {
        if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
          return sendError(res, 413, 'IMAGE_TOO_LARGE', '每张图片须小于 1 MiB')
        }
        return sendError(res, 400, 'INVALID_UPLOAD', '最多可上传 9 张图片，请检查提交内容')
      }
    }

    const fields = req.body ?? {}
    const price = multipart && typeof fields.price === 'string' && /^\d+(?:\.\d{1,2})?$/.test(fields.price)
      ? Number(fields.price)
      : fields.price
    const item = readItem({ ...fields, price })
    if (!item) return sendError(res, 400, 'INVALID_ITEM', '请检查标题、描述、价格、分类、成色、图片或联系方式')

    const photos = multipart ? (req.files as Express.Multer.File[] | undefined) ?? [] : []
    const images: unknown = multipart ? [] : fields.images
    if (!Array.isArray(images) || images.length > maxImages ||
      !images.every(isJpegDataUrl) || !photos.every(isJpegPhoto)) {
      return sendError(res, 400, 'INVALID_IMAGE', '只支持 JPEG 图片')
    }

    const id = randomUUID()
    const writtenFiles: string[] = []
    try {
      if (photos.length) await mkdir(uploadsDirectory, { recursive: true })
      for (const photo of photos) {
        const filename = randomUUID() + '.jpg'
        const path = join(uploadsDirectory, filename)
        const file = await open(path, 'wx')
        writtenFiles.push(path)
        try {
          await file.writeFile(photo.buffer)
        } finally {
          await file.close()
        }
        images.push('/api/media/' + filename)
      }
      insertItem.run(id, seller.id, item.title, item.description, item.priceCents,
        item.category, item.condition, JSON.stringify(images), item.cover, item.contact, Date.now())
    } catch (error) {
      const cleanup = await Promise.allSettled(writtenFiles.map((path) => unlink(path)))
      for (const result of cleanup) {
        if (result.status === 'rejected') console.error(result.reason)
      }
      throw error
    }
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
