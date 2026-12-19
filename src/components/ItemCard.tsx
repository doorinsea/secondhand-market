import { Mark } from '../components/Mark'
import { memo } from 'react'
import { Link } from 'react-router-dom'
import { categoryMeta, CONDITION_LABEL, ITEM_STATUS_LABEL, type Item } from '../types'
import { formatPrice } from '../utils'
import { FadeImage } from './ui/FadeImage'

export const ItemCard = memo(function ItemCard({
  item,
  demo = false,
}: {
  item: Item
  demo?: boolean
}) {
  const meta = categoryMeta(item.category)
  const cover = item.images[0]
  const sold = item.status === 'sold'
  const placeholder = <><Mark name={item.category} /><span>{meta.label}</span></>

  return (
    <Link
      to={`${demo ? '/demo' : ''}/item/${item.id}`}
      className="listing"
    >
      <div className="listing-image" data-category={item.category}>
        {cover ? (
          <FadeImage key={cover} src={cover} alt={item.title} className="h-full w-full object-cover"
            wrapperClassName="blank-cover" fallback={placeholder} />
        ) : (
          <div className="blank-cover">{placeholder}</div>
        )}
        <span className="condition">{CONDITION_LABEL[item.condition]}</span>
      </div>
      <div className="listing-copy">
        <h3 className="line-clamp-2">{item.title}</h3>
        <div className="listing-info">
          <strong><small>¥</small>{formatPrice(item.price)}</strong>
          <span>
            {demo && !sold ? `${item.likes} 人想要` : ITEM_STATUS_LABEL[item.status]}
          </span>
        </div>
      </div>
    </Link>
  )
})
