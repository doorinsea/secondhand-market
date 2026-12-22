import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { aiApi } from '../api/ai'
import { productApi, productErrorMessage } from '../api/products'
import { useToast } from '../components/Toast'
import { useAuth } from '../store/AuthContext'
import {
  CATEGORIES,
  categoryMeta,
  CONDITIONS,
  type Category,
  type Condition,
} from '../types'

const MAX_IMAGES = 9

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const maxEdge = 900
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  try {
    if (!context) throw new Error('当前浏览器不支持图片处理')
    context.drawImage(bitmap, 0, 0, width, height)
  } finally {
    bitmap.close()
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('图片压缩失败')), 'image/jpeg', 0.72)
  })
}

function PhotoPreview({ photo, index }: { photo: Blob; index: number }) {
  const [source, setSource] = useState<string>()
  useEffect(() => {
    const preview = URL.createObjectURL(photo)
    setSource(preview)
    return () => URL.revokeObjectURL(preview)
  }, [photo])
  return <img src={source} alt={`上传的图片 ${index + 1}`} className="h-full w-full object-cover" />
}

export function Publish() {
  const navigate = useNavigate()
  const { show } = useToast()
  const { user, loading, sessionError } = useAuth()

  const [images, setImages] = useState<Blob[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState<Category | null>(null)
  const [condition, setCondition] = useState<Condition>('like-new')
  const [contact, setContact] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [processingImages, setProcessingImages] = useState(false)
  const [imageProgress, setImageProgress] = useState<{ done: number; total: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || processingImages || submitting) return
    const remain = MAX_IMAGES - images.length
    if (remain <= 0) {
      show('最多上传 9 张图片')
      return
    }
    const picked = Array.from(fileList).slice(0, remain)
    setProcessingImages(true)
    setImageProgress({ done: 0, total: picked.length })
    try {
      const results: Blob[] = []
      for (let index = 0; index < picked.length; index += 1) {
        results.push(await compressImage(picked[index]))
        setImageProgress({ done: index + 1, total: picked.length })
      }
      setImages((prev) => [...prev, ...results])
    } catch {
      show('图片处理失败，换一张试试')
    } finally {
      setProcessingImages(false)
      setImageProgress(null)
    }
  }

  async function handleAiPublish() {
    if (!title.trim() || aiLoading || submitting) return
    setAiLoading(true)
    setError(null)
    try {
      const result = await aiApi.publish(title.trim())
      if (result.description) setDescription(result.description)
      if (result.priceLow > 0) {
        setPrice(String(Math.round((result.priceLow + result.priceHigh) / 2)))
      }
      setCategory(result.category)
      setCondition(result.condition)
      show(result.provider === 'fallback' ? 'AI 暂不可用，已用模板生成' : 'AI 已填好草稿，可以再改')
    } catch (cause) {
      show(cause instanceof Error ? cause.message : 'AI 生成失败')
    } finally {
      setAiLoading(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!user || submitting || processingImages) return
    setError(null)

    if (!title.trim()) {
      setError('先给闲置起个标题')
      return
    }
    if (!category) {
      setError('选一个分类')
      return
    }
    const priceText = price.trim()
    const priceValue = Number(priceText)
    if (!/^\d+(?:\.\d{1,2})?$/.test(priceText) || priceValue <= 0 || !Number.isSafeInteger(Math.round(priceValue * 100))) {
      setError('请填写大于 0、最多两位小数的价格')
      return
    }

    setSubmitting(true)
    try {
      await productApi.create({
        title: title.trim(),
        description: description.trim(),
        price: priceValue,
        category,
        condition,
        images,
        cover: categoryMeta(category).emoji,
        contact: contact.trim() || undefined,
      })
      show('发布成功，已经在首页啦')
      navigate('/')
    } catch (error) {
      setError(productErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <div className="pb-6">
      <header className="sticky top-0 lg:top-16 z-30 flex items-center gap-2 border-b border-black/5 bg-white/95 px-3 py-2.5 pt-[calc(env(safe-area-inset-top)+0.5rem)] backdrop-blur">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="返回"
          className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
        >
          ←
        </button>
        <h1 className="flex-1 text-center text-base font-semibold">发布闲置</h1>
        <div className="w-9" />
      </header>

      {!user ? (
        <section className="m-3 rounded-2xl bg-white p-5 text-sm">
          {loading ? <p role="status">正在检查登录状态…</p> : (
            <>
              {sessionError && <p role="alert" className="mb-3 text-red-700">{sessionError}</p>}
              <Link to="/login" state={{ returnTo: '/publish' }} className="inline-block rounded-full bg-brand px-5 py-2 font-semibold">
                登录后发布
              </Link>
            </>
          )}
        </section>
      ) : <form onSubmit={handleSubmit} className="space-y-3 p-3 lg:mx-auto lg:grid lg:max-w-[1320px] lg:grid-cols-[5fr_6fr] lg:gap-4 lg:space-y-0 lg:p-6 lg:[&>:not(:first-child)]:col-start-2 lg:[&>*]:min-w-0">
        <section
          className={`lg:col-start-1 lg:row-start-1 lg:row-span-7 lg:self-start rounded-2xl bg-white p-3 transition ${
            dragOver ? 'ring-2 ring-brand' : ''
          }`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragOver(false)
            void handleFiles(event.dataTransfer.files)
          }}
        >
          <div className="grid grid-cols-3 gap-2">
            {images.map((photo, index) => (
              <div
                key={index}
                className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100"
              >
                <PhotoPreview photo={photo} index={index} />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== index))}
                  aria-label="删除这张图片"
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[10px] leading-none text-white"
                >
                  ×
                </button>
                {index === 0 && (
                  <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1 py-0.5 text-[9px] text-white">
                    封面
                  </span>
                )}
              </div>
            ))}

            {images.length < MAX_IMAGES && (
              <button
                type="button"
                disabled={submitting || processingImages}
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400"
              >
                <span className="text-2xl leading-none">＋</span>
                <span className="text-[11px]">添加图片</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              void handleFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <p className="mt-2 text-[11px] text-neutral-400">
            最多 9 张，第一张用作封面。图片可选，也可以直接拖图片到这里。
          </p>
          {imageProgress && (
            <p role="status" className="mt-1 text-[11px] font-medium text-neutral-600">
              正在处理图片 {imageProgress.done}/{imageProgress.total}…
            </p>
          )}
        </section>

        <section className="space-y-3 rounded-2xl bg-white p-4">
          <label className="block">
            <span className="text-sm font-medium">标题</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={40}
              placeholder="例如：iPad Air 4 64G 深空灰"
              className="mt-1.5 w-full rounded-xl bg-neutral-50 px-3 py-2.5 text-sm outline-none ring-1 ring-transparent focus:ring-black/10"
            />
            <span className="mt-1 block text-right text-[10px] text-neutral-400">
              {title.length}/40
            </span>
          </label>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!title.trim() || aiLoading || submitting}
              onClick={() => void handleAiPublish()}
              className="rounded-full bg-gradient-to-r from-violet-500 to-sky-500 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              {aiLoading ? '生成中…' : '✨ AI 帮我写'}
            </button>
            <span className="text-[10px] text-neutral-400">
              自动填好描述、参考价、分类和成色
            </span>
          </div>

          <label className="block">
            <span className="text-sm font-medium">描述</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              maxLength={500}
              placeholder="成色、入手时间、使用情况、交易方式…"
              className="mt-1.5 w-full resize-none rounded-xl bg-neutral-50 px-3 py-2.5 text-sm outline-none ring-1 ring-transparent focus:ring-black/10"
            />
          </label>
        </section>

        <section className="rounded-2xl bg-white p-4">
          <h2 className="text-sm font-medium">分类</h2>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCategory(entry.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs transition ${
                  category === entry.id
                    ? 'border-black bg-black text-white'
                    : 'border-black/10 bg-white text-neutral-600'
                }`}
              >
                <span className="text-lg" aria-hidden>
                  {entry.emoji}
                </span>
                {entry.label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4">
          <h2 className="text-sm font-medium">价格</h2>
          <div className="mt-2 flex items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2.5">
            <span className="text-sm text-neutral-400">¥</span>
            <input
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              className="w-full bg-transparent text-lg font-semibold outline-none placeholder:font-normal placeholder:text-neutral-300"
            />
          </div>

          <h2 className="mt-4 text-sm font-medium">成色</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {CONDITIONS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setCondition(entry.id)}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  condition === entry.id
                    ? 'border-black bg-black text-white'
                    : 'border-black/10 text-neutral-600'
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4">
          <h2 className="text-sm font-medium">联系方式（可选）</h2>
          <input
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            maxLength={40}
            placeholder="微信 / 手机号，选填"
            className="mt-2 w-full rounded-xl bg-neutral-50 px-3 py-2.5 text-sm outline-none ring-1 ring-transparent focus:ring-black/10"
          />
          <p className="mt-1.5 text-[11px] leading-5 text-neutral-400">
            填写后会公开显示在商品详情页。
          </p>
        </section>

        {error && <p role="alert" className="px-1 text-xs text-red-500">{error}</p>}

        <button
          type="submit"
          disabled={submitting || processingImages}
          className="w-full rounded-full bg-brand py-3 text-sm font-bold text-black transition disabled:opacity-60"
        >
          {submitting ? '发布中…' : processingImages ? '图片处理中…' : '发布'}
        </button>

        <p className="pb-2 text-center text-[10px] text-neutral-400">
          发布即表示同意《闲置交易公约》（演示）
        </p>
      </form>}
    </div>
  )
}
