# 闲置换换 · 校园二手交易平台

**在线演示网址**　<https://market-production-0e02ae9a.up.railway.app/>

### 校园杂志版界面

首页保留搜索、分类、分页和发布入口。电脑端在分类栏右侧进入消息和个人主页，手机端使用底部导航。商品列表随屏幕宽度显示两到四列。详情页可查看完整照片，原图缺失、加载失败或为 1×1 测试图时显示分类封面，不修改上传文件。

> **在线访问和小组联调请直接点击上方链接。** 原本的本地启动流程不适用于公网网站。无需下载代码、安装 Node.js、运行启动命令或双击 `打开预览.cmd`。本地账号和商品不会同步到公网。

多台设备通过这个网址共享商品和订单数据。首次访问请注册测试账号，演示时请勿填写真实联系方式。

校园闲置支持发布、浏览、联系卖家、下单和交易双方互评。

前端使用 React、Vite 和 TypeScript，后端使用 Express 和 SQLite。

## 答辩演示站（`/story/`）

在线：<https://market-production-0e02ae9a.up.railway.app/story/> · 本地预览：<http://127.0.0.1:4173/story/>（需先启动后端并构建前端）。

四个阶段的现场演示：`01 代码`（真实代码片段）→ `02 逆向`（逆向拆解闲鱼后的粗糙第一版，可筛选、可发布）→ `03 优化`（优化后的真实界面，悬停清单会圈出对应位置）→ `04 AI`（真实调用 `/api/ai/chat` 与 `/api/items` 的智能搜索）。支持 `←` `→` 切换、数字 `1–4` 跳转、空格自动播放；右上角「打开真实网站」进入实际应用。静态文件在 `public/story/`，由 Express 的 `express.static` 直接提供。

## Railway 多设备共享部署（仅供维护人员使用）

团队生产服务使用 `main` 作为部署分支。功能分支用于审查，合并前检查 GitHub Actions。合并后在 Railway 的 Deployments 核对提交和部署结果，再访问 `/healthz` 与首页。首次连接需要仓库所有者授权 Railway GitHub App，并在服务 Source 中选择仓库和 `main`。

卖家手动标记售出的商品可以重新上架。双方确认完成订单的商品会从公共列表移除，并锁定编辑和重新上架操作。

所有设备打开同一个 Railway HTTPS 地址，分别注册账号。用卖家账号发布商品，再用买家账号刷新首页并搜索。原来各台电脑的本地数据不会自动同步到云端。

1. 在 Railway 的免费工作区创建一个项目和一个空服务，给服务挂载一个持久卷到 `/data`。只运行一个实例。
2. 在本仓库根目录用 Railway CLI 执行 `railway login`、`railway link`，选中该项目、环境和服务。用 `railway status` 确认目标，再运行 `railway up`。也可在控制台选择部署本仓库对应的分支。
3. Dockerfile 使用 Node.js 24 构建前端，Express 同时提供网页、API 和聊天。在服务 Settings → Deploy 设置 Healthcheck Path 为 `/healthz`，超时 90 秒。检查通过后，在 Settings → Networking 选择 Generate Domain，使用平台提供的 PORT。
4. 在两个独立浏览器测试发布、查看图片和聊天。重启服务后确认商品、图片仍在。后续更新使用同一服务和挂载卷，删除卷前先备份数据库和图片。

容器设置 `MARKET_CLOUD=1`，从 Railway 提供的 `RAILWAY_VOLUME_MOUNT_PATH` 读取挂载目录。缺少挂载变量时拒绝启动。SQLite 和上传文件分别位于 `/data/market.sqlite` 和 `/data/uploads/`。云端跳过演示账号初始化，不需要另开 Vite 或 Caddy。

课堂测试只用虚构信息。网址可公开访问，注册开放。默认不配置付费 AI 密钥，使用备用模板和规则；课程演示可在 Railway 服务的 Variables 里配置 `DASHSCOPE_API_KEY`（默认模型 `qwen-flash`，可选 `MARKET_AI_MODEL`），重新部署后 `/api/ai/status` 返回 `available: true`，三个 AI 场景切到千问。免费额度和存储有限，注意查看 Usage，空闲唤醒可能有延迟。

## 本地启动（仅供开发和独立测试）

> 使用在线演示的同学可跳过本节，直接查看[注册、发布和验证](#注册发布和验证)。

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

## 注册、发布和验证

1. 从「我的」进入注册，注册后用刚创建的账号登录。
2. 打开「发布」，填写商品标题、分类和价格。可选择最多 9 张图片，第一张用作封面。发布成功会回到首页。
3. 在首页按关键词和分类查找，点击卡片查看详情。在「我的 → 我的发布」检查商品归属。
4. 在另一台设备或 Chrome 无痕窗口打开同一个网址，搜索刚发布的商品，核对详情和图片。

### 本地数据验证（在线用户跳过）

本地开发时，重启后端再刷新，核对商品和图片仍能打开。

账户和商品默认保存在 `backend/data/market.sqlite`。上传文件保存在 `backend/data/uploads/`，数据库保存图片访问地址。备份或迁移时保留两者。以前在演示页面发布、只保存在浏览器里的商品，可以用新发布页重新发布。

可用只读查询查看 `items` 表中的全部商品字段。命令见 [后端说明](backend/README.md#查看商品数据)。

### 体验聊天、下单和双方评价

1. 用两个浏览器窗口分别登录卖家和买家。卖家发布一件商品，买家从商品详情点「联系卖家」。卖家从底部「消息」打开会话。
2. 卖家在在售商品详情点「修改价格」。买家核对详情价后下单，商品进入「交易中」，订单保留当时的价格。
3. 双方从「我的 → 我的订单」查看订单。只有一方确认时，商品仍显示「交易中」。完成前任意一方取消，商品恢复在售，订单保留为「已取消」。双方都点「确认交易」后，商品自动从首页、分类和搜索结果中撤下。卖家仍可在「我的发布」查看已售商品，双方的订单和评价记录保留。
4. 双方在完成的订单中各评价对方一次，选择 1–5 星并填写文字。个人主页显示收到的各条评价、平均分和评分人数，也可从「我的 → 收到的评价」查看。

聊天推送连接恢复后，页面会重新读取会话历史，以补上断开期间收到的消息。

## Windows 本地构建版预览（在线用户跳过）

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

## 自建服务器部署 HTTPS（当前 Railway 网站无需执行）

前端和 API 使用同一个 HTTPS 地址。Caddy 从 `dist/` 提供网页，把 `/api` 请求转给本机的 Node.js 后端。访问同一地址的设备共享服务器上的 SQLite 和商品图片。

1. 准备一台使用 systemd 的 Linux 服务器，安装 Node.js 24 和 Caddy。让域名的 DNS 记录指向服务器，并在云安全组和系统防火墙允许 `80/tcp` 与 `443/tcp`。后端的 `3001` 端口由本机 Caddy 访问。[Caddy 安装](https://caddyserver.com/docs/install) · [自动 HTTPS](https://caddyserver.com/docs/automatic-https)
2. 将此版本代码放到 `/opt/secondhand-market`。在仓库根目录以部署用户安装依赖并构建前端。

   ```bash
   npm ci
   npm run build
   npm --prefix backend ci --omit=dev
   ```

3. 创建后端服务账户并安装 [systemd 服务模板](deploy/secondhand-market.service)。如果系统安装的 Node.js 路径与模板中的 `/usr/bin/node` 不同，修改 `ExecStart`。服务账户需要读取后端代码和依赖，Caddy 服务账户需要读取 `dist/`。

   ```bash
   id secondhand-market >/dev/null 2>&1 || sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin secondhand-market
   sudo install -m 644 deploy/secondhand-market.service /etc/systemd/system/secondhand-market.service
   sudo systemctl daemon-reload
   sudo systemctl enable --now secondhand-market
   curl -fsS http://127.0.0.1:3001/api/items
   ```

4. 将 [Caddy 配置模板](deploy/Caddyfile) 中的网站配置加入 `/etc/caddy/Caddyfile`，把 `market.example.com` 换成实际域名。保留同一台服务器上其他站点的配置。检查配置后启动或重载 Caddy。

   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
   sudo systemctl enable --now caddy
   sudo systemctl reload caddy
   ```

5. 在两台设备上访问域名，分别登录。用设备 A 发布带图商品，用设备 B 搜索并打开图片，再测试下单和聊天。重启 `secondhand-market` 服务后复查数据。后端服务的 `MARKET_TRUST_PROXY=1` 让 Express 信任来自本机代理的协议信息，HTTPS 登录会下发带 `Secure` 的会话 Cookie。[Express 代理说明](https://expressjs.com/en/guide/behind-proxies/)

数据库位于 `/var/lib/secondhand-market/market.sqlite`，商品图片位于同目录下的 `uploads/`。将该目录放在持久磁盘上并一并备份。迁移测试同学的既有数据时，停止源端写入和目标后端，备份目标数据，再将 SQLite 一致备份与对应的 `uploads/` 一起迁移。确保目标文件归 `secondhand-market` 服务账户所有后重启服务。

## 测试与数据分析交接

`main` 可用于功能验收与订单取数。测试同学负责回归测试、准备分析数据并解释关联规则。后端同学负责修复验收发现的接口或数据问题。第三方支付待完善，本轮按线下交接、双方在平台确认的流程验收。

### 1. 准备测试环境并跑基线

- 本地独立测试时，从 GitHub 获取待测分支，按上文「本地启动」使用 Node.js 24。每轮记录 `git rev-parse --short HEAD` 的结果，便于复测同一版本。
- 在启动后端的 PowerShell 窗口中，从仓库根目录执行 `$env:MARKET_DB_PATH = Join-Path (Get-Location) 'backend/data/qa/market.sqlite'`，再执行 `npm.cmd --prefix backend start`。测试数据库与图片会保存在 `backend/data/qa/` 下。前端仍按上文启动，打开终端显示的地址。
- 在仓库根目录执行 `npm.cmd run build`、`npm.cmd --prefix backend run typecheck` 和 `npm.cmd --prefix backend test`。新建卖家 A、买家 B 和另一名买家 C，用不同的浏览器配置或窗口隔离登录状态。普通窗口与无痕窗口可区分两个账号，第三个账号可用另一个浏览器配置。

### 2. 按顺序验收用户流程

| 顺序 | 操作 | 通过条件 |
| --- | --- | --- |
| 1 | 注册、登录、退出 | 正确密码可登录，错误密码或重复注册被拒绝，退出后无法执行需登录的操作。 |
| 2 | A 发布带图商品，B 搜索并查看详情 | B 能按关键词与分类找到商品，A 的「我的发布」显示该商品。重启同一个测试后端后，商品和图片仍可打开。 |
| 3 | B 从商品详情联系 A，双方发消息 | 双方无需刷新即可收到消息，未读数随阅读更新。让接收方短暂离线、另一方继续发送，恢复后接收方能看到离线期间的消息。C 无法访问该会话。 |
| 4 | A 在售时改价，B 和 C 尝试购买同一件商品 | 只产生一笔有效订单，商品进入「交易中」，订单保存下单时的价格，商品此时不能改价。 |
| 5 | 买家和卖家在两轮不同交易中分别试取消，再成交一笔 | 未完成时任一方取消都恢复在售，取消记录仍可查看。重新下单后，一方确认仍为「交易中」，双方确认后才显示「已完成」与「已售出」。 |
| 6 | 在已完成订单中互评、查看主页并刷新 | 双方各可提交一次 1–5 星和文字，取消或未完成订单无法提交。个人主页的平均分和人数与收到的评价一致，刷新后仍可查看。 |

### 3. 提取订单并验证三小时购物篮

1. 先用少量可手算的数据核对分篮。分析只纳入 `completed` 订单，再按同一 `buyer_id` 的下单时间升序分组。每篮从首单起算三小时，超过窗口的第一单开启新篮。同一买家在 10:00、12:30、15:00 的三笔已完成订单应分成前两笔一篮、最后一笔一篮。补测不同买家、已经取消的订单，以及恰好三小时的边界，记录采用的边界和去重规则。
2. 在 SQLite 客户端以只读方式打开测试库，执行 [已完成订单 SQL](backend/README.md#已完成订单分析字段)，将结果另存为 CSV 或 JSON。字段包括订单、买家、商品编号、分类、下单时间、完成时间和锁定价格。时间是 Unix 毫秒时间戳，价格单位为分。购物篮使用 `ordered_at_ms`。
3. 手工验证通过后，再用较多订单挖掘规则。可先用「生活」「数码」「学习」「其他」四类做类别分析，记录支持度、置信度、提升度及阈值，并手算至少一条规则核对结果。订单不足时可用标注为模拟的数据补充，记录生成方法、数据量和分析局限。

### 4. 交付验收和分析材料

- 提交用例表，记录版本、账号角色、复现步骤、预期、实际结果与通过状态。阻塞发布、下单或成交的问题优先反馈给后端同学，修复后用同一用例复测。
- 提交可复跑的取数或分析脚本、分析输入与规则结果，附购物篮边界样例和至少一条规则的解释。保留关键操作截图、AI 提示与纠错记录，供技术报告和课堂展示使用。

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
│   └── ui/             # Skeleton / EmptyState / FadeImage / Spinner
├── data/
│   ├── seed.ts         # 13 件演示商品（含 2 件已售出、1 件“我”发布的）
│   └── sellers.ts      # 13 个卖家资料 + 15 条买家评价
├── pages/              # Home / ItemDetail / Messages / Chat / UserProfile / Publish / Mine
├── store/              # 登录状态、商品请求、演示商品
├── types.ts            # 类型、分类/成色常量、信用等级计算
├── utils.ts            # 时间、价格格式化
├── App.tsx
├── main.tsx
└── index.css           # Tailwind 入口 + 主题色 + 动效

public/
├── manifest.webmanifest  # PWA 清单
├── sw.js                 # Service Worker（离线缓存）
└── icons/                # 192 / 512 / maskable 图标

scripts/
└── make-icons.py         # 用 Pillow 生成 PWA 图标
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

信用规则用于 `/demo/` 下的初始演示；首页、订单、消息和个人主页使用当前后端数据。

## 前端优化

- **设计系统**：`components/ui/` 提供 Skeleton、EmptyState、FadeImage、Spinner；首页、详情、消息、我的统一使用骨架屏与空状态。
- **微交互**：页面切换 `.page-enter`、商品卡片交错入场 `.card-enter`、弹层 `.pop-in`、骨架 shimmer、图片加载淡入；同时支持 `prefers-reduced-motion` 关闭动画。
- **状态完整性**：加载骨架、空态、错误边界（`ErrorBoundary`）、离线提示条（`OfflineBanner`）。
- **性能**：路由级 `React.lazy` 代码分割，主包约 92 KB（gzip），各页面按需加载；`ItemCard` 使用 `memo`；图片 `loading="lazy"` + `decoding="async"` + 淡入；错误兜底占位。
- **PWA**：`manifest.webmanifest` + Service Worker（应用外壳缓存、静态资源缓存优先、离线回退到 `index.html`），在 `127.0.0.1` / HTTPS 下可安装为桌面应用，断网仍能打开已缓存的页面。

### 构建产物（参考）

```
dist/assets/index-*.js      287 KB (gzip 92.7 KB)   主包
dist/assets/Home-*.js       3.9 KB                  按需
dist/assets/ItemDetail-*.js 6.6 KB                  按需
dist/assets/Mine-*.js       7.5 KB                  按需
```

## AI 助手

后端 `backend/src/ai.ts` 提供 `POST /api/ai/chat`，目前支持三个和二手交易强绑定的场景：

| 场景 | 输入 | 输出 |
| --- | --- | --- |
| `publish` | 商品标题 | 描述、参考价区间、分类、成色 |
| `bargain` | 商品标题、价格、身份（买家/卖家） | 3 条沟通话术 |
| `search` | 一句自然语言需求 | 分类、关键词、价格区间（模型优先 + 规则兜底） |

- 模型：默认 DashScope `qwen-flash`（可用 `MARKET_AI_MODEL` 覆盖），走 OpenAI 兼容接口
- Key：优先读 `DASHSCOPE_API_KEY` 环境变量，否则读 `%APPDATA%\see\config.env`
- 超时 12 秒；模型不可用时自动退回模板回复，并把 `provider` 标记为 `fallback`，页面始终可用
- `GET /api/ai/status` 查看当前模型与 provider
- 前端入口：发布页「✨ AI 帮我写」、聊天页「✨ AI 话术」、首页「✨ 用 AI 理解这句话」

> 为什么默认用千问大模型而不是云端 Ollama 小模型？我们的场景在 Railway 的 CPU 实例上跑 0.5B 小模型响应慢、内存吃紧、重启还要重新拉模型；演示更适合稳定的千问。本地 / 小模型切换口保留（`MARKET_AI_BASE_URL` 等），离线或数据不出机器时再切。

### 本地 AI 部署（可选，离线可用）

后端默认走云端，也可以一键切到本地模型（Ollama / LM Studio 等 OpenAI 兼容接口）：

```powershell
# 1. 安装 Ollama 并拉取小模型（如 Qwen2.5-0.5B）
ollama pull qwen2.5:0.5b

# 2. 启动后端时指向本地 Ollama 的 OpenAI 兼容地址
$env:MARKET_AI_BASE_URL = "http://127.0.0.1:11434/v1/chat/completions"
$env:MARKET_AI_MODEL = "qwen2.5:0.5b"
$env:MARKET_AI_API_KEY = "local"
npm.cmd --prefix backend start
```

- 本地地址（`127.0.0.1` / `localhost`）会被自动识别为 `provider: local`，不需要真实 Key
- 模型不可用或超时 12 秒仍会自动回退模板回复，断网也能演示
- 数据不出本机，不依赖云端额度；适合课堂演示「本地 AI 部署」

> 答辩 / 演示用的完整优势与话术见 [docs/项目亮点与演示话术.md](docs/项目亮点与演示话术.md)。

## 已实现

前端：分类浏览、关键词搜索 + AI 智能搜索、分页加载（加载更多）、桌面端宽屏多列、商品详情、发布（多图 + 压缩 + 拖拽上传 + 可选联系方式）、商品管理（编辑 / 标记售出 / 重新上架 / 删除）、我想要、已售出盖章、站内私信、订单筛选与一键确认、个人主页与信用等级、登录 / 注册自动登录与密码可见切换、空态 / 加载态 / 错误态、移动端适配、PWA 离线、AI 发布助手 / 智能搜索 / 聊天话术。

后端（`backend/`）：账号注册登录（注册即登录）、商品与图片（编辑 / 状态 / 删除 / 分页 / 价格筛选）、订单、实时聊天、互评、SQLite 存储；`deploy/` 提供 Caddy HTTPS 部署配置。

UI 工程：设计系统组件、页面过渡 / 卡片入场 / 骨架 shimmer、路由级代码分割、图片懒加载淡入、ErrorBoundary、离线提示条。

## 未实现 / 可继续

支付、收藏、举报拉黑、购物车 / 同卖家多件合并下单、AI 搜索接聊天页。

## 关于“逆向参考”

本项目的布局与交互参考了闲鱼的公开页面结构（分类 tab、双列卡片流、详情页底部操作栏、发布表单、已售出盖章），代码和视觉均为自己实现，没有复制对方源码或素材，方便后续维护和交接。
