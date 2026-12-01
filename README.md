# 闲置换换 · 校园二手交易平台

校园闲置支持发布、浏览、联系卖家、下单和交易双方互评。

前端使用 React、Vite 和 TypeScript，后端使用 Express 和 SQLite。

## 启动

### 启动前端和后端

使用 Node.js 24，从项目根目录打开两个 PowerShell 窗口。在第一个窗口安装依赖并启动后端。

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix backend start
```

在第二个窗口安装依赖并启动前端。

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

用浏览器打开终端显示的地址，默认是 [http://127.0.0.1:5173](http://127.0.0.1:5173)。前端会将 `/api` 请求转给本机 3001 端口。

### 注册、发布和验证

1. 从「我的」进入注册，注册后用刚创建的账号登录。
2. 打开「发布」，填写商品标题、分类和价格。可选择最多 9 张图片，第一张用作封面。发布成功会回到首页。
3. 在首页按关键词和分类查找，点击卡片查看详情。在「我的 → 我的发布」检查商品归属。
4. 用 Chrome 无痕窗口打开同一个地址，搜索刚发布的商品。重启后端再刷新，核对商品和图片仍能打开。

账户和商品默认保存在 `backend/data/market.sqlite`。上传文件保存在 `backend/data/uploads/`，数据库保存图片访问地址。备份或迁移时保留两者。以前在演示页面发布、只保存在浏览器里的商品，可以用新发布页重新发布。

可用只读查询查看 `items` 表中的全部商品字段。命令见 [后端说明](backend/README.md#查看商品数据)。

### 体验聊天、下单和双方评价

1. 用两个浏览器窗口分别登录卖家和买家。卖家发布一件商品，买家从商品详情点「联系卖家」。卖家从底部「消息」打开会话。
2. 卖家在在售商品详情点「修改价格」。买家核对详情价后下单，商品进入「交易中」，订单保留当时的价格。
3. 双方从「我的 → 我的订单」查看订单。交易完成前任意一方可取消，商品恢复在售，订单保留为「已取消」。两边各点一次「确认交易」后，商品变为「已售出」。
4. 双方在完成的订单中各评价对方一次，选择 1–5 星并填写文字。个人主页显示收到的各条评价、平均分和评分人数，也可从「我的 → 收到的评价」查看。

聊天推送连接恢复后，页面会重新读取会话历史，以补上断开期间收到的消息。

### Windows 构建版预览

- 先启动后端，再从项目根目录运行 `npm.cmd run build`，然后双击 `打开预览.cmd`。
- 也可以从项目根目录执行下面的命令打开构建预览。

```bat
node serve.mjs --open
```

`npm run preview:open` 效果相同。默认端口 4173，端口被占用时可以用 `set PORT=4174` 换一个。停止服务按 `Ctrl+C`。

生产构建：

```bash
npm run build
npm run preview
```

> 如果 npm 的全局缓存在沙箱外不可写，用 `npm install --cache .npm-cache`。
> 如果 `vite` 因沙箱禁止 esbuild 子进程而报 `spawn EPERM`，在本地终端直接运行即可；也可以用 `node serve.mjs` 预览已构建的 `dist/`（带 SPA fallback）。

## 页面

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/` | 首页（购买流） | 搜索、分类筛选（全部 / 生活 / 数码 / 学习 / 其他）、双列商品流、已售出盖章 |
| `/item/:id` | 商品详情 | 查看商品与卖家，联系卖家、下单或修改自己在售商品的价格 |
| `/messages` | 消息列表 | 当前账户的会话和未读数 |
| `/chat/:id` | 聊天页 | 双方实时收发消息、查看历史和商品 |
| `/orders` | 我的订单 | 查看买入及卖出订单、确认交易、取消和评价 |
| `/user/:id` | 个人主页 | 用户名、收到的评分统计及评价 |
| `/publish` | 发布 | 登录后填写商品信息，选传图片 |
| `/mine` | 我的 | 登录、注册、退出、我的发布、我的订单和收到的评价 |

底部导航包含首页、消息、发布和我的。下面的截图来自初始演示版。

## 预览

| 首页 | 消息列表 |
| --- | --- |
| ![首页](screenshots/home.png) | ![消息](screenshots/messages.png) |

| 聊天页 | 个人主页 |
| --- | --- |
| ![聊天](screenshots/chat.png) | ![个人主页](screenshots/profile.png) |

| 商品详情（已售出） | 我的 |
| --- | --- |
| ![详情](screenshots/detail.png) | ![我的](screenshots/mine.png) |

| 评价后的信用 |
| --- |
| ![评价](screenshots/review.png) |

## 目录结构

```
src/
├── api/
│   ├── auth.ts         # 账户 API
│   ├── products.ts     # 商品和图片 API
│   ├── market.ts       # 订单、聊天与评价 API
│   ├── index.ts        # 演示页面接口
│   └── mock.ts         # localStorage 的 mock 实现
├── components/         # Layout / BottomNav / ItemCard / CategoryTabs / Toast
├── data/
│   ├── seed.ts         # 13 件演示商品（含 2 件已售出、1 件“我”发布的）
│   └── sellers.ts      # 13 个卖家资料 + 15 条买家评价
├── pages/              # Home / ItemDetail / Messages / Chat / UserProfile / Publish / Mine
├── store/              # 登录状态、商品请求、演示商品
├── types.ts            # 类型、分类/成色常量、信用等级计算
├── utils.ts            # 时间、价格格式化
├── App.tsx
├── main.tsx
└── index.css           # Tailwind 入口 + 主题色
```

## 前后端接口

当前账户、商品、订单、聊天和评价接口见 [后端说明](backend/README.md)。下面是初始演示版的接口和数据结构参考。

```ts
interface ItemApi {
  list(query?: { category?: Category | 'all'; q?: string }): Promise<Item[]>
  get(id: string): Promise<Item | undefined>
  create(input: CreateItemInput): Promise<Item>
  remove(id: string): Promise<void>
  like(id: string): Promise<Item | undefined>
  updateStatus(id: string, status: ItemStatus): Promise<Item | undefined>
}

interface ChatApi {
  conversations(): Promise<Conversation[]>
  messages(conversationId: string): Promise<Message[]>
  ensure(itemId: string): Promise<Conversation>      // 点“联系卖家”时拿到或创建会话
  send(conversationId: string, text: string): Promise<Message>
  markRead(conversationId: string): Promise<void>
  unreadCount(): Promise<number>
  simulateReply(conversationId: string): Promise<Message | undefined>  // 仅演示用，接后端后删掉
}

interface SellerApi {
  get(id: string): Promise<SellerProfile | undefined>
  reviews(sellerId: string): Promise<Review[]>
  addReview(input: ReviewInput): Promise<Review>   // 模拟买家返评，信用分随之更新
}
```

初始演示版的接口草案。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/items?category=digital&q=ipad` | 列表 / 搜索 |
| GET | `/api/items/:id` | 详情 |
| POST | `/api/items` | 发布 |
| DELETE | `/api/items/:id` | 删除 |
| POST | `/api/items/:id/like` | 我想要 +1 |
| PATCH | `/api/items/:id/status` | 标记售出 / 重新上架（body: `{ status }`） |
| GET | `/api/conversations` | 会话列表（带未读数） |
| GET | `/api/conversations/:id/messages` | 会话消息 |
| POST | `/api/conversations` | 创建会话（body: `{ itemId }`） |
| POST | `/api/conversations/:id/messages` | 发送消息（body: `{ text }`） |
| POST | `/api/conversations/:id/read` | 清空未读 |
| GET | `/api/users/:id` | 卖家资料与统计 |
| GET | `/api/users/:id/reviews` | 卖家收到的评价 |
| POST | `/api/users/:id/reviews` | 提交买家返评（演示用，body: `{ itemId, itemTitle, rating, content }`） |

### 数据结构

```ts
type Category = 'life' | 'digital' | 'study' | 'other'
type Condition = 'new' | 'like-new' | 'good' | 'fair'
type ItemStatus = 'available' | 'reserved' | 'sold'

interface Item {
  id: string
  title: string
  description: string
  price: number            // 元，最多两位小数
  category: Category       // 生活 / 数码 / 学习 / 其他
  condition: Condition     // 全新 / 几乎全新 / 轻微使用 / 明显使用
  images: string[]         // 图片访问地址，旧记录和演示仍可使用 data URL
  cover: string            // 无图时的封面表情占位
  seller: string
  sellerId: string
  sellerAvatar: string
  likes: number            // 想要人数
  status: ItemStatus       // available 在售 / reserved 交易中 / sold 已售出
  contact?: string         // 发布时可选填的外部联系方式
  createdAt: number        // 毫秒时间戳
}

interface SellerProfile {
  id: string
  name: string
  avatar: string
  bio: string
  joinedAt: number
  stats: {
    soldCount: number        // 售出量
    reviewCount: number      // 收到的评价数
    goodRate: number         // 好评率 0-1
    avgRating: number        // 平均评分 1-5
    responseMinutes: number  // 平均响应时间
  }
  isMe?: boolean
}

interface Review { /* 买家对卖家的返评：itemId、fromName、rating、content、createdAt */ }
interface ReviewInput { /* itemId、itemTitle、rating、content、fromName?、fromAvatar? */ }
interface Conversation { /* itemId、buyerId、sellerId、双方名称头像、unread、updatedAt */ }
interface Message { /* conversationId、fromId、text、createdAt */ }
```

### 信用等级规则

信用等级完全由系统根据交易数据自动计算，不需要人工认证：

```
信用分 = 55 + min(售出量, 40) × 0.6 + (有评价时：好评率 × 20 + 平均评分 × 3)
```

| 等级 | 条件 |
| --- | --- |
| 金牌卖家 | 信用分 ≥ 92 且售出 ≥ 30 单 |
| 信誉优秀 | 信用分 ≥ 80 |
| 信誉良好 | 信用分 ≥ 70 |
| 新人 | 其余 |

信用规则用于 `/demo/` 下的初始演示。首页、订单、消息和个人主页使用当前后端数据。

## 关于“逆向参考”

本项目的布局与交互参考了闲鱼的公开页面结构（分类 tab、双列卡片流、详情页底部操作栏、发布表单、已售出盖章），代码和视觉均为自己实现，没有复制对方源码或素材，方便后续维护和交接。
