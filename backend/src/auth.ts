import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import type { CookieOptions, Request, Response } from 'express'
import { sendError } from './http.ts'

interface User {
  id: string
  username: string
}

interface StoredUser extends User {
  password_salt: string
  password_hash: string
}

const cookieName = 'market_session'
const sessionLifetime = 24 * 60 * 60 * 1000
const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'lax', path: '/api' }
const hashLength = 64

function passwordHash(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, hashLength, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}

function credentials(req: Request) {
  const { username, password }: Record<string, unknown> = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string') return null
  const name = username.trim().normalize('NFKC')
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(name) || password.length < 8 || password.length > 128) return null
  return { username: name, usernameKey: name.toLowerCase(), password }
}

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function startSession(db: DatabaseSync, req: Request, res: Response, user: User) {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR token_hash = ?').run(now, requestTokenHash(req))
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(tokenHash(token), user.id, now + sessionLifetime)
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime, secure: req.secure })
}

function requestTokenHash(req: Request) {
  const header = req.headers.cookie ?? ''
  const match = /(?:^|;\s*)market_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(header)
  return match ? tokenHash(match[1]) : null
}

export function sessionUser(db: DatabaseSync, req: Request): User | null {
  const hash = requestTokenHash(req)
  const user = hash && db.prepare(`
    SELECT users.id, users.username
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(hash, Date.now()) as User | undefined

  return user || null
}

export function requireUser(db: DatabaseSync, req: Request, res: Response): User | null {
  const user = sessionUser(db, req)
  if (user) return user
  sendError(res, 401, 'AUTH_REQUIRED', '请先登录')
  return null
}

export function createAuthRouter(db: DatabaseSync) {
  const router = Router()
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  router.post('/register', async (req, res) => {
    const input = credentials(req)
    if (!input) {
      return sendError(res, 400, 'INVALID_CREDENTIALS', '用户名需为 2–24 个字母、数字、下划线或连字符，密码需为 8–128 字符')
    }
    const id = randomUUID()
    const salt = randomBytes(16)
    const hash = await passwordHash(input.password, salt)
    const result = db.prepare(`
      INSERT INTO users (id, username, username_key, password_salt, password_hash)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(username_key) DO NOTHING
    `).run(id, input.username, input.usernameKey, salt.toString('hex'), hash.toString('hex'))

    if (result.changes === 0) return sendError(res, 409, 'USERNAME_TAKEN', '用户名已被使用')
    startSession(db, req, res, { id, username: input.username })
    res.status(201).json({ id, username: input.username })
  })

  router.post('/login', async (req, res) => {
    const input = credentials(req)
    if (!input) return sendError(res, 401, 'INVALID_LOGIN', '用户名或密码不正确')
    const user = db.prepare(`
      SELECT id, username, password_salt, password_hash FROM users WHERE username_key = ?
    `).get(input.usernameKey) as StoredUser | undefined

    const salt = user ? Buffer.from(user.password_salt, 'hex') : Buffer.alloc(16)
    const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(hashLength)
    const actual = await passwordHash(input.password, salt)
    if (!timingSafeEqual(actual, expected) || !user) {
      return sendError(res, 401, 'INVALID_LOGIN', '用户名或密码不正确')
    }

    startSession(db, req, res, user)
    res.json({ id: user.id, username: user.username })
  })

  router.get('/me', (req, res) => {
    const user = sessionUser(db, req)
    res.set('Cache-Control', 'no-store').json(user ?? null)
  })

  router.post('/logout', (req, res) => {
    const hash = requestTokenHash(req)
    if (hash) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash)
    res.clearCookie(cookieName, { ...cookieOptions, secure: req.secure })
    res.sendStatus(204)
  })

  return router
}
