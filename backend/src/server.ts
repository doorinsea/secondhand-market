import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { seedDemoData } from './seed.ts'

const port = Number(process.env.MARKET_PORT ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('MARKET_PORT 需要是 1-65535 之间的整数')
}

const databasePath = process.env.MARKET_DB_PATH
  ? resolve(process.env.MARKET_DB_PATH)
  : fileURLToPath(new URL('../data/market.sqlite', import.meta.url))
mkdirSync(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
const app = createApp(db, join(dirname(databasePath), 'uploads'))
await seedDemoData(db)
if (process.env.MARKET_TRUST_PROXY === '1') app.set('trust proxy', 'loopback')

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`后端已启动：http://127.0.0.1:${port}/api/items`)
})
server.on('error', (error) => {
  console.error(error)
  db.close()
  process.exitCode = 1
})
