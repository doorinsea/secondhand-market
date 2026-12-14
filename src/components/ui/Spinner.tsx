interface SpinnerProps {
  className?: string
}

export function Spinner({ className = 'h-8 w-8' }: SpinnerProps) {
  return (
    <div
      className={`${className} animate-spin rounded-full border-2 border-neutral-200 border-t-black`}
      role="status"
      aria-label="加载中"
    />
  )
}
