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

const outsider = { username: '第三位同学', password: 'local-test-password-3' }

async function marketFixture(api: RunningApi) {
  const [sellerCookie, buyerCookie, outsiderCookie] = await Promise.all(
    [seller, buyer, outsider].map(async (account) => {
      assert.equal((await api.request('/api/auth/register', 'POST', account)).status, 201)
      return signIn(api, account)
    }),
  )
  const published = await api.request('/api/items', 'POST', paper, sellerCookie)
  assert.equal(published.status, 201)
  const item = await published.json()
  return { sellerCookie, buyerCookie, outsiderCookie, item }
}

test('locks price and stock, releases cancelled orders and completes after both confirmations', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())
  const { sellerCookie, buyerCookie, outsiderCookie, item } = await marketFixture(api)
  const orderBody = { itemId: item.id, expectedPriceCents: 1 }
  const place = (cookie: string) => api.request('/api/orders', 'POST', orderBody, cookie)
  const price = (cookie: string) => api.request('/api/items/' + item.id + '/price', 'PATCH', { priceCents: 200 }, cookie)
  const action = (id: string, kind: string, cookie: string) => api.request('/api/orders/' + id + '/' + kind, 'POST', {}, cookie)
  const status = async () => (await (await api.request('/api/items/' + item.id)).json()).status

  assert.equal((await place(sellerCookie)).status, 403)
  assert.equal((await price(buyerCookie)).status, 403)
  const attempts = await Promise.all([place(buyerCookie), place(outsiderCookie)])
  assert.deepEqual(attempts.map((response) => response.status).sort(), [201, 409])
  const firstOrder = await attempts.find((response) => response.ok)!.json()
  const winningCookie = attempts[0].ok ? buyerCookie : outsiderCookie
  const otherCookie = attempts[0].ok ? outsiderCookie : buyerCookie
  assert.equal(firstOrder.priceCents, 1)
  assert.equal(await status(), 'reserved')
  assert.equal((await price(sellerCookie)).status, 409)
  assert.equal((await action(firstOrder.id, 'cancel', otherCookie)).status, 404)
  assert.equal((await (await action(firstOrder.id, 'confirm', winningCookie)).json()).status, 'pending')
  const listings = async () => (await api.request('/api/items')).json()
  assert.equal((await listings())[0].status, 'reserved')
  assert.equal((await (await action(firstOrder.id, 'cancel', sellerCookie)).json()).status, 'cancelled')
  assert.equal(await status(), 'available')
  assert.equal((await listings())[0].status, 'available')
  assert.equal((await price(sellerCookie)).status, 200)
  assert.equal((await place(otherCookie)).status, 409)

  const secondOrder = await (await api.request('/api/orders', 'POST', { ...orderBody, expectedPriceCents: 200 }, otherCookie)).json()
  assert.equal(secondOrder.priceCents, 200)
  const stream = await api.request('/api/listing-events')
  const reader = stream.body!.getReader()
  const timeout = setTimeout(() => void reader.cancel(), 5000)
  t.after(() => clearTimeout(timeout))
  await reader.read()
  const confirmations = await Promise.all([action(secondOrder.id, 'confirm', sellerCookie), action(secondOrder.id, 'confirm', otherCookie)])
  const secondStates = await Promise.all(confirmations.map(async (response) => (await response.json()).status))
  assert.deepEqual(secondStates.sort(), ['completed', 'pending'])
  assert.equal(await status(), 'sold')
  assert.match(new TextDecoder().decode((await reader.read()).value), /data: refresh/)
  await reader.cancel()
  assert.deepEqual(await listings(), [])
  assert.deepEqual(await (await api.request('/api/items?category=study&q=' + encodeURIComponent(paper.title))).json(), [])
  const mine = await (await api.request('/api/me/items', 'GET', undefined, sellerCookie)).json()
  assert.equal(mine[0].status, 'sold')
  assert.equal(mine[0].completedSale, true)
  assert.equal((await api.request('/api/items/' + item.id, 'PATCH', { status: 'available' }, sellerCookie)).status, 409)
  assert.equal((await action(secondOrder.id, 'cancel', sellerCookie)).status, 409)
  assert.equal((await api.request('/api/orders', 'POST', { ...orderBody, expectedPriceCents: 200 }, winningCookie)).status, 409)
  const sellerOrders = await (await api.request('/api/orders', 'GET', undefined, sellerCookie)).json()
  assert.equal(sellerOrders.find((order: { id: string }) => order.id === firstOrder.id).status, 'cancelled')
})

test('stores a private chat, pushes updates and counts unread messages', { timeout: 10000 }, async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())
  const { sellerCookie, buyerCookie, outsiderCookie, item } = await marketFixture(api)
  const startChat = () => api.request('/api/chats', 'POST', { itemId: item.id }, buyerCookie)
  const started = await startChat()
  assert.equal(started.status, 201)
  const { id } = await started.json()
  assert.equal((await (await startChat()).json()).id, id)
  assert.equal((await api.request('/api/chats/' + id, 'GET', undefined, outsiderCookie)).status, 404)
  assert.equal((await api.request('/api/chats/' + id + '/messages', 'POST', { text: '无权发送' }, outsiderCookie)).status, 404)
  assert.equal((await api.request('/api/chat/events')).status, 401)

  const stream = await api.request('/api/chat/events', 'GET', undefined, sellerCookie)
  assert.equal(stream.status, 200)
  assert.match(stream.headers.get('Content-Type')!, /text\/event-stream/)
  const reader = stream.body!.getReader()
  try {
    const decoder = new TextDecoder()
    assert.match(decoder.decode((await reader.read()).value), /data: ready/)
    const message = await api.request('/api/chats/' + id + '/messages', 'POST', { text: '可以面交吗？' }, buyerCookie)
    assert.equal(message.status, 201)
    assert.match(decoder.decode((await reader.read()).value), /data: update/)
    const chat = await (await api.request('/api/chats/' + id, 'GET', undefined, sellerCookie)).json()
    assert.equal(chat.messages[0].text, '可以面交吗？')
    assert.equal((await (await api.request('/api/chat/unread', 'GET', undefined, sellerCookie)).json()).count, 1)
    assert.equal((await api.request('/api/chats/' + id + '/read', 'POST', { messageId: chat.messages[0].id }, sellerCookie)).status, 200)
    assert.equal((await (await api.request('/api/chat/unread', 'GET', undefined, sellerCookie)).json()).count, 0)
  } finally {
    await reader.cancel()
  }
})

test('accepts one review per party for a completed order and lists it for the recipient', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())
  const { sellerCookie, buyerCookie, outsiderCookie, item } = await marketFixture(api)
  const created = await api.request('/api/orders', 'POST', { itemId: item.id, expectedPriceCents: 1 }, buyerCookie)
  assert.equal(created.status, 201)
  const order = await created.json()
  const review = (cookie: string, rating = 5) => api.request('/api/orders/' + order.id + '/reviews', 'POST', { rating, content: '沟通顺畅' }, cookie)
  assert.equal((await review(buyerCookie)).status, 409)
  assert.equal((await api.request('/api/orders/' + order.id + '/confirm', 'POST', {}, sellerCookie)).status, 200)
  assert.equal((await api.request('/api/orders/' + order.id + '/confirm', 'POST', {}, buyerCookie)).status, 200)
  assert.equal((await review(outsiderCookie)).status, 404)
  assert.equal((await review(buyerCookie, 6)).status, 400)
  assert.equal((await review(buyerCookie)).status, 201)
  assert.equal((await review(buyerCookie)).status, 409)
  assert.equal((await review(sellerCookie, 4)).status, 201)
  const profile = await (await api.request('/api/profiles/' + item.sellerId)).json()
  assert.equal(profile.reviews.length, 1)
  assert.equal(profile.reviews[0].reviewerUsername, buyer.username)
  assert.equal(profile.reviews[0].rating, 5)
  const buyerProfile = await (await api.request('/api/profiles/' + order.buyerId)).json()
  assert.equal(buyerProfile.reviews[0].rating, 4)
})

test('registers and authenticates a user, then revokes the session on logout', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())

  const registration = await api.request('/api/auth/register', 'POST', seller)
  assert.equal(registration.status, 201)
  const user = await registration.json()
  assert.deepEqual(user, { id: user.id, username: seller.username })
  assert.equal(typeof user.id, 'string')
  const registrationCookie = registration.headers.get('Set-Cookie')
  assert(registrationCookie && registrationCookie.includes('HttpOnly'))
  const registeredMe = await api.request('/api/auth/me', 'GET', undefined, registrationCookie.split(';', 1)[0])
  assert.equal(registeredMe.status, 200)
  assert.deepEqual(await registeredMe.json(), user)
  assert.equal((await api.request('/api/auth/register', 'POST', seller)).status, 409)
  assert.equal((await api.request('/api/auth/login', 'POST', { ...seller, password: 'wrong-password' })).status, 401)

  const cookie = await signIn(api)
  const me = await api.request('/api/auth/me', 'GET', undefined, cookie)
  assert.equal(me.status, 200)
  assert.deepEqual(await me.json(), user)
  assert.equal((await api.request('/api/auth/logout', 'POST', undefined, cookie)).status, 204)
  assert.equal(await (await api.request('/api/auth/me', 'GET', undefined, cookie)).json(), null)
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

test('filters listings by min and max price', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())
  const { sellerCookie } = await marketFixture(api)

  for (const price of [100, 500, 1000]) {
    const response = await api.request(
      '/api/items',
      'POST',
      { ...paper, title: `价格测试 ${price}`, price },
      sellerCookie,
    )
    assert.equal(response.status, 201)
  }

  const inRange = await (await api.request('/api/items?minPrice=100&maxPrice=500')).json()
  assert.deepEqual(
    inRange.map((item: { price: number }) => item.price).sort((a: number, b: number) => a - b),
    [100, 500],
  )

  const expensive = await (await api.request('/api/items?minPrice=1000')).json()
  assert.deepEqual(
    expensive.map((item: { price: number }) => item.price),
    [1000],
  )

  assert.equal((await api.request('/api/items?minPrice=abc')).status, 400)
  assert.equal((await api.request('/api/items?minPrice=500&maxPrice=100')).status, 400)
})

test('supports pagination and seller item management', async (t) => {
  const api = await serve(':memory:')
  t.after(() => api.close())
  const { sellerCookie, buyerCookie, item } = await marketFixture(api)

  for (const [index, title] of ['商品甲', '商品乙', '商品丙'].entries()) {
    const response = await api.request(
      '/api/items',
      'POST',
      { ...paper, title, price: 10 + index },
      sellerCookie,
    )
    assert.equal(response.status, 201)
  }

  const page1 = await (await api.request('/api/items?limit=2&offset=0')).json()
  assert.equal(page1.length, 2)
  const page2 = await (await api.request('/api/items?limit=2&offset=2')).json()
  assert.equal(page2.length, 2)
  const ids = [...page1, ...page2].map((entry: { id: string }) => entry.id)
  assert.equal(new Set(ids).size, 4)
  assert.equal((await api.request('/api/items?limit=abc')).status, 400)

  const edited = await api.request('/api/items/' + item.id, 'PATCH', { title: '新标题', price: 12.5 }, sellerCookie)
  assert.equal(edited.status, 200)
  const editedBody = await edited.json()
  assert.equal(editedBody.title, '新标题')
  assert.equal(editedBody.price, 12.5)
  assert.equal((await api.request('/api/items/' + item.id, 'PATCH', { title: '越权' }, buyerCookie)).status, 403)

  const sold = await api.request('/api/items/' + item.id, 'PATCH', { status: 'sold' }, sellerCookie)
  assert.equal((await sold.json()).status, 'sold')
  await api.request('/api/items/' + item.id, 'PATCH', { status: 'available' }, sellerCookie)

  const order = await api.request('/api/orders', 'POST', { itemId: item.id, expectedPriceCents: 1250 }, buyerCookie)
  assert.equal(order.status, 201)
  assert.equal((await api.request('/api/items/' + item.id, 'PATCH', { title: '交易中修改' }, sellerCookie)).status, 409)
  assert.equal((await api.request('/api/items/' + item.id, 'DELETE', undefined, sellerCookie)).status, 409)

  const fresh = await (await api.request('/api/items', 'POST', { ...paper, title: '待删除商品', price: 5 }, sellerCookie)).json()
  assert.equal((await api.request('/api/items/' + fresh.id, 'DELETE', undefined, sellerCookie)).status, 204)
  assert.equal((await api.request('/api/items/' + fresh.id)).status, 404)
})
