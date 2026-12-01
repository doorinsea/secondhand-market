# 闲置换换后端

当前版本提供账户注册、登录、当前用户、退出、商品列表与搜索、详情、发布和本人商品列表。接口字段以《第一批接口对接稿》为依据。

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

## 验证

```powershell
npm.cmd run typecheck
npm.cmd test
```

测试使用真实 HTTP 和临时 SQLite。覆盖登录会话、发布权限、商品归属、搜索、图片大小与格式校验，以及服务重启后的商品和图片读取。
