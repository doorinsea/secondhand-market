import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon = '🫙',
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`pop-in rounded-2xl bg-white px-6 py-12 text-center ${className}`}>
      <p className="flex justify-center text-4xl" aria-hidden>
        {icon}
      </p>
      <p className="mt-3 text-sm font-medium text-neutral-700">{title}</p>
      {description && <p className="mt-1 text-xs leading-5 text-neutral-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
