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
| `POST /api/items` | 登录后发布商品，字段与现有前端的 `CreateItemInput` 对齐 |
| `GET /api/me/items` | 返回登录账号发布的商品 |

注册用户名可使用 2–24 个字母、数字、下划线或连字符，密码可使用 8–128 个字符。密码存储为带盐哈希。商品价格以元收发，数据库存整数分。发布可提交最多 9 个前端生成的 JPEG data URL，每个最长 1 MiB。

## 与现有前端对接

Vite 开发服务器将 `/api` 代理到 `http://127.0.0.1:3001` 后，即可在商品 API 层用相对路径发请求。前端需接入注册、登录和当前用户，逐步替换原来的本地模拟商品读写。已经发布在浏览器中的测试商品需要使用新接口重新发布才能进入 SQLite。

## 验证

```powershell
npm.cmd run typecheck
npm.cmd test
```

测试通过真实 HTTP 调用后端，使用内存数据库或临时数据库文件。覆盖账户会话、未登录发布、价格检查、商品归属、筛选搜索及重开数据库后的查询。
