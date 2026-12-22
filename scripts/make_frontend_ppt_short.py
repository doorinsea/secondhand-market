"""生成 1 分半版的《闲置换换 · 前端答辩》PPT（6 页，含演讲者备注）。"""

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
OUTPUT = WORKSPACE / "闲置换换-前端答辩-1分半-郝海栋.pptx"
IMG = ROOT / "screenshots"
PPTIMG = IMG / "ppt"

BLUE = RGBColor(0x00, 0x40, 0x98)
LIGHT = RGBColor(0xEC, 0xF2, 0xFA)
ORANGE = RGBColor(0xE0, 0x6C, 0x00)
INK = RGBColor(0x23, 0x2B, 0x36)
MUTED = RGBColor(0x5B, 0x66, 0x76)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
DARK = RGBColor(0x12, 0x1B, 0x2C)
FONT = "Microsoft YaHei"

prs = Presentation(str(TEMPLATE))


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


def textbox(slide, x, y, w, h, lines, size=13, color=INK, bold=False,
            align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.12, space_after=4):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.02)
    tf.margin_top = tf.margin_bottom = Inches(0.02)
    tf.vertical_anchor = anchor
    lines = lines.split("\n") if isinstance(lines, str) else lines
    for index, line in enumerate(lines):
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space_after)
        p.line_spacing = spacing
        for part in re.split(r"(\*\*.+?\*\*)", line):
            if not part:
                continue
            strong = part.startswith("**") and part.endswith("**")
            run = p.add_run()
            run.text = part[2:-2] if strong else part
            style_run(run, size, color, bold or strong)
    return box


def shape(slide, kind, x, y, w, h, fill=None, line=None, radius=None):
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
        shp.line.width = Pt(0.75)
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
         title_size=12.5):
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill=fill, radius=0.08)
    textbox(slide, x + 0.14, y + 0.08, w - 0.28, 0.34, title, size=title_size,
            color=title_color, bold=True)
    textbox(slide, x + 0.14, y + 0.42, w - 0.28, h - 0.48, body, size=size, color=INK)


def picture(slide, path, x, y, width, max_h=None):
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
    return width, height


sld_ids = list(prs.slides._sldIdLst)
thanks = sld_ids[13]
thanks_slide = prs.slides[13]
for sld_id in sld_ids[1:13]:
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
cover = prs.slides[0]
set_shape_text(cover.shapes.title, "闲置换换：校园二手交易平台前端设计", 38, WHITE, True)
for shp in cover.shapes:
    if shp.has_text_frame and "202X" in shp.text_frame.text:
        set_shape_text(shp, "2026 年 12 月", 32, INK, False)
    if shp.has_text_frame and "XXXXX" in shp.text_frame.text and "答辩" in shp.text_frame.text:
        shp._element.getparent().remove(shp._element)
replace_run_text(cover, "汇报人：XXX", "汇报人：郝海栋")
if not any(shp.has_text_frame and "郝海栋" in shp.text_frame.text for shp in cover.shapes):
    replace_run_text(cover, "XXX", "郝海栋")

cover_links(cover)

# 致谢
replace_run_text(thanks_slide, "XXXXXXXXX", "闲置换换 · 校园二手交易平台前端")
replace_run_text(thanks_slide, "XXX", "郝海栋")
for shp in thanks_slide.shapes:
    if shp.has_text_frame and "202X" in shp.text_frame.text:
        set_shape_text(shp, "2026 年 12 月", 32, INK, False)

thanks_links(thanks_slide)


def new_slide(title, number, notes):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text_frame.clear()
    run = slide.shapes.title.text_frame.paragraphs[0].add_run()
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
            r = tf.paragraphs[0].add_run()
            r.text = str(number)
            style_run(r, 10, WHITE, True)
            has_number = True
    if not has_number:
        textbox(slide, 11.9, 7.17, 1.2, 0.28, str(number), size=10, color=WHITE, bold=True,
                align=PP_ALIGN.RIGHT)
    footer_link(slide)
    slide.notes_slide.notes_text_frame.text = notes
    return slide


# ---------- 2. 逆向拆解 ----------
slide = new_slide(
    "逆向工程：把闲鱼拆开看",
    2,
    "（约 20 秒）当时 REA 很火，我把闲鱼从首页、详情、发布、聊天到「我的」全套拆了一遍：先看页面，再拆信息架构和状态，写成前端规格，最后用 React 组件自己实现。拆的是结构和流程，不抄代码和素材——这一步省掉了大部分初始设计的时间。",
)
shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.6, 1.05, 5.75, 1.4, fill=DARK, radius=0.06)
textbox(slide, 0.82, 1.14, 5.3, 0.4, "“Reverse engineer everything. Watch this 👇”",
        size=15, color=WHITE, bold=True)
textbox(slide, 0.82, 1.56, 5.3, 0.28, "— Matthew Berman · 2025-10-11", size=10.5,
        color=RGBColor(0xB9, 0xC4, 0xD4))
textbox(slide, 0.82, 1.86, 5.3, 0.3, "REA（Reverse Engineer Anything）刷屏时的一句流行话",
        size=10.5, color=RGBColor(0xB9, 0xC4, 0xD4))

steps = [("1", "看", "把五个页面摆一起"), ("2", "拆", "拆结构和状态"),
         ("3", "记", "写成前端规格"), ("4", "画", "React 自己实现")]
for index, (num, head, body) in enumerate(steps):
    x = 0.6 + index * 1.47
    label(slide, x, 2.62, 0.4, 0.38, num, size=13)
    textbox(slide, x + 0.48, 2.6, 1.0, 0.32, head, size=13.5, color=BLUE, bold=True)
    textbox(slide, x, 3.08, 1.4, 0.55, body, size=10.5, color=INK)

textbox(slide, 0.6, 3.8, 5.8, 1.7, [
    "· 信息架构：分类胶囊、双列卡片、详情操作栏、发布表单顺序",
    "· 状态：在售 / 交易中 / 已售出；加载 / 空 / 错误 / 离线",
    "· 前端规格：字段、交互、文案先定好，页面照它实现",
], size=12, color=INK, spacing=1.35, space_after=3)
textbox(slide, 0.6, 5.75, 5.8, 0.45, "拆的是结构和流程，不是代码和素材。", size=14,
        color=ORANGE, bold=True)

textbox(slide, 6.75, 1.0, 5.9, 0.35, "拆出来的 6 个骨架", size=15, color=BLUE, bold=True)
skeletons = [
    ("分类胶囊", "全部 / 生活 / 数码 / 学习 / 其他"),
    ("双列卡片流", "封面、成色、标题、价格"),
    ("详情底部栏", "我想要 / 联系卖家"),
    ("发布表单", "图 → 标题 → 描述 → 分类/价格"),
    ("已售出盖章", "一眼看出不能买"),
    ("聊天气泡", "快捷话术 + 未读红点"),
]
for index, (head, body) in enumerate(skeletons):
    x = 6.75 + (index % 2) * 3.0
    yy = 1.42 + (index // 2) * 1.55
    card(slide, x, yy, 2.85, 1.38, head, body, fill=LIGHT, size=10.5)

# ---------- 3. 功能与设计 ----------
slide = new_slide(
    "功能与设计：买、卖两条线，先画地图再写组件",
    3,
    "（约 18 秒）功能上我拆成买卖两条线：买家是搜索、详情、聊、下单、确认、互评；卖家是发布、管理商品、确认订单。设计流程是先画页面地图，再定组件和状态，最后落到接口约定——字段先定好，前端用 mock 跑通，后端接上页面不用改。",
)
label(slide, 0.6, 0.98, 0.55, 0.38, "买", size=12.5)
textbox(slide, 1.28, 0.98, 11.3, 0.38,
        "搜索 / 分类  →  商品详情  →  聊一聊  →  下单锁价  →  双方确认  →  互评",
        size=12.5, color=INK)
label(slide, 0.6, 1.45, 0.55, 0.38, "卖", fill=ORANGE, size=12.5)
textbox(slide, 1.28, 1.45, 11.3, 0.38,
        "发布商品  →  我的发布  →  订单确认  →  双方完成  →  评价", size=12.5, color=INK)

shots = [
    (IMG / "detail.png", "详情：信用等级 + 联系方式 + 下单"),
    (PPTIMG / "ai-publish.png", "发布：图片 / 描述 / 分类 / 价格，AI 可代写"),
    (PPTIMG / "mine-manage.png", "我的发布：编辑 / 标售出 / 删除"),
]
for index, (path, caption) in enumerate(shots):
    x = 0.63 + index * 4.12
    picture(slide, path, x, 1.95, 3.85)
    textbox(slide, x, 4.5, 3.85, 0.35, caption, size=10.5, color=MUTED, align=PP_ALIGN.CENTER)

for index, step_text in enumerate(["需求", "页面地图", "组件与状态", "接口契约"]):
    x = 0.63 + index * 3.05
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 5.05, 2.7, 0.45, fill=BLUE, radius=0.12)
    textbox(slide, x, 5.07, 2.7, 0.4, step_text, size=13, color=WHITE, bold=True,
            align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    if index < 3:
        textbox(slide, x + 2.72, 5.07, 0.32, 0.4, "→", size=15, color=BLUE, bold=True,
                align=PP_ALIGN.CENTER)
textbox(slide, 0.63, 5.75, 12.0, 0.7,
        "信任设计：信用等级（售出量 + 返评自动算）、已售出盖章、站内私信 + 快捷话术。",
        size=12, color=INK)
textbox(slide, 0.63, 6.4, 12.0, 0.4, "前端先用 mock 跑通，后端按同一套接口接上，页面不用改。",
        size=11.5, color=ORANGE, bold=True)

# ---------- 4. 优化 ----------
slide = new_slide(
    "优化：看着像产品，用着不卡",
    4,
    "（约 25 秒）第二步是优化。设计系统把加载、空、错误、离线都做成统一状态，微交互让点击有回应；工程上每个页面单独打包，主包只有 94KB，还做了 PWA 离线。100 人体验报告里平均响应 462 毫秒；报告提的注册重复登录、首页一次加载全部、卖家不能改商品、订单只能逐笔确认，我都逐条修了。",
)
numbers = [("94 KB", "主包 gzip"), ("16 + 8", "测试全部通过"), ("100 人", "体验报告"),
           ("3 个", "AI 场景")]
for index, (value, name) in enumerate(numbers):
    x = 0.63 + index * 3.05
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 1.05, 2.85, 1.02, fill=LIGHT, radius=0.08)
    textbox(slide, x, 1.1, 2.85, 0.5, value, size=23, color=BLUE, bold=True,
            align=PP_ALIGN.CENTER)
    textbox(slide, x, 1.62, 2.85, 0.3, name, size=10.5, color=MUTED, align=PP_ALIGN.CENTER)

items = [
    ("设计系统", "骨架屏 / 空状态 / 错误兜底 / 离线提示，统一组件"),
    ("微交互", "页面淡入、卡片入场、按压反馈，支持少动效模式"),
    ("性能与离线", "每页单独打包、图片懒加载、PWA 缓存外壳"),
    ("体验迭代", "注册即登录、分页加载、商品管理、一键确认"),
]
for index, (head, body) in enumerate(items):
    x = 0.63 + (index % 2) * 3.0
    yy = 2.35 + (index // 2) * 1.55
    card(slide, x, yy, 2.85, 1.4, head, body, fill=LIGHT, size=10.5, title_size=13)

picture(slide, PPTIMG / "mine-manage.png", 7.1, 2.35, 5.35)
textbox(slide, 6.75, 5.85, 6.0, 0.3, "我的：发布管理 + 订单 + 收到的评价", size=10.5,
        color=MUTED, align=PP_ALIGN.CENTER)
textbox(slide, 0.63, 5.85, 6.2, 0.5, "打开快、点着顺、断网还有页面。", size=14, color=ORANGE,
        bold=True)

# ---------- 5. AI ----------
slide = new_slide(
    "AI 体验：先想本地小模型，最后落地千问",
    5,
    "（约 20 秒）第三步想超越闲鱼：一开始想在云端跑本地小模型，数据不出本机、离线也能演示；当时本机没装 Ollama，就先把它做成可切换的配置，实际接的是千问 qwen-flash。用在三个地方：发布助手、智能搜索、沟通话术。12 秒超时就回退模板——AI 是加分项，不是单点故障。",
)
ai_steps = [
    ("想法", "在云端 / 本机跑本地小模型（Ollama + Qwen2.5-0.5B）：离线、数据不出机器"),
    ("落地", "实际接千问 qwen-flash；保留本地切换：改 BASE_URL / MODEL / API_KEY"),
    ("兜底", "12 秒超时回退模板，provider 标 fallback；交易和页面照常"),
]
for index, (head, body) in enumerate(ai_steps):
    x = 0.63 + index * 4.12
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 1.05, 3.9, 1.35, fill=LIGHT, radius=0.08)
    textbox(slide, x + 0.18, 1.12, 3.55, 0.32, head, size=14, color=BLUE, bold=True)
    textbox(slide, x + 0.18, 1.5, 3.55, 0.85, body, size=11, color=INK)

scenes = [
    ("发布助手", "输入标题 → 描述 / 参考价 / 分类 / 成色"),
    ("智能搜索", "「1000 以内的降噪耳机」→ 数码 · 降噪耳机 · ≤¥1000 → ¥980 索尼"),
    ("沟通话术", "买家 / 卖家 → 3 条砍价 / 回复"),
]
for index, (head, body) in enumerate(scenes):
    y = 2.75 + index * 1.05
    shape(slide, MSO_SHAPE.RECTANGLE, 0.63, y + 0.05, 0.08, 0.32, fill=BLUE)
    textbox(slide, 0.86, y, 5.4, 0.32, head, size=13.5, color=BLUE, bold=True)
    textbox(slide, 0.86, y + 0.36, 5.5, 0.6, body, size=11, color=INK)

picture(slide, PPTIMG / "ai-search.png", 6.95, 2.65, 2.85)
picture(slide, PPTIMG / "ai-publish.png", 9.85, 2.65, 2.85)
textbox(slide, 6.9, 4.55, 5.85, 0.3, "智能搜索 + 发布助手（实拍）", size=10, color=MUTED,
        align=PP_ALIGN.CENTER)
textbox(slide, 6.9, 4.95, 5.85, 0.8, [
    "本地模型切换（改三个环境变量）：",
    "MARKET_AI_BASE_URL / MARKET_AI_MODEL / MARKET_AI_API_KEY",
], size=10, color=INK, spacing=1.25, space_after=1)
textbox(slide, 0.63, 6.15, 12.0, 0.5, "AI 是加分项，不是单点故障。", size=14, color=ORANGE,
        bold=True)

prs.slides._sldIdLst.append(thanks)
prs.save(str(OUTPUT))
print("saved", OUTPUT, "slides:", len(prs.slides))
