import type {
  Category,
  Conversation,
  CreateItemInput,
  Item,
  ItemStatus,
  Message,
  Review,
  ReviewInput,
  SellerProfile,
} from '../types'
import { mockChatApi, mockItemApi, mockSellerApi } from './mock'

export interface ListQuery {
  category?: Category | 'all'
  q?: string
  minPrice?: number
  maxPrice?: number
  limit?: number
  offset?: number
}

/** 演示页面使用的商品接口。实际商品页面由 products.ts 对接后端。 */
export interface ItemApi {
  /** 商品列表，支持分类筛选和关键词搜索 */
  list(query?: ListQuery): Promise<Item[]>
  /** 商品详情 */
  get(id: string): Promise<Item | undefined>
  /** 发布商品 */
  create(input: CreateItemInput): Promise<Item>
  /** 删除商品（仅本人发布的可删） */
  remove(id: string): Promise<void>
  /** “我想要”+1，返回更新后的商品 */
  like(id: string): Promise<Item | undefined>
  /** 卖家标记售出 / 重新上架 */
  updateStatus(id: string, status: ItemStatus): Promise<Item | undefined>
}

export interface ChatApi {
  /** 会话列表（按最后消息时间倒序） */
  conversations(): Promise<Conversation[]>
  /** 某个会话的全部消息 */
  messages(conversationId: string): Promise<Message[]>
  /** 买家点“联系卖家”：拿到或创建与商品卖家的会话 */
  ensure(itemId: string): Promise<Conversation>
  /** 发送一条消息 */
  send(conversationId: string, text: string): Promise<Message>
  /** 进入会话后清空未读 */
  markRead(conversationId: string): Promise<void>
  /** 全部未读数（底部导航红点用） */
  unreadCount(): Promise<number>
  /** 仅演示用：模拟对方自动回复，接真实后端后删除 */
  simulateReply(conversationId: string): Promise<Message | undefined>
}

export interface SellerApi {
  /** 卖家资料与交易统计（“我”的统计会根据已售出商品和返评实时计算） */
  get(id: string): Promise<SellerProfile | undefined>
  /** 卖家收到的评价（信用等级的数据来源） */
  reviews(sellerId: string): Promise<Review[]>
  /** 模拟买家返评：写入一条评价，信用分随之变化 */
  addReview(input: ReviewInput): Promise<Review>
}

export const itemApi: ItemApi = mockItemApi
export const chatApi: ChatApi = mockChatApi
export const sellerApi: SellerApi = mockSellerApi

export type {
  Category,
  Conversation,
  CreateItemInput,
  Item,
  ItemStatus,
  Message,
  Review,
  ReviewInput,
  SellerProfile,
}
