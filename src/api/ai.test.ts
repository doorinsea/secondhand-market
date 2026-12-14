import { afterEach, describe, expect, it, vi } from 'vitest'
import { aiApi } from './ai'

describe('aiApi', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('posts the search scene and returns the parsed result', async () => {
    const result = {
      category: 'digital',
      keyword: '降噪耳机',
      minPrice: 0,
      maxPrice: 500,
      provider: 'dashscope',
    }
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(result), { status: 200 }))

    const parsed = await aiApi.search('500 以内的降噪耳机')

    expect(parsed).toEqual(result)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/chat',
      expect.objectContaining({ method: 'POST' }),
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(body).toEqual({ scene: 'search', payload: { query: '500 以内的降噪耳机' } })
  })

  it('throws the server message when the endpoint fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: '请输入搜索内容' } }), { status: 400 }),
    )

    await expect(aiApi.search('')).rejects.toThrow('请输入搜索内容')
  })
})
