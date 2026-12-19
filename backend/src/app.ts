import express from 'express'
import type { ErrorRequestHandler } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { createAuthRouter } from './auth.ts'
import { createAiRouter } from './ai.ts'
import { initializeDatabase } from './db.ts'
import { ApiError, sendError } from './http.ts'
import { createItemsRouter } from './items.ts'
import { createOrdersRouter } from './orders.ts'
import { createChatsRouter } from './chats.ts'
import { createReviewsRouter } from './reviews.ts'

export function createApp(db: DatabaseSync, uploadsDirectory = fileURLToPath(new URL('../data/uploads', import.meta.url))) {
  initializeDatabase(db)
  const app = express()
  app.disable('x-powered-by')
  // Only notify browsers that the public list changed, never send order details.
  const feeds = new Set<express.Response>()
  function refreshListings() {
    for (const feed of feeds) feed.write('data: refresh\n\n')
  }
  app.get('/api/listing-events', (_req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' })
    feeds.add(res)
    res.write('data: refresh\n\n')
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 20000)
    res.once('close', () => {
      clearInterval(heartbeat)
      feeds.delete(res)
    })
  })
  app.use('/api/auth', express.json({ limit: '16kb' }), createAuthRouter(db))
  app.use(['/api/orders', '/api/chats', '/api/chat', '/api/profiles'], express.json({ limit: '16kb' }))
  app.use('/api/ai', express.json({ limit: '16kb' }), createAiRouter())
  app.use('/api', createOrdersRouter(db, refreshListings), createChatsRouter(db), createReviewsRouter(db))
  app.use('/api', express.json({ limit: '10mb' }), createItemsRouter(db, uploadsDirectory))
  app.use((_req, res) => sendError(res, 404, 'NOT_FOUND', '该接口不存在'))

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error)
    if (error instanceof ApiError) return sendError(res, error.status, error.code, error.message)
    if (error.status === 413) return sendError(res, 413, 'PAYLOAD_TOO_LARGE', '提交内容过大')
    if (error.status === 400 || error.status === 415) {
      return sendError(res, error.status, 'INVALID_BODY', '请求需要使用受支持的 JSON 格式')
    }
    console.error(error)
    sendError(res, 500, 'INTERNAL_ERROR', '服务器暂时无法处理该请求')
  }
  app.use(handleError)
  return app
}
