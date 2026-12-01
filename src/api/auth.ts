export interface Account {
  id: string
  username: string
}

interface Credentials {
  username: string
  password: string
}

class AuthError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch('/api/auth/' + path, { ...options, credentials: 'same-origin' })
  if (response.ok) return response

  const payload = await response.json().catch(() => null)
  const message: unknown = payload?.error?.message
  throw new AuthError(
    response.status,
    typeof message === 'string' ? message : '暂时无法连接账户服务，请稍后重试。',
  )
}

function submit(path: 'register' | 'login', credentials: Credentials) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  }).then((response) => response.json() as Promise<Account>)
}

export const authApi = {
  register: (credentials: Credentials) => submit('register', credentials),
  login: (credentials: Credentials) => submit('login', credentials),
  async current(signal: AbortSignal): Promise<Account | null> {
    try {
      const response = await request('me', { signal })
      return await response.json() as Account
    } catch (error) {
      if (error instanceof AuthError && error.status === 401) return null
      throw error
    }
  },
  async logout() {
    await request('logout', { method: 'POST' })
  },
}

export function authErrorMessage(error: unknown) {
  return error instanceof AuthError
    ? error.message
    : '暂时无法连接账户服务，请稍后重试。'
}
