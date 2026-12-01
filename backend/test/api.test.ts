import assert from 'node:assert/strict'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'

async function serve(dbFile: string) {
  const db = new DatabaseSync(dbFile)
  const server = createServer(createApp(db))
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert(address && typeof address === 'object')
  return {
    request(path: string, method = 'GET', body?: object, cookie?: string) {
      const headers = new Headers()
      if (body) headers.set('Content-Type', 'application/json')
      if (cookie) headers.set('Cookie', cookie)
      return fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
    },
    async close() {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
      db.close()
    },
  }
}

type RunningApi = Awaited<ReturnType<typeof serve>>

const seller = { username: '实验室同学', password: 'local-test-password-1' }
const buyer = { username: '另一位同学', password: 'local-test-password-2' }
const paper = {
  title: '闲置物理实验报告纸',
  description: '实验用的记录纸',
  price: 0.01,
  category: 'study',
  condition: 'fair',
  images: [],
}

async function signIn(api: RunningApi, credentials = seller) {
  const response = await api.request('/api/auth/login', 'POST', credentials)
  assert.equal(response.status, 200)
  const cookie = response.headers.get('Set-Cookie')
  assert(cookie && cookie.includes('HttpOnly'))
  return cookie.split(';', 1)[0]
}

test('registers and authenticates a user, then revokes the session on logout', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())

  const registration = await api.request('/api/auth/register', 'POST', seller)
  assert.equal(registration.status, 201)
  const user = await registration.json()
  assert.deepEqual(user, { id: user.id, username: seller.username })
  assert.equal(typeof user.id, 'string')
  assert.equal((await api.request('/api/auth/register', 'POST', seller)).status, 409)
  assert.equal((await api.request('/api/auth/login', 'POST', { ...seller, password: 'wrong-password' })).status, 401)

  const cookie = await signIn(api)
  const me = await api.request('/api/auth/me', 'GET', undefined, cookie)
  assert.equal(me.status, 200)
  assert.deepEqual(await me.json(), user)
  assert.equal((await api.request('/api/auth/logout', 'POST', undefined, cookie)).status, 204)
  assert.equal((await api.request('/api/auth/me', 'GET', undefined, cookie)).status, 401)
})

test('publishes an item for the signed-in seller and finds it after reopening SQLite', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'secondhand-market-test-'))
  const database = join(dir, 'market.sqlite')
  let api: RunningApi | undefined
  t.after(async () => {
    await api?.close()
    await rm(database, { force: true })
    await rmdir(dir)
  })
  api = await serve(database)

  assert.equal((await api.request('/api/items', 'POST', paper)).status, 401)
  const registration = await api.request('/api/auth/register', 'POST', seller)
  assert.equal(registration.status, 201)
  const user = await registration.json()
  const cookie = await signIn(api)

  const invalid = await api.request('/api/items', 'POST', { ...paper, price: 0.001 }, cookie)
  assert.equal(invalid.status, 400)
  const response = await api.request('/api/items', 'POST', { ...paper, sellerId: 'fake', status: 'sold' }, cookie)
  assert.equal(response.status, 201)
  const item = await response.json()
  assert.equal(item.price, 0.01)
  assert.equal(item.sellerId, user.id)
  assert.equal(item.seller, user.username)
  assert.equal(item.status, 'available')
  assert.equal(typeof item.createdAt, 'number')

  assert.equal((await api.request('/api/auth/register', 'POST', buyer)).status, 201)
  const buyerCookie = await signIn(api, buyer)
  const mine = await api.request('/api/me/items', 'GET', undefined, cookie)
  assert.equal(mine.status, 200)
  assert.deepEqual(await mine.json(), [item])
  const others = await api.request('/api/me/items', 'GET', undefined, buyerCookie)
  assert.equal(others.status, 200)
  assert.deepEqual(await others.json(), [])

  await api.close()
  api = undefined
  api = await serve(database)
  const list = await api.request('/api/items?category=study&q=' + encodeURIComponent('实验'))
  assert.equal(list.status, 200)
  assert.deepEqual(await list.json(), [item])
  assert.deepEqual(await (await api.request('/api/items?category=digital')).json(), [])
  assert.deepEqual(await (await api.request('/api/items?q=' + encodeURIComponent('%'))).json(), [])
  assert.deepEqual(await (await api.request('/api/items/' + item.id)).json(), item)
  assert.equal((await api.request('/api/items/missing')).status, 404)
})
