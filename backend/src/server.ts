import { accessSync, mkdirSync } from 'node:fs'
import express from 'express'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { seedDemoData } from './seed.ts'

const cloud = process.env.MARKET_CLOUD === '1'
const port = Number((cloud ? process.env.PORT : process.env.MARKET_PORT) ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('MARKET_PORT 需要是 1-65535 之间的整数')
}

const volume = process.env.RAILWAY_VOLUME_MOUNT_PATH
if (cloud && !volume) {
  throw new Error('请先为 Railway 服务挂载 /data 持久卷')
}
const databasePath = cloud ? join(volume!, 'market.sqlite') : process.env.MARKET_DB_PATH
  ? resolve(process.env.MARKET_DB_PATH)
  : fileURLToPath(new URL('../data/market.sqlite', import.meta.url))
mkdirSync(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
const app = createApp(db, join(dirname(databasePath), 'uploads'))
if (!cloud) await seedDemoData(db)
if (process.env.MARKET_TRUST_PROXY === '1') app.set('trust proxy', 'loopback')

const web = express()
web.disable('x-powered-by')
if (cloud) {
  app.set('trust proxy', 1)
  const root = fileURLToPath(new URL('../../dist/', import.meta.url))
  accessSync(join(root, 'index.html'))
  web.get('/healthz', (_req, res) => {
    db.prepare('SELECT 1 FROM users LIMIT 1').get()
    res.sendStatus(200)
  })
  web.use(express.static(root))
  web.get(/^(?!\/api(?:\/|$)|\/assets\/)/i, (req, res, next) => {
    if (!req.accepts('html')) return next()
    res.sendFile(join(root, 'index.html'))
  })
}
web.use(app)
const server = web.listen(port, cloud ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Market listening on port ${port}`)
})
server.on('error', (error) => {
  console.error(error)
  db.close()
  process.exitCode = 1
})
