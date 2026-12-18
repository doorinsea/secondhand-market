export type AiProvider = 'dashscope' | 'local' | 'fallback'

export interface AiPublishResult {
  description: string
  priceLow: number
  priceHigh: number
  category: 'life' | 'digital' | 'study' | 'other'
  condition: 'new' | 'like-new' | 'good' | 'fair'
  provider: AiProvider
}

export interface AiBargainResult {
  lines: string[]
  provider: AiProvider
}

export interface AiSearchResult {
  category: 'life' | 'digital' | 'study' | 'other' | null
  keyword: string
  minPrice: number
  maxPrice: number
  provider: AiProvider
}

async function chat<T>(scene: string, payload: unknown): Promise<T> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scene, payload }),
  })

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as
      | { error?: { message?: string } }
      | null
    throw new Error(data?.error?.message ?? 'AI 服务暂时不可用')
  }

  return (await response.json()) as T
}

export const aiApi = {
  /** 发布助手：根据标题生成描述、价格区间、分类和成色 */
  publish: (title: string) => chat<AiPublishResult>('publish', { title }),
  /** 沟通助手：生成砍价 / 回复话术 */
  bargain: (payload: { title: string; price: number; role: 'buyer' | 'seller' }) =>
    chat<AiBargainResult>('bargain', payload),
  /** 搜索助手：把自然语言转成分类、关键词和价格区间 */
  search: (query: string) => chat<AiSearchResult>('search', { query }),
}
