import { randomBytes, scrypt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { inTransaction } from './db.ts'

const demoPassword = 'demo1234'
const hashLength = 64

function passwordHash(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      hashLength,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error)
        else resolve(key)
      },
    )
  })
}

interface SeedSeller {
  id: string
  username: string
}

interface SeedItem {
  id: string
  sellerId: string
  title: string
  description: string
  priceCents: number
  category: 'life' | 'digital' | 'study' | 'other'
  condition: 'new' | 'like-new' | 'good' | 'fair'
  cover: string
  contact?: string
  likes: number
  status: 'available' | 'sold'
  createdAt: number
}

/**
 * 首次启动（items 表为空）时写入演示账号和商品，方便直接展示与联调。
 * 演示账号密码统一为 demo1234。
 */
export async function seedDemoData(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM items').get() as
    | { count: number }
    | undefined
  if (row && row.count > 0) return

  const salt = randomBytes(16)
  const hash = await passwordHash(demoPassword, salt)
  const saltHex = salt.toString('hex')
  const hashHex = hash.toString('hex')

  const now = Date.now()
  const hoursAgo = (hours: number) => now - hours * 3_600_000

  const sellers: SeedSeller[] = [
    { id: 'u-xiaolu', username: '小鹿' },
    { id: 'u-aze', username: '阿泽' },
    { id: 'u-luna', username: 'Luna' },
    { id: 'u-laozhou', username: '老周' },
    { id: 'u-momo', username: 'Momo' },
    { id: 'u-chen', username: '陈同学' },
    { id: 'u-mumu', username: '木木' },
    { id: 'u-xiaoman', username: '小满' },
    { id: 'u-akai', username: '阿凯' },
    { id: 'u-dapeng', username: '大鹏' },
    { id: 'u-nina', username: 'Nina' },
    { id: 'u-azhe', username: '阿哲' },
    { id: 'demo', username: 'demo' },
  ]

  const items: SeedItem[] = [
    {
      id: 'seed-1',
      sellerId: 'u-xiaolu',
      title: '宜家北欧风落地灯，用了半年，九成新',
      description:
        '去年十月买的，一直放客厅，灯罩没有磕碰，灯泡也一起送。搬家带不走，便宜出。\n同城可自提，也可以帮忙叫货拉拉。',
      priceCents: 8500,
      category: 'life',
      condition: 'like-new',
      cover: '🛋️',
      contact: '微信 xiaolu_home',
      likes: 12,
      status: 'available',
      createdAt: hoursAgo(3),
    },
    {
      id: 'seed-2',
      sellerId: 'u-aze',
      title: '折叠自行车 20 寸，通勤骑了三个月',
      description:
        '车况很好，刹车和变速都正常，送车锁和打气筒。因为换了电动车所以出。\n仅限北京朝阳自提，可以试骑。',
      priceCents: 26000,
      category: 'life',
      condition: 'good',
      cover: '🚲',
      likes: 27,
      status: 'available',
      createdAt: hoursAgo(9),
    },
    {
      id: 'seed-3',
      sellerId: 'u-luna',
      title: '空气炸锅 3L，只用过两次',
      description: '买来想自己做减脂餐，结果还是点外卖。配件齐全，箱说都在，几乎全新。',
      priceCents: 12000,
      category: 'life',
      condition: 'like-new',
      cover: '🍳',
      likes: 8,
      status: 'sold',
      createdAt: hoursAgo(26),
    },
    {
      id: 'seed-4',
      sellerId: 'u-laozhou',
      title: 'iPad Air 4 64G 深空灰，带膜带壳',
      description:
        '自用机，屏幕无划痕，电池健康 89%。送原装充电器和保护壳。\n支持当面验机，验好再确认收货。',
      priceCents: 165000,
      category: 'digital',
      condition: 'good',
      cover: '📱',
      likes: 64,
      status: 'available',
      createdAt: hoursAgo(1),
    },
    {
      id: 'seed-5',
      sellerId: 'u-momo',
      title: '索尼 WH-1000XM4 降噪耳机',
      description: '降噪和音质都很好，耳罩无破损，只是因为入了 AirPods Max 闲置。带收纳包。',
      priceCents: 98000,
      category: 'digital',
      condition: 'good',
      cover: '🎧',
      likes: 41,
      status: 'available',
      createdAt: hoursAgo(6),
    },
    {
      id: 'seed-6',
      sellerId: 'u-chen',
      title: '机械键盘 87 键 红轴，键帽全新换过',
      description: '手感很好，打字游戏都合适。键帽是后来换的 PBT，原装键帽也在。',
      priceCents: 18000,
      category: 'digital',
      condition: 'like-new',
      cover: '⌨️',
      likes: 19,
      status: 'available',
      createdAt: hoursAgo(30),
    },
    {
      id: 'seed-7',
      sellerId: 'u-mumu',
      title: '考研数学全套资料，张宇 + 李永乐',
      description:
        '今年刚考完，笔记做得很全，重点都标了。包含基础 30 讲、1000 题、真题册。\n可以单出，打包更便宜。',
      priceCents: 4500,
      category: 'study',
      condition: 'good',
      cover: '📚',
      contact: '微信 mumu_study',
      likes: 33,
      status: 'available',
      createdAt: hoursAgo(2),
    },
    {
      id: 'seed-8',
      sellerId: 'u-xiaoman',
      title: '日语 N2 教材 + 真题，几乎全新',
      description: '标日中级上下册，只翻了前几页。真题做了两套，其余空白。适合刚开始准备的。',
      priceCents: 6000,
      category: 'study',
      condition: 'like-new',
      cover: '📖',
      likes: 15,
      status: 'available',
      createdAt: hoursAgo(14),
    },
    {
      id: 'seed-9',
      sellerId: 'u-akai',
      title: '罗技 C270 摄像头，网课/面试用',
      description: '画质够用，麦克风也正常。升级设备后闲置，送三脚架。',
      priceCents: 7000,
      category: 'study',
      condition: 'good',
      cover: '📷',
      likes: 6,
      status: 'available',
      createdAt: hoursAgo(40),
    },
    {
      id: 'seed-10',
      sellerId: 'u-dapeng',
      title: '露营天幕 3x3 米，用过一次',
      description: '防水涂层完好，撑杆和地钉齐全。去年露营节买的，后来一直没机会用。',
      priceCents: 15000,
      category: 'other',
      condition: 'like-new',
      cover: '⛺',
      likes: 22,
      status: 'available',
      createdAt: hoursAgo(5),
    },
    {
      id: 'seed-11',
      sellerId: 'u-nina',
      title: '乐高城市系列 60380，拼好未拆',
      description: '拼完之后一直摆着，零件齐全，说明书和盒子都在。可以拆散寄。',
      priceCents: 20000,
      category: 'other',
      condition: 'like-new',
      cover: '🧱',
      likes: 37,
      status: 'available',
      createdAt: hoursAgo(18),
    },
    {
      id: 'seed-12',
      sellerId: 'u-azhe',
      title: '41 寸单板吉他，送琴包和变调夹',
      description: '大学社团买的，弹了两年，音准没问题。琴身有一点使用痕迹，不影响手感。',
      priceCents: 45000,
      category: 'other',
      condition: 'good',
      cover: '🎸',
      likes: 11,
      status: 'sold',
      createdAt: hoursAgo(52),
    },
    {
      id: 'seed-mine-1',
      sellerId: 'demo',
      title: 'Kindle Paperwhite 4，8G 黑色，带原装保护套',
      description:
        '自用两年，屏幕无划痕，电池正常，送原装保护套。想换 iPad 看书所以出。\n同城可面交，也可以邮寄。',
      priceCents: 32000,
      category: 'digital',
      condition: 'good',
      cover: '📖',
      contact: '微信 me_kindle',
      likes: 5,
      status: 'available',
      createdAt: hoursAgo(20),
    },
  ]

  inTransaction(db, () => {
    const insertUser = db.prepare(`
      INSERT INTO users (id, username, username_key, password_salt, password_hash)
      VALUES (?, ?, ?, ?, ?)
    `)
    for (const seller of sellers) {
      insertUser.run(seller.id, seller.username, seller.username.toLowerCase(), saltHex, hashHex)
    }

    const insertItem = db.prepare(`
      INSERT INTO items (id, seller_id, title, description, price_cents, category,
                         condition, images_json, cover, contact, likes, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const item of items) {
      insertItem.run(
        item.id,
        item.sellerId,
        item.title,
        item.description,
        item.priceCents,
        item.category,
        item.condition,
        '[]',
        item.cover,
        item.contact ?? null,
        item.likes,
        item.status,
        item.createdAt,
      )
    }
  })

  console.log(
    `已写入演示数据：${sellers.length} 个账号、${items.length} 件商品（统一密码 ${demoPassword}）`,
  )
}
