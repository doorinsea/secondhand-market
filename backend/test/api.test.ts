import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, rmdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createApp } from '../src/app.ts'

async function serve(dbFile: string, uploadsDirectory?: string) {
  const db = new DatabaseSync(dbFile)
  const server = createServer(createApp(db, uploadsDirectory))
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert(address && typeof address === 'object')
  return {
    request(path: string, method = 'GET', body?: object, cookie?: string) {
      const headers = new Headers()
      if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
      if (cookie) headers.set('Cookie', cookie)
      return fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers,
        body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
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

test('uploads item photos to disk and serves them after restart', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'secondhand-market-images-test-'))
  const database = join(dir, 'market.sqlite')
  const uploads = join(dir, 'uploads')
  let api: RunningApi | undefined = await serve(database, uploads)
  t.after(async () => {
    await api?.close()
    const files = await readdir(uploads).catch((error) => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    if (files) {
      for (const file of files) await rm(join(uploads, file))
      await rmdir(uploads)
    }
    await rm(database, { force: true })
    await rmdir(dir)
  })

  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xd9)
  function form(image: Uint8Array<ArrayBuffer>, price = '0.01') {
    const body = new FormData()
    body.set('title', paper.title)
    body.set('description', paper.description)
    body.set('price', price)
    body.set('category', paper.category)
    body.set('condition', paper.condition)
    body.append('images', new Blob([image], { type: 'image/jpeg' }), 'paper.jpg')
    return body
  }

  assert.equal((await api.request('/api/items', 'POST', form(jpeg))).status, 401)
  assert.equal((await api.request('/api/auth/register', 'POST', seller)).status, 201)
  const cookie = await signIn(api)
  const created = await api.request('/api/items', 'POST', form(jpeg), cookie)
  assert.equal(created.status, 201)
  const item = await created.json()
  assert.equal(item.images.length, 1)
  const url: string = item.images[0]
  assert.match(url, /^\/api\/media\/[a-f0-9-]+\.jpg$/)
  const filename = url.split('/').at(-1)!
  assert.deepEqual(await readFile(join(uploads, filename)), Buffer.from(jpeg))

  assert.equal((await api.request('/api/items', 'POST', form(Uint8Array.of(1)), cookie)).status, 400)
  assert.equal((await api.request('/api/items', 'POST', form(new Uint8Array(1024 * 1024 + 1)), cookie)).status, 413)
  assert.equal((await api.request('/api/items', 'POST', form(jpeg, '0.001'), cookie)).status, 400)
  assert.deepEqual(await readdir(uploads), [filename])
  assert.deepEqual(await (await api.request('/api/items')).json(), [item])

  await api.close()
  api = undefined
  api = await serve(database, uploads)
  assert.deepEqual(await (await api.request('/api/items/' + item.id)).json(), item)
  const image = await api.request(url)
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('Content-Type'), 'image/jpeg')
  assert.equal(image.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), jpeg)
  assert.equal((await api.request('/api/media/market.sqlite')).status, 404)
})
