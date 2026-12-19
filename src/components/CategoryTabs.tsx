import { CATEGORIES, type Category } from '../types'

interface CategoryTabsProps {
  value: Category | 'all'
  onChange: (value: Category | 'all') => void
}

const tabs = [{ id: 'all' as const, label: '全部' }, ...CATEGORIES]

export function CategoryTabs({ value, onChange }: CategoryTabsProps) {
  return (
    <div className="shelf-tabs">
      {tabs.map((tab) => {
        const active = value === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-pressed={active}
            className="shelf-tab"
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
