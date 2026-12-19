import { useState, type ImgHTMLAttributes, type ReactNode } from 'react'

interface FadeImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string
  alt: string
  fallback?: ReactNode
  wrapperClassName?: string
}

/**
 * 图片加载完成前保持透明（露出父容器的渐变占位），加载后淡入；
 * 加载失败时渲染 fallback 占位。
 */
export function FadeImage({
  src,
  alt,
  fallback,
  className = '',
  wrapperClassName = '',
  ...rest
}: FadeImageProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className={`flex items-center justify-center text-3xl ${wrapperClassName}`}>
        {fallback ?? '🖼️'}
      </div>
    )
  }

  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={(event) => {
        const photo = event.currentTarget
        if (photo.naturalWidth === 1 && photo.naturalHeight === 1) {
          setFailed(true)
          return
        }
        setLoaded(true)
        rest.onLoad?.(event)
      }}
      onError={(event) => {
        setFailed(true)
        rest.onError?.(event)
      }}
      className={`${className} transition-opacity duration-500 ${
        loaded ? 'opacity-100' : 'opacity-0'
      }`}
    />
  )
}
