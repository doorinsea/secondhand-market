import type { CreateItemInput, Item } from '../types'
import type { ListQuery } from './index'

type PublishProduct = Omit<CreateItemInput, 'images'> & { images: Blob[] }

export class ProductError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + path, { ...options, credentials: 'same-origin' })
  if (response.ok) {
    if (response.status === 204) return undefined as T
    return response.json()
  }

  const payload = await response.json().catch(() => null)
  const message: unknown = payload?.error?.message
  throw new ProductError(
    response.status,
    typeof message === 'string' ? message : '暂时无法连接服务，请稍后重试。',
  )
}

export const productApi = {
  list({ category, q, minPrice, maxPrice, limit, offset }: ListQuery, signal: AbortSignal) {
    const query = new URLSearchParams()
    if (category && category !== 'all') query.set('category', category)
    if (q) query.set('q', q)
    if (minPrice && minPrice > 0) query.set('minPrice', String(minPrice))
    if (maxPrice && maxPrice > 0) query.set('maxPrice', String(maxPrice))
    if (limit && limit > 0) query.set('limit', String(limit))
    if (offset && offset > 0) query.set('offset', String(offset))
    return request<Item[]>('/items?' + query, { signal })
  },
  get(id: string, signal: AbortSignal) {
    return request<Item>('/items/' + encodeURIComponent(id), { signal })
  },
  mine(signal: AbortSignal) {
    return request<Item[]>('/me/items', { signal })
  },
  create({ images, ...fields }: PublishProduct) {
    const body = new FormData()
    for (const [name, value] of Object.entries(fields)) {
      if (value !== undefined) body.set(name, String(value))
    }
    images.forEach((image, index) => body.append('images', image, `photo-${index + 1}.jpg`))
    return request<Item>('/items', { method: 'POST', body })
  },
  update(
    id: string,
    input: Partial<
      Pick<Item, 'title' | 'description' | 'price' | 'category' | 'condition' | 'contact' | 'status'>
    >,
  ) {
    return request<Item>('/items/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  },
  remove(id: string) {
    return request<void>('/items/' + encodeURIComponent(id), { method: 'DELETE' })
  },
}

export function productErrorMessage(error: unknown) {
  return error instanceof ProductError ? error.message : '暂时无法连接服务，请稍后重试。'
}
