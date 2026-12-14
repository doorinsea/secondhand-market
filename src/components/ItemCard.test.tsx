import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Item } from '../types'
import { ItemCard } from './ItemCard'

const item: Item = {
  id: 'seed-1',
  title: '测试降噪耳机',
  description: '成色很好',
  price: 99,
  category: 'digital',
  condition: 'good',
  images: [],
  cover: '🎧',
  seller: '小鹿',
  sellerId: 'u-xiaolu',
  sellerAvatar: '🦌',
  likes: 3,
  status: 'available',
  createdAt: Date.now(),
}

function renderCard(entry: Item) {
  return render(
    <MemoryRouter>
      <ItemCard item={entry} />
    </MemoryRouter>,
  )
}

describe('ItemCard', () => {
  it('renders title, price and detail link', () => {
    renderCard(item)
    expect(screen.getByText('测试降噪耳机')).toBeInTheDocument()
    expect(screen.getByText(/99/)).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/item/seed-1')
  })

  it('shows the sold stamp for sold items', () => {
    renderCard({ ...item, status: 'sold' })
    expect(screen.getAllByText('已售出').length).toBeGreaterThan(0)
  })

  it('links to the demo detail page when demo is set', () => {
    render(
      <MemoryRouter>
        <ItemCard item={item} demo />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link')).toHaveAttribute('href', '/demo/item/seed-1')
  })
})
