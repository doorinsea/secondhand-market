# 闲置换换后端

后端使用 Express 提供账户、商品、订单、聊天和评价接口。SQLite 保存这些业务数据。启动时自动为现有数据库添加新表。

## 本地启动

进入本目录，使用 Node.js 24 和 npm。在 Windows PowerShell 中运行：

```powershell
npm.cmd ci
npm.cmd start
```

启动后可打开 [商品列表接口](http://127.0.0.1:3001/api/items)。空数据库会返回 `[]`。首次启动自动创建 `data/market.sqlite`。开发时可用 `npm.cmd run dev` 在源码变化后重启服务。可设置 `MARKET_PORT` 和 `MARKET_DB_PATH` 覆盖端口和数据库路径。

## API

| 方法与路径 | 行为 |
|---|---|
| `POST /api/auth/register` | 接收 `username` 和 `password`，返回用户编号与用户名 |
| `POST /api/auth/login` | 校验账号密码并设置会话 Cookie，默认有效期 24 小时 |
| `GET /api/auth/me` | 根据 Cookie 返回当前用户 |
| `POST /api/auth/logout` | 撤销会话 |
| `GET /api/items?q=实验&category=study` | 按关键词和分类筛选商品 |
| `GET /api/items/:id` | 根据商品编号返回详情 |
| `POST /api/items` | 登录后通过表单发布商品并上传图片 |
| `GET /api/me/items` | 返回登录账号发布的商品 |
| `GET /api/media/:filename` | 读取已上传的商品图片 |
| `PATCH /api/items/:id/price` | 卖家提交整数分 `priceCents`，商品在售时可修改价格 |
| `GET /api/orders` | 返回当前用户参与的订单及锁定价格 |
| `POST /api/orders` | 用 `itemId` 与 `expectedPriceCents` 创建单件商品订单 |
| `POST /api/orders/:id/confirm` | 确认一方已交接，双方确认后完成 |
| `POST /api/orders/:id/cancel` | 取消未完成订单，保留记录并释放商品 |
| `GET /api/chats` | 返回当前账户的会话及各会话未读数 |
| `POST /api/chats` | 用 `itemId` 开启或打开与卖家的会话 |
| `GET /api/chats/:id` | 参与者查看会话及消息历史 |
| `POST /api/chats/:id/messages` | 参与者提交 `text`，最多 1000 个字符 |
| `POST /api/chats/:id/read` | 参与者用 `messageId` 标记已读位置 |
| `GET /api/chat/events` | 已登录用户接收服务端事件，触发会话更新 |
| `GET /api/chat/unread` | 返回当前用户总未读数 |
| `POST /api/orders/:id/reviews` | 完成后每方一次，提交 `rating`（整数 1–5）和 `content`（最多 500 字符） |
| `GET /api/profiles/:id` | 返回用户名与收到的评价 |

注册用户名可使用 2–24 个字母、数字、下划线或连字符，密码可使用 8–128 个字符。密码存储为带盐哈希。商品价格以元收发，数据库存整数分。

## 商品发布与图片

- 前端使用 `FormData` 提交 `title`、`description`、`price`、`category`、`condition`，以及选填的 `cover` 和 `contact`。在 `images` 字段重复附加文件，最多 9 张 JPEG，每张小于 1 MiB。让浏览器生成请求的 `Content-Type`。
- 接口返回的 `images` 含有 `/api/media/….jpg` 地址。文件写在 SQLite 文件同级的 `uploads/` 目录。旧 JSON 请求和已保存的 data URL 记录仍可读取。
- Vite 和构建预览都将 `/api` 转发到本机后端。使用其他后端端口时，在启动前后端的两个窗口中设置相同的 `MARKET_PORT`。

## 查看商品数据

在项目根目录的 PowerShell 中运行下面的命令。它会以只读方式打开 SQLite，并按发布时间从新到旧显示 `items` 表里的全部商品字段。

```powershell
node -e "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync('backend/data/market.sqlite', { readOnly: true }); console.table(db.prepare('SELECT * FROM items ORDER BY created_at DESC').all()); db.close()"
```

`price_cents` 的单位是分。`seller_id` 对应 `users` 表的 `id`。`images_json` 保存图片访问地址，原文件在数据库同级的 `uploads/`。

## 已完成订单分析字段

按以下字段取数供组员做三小时购物篮分析。时间字段为 Unix 毫秒时间戳，购物篮按同一买家的下单时间分组。

```sql
SELECT o.id AS order_id, o.buyer_id, o.item_id, i.category AS item_category,
       o.created_at AS ordered_at_ms, o.completed_at AS completed_at_ms, o.price_cents
FROM orders o JOIN items i ON i.id = o.item_id
WHERE o.status = 'completed'
ORDER BY o.buyer_id, o.created_at, o.id;
```

## 验证

```powershell
npm.cmd run typecheck
npm.cmd test
```

测试使用真实 HTTP 和临时 SQLite。覆盖登录、发布权限、商品归属、搜索、图片校验、竞争下单、价格锁定、取消释放、双确认、聊天权限与实时通知、买卖双方评价。
