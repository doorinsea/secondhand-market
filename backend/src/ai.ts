import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Router } from 'express'
import { sendError } from './http.ts'

const DEFAULT_CHAT_URL =
  'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
const DEFAULT_MODEL = 'qwen-flash'
const TIMEOUT_MS = 12000

function chatConfig() {
  const url = process.env.MARKET_AI_BASE_URL?.trim() || DEFAULT_CHAT_URL
  const model = process.env.MARKET_AI_MODEL?.trim() || DEFAULT_MODEL
  const local = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/.test(url)
  return { url, model, local }
}

function providerOf(): 'dashscope' | 'local' {
  return chatConfig().local ? 'local' : 'dashscope'
}

const categories = new Set(['life', 'digital', 'study', 'other'])
const conditions = new Set(['new', 'like-new', 'good', 'fair'])

type PublishResult = {
  description: string
  priceLow: number
  priceHigh: number
  category: 'life' | 'digital' | 'study' | 'other'
  condition: 'new' | 'like-new' | 'good' | 'fair'
  provider: 'dashscope' | 'local' | 'fallback'
}

type BargainResult = {
  lines: string[]
  provider: 'dashscope' | 'local' | 'fallback'
}

type SearchResult = {
  category: 'life' | 'digital' | 'study' | 'other' | null
  keyword: string
  minPrice: number
  maxPrice: number
  provider: 'dashscope' | 'local' | 'fallback'
}

async function readDashscopeKey(): Promise<string | null> {
  if (process.env.DASHSCOPE_API_KEY) return process.env.DASHSCOPE_API_KEY
  const candidates = [join(homedir(), 'AppData', 'Roaming', 'see', 'config.env')]
  for (const path of candidates) {
    try {
      const text = await readFile(path, 'utf8')
      const match = /^DASHSCOPE_API_KEY=(.+)$/m.exec(text)
      const value = match?.[1]?.trim()
      if (value) return value
    } catch {
      // 忽略不存在的配置文件
    }
  }
  return null
}

/** 本地 Ollama / LM Studio 不需要 key；云端默认使用 DashScope 的 key */
async function resolveApiKey(): Promise<string | null> {
  const explicit = process.env.MARKET_AI_API_KEY?.trim()
  if (explicit) return explicit
  if (chatConfig().local) return 'local'
  return readDashscopeKey()
}

async function callModel(system: string, user: string, temperature = 0.7): Promise<string> {
  const key = await resolveApiKey()
  if (!key) throw new Error('missing AI API key')
  const { url, model } = chatConfig()

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature,
      max_tokens: 800,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (!response.ok) throw new Error(`model status ${response.status}`)
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('empty model response')
  }
  return content
}

function parseJson(text: string): Record<string, unknown> | null {
  const match = /\{[\s\S]*\}/.exec(text)
  if (!match) return null
  try {
    const value: unknown = JSON.parse(match[0])
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const publishSystem = `你是二手交易平台的发布助手。根据商品标题生成发布信息。
只输出一个 JSON 对象，不要 Markdown、不要解释：
{"description":"80-120 字中文描述，写清成色、使用情况、交易方式","priceLow":整数元,"priceHigh":整数元,"category":"life|digital|study|other","condition":"new|like-new|good|fair"}`

const bargainSystem = `你是二手交易平台的沟通助手。根据商品和用户身份，生成 3 条简短、礼貌、口语化的中文沟通话术，每条不超过 30 字。
只输出 JSON：{"lines":["...","...","..."]}`

const searchSystem = `你是二手交易平台的搜索助手。把用户的一句话需求转成筛选条件。
规则：
- category 只能从 life、digital、study、other 中选，无法判断时输出 null
- keyword 只保留商品关键词，去掉价格、交易方式等修饰词
- "500 以内 / 以下"表示 maxPrice=500；"100 到 300"表示 minPrice=100、maxPrice=300；没有价格限制时 minPrice 和 maxPrice 都输出 0
只输出 JSON：{"category":"...","keyword":"...","minPrice":0,"maxPrice":0}
示例：输入"500 以内能面交的降噪耳机"，输出 {"category":"digital","keyword":"降噪耳机","minPrice":0,"maxPrice":500}`

function fallbackPublish(title: string): Omit<PublishResult, 'provider'> {
  return {
    description: `${title}，自用闲置，成色良好，功能正常。支持同城自提，也可以邮寄，价格可小刀。`,
    priceLow: 20,
    priceHigh: 200,
    category: 'other',
    condition: 'good',
  }
}

async function handlePublish(title: string): Promise<PublishResult> {
  const raw = await callModel(publishSystem, `商品标题：${title}`)
  const parsed = parseJson(raw)
  const description =
    typeof parsed?.description === 'string' ? parsed.description.trim().slice(0, 500) : ''
  const priceLow = Number(parsed?.priceLow)
  const priceHigh = Number(parsed?.priceHigh)
  const category =
    typeof parsed?.category === 'string' && categories.has(parsed.category)
      ? (parsed.category as PublishResult['category'])
      : null
  const condition =
    typeof parsed?.condition === 'string' && conditions.has(parsed.condition)
      ? (parsed.condition as PublishResult['condition'])
      : null

  if (
    !description ||
    !Number.isFinite(priceLow) ||
    !Number.isFinite(priceHigh) ||
    priceLow <= 0 ||
    priceHigh < priceLow
  ) {
    return { ...fallbackPublish(title), provider: 'fallback' }
  }

  return {
    description,
    priceLow: Math.round(priceLow),
    priceHigh: Math.round(priceHigh),
    category: category ?? 'other',
    condition: condition ?? 'good',
    provider: providerOf(),
  }
}

function fallbackBargain(role: 'buyer' | 'seller'): BargainResult {
  const lines =
    role === 'buyer'
      ? ['你好，这件还在吗？', '价格还能小刀吗？', '可以同城面交验货吗？']
      : ['在的，成色和描述一致。', '可以小刀，诚心要再聊。', '支持当面验货，同城可自提。']
  return { lines, provider: 'fallback' }
}

function ruleSearch(query: string): SearchResult {
  const range = /(\d+)\s*(?:-|到|至)\s*(\d+)\s*(?:元|块)?/.exec(query)
  const max = /(\d+)\s*(?:元|块)?\s*(?:以内|以下|之内)/.exec(query)
  let minPrice = 0
  let maxPrice = 0
  if (range) {
    minPrice = Number(range[1])
    maxPrice = Number(range[2])
  } else if (max) {
    maxPrice = Number(max[1])
  }

  const keyword = query
    .replace(/(\d+)\s*(?:元|块)?\s*(?:以内|以下|之内)/g, ' ')
    .replace(/(\d+)\s*(?:-|到|至)\s*(\d+)\s*(?:元|块)?/g, ' ')
    .replace(/能面交|面交|自提|包邮|现货|求购|想买|有没有|收一个|元左右/g, ' ')
    .replace(/[，。！？、,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)

  const category = /耳机|手机|平板|电脑|键盘|相机|音响|显示器|ipad|iphone|macbook|switch/i.test(
    keyword,
  )
    ? 'digital'
    : /教材|书|资料|真题|笔记|课程|考研|日语|英语|四六级/.test(keyword)
      ? 'study'
      : /灯|桌|椅|床|柜|自行车|家电|锅|风扇|露营|帐篷/.test(keyword)
        ? 'life'
        : null

  return { category, keyword, minPrice, maxPrice, provider: 'fallback' }
}

async function handleSearch(query: string): Promise<SearchResult> {
  const rule = ruleSearch(query)
  let raw = ''
  try {
    raw = await callModel(searchSystem, `用户需求：${query}`, 0.2)
  } catch {
    return rule
  }

  const parsed = parseJson(raw)
  const modelCategory =
    typeof parsed?.category === 'string' && categories.has(parsed.category)
      ? (parsed.category as NonNullable<SearchResult['category']>)
      : null
  const modelKeyword =
    typeof parsed?.keyword === 'string' ? parsed.keyword.trim().slice(0, 40) : ''
  let modelMin = Number(parsed?.minPrice)
  let modelMax = Number(parsed?.maxPrice)
  if (!Number.isFinite(modelMin) || modelMin < 0) modelMin = 0
  if (!Number.isFinite(modelMax) || modelMax < 0) modelMax = 0
  if (modelMax > 0 && modelMin > modelMax) {
    ;[modelMin, modelMax] = [modelMax, modelMin]
  }

  return {
    category: modelCategory ?? rule.category,
    keyword:
      modelKeyword.replace(/^\d+\s*/, '').replace(/以内|以下|元|块/g, '').trim() || rule.keyword,
    minPrice: modelMin > 0 ? Math.round(modelMin) : rule.minPrice,
    maxPrice: modelMax > 0 ? Math.round(modelMax) : rule.maxPrice,
    provider: providerOf(),
  }
}

async function handleBargain(
  title: string,
  price: number,
  role: 'buyer' | 'seller',
): Promise<BargainResult> {
  const roleLabel = role === 'buyer' ? '买家' : '卖家'
  const raw = await callModel(
    bargainSystem,
    `商品：${title}\n价格：${price} 元\n身份：${roleLabel}`,
  )
  const parsed = parseJson(raw)
  const lines = Array.isArray(parsed?.lines)
    ? parsed.lines
        .filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
        .map((line) => line.trim().slice(0, 40))
        .slice(0, 3)
    : []

  if (lines.length === 0) return fallbackBargain(role)
  return { lines, provider: providerOf() }
}

export function createAiRouter() {
  const router = Router()

  router.get('/status', async (_req, res) => {
    const key = await resolveApiKey()
    const config = chatConfig()
    res.json({
      available: Boolean(key),
      model: config.model,
      provider: config.local ? 'local' : 'dashscope',
    })
  })

  router.post('/chat', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>
    const scene = body.scene
    const payload = (body.payload ?? {}) as Record<string, unknown>

    try {
      if (scene === 'publish') {
        const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 40) : ''
        if (!title) return sendError(res, 400, 'INVALID_TITLE', '请先填写商品标题')
        return res.json(await handlePublish(title))
      }

      if (scene === 'bargain') {
        const title =
          typeof payload.title === 'string' ? payload.title.trim().slice(0, 80) : ''
        const price = Number(payload.price)
        if (!title || !Number.isFinite(price) || price <= 0) {
          return sendError(res, 400, 'INVALID_PAYLOAD', '商品信息不完整')
        }
        const role = payload.role === 'seller' ? 'seller' : 'buyer'
        return res.json(await handleBargain(title, price, role))
      }

      if (scene === 'search') {
        const query =
          typeof payload.query === 'string' ? payload.query.trim().slice(0, 100) : ''
        if (!query) return sendError(res, 400, 'INVALID_QUERY', '请输入搜索内容')
        return res.json(await handleSearch(query))
      }

      return sendError(res, 400, 'INVALID_SCENE', '未知的 AI 场景')
    } catch {
      // 模型不可用时退回模板，保证页面始终可用
      if (scene === 'publish') {
        const title =
          typeof payload.title === 'string' && payload.title.trim()
            ? payload.title.trim().slice(0, 40)
            : '闲置'
        return res.json({ ...fallbackPublish(title), provider: 'fallback' })
      }
      if (scene === 'bargain') {
        const title =
          typeof payload.title === 'string' && payload.title.trim()
            ? payload.title.trim()
            : '商品'
        const price = Number(payload.price) || 0
        const role = payload.role === 'seller' ? 'seller' : 'buyer'
        return res.json({ ...fallbackBargain(role), provider: 'fallback' })
      }
      if (scene === 'search') {
        const query =
          typeof payload.query === 'string' && payload.query.trim()
            ? payload.query.trim()
            : ''
        return res.json(ruleSearch(query))
      }
      return sendError(res, 500, 'AI_ERROR', 'AI 服务暂时不可用')
    }
  })

  return router
}
