// Run after npm run build, using a temporary directory as the mounted volume.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('cloud serves SPA and API, shares listings and survives restart', async (t) => {
  const volume = await mkdtemp(join(tmpdir(), 'market-cloud-'))
  const port = '38157'
  let child
  async function stop() {
    if (child?.exitCode === null && !child.signalCode) {
      const closed = once(child, 'close')
      child.kill()
      await closed
    }
  }
  t.after(async () => {
    await stop()
    await rm(volume, { recursive: true, force: true })
  })
  async function start() {
    child = spawn(process.execPath, ['backend/src/server.ts'], {
      env: { ...process.env, MARKET_CLOUD: '1', RAILWAY_VOLUME_MOUNT_PATH: volume, PORT: port },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const [data] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(10000) })
    assert.match(data.toString(), /Market listening/)
  }
  const request = (path, body, cookie = '') => fetch('http://127.0.0.1:' + port + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https', cookie },
    body: JSON.stringify(body),
  })
  await start()
  assert.equal((await request('/healthz')).status, 200)
  assert.match(await (await request('/orders')).text(), /id="root"/)
  assert.equal((await request('/api/missing')).status, 404)
  assert.deepEqual(await (await request('/api/items')).json(), [])
  async function login(username) {
    const credentials = { username, password: 'test-only-password' }
    assert.equal((await request('/api/auth/register', credentials)).status, 201)
    const cookie = (await request('/api/auth/login', credentials)).headers.get('set-cookie')
    assert.match(cookie, /Secure/)
    return cookie.split(';')[0]
  }
  const seller = await login('seller')
  const buyer = await login('buyer')
  const item = { title: '课本', description: '测试教材', price: 5, category: 'study', condition: 'good', images: [] }
  assert.equal((await request('/api/items', item, seller)).status, 201)
  await stop()
  await start()
  const items = await (await request('/api/items', undefined, buyer)).json()
  assert.equal(items[0].title, item.title)
})
