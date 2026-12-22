"""生成《闲置换换 · 前端答辩》PPT，沿用交大蓝色模板的封面/目录/致谢与配色。"""

import re
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, PP_PLACEHOLDER
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT.parent
TEMPLATE = Path(
    r"C:\Users\lenovo\Documents\xwechat_files\wxid_4ms4y06vy3hs22_c595\msg\file\2026-12\2.简单蓝（16：9）-沈小丹.pptx"
)
OUTPUT = WORKSPACE / "闲置换换-前端答辩-郝海栋.pptx"
IMG = ROOT / "screenshots"
PPTIMG = IMG / "ppt"

BLUE = RGBColor(0x00, 0x40, 0x98)
SKY = RGBColor(0x00, 0x86, 0xD1)
LIGHT = RGBColor(0xEC, 0xF2, 0xFA)
PALE = RGBColor(0xF5, 0xF8, 0xFC)
ORANGE = RGBColor(0xE0, 0x6C, 0x00)
INK = RGBColor(0x23, 0x2B, 0x36)
MUTED = RGBColor(0x5B, 0x66, 0x76)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
DARK = RGBColor(0x12, 0x1B, 0x2C)
FONT = "Microsoft YaHei"

prs = Presentation(str(TEMPLATE))


# ---------- 基础工具 ----------
def style_run(run, size, color, bold=False, font=FONT):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = font
    rpr = run._r.get_or_add_rPr()
    ea = rpr.find(qn("a:ea"))
    if ea is None:
        ea = rpr.makeelement(qn("a:ea"), {})
        rpr.append(ea)
    ea.set("typeface", font)


def add_paragraph(tf, text, size, color, bold=False, first=False, align=PP_ALIGN.LEFT,
                  space_after=4, line_spacing=1.12):
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.space_after = Pt(space_after)
    p.line_spacing = line_spacing
    for part in re.split(r"(\*\*.+?\*\*)", text):
        if not part:
            continue
        strong = part.startswith("**") and part.endswith("**")
        content = part[2:-2] if strong else part
        run = p.add_run()
        run.text = content
        style_run(run, size, color, bold or strong)
    return p


def textbox(slide, x, y, w, h, lines, size=14, color=INK, bold=False,
            align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.12, space_after=4,
            margin=0.02):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(margin)
    tf.margin_top = tf.margin_bottom = Inches(margin)
    tf.vertical_anchor = anchor
    lines = lines.split("\n") if isinstance(lines, str) else lines
    for index, line in enumerate(lines):
        add_paragraph(tf, line, size, color, bold=bold, first=(index == 0),
                      align=align, space_after=space_after, line_spacing=spacing)
    return box


def shape(slide, kind, x, y, w, h, fill=None, line=None, line_w=0.75, radius=None):
    shp = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.shadow.inherit = False
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(line_w)
    if radius is not None:
        try:
            shp.adjustments[0] = radius
        except Exception:
            pass
    return shp


def label(slide, x, y, w, h, text, fill=BLUE, color=WHITE, size=13):
    shp = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill=fill, radius=0.12)
    tf = shp.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.04)
    tf.margin_top = tf.margin_bottom = Inches(0.01)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = text
    style_run(run, size, color, True)
    return shp


def card(slide, x, y, w, h, title, body, fill=LIGHT, title_color=BLUE, size=11,
         title_size=12.5, line=None):
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill=fill, line=line, radius=0.08)
    textbox(slide, x + 0.14, y + 0.08, w - 0.28, 0.34, title, size=title_size,
            color=title_color, bold=True)
    textbox(slide, x + 0.14, y + 0.42, w - 0.28, h - 0.48, body, size=size, color=INK)


def add_picture(slide, path, x, y, width, max_h=None):
    with Image.open(path) as image:
        iw, ih = image.size
    height = width * ih / iw
    if max_h is not None and height > max_h:
        height = max_h
        width = height * iw / ih
    pic = slide.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(width), Inches(height))
    try:
        pic.line.color.rgb = RGBColor(0xD6, 0xDE, 0xE8)
        pic.line.width = Pt(0.75)
    except Exception:
        pass
    return pic, width, height


# ---------- 幻灯片管理 ----------
sld_ids = list(prs.slides._sldIdLst)
cover, contents, thanks = sld_ids[0], sld_ids[1], sld_ids[13]
thanks_slide = prs.slides[13]
for sld_id in sld_ids[2:13]:
    prs.part.drop_rel(sld_id.rId)
    prs.slides._sldIdLst.remove(sld_id)
prs.slides._sldIdLst.remove(thanks)


def replace_run_text(slide, old, new):
    for shp in slide.shapes:
        if not shp.has_text_frame:
            continue
        for para in shp.text_frame.paragraphs:
            for run in para.runs:
                if old in run.text:
                    run.text = run.text.replace(old, new)
                    return True
    return False


def set_shape_text(shp, text, size, color, bold=True):
    tf = shp.text_frame
    para = tf.paragraphs[0]
    for extra in list(tf.paragraphs)[1:]:
        extra._p.getparent().remove(extra._p)
    runs = list(para.runs)
    if runs:
        runs[0].text = text
        for extra in runs[1:]:
            extra._r.getparent().remove(extra._r)
        style_run(runs[0], size, color, bold)
    else:
        run = para.add_run()
        run.text = text
        style_run(run, size, color, bold)


SITE_URL = "https://market-production-0e02ae9a.up.railway.app/"
STORY_URL = SITE_URL + "story/"


def link_text(slide, x, y, w, h, text, url, size=13, color=BLUE, bold=False,
              align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.MIDDLE):
    """一段可点击的超链接文字（放映时点击即可打开网站）。"""
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = False
    tf.margin_left = tf.margin_right = Inches(0.02)
    tf.margin_top = tf.margin_bottom = Inches(0.01)
    tf.vertical_anchor = anchor
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    style_run(run, size, color, bold)
    run.hyperlink.address = url
    run.font.underline = True
    return box


def footer_link(slide):
    return link_text(slide, 0.55, 7.19, 8.5, 0.25,
                     "🌐 market-production-0e02ae9a.up.railway.app",
                     SITE_URL, size=8, color=WHITE)


def cover_links(slide):
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 2.05, 5.45, 9.25, 0.6,
          fill=WHITE, line=RGBColor(0xC3, 0xD4, 0xEA), radius=0.28)
    link_text(slide, 2.05, 5.45, 9.25, 0.6,
              "🌐 在线体验：market-production-0e02ae9a.up.railway.app",
              SITE_URL, size=16, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 2.75, 6.14, 7.85, 0.44,
          fill=WHITE, line=RGBColor(0xC3, 0xD4, 0xEA), radius=0.28)
    link_text(slide, 2.75, 6.14, 7.85, 0.44,
              "✨ 四阶段演示站：market-production-0e02ae9a.up.railway.app/story/",
              STORY_URL, size=12.5, color=BLUE, align=PP_ALIGN.CENTER)
    textbox(slide, 2.05, 6.60, 9.25, 0.24,
            "点击链接即可打开网站（放映时直接点）", size=9, color=MUTED,
            align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)


def thanks_links(slide):
    link_text(slide, 0.66, 5.86, 12.0, 0.36,
              "在线体验：https://market-production-0e02ae9a.up.railway.app/",
              SITE_URL, size=15, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
    link_text(slide, 0.66, 6.32, 12.0, 0.34,
              "四阶段演示站：https://market-production-0e02ae9a.up.railway.app/story/",
              STORY_URL, size=12.5, color=BLUE, align=PP_ALIGN.CENTER)


# 封面
set_shape_text(prs.slides[0].shapes.title, "闲置换换：校园二手交易平台前端设计", 38, WHITE, True)
for shp in prs.slides[0].shapes:
    if shp.has_text_frame and "XXX" in shp.text_frame.text and "汇报人" in shp.text_frame.text:
        replace_run_text(prs.slides[0], "XXX", "郝海栋")
    if shp.has_text_frame and "202X" in shp.text_frame.text:
        set_shape_text(shp, "2026 年 12 月", 32, INK, False)
    if shp.has_text_frame and "XXXXX" in shp.text_frame.text and "答辩" in shp.text_frame.text:
        shp._element.getparent().remove(shp._element)

cover_links(prs.slides[0])

# 目录
toc_map = {
    "项目背景": "逆向拆解闲鱼",
    "研究内容": "功能分析与设计",
    "进度安排": "前端优化",
    "工作基础": "AI 体验升级",
    "预期成果": "成果与交付",
}
for old, new in toc_map.items():
    replace_run_text(prs.slides[1], old, new)

footer_link(prs.slides[1])

# 致谢页
replace_run_text(thanks_slide, "XXXXXXXXX", "闲置换换 · 校园二手交易平台前端")
replace_run_text(thanks_slide, "XXX", "郝海栋")
for shp in thanks_slide.shapes:
    if shp.has_text_frame and "202X" in shp.text_frame.text:
        set_shape_text(shp, "2026 年 12 月", 32, INK, False)

thanks_links(thanks_slide)

PAGES = []


def new_slide(title, number):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text_frame.clear()
    para = slide.shapes.title.text_frame.paragraphs[0]
    run = para.add_run()
    run.text = title
    style_run(run, 25, INK, True)
    for shp in list(slide.shapes):
        if shp.is_placeholder and shp.placeholder_format.idx in (1, 10, 11):
            shp._element.getparent().remove(shp._element)
    has_number = False
    for shp in slide.shapes:
        if shp.is_placeholder and shp.placeholder_format.type == PP_PLACEHOLDER.SLIDE_NUMBER:
            tf = shp.text_frame
            tf.text = ""
            p = tf.paragraphs[0]
            r = p.add_run()
            r.text = str(number)
            style_run(r, 10, WHITE, True)
            has_number = True
    if not has_number:
        textbox(slide, 11.9, 7.17, 1.2, 0.28, str(number), size=10, color=WHITE, bold=True,
                align=PP_ALIGN.RIGHT)
    footer_link(slide)
    PAGES.append(slide)
    return slide


# ---------- 3. 项目背景 ----------
slide = new_slide("项目背景：我只负责前端的那一半", 3)
label(slide, 0.6, 1.08, 1.0, 0.4, "分工", size=13)
textbox(slide, 1.75, 1.05, 4.75, 1.0,
        "后端同学写接口，我负责页面、交互和数据展示。先把字段、状态、错误提示约定好——前端先用 mock 数据跑通，后端接上后页面几乎不用改。",
        size=13.5)
points = [
    ("为什么难", "不是「画页面」，而是把 发布 → 找到 → 联系 → 交易 → 评价 拆成一步步的操作。"),
    ("怎么做", "参考闲鱼的信息架构，自己写组件和样式；不抄源码、不抄素材。"),
    ("看什么结果", "手机上好用、桌面能看、后端换了前端不用改。"),
]
y = 2.35
for head, body in points:
    shape(slide, MSO_SHAPE.RECTANGLE, 0.6, y + 0.06, 0.08, 0.34, fill=BLUE)
    textbox(slide, 0.84, y, 5.5, 0.36, head, size=14, color=BLUE, bold=True)
    textbox(slide, 0.84, y + 0.4, 5.55, 0.8, body, size=13, color=INK)
    y += 1.42
_, w, h = add_picture(slide, PPTIMG / "home-desktop.png", 6.55, 1.15, 6.1)
textbox(slide, 6.55, 1.2 + h + 0.12, 6.1, 0.55,
        "首页：分类 + 双列卡片 + 已售出盖章（桌面 1100px 四列）", size=11, color=MUTED,
        align=PP_ALIGN.CENTER)

# ---------- 4. 逆向拆解 ----------
slide = new_slide("设计起点：用逆向工程把闲鱼拆开看", 4)
shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.6, 1.05, 5.9, 1.45, fill=DARK, radius=0.06)
textbox(slide, 0.85, 1.14, 5.45, 0.4,
        "“Reverse engineer everything. Watch this 👇”", size=15.5, color=WHITE, bold=True)
textbox(slide, 0.85, 1.58, 5.45, 0.3, "— Matthew Berman · 2025-10-11", size=11,
        color=RGBColor(0xB9, 0xC4, 0xD4))
textbox(slide, 0.85, 1.9, 5.45, 0.35, "REA（Reverse Engineer Anything）刷屏时的一句流行话",
        size=10.5, color=RGBColor(0xB9, 0xC4, 0xD4))
steps = [
    ("1", "看", "把首页、详情、发布、聊天、我的截图摆在一起"),
    ("2", "拆", "分类、卡片、底部操作栏、表单顺序、在售/已售出状态"),
    ("3", "记", "写成「前端规格」——字段、交互、文案"),
    ("4", "画", "用 React 组件自己实现，不复制代码和素材"),
]
y = 2.8
for num, head, body in steps:
    label(slide, 0.6, y, 0.42, 0.4, num, size=14)
    textbox(slide, 1.18, y - 0.03, 5.2, 0.34, head, size=14, color=BLUE, bold=True)
    textbox(slide, 1.18, y + 0.33, 5.35, 0.5, body, size=12, color=INK)
    y += 0.82
textbox(slide, 0.6, 6.5, 5.9, 0.4, "一句话：拆的是结构和流程，不是代码和素材。", size=13,
        color=ORANGE, bold=True)

textbox(slide, 6.95, 1.05, 5.8, 0.35, "拆出来的 6 个骨架", size=15, color=BLUE, bold=True)
skeletons = [
    ("分类胶囊", "全部 · 生活 · 数码 · 学习 · 其他"),
    ("双列卡片流", "封面、成色、标题、价格、想要"),
    ("详情底部栏", "我想要 / 联系卖家，动作贴着拇指"),
    ("发布表单", "图 → 标题 → 描述 → 分类/价格/成色"),
    ("已售出盖章", "一眼看出不能买"),
    ("聊天气泡", "快捷话术一点就发，还有未读红点"),
]
for index, (head, body) in enumerate(skeletons):
    x = 6.95 + (index % 2) * 3.0
    yy = 1.5 + (index // 2) * 1.72
    card(slide, x, yy, 2.85, 1.38, head, body, fill=LIGHT, size=11)

# ---------- 5. 功能分析 ----------
slide = new_slide("功能分析：买和卖，是两条不同的路", 5)
label(slide, 0.6, 0.98, 0.7, 0.4, "买", size=13)
x = 1.45
for step_text in ["搜索 / 分类", "商品详情", "聊一聊", "下单锁价", "双方确认", "互评"]:
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 0.98, 1.5, 0.4, fill=LIGHT, radius=0.1)
    textbox(slide, x, 1.0, 1.5, 0.36, step_text, size=10.5, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    x += 1.68
label(slide, 0.6, 1.5, 0.7, 0.4, "卖", fill=ORANGE, size=13)
x = 1.45
for step_text in ["发布商品", "我的发布", "订单确认", "双方完成", "评价"]:
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 1.5, 1.5, 0.4, fill=LIGHT, radius=0.1)
    textbox(slide, x, 1.52, 1.5, 0.36, step_text, size=10.5, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    x += 1.68

shots = [
    (IMG / "detail.png", "商品详情：信用等级、已售单量、联系方式、下单"),
    (PPTIMG / "ai-publish.png", "发布：图片、标题、描述、分类、价格、成色；AI 可代写"),
    (PPTIMG / "mine-manage.png", "我的发布：编辑 / 标记售出 / 删除，交易中锁定"),
]
for index, (path, caption) in enumerate(shots):
    x = 0.63 + index * 4.12
    add_picture(slide, path, x, 2.12, 3.9)
    textbox(slide, x, 4.72, 3.9, 0.55, caption, size=10.5, color=MUTED, align=PP_ALIGN.CENTER)

shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.6, 5.35, 12.15, 1.35, fill=PALE, radius=0.05)
textbox(slide, 0.85, 5.45, 1.6, 0.35, "信任设计", size=14, color=BLUE, bold=True)
trust = [
    ("信用等级", "售出量 + 买家返评自动算，新人 → 金牌卖家"),
    ("已售出盖章", "交易完成自动隐藏 / 盖章，减少无效沟通"),
    ("站内私信", "快捷话术 + 未读红点，不用先交换微信"),
]
for index, (head, body) in enumerate(trust):
    x = 2.35 + index * 3.5
    textbox(slide, x, 5.52, 3.3, 0.3, head, size=12.5, color=INK, bold=True)
    textbox(slide, x, 5.87, 3.3, 0.6, body, size=10.5, color=MUTED)

# ---------- 6. 设计流程 ----------
slide = new_slide("设计流程：先画页面地图，再写组件", 6)
for index, step_text in enumerate(["需求", "页面地图", "组件与状态", "接口契约"]):
    x = 0.63 + index * 3.05
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 1.02, 2.7, 0.5, fill=BLUE, radius=0.12)
    textbox(slide, x, 1.06, 2.7, 0.42, step_text, size=14, color=WHITE, bold=True,
            align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    if index < 3:
        textbox(slide, x + 2.72, 1.07, 0.32, 0.4, "→", size=16, color=BLUE, bold=True,
                align=PP_ALIGN.CENTER)

map_rows = [
    ("首页", "分类 / 搜索  →  商品详情  →  聊一聊  →  下单锁价  →  双方确认  →  互评"),
    ("发布", "图片  →  标题  →  描述  →  分类 / 价格 / 成色  →  （可选）联系方式"),
    ("消息", "会话列表  →  聊天页：快捷话术、未读数、实时推送"),
    ("我的", "我的发布（编辑 / 售出 / 删除）· 订单（筛选 / 确认 / 评价）· 个人主页（信用）"),
]
y = 1.85
for tag, text in map_rows:
    label(slide, 0.63, y, 0.85, 0.4, tag, size=12.5)
    textbox(slide, 1.65, y + 0.01, 11.1, 0.42, text, size=12.5, color=INK)
    y += 0.56

cards = [
    ("组件清单", "ItemCard、CategoryTabs、BottomNav、AccountGate、Toast、Skeleton、EmptyState、FadeImage……"),
    ("状态清单", "加载（骨架屏）· 空（EmptyState）· 错误（ErrorBoundary）· 离线（OfflineBanner）· 在售 / 交易中 / 已售出"),
    ("接口契约", "TypeScript 定义 Item / Order / Message / Review；src/api/index.ts 同一套接口，mock 和真实后端随时切换"),
]
for index, (head, body) in enumerate(cards):
    card(slide, 0.63 + index * 4.12, 4.45, 3.9, 2.0, head, body, fill=LIGHT, size=11.5,
         title_size=14)

# ---------- 7. 优化一 ----------
slide = new_slide("优化一：让界面有「产品」的样子", 7)
label(slide, 0.6, 1.05, 1.25, 0.4, "设计系统", size=13)
ds = [
    ("Skeleton", "加载时占位，不闪屏"),
    ("EmptyState", "没结果时告诉用户下一步"),
    ("FadeImage", "图片加载完再淡入"),
    ("Spinner", "轻量加载提示"),
    ("ErrorBoundary", "页面崩了有兜底"),
    ("OfflineBanner", "断网时提示离线"),
]
for index, (head, body) in enumerate(ds):
    x = 0.6 + (index % 2) * 2.95
    yy = 1.55 + (index // 2) * 0.9
    card(slide, x, yy, 2.8, 0.8, head, body, fill=LIGHT, size=10.5, title_size=12)

label(slide, 0.6, 4.42, 1.25, 0.4, "微交互", size=13)
textbox(slide, 0.6, 4.92, 5.85, 1.8, [
    "· 页面切换淡入、商品卡片交错入场、弹层 pop-in",
    "· 图片加载淡入、按钮按压反馈，点击有回应",
    "· 尊重 prefers-reduced-motion：想少动效的人不被打扰",
    "· 加载 / 空 / 错误 / 离线都有状态，慢网络也不白屏",
], size=12.5, color=INK, spacing=1.35, space_after=2)

add_picture(slide, IMG / "messages.png", 7.35, 1.15, 4.0)
textbox(slide, 6.8, 3.78, 5.6, 0.35, "消息列表：未读红点 + 会话预览", size=10.5, color=MUTED,
        align=PP_ALIGN.CENTER)
add_picture(slide, IMG / "review.png", 7.35, 4.05, 4.0)
textbox(slide, 6.8, 6.68, 5.6, 0.35, "个人主页：信用等级 + 买家评价", size=10.5, color=MUTED,
        align=PP_ALIGN.CENTER)

# ---------- 8. 优化二 ----------
slide = new_slide("优化二：把「快」和「稳」做在平时", 8)
numbers = [("94 KB", "主包 gzip"), ("16 + 8", "前端 + 后端测试"), ("3 个", "AI 场景"), ("7 组", "后端接口")]
for index, (value, name) in enumerate(numbers):
    x = 0.63 + index * 3.05
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 1.05, 2.85, 1.15, fill=LIGHT, radius=0.08)
    textbox(slide, x, 1.12, 2.85, 0.55, value, size=26, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER)
    textbox(slide, x, 1.7, 2.85, 0.32, name, size=11, color=MUTED, align=PP_ALIGN.CENTER)

items = [
    ("加载快", "每个页面单独打包，打开首页不用加载全部代码；图片懒加载 + 异步解码；列表卡片 memo 少重复渲染。"),
    ("能离线", "PWA：manifest 可安装 + Service Worker 缓存外壳；断网也能打开缓存过的页面。"),
    ("自动化", "TypeScript 严格模式；GitHub Actions 每次 push 自动 build + test（前端、后端两个 job）。"),
    ("不白屏", "骨架屏、空状态、错误边界、离线提示都在；慢网络 / 出错也知道发生了什么。"),
]
for index, (head, body) in enumerate(items):
    x = 0.63 + (index % 2) * 6.1
    yy = 2.55 + (index // 2) * 1.55
    card(slide, x, yy, 5.9, 1.4, head, body, fill=PALE, line=RGBColor(0xD6, 0xDE, 0xE8),
         size=12, title_size=14)
textbox(slide, 0.63, 5.85, 12.0, 0.4, "用户能感知到的就三件事：打开快、点着顺、断网还有页面。",
        size=14, color=ORANGE, bold=True)

# ---------- 9. 优化三 ----------
slide = new_slide("优化三：100 人用过之后，我们改了什么", 9)
fixes = [
    ("注册完还要再登录一次", "注册即登录，直接进平台"),
    ("首页一次加载全部商品", "每页 8 件，点「加载更多」"),
    ("卖家不能编辑 / 下架商品", "我的发布：编辑 / 标记售出 / 删除"),
    ("订单只能一笔一笔确认", "状态筛选 + 一键确认"),
    ("密码看不到、图片只能点上传", "显示密码开关、拖拽上传"),
    ("匿名访问控制台报 401", "改为静默返回 null"),
]
y = 1.12
for problem, fix in fixes:
    textbox(slide, 0.62, y, 3.85, 0.5, "✕ " + problem, size=12, color=MUTED)
    textbox(slide, 4.5, y, 0.35, 0.4, "→", size=15, color=BLUE, bold=True)
    textbox(slide, 4.95, y, 3.1, 0.5, "✓ " + fix, size=12, color=BLUE, bold=True)
    y += 0.68
textbox(slide, 0.62, 5.25, 7.6, 0.4, "高优先级项全部处理；购物篮没做，先用一键确认解决批量确认。",
        size=11.5, color=ORANGE, bold=True)

stats = [
    ("100", "个体验账号，注册 / 登录 / 浏览全部成功"),
    ("462 ms", "平均响应时间（线上实测）"),
    ("819 ms", "P95 响应时间"),
    ("60 件", "发布成功；10 笔完成、1 笔取消、20 条互评"),
]
for index, (value, label_text) in enumerate(stats):
    x = 8.55 + (index % 2) * 2.13
    yy = 1.05 + (index // 2) * 2.5
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, 2.0, 2.25, fill=LIGHT, radius=0.08)
    textbox(slide, x, yy + 0.32, 2.0, 0.6, value, size=24, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER)
    textbox(slide, x + 0.14, yy + 1.05, 1.72, 1.0, label_text, size=10, color=INK,
            align=PP_ALIGN.CENTER)

# ---------- 10. AI 路线 ----------
slide = new_slide("想超越闲鱼：先想本地小模型，最后落地千问", 10)
ai_steps = [
    ("1  想法", "在用户自己的服务器 / 云端跑本地小模型（Ollama + Qwen2.5-0.5B）：数据不出本机、离线能演示、不烧云端额度。"),
    ("2  现实", "本机当时没装 Ollama，部署环境也有限制。先把「模型可切换」做成配置，而不是写死一家。"),
    ("3  落地", "接千问 qwen-flash（OpenAI 兼容）：默认在线；本地地址自动识别成 provider: local。"),
    ("4  兜底", "12 秒没响应就回退模板（provider: fallback）；AI 挂了，交易和页面照常。"),
]
for index, (head, body) in enumerate(ai_steps):
    x = 0.63 + index * 3.05
    card(slide, x, 1.1, 2.85, 2.25, head, body, fill=LIGHT, size=11.5, title_size=14)

shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.63, 3.65, 6.1, 2.75, fill=DARK, radius=0.05)
textbox(slide, 0.9, 3.78, 5.6, 0.35, "想切本地模型：改三个环境变量", size=12, color=WHITE, bold=True)
textbox(slide, 0.9, 4.25, 5.7, 1.6, [
    "MARKET_AI_BASE_URL=http://127.0.0.1:11434/v1/chat/completions",
    "MARKET_AI_MODEL=qwen2.5:0.5b",
    "MARKET_AI_API_KEY=local",
], size=10.5, color=RGBColor(0xD8, 0xE6, 0xF5), spacing=1.35, space_after=3)
textbox(slide, 0.9, 5.75, 5.6, 0.5, "本地地址（127.0.0.1 / localhost）→ provider: local，不需要真实 Key。",
        size=10.5, color=RGBColor(0xB9, 0xC4, 0xD4))

label(slide, 7.1, 3.65, 1.5, 0.4, "为什么这样", size=13)
textbox(slide, 7.1, 4.2, 5.7, 2.2, [
    "· **AI 是加分项，不是单点故障**：交易、搜索、聊天不依赖模型",
    "· **本地优先**：数据不出机器、断网能演示",
    "· **云端兜底**：课堂演示不卡壳",
    "· 三个场景全部有模板回复，provider 会如实标记 fallback",
], size=12.5, color=INK, spacing=1.4, space_after=3)

# ---------- 11. AI 场景 ----------
slide = new_slide("AI 具体用在哪：三个高频、真的省事的地方", 11)
add_picture(slide, PPTIMG / "ai-search.png", 0.63, 1.05, 4.55)
textbox(slide, 0.63, 4.05, 4.55, 0.3, "智能搜索：AI 理解 + 价格过滤", size=10.5, color=MUTED,
        align=PP_ALIGN.CENTER)
add_picture(slide, PPTIMG / "ai-publish.png", 1.11, 4.5, 3.6)
textbox(slide, 0.63, 6.9, 4.55, 0.3, "发布助手：自动填描述、参考价", size=10.5, color=MUTED,
        align=PP_ALIGN.CENTER)

scenes = [
    ("发布助手", "输入标题 → 描述 / 参考价 / 分类 / 成色", "「✨ AI 帮我写」一点，草稿先填好，发布者只改细节。"),
    ("智能搜索", "一句话 → 分类 + 关键词 + 价格区间", "「1000 以内的降噪耳机」→ 数码 · 降噪耳机 · ≤¥1000 → 直接筛出 ¥980 的索尼。"),
    ("沟通话术", "买家 / 卖家身份 → 3 条砍价 / 回复", "「价格还能小刀吗？」「可以同城面交验货吗？」一点就能发。"),
]
for index, (head, line_a, line_b) in enumerate(scenes):
    y = 1.05 + index * 1.95
    card(slide, 5.45, y, 7.25, 1.7, head, line_a + "\n" + line_b, fill=LIGHT, size=11.5,
         title_size=14.5)

# ---------- 12. 成果 ----------
slide = new_slide("现在的成果，和还没做的事", 12)
results = [
    ("13", "件 seed 商品"),
    ("13", "个演示账号"),
    ("3", "个 AI 场景"),
    ("16 + 8", "测试全部通过"),
    ("94 KB", "主包 gzip"),
    ("7 组", "后端接口"),
]
for index, (value, name) in enumerate(results):
    x = 0.63 + (index % 2) * 3.0
    yy = 1.08 + (index // 2) * 1.35
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, 2.85, 1.2, fill=LIGHT, radius=0.08)
    textbox(slide, x, yy + 0.1, 2.85, 0.55, value, size=24, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER)
    textbox(slide, x, yy + 0.72, 2.85, 0.3, name, size=11, color=MUTED, align=PP_ALIGN.CENTER)

label(slide, 6.95, 1.05, 1.15, 0.4, "交付", size=13)
textbox(slide, 6.95, 1.55, 5.85, 1.9, [
    "· GitHub：github.com/doorinsea/secondhand-market",
    "· 线上：market-production-0e02ae9a.up.railway.app",
    "· 文档：docs/项目亮点与演示话术.md",
    "· CI：GitHub Actions（build + test 两个 job）",
], size=11.5, color=INK, spacing=1.35, space_after=2)
label(slide, 6.95, 3.45, 1.35, 0.4, "还没做", fill=ORANGE, size=13)
textbox(slide, 6.95, 3.95, 5.85, 1.35, [
    "· 支付、收藏、购物篮（购物篮先用一键确认替代）",
    "· 本地模型路径已经支持，但本机还没实际拉模型跑通",
    "· AI 需要配 Key；没配时走模板（这是降级，不是故障）",
], size=11.5, color=INK, spacing=1.35, space_after=2)
label(slide, 6.95, 5.3, 1.35, 0.4, "下一步", size=13)
textbox(slide, 6.95, 5.8, 5.85, 0.9, [
    "AI 搜索接进聊天；本地模型实跑；补真实用户测试。",
], size=11.5, color=INK, spacing=1.35)

# 把致谢页移回最后
prs.slides._sldIdLst.append(thanks)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(str(OUTPUT))
print("saved", OUTPUT, "slides:", len(prs.slides))
