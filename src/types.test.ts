import { describe, expect, it } from 'vitest'
import { creditOf } from './types'

describe('creditOf', () => {
  it('treats a new account as 新人', () => {
    const info = creditOf({
      soldCount: 0,
      reviewCount: 0,
      goodRate: 1,
      avgRating: 5,
      responseMinutes: 30,
    })
    expect(info.level).toBe('新人')
    expect(info.score).toBe(55)
  })

  it('crowns high-volume sellers as 金牌卖家', () => {
    const info = creditOf({
      soldCount: 46,
      reviewCount: 38,
      goodRate: 0.96,
      avgRating: 4.8,
      responseMinutes: 3,
    })
    expect(info.level).toBe('金牌卖家')
    expect(info.score).toBe(100)
  })

  it('marks mid sellers as 信誉优秀', () => {
    const info = creditOf({
      soldCount: 10,
      reviewCount: 5,
      goodRate: 1,
      avgRating: 5,
      responseMinutes: 8,
    })
    expect(info.level).toBe('信誉优秀')
  })

  it('marks low-score sellers as 信誉良好', () => {
    const info = creditOf({
      soldCount: 2,
      reviewCount: 2,
      goodRate: 0.5,
      avgRating: 3,
      responseMinutes: 20,
    })
    expect(info.level).toBe('信誉良好')
  })

  it('never exceeds 100', () => {
    const info = creditOf({
      soldCount: 999,
      reviewCount: 999,
      goodRate: 1,
      avgRating: 5,
      responseMinutes: 1,
    })
    expect(info.score).toBe(100)
  })
})
