import { describe, expect, it } from 'vitest'
import { formatClock, formatListTime, formatPrice, timeAgo } from './utils'

describe('formatPrice', () => {
  it('keeps integer prices as-is', () => {
    expect(formatPrice(85)).toBe('85')
  })

  it('keeps two decimals for fractional prices', () => {
    expect(formatPrice(85.5)).toBe('85.50')
  })
})

describe('timeAgo', () => {
  it('shows 刚刚 for very recent timestamps', () => {
    expect(timeAgo(Date.now() - 1000)).toBe('刚刚')
  })

  it('shows minutes for timestamps within the hour', () => {
    expect(timeAgo(Date.now() - 5 * 60_000)).toBe('5 分钟前')
  })
})

describe('formatClock', () => {
  it('formats today as HH:mm', () => {
    const stamp = new Date()
    stamp.setHours(9, 5, 0, 0)
    expect(formatClock(stamp.getTime())).toMatch(/9:05/)
  })
})

describe('formatListTime', () => {
  it('shows 昨天 for yesterday', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    expect(formatListTime(yesterday.getTime())).toBe('昨天')
  })
})
