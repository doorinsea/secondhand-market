"""生成「02 前端」答辩部分（3 页，供团队合并）：重点是与 Agent 的交互与迭代。"""

import re
from pathlib import Path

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
OUTPUT = WORKSPACE / "闲置换换-前端部分-极简版-郝海栋.pptx"
SITE_URL = "https://market-production-0e02ae9a.up.railway.app/"
STORY_URL = SITE_URL + "story/"

BLUE = RGBColor(0x00, 0x40, 0x98)
LIGHT = RGBColor(0xEC, 0xF2, 0xFA)
PALE = RGBColor(0xF8, 0xFA, 0xFD)
ORANGE = RGBColor(0xE0, 0x6C, 0x00)
INK = RGBColor(0x23, 0x2B, 0x36)
MUTED = RGBColor(0x5B, 0x66, 0x76)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
FONT = "Microsoft YaHei"

prs = Presentation(str(TEMPLATE))


# ---------- helpers ----------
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


def textbox(slide, x, y, w, h, lines, size=12, color=INK, bold=False,
            align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.1, space_after=2):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.02)
    tf.margin_top = tf.margin_bottom = Inches(0.02)
    tf.vertical_anchor = anchor
    lines = lines.split("\n") if isinstance(lines, str) else lines
    for index, line in enumerate(lines):
        paragraph = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        paragraph.alignment = align
        paragraph.line_spacing = spacing
        paragraph.space_after = Pt(space_after)
        for part in re.split(r"(\*\*.+?\*\*)", line):
            if not part:
                continue
            strong = part.startswith("**") and part.endswith("**")
            run = paragraph.add_run()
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


def label(slide, x, y, w, h, text, fill=BLUE, color=WHITE, size=12):
    shp = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill=fill, radius=0.14)
    tf = shp.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(0.04)
    tf.margin_top = tf.margin_bottom = Inches(0.01)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    paragraph = tf.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    run = paragraph.add_run()
    run.text = text
    style_run(run, size, color, True)
    return shp


def link_text(slide, x, y, w, h, text, url, size=10.5, color=BLUE, bold=False,
              align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.MIDDLE):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = False
    tf.margin_left = tf.margin_right = Inches(0.02)
    tf.margin_top = tf.margin_bottom = Inches(0.01)
    tf.vertical_anchor = anchor
    paragraph = tf.paragraphs[0]
    paragraph.alignment = align
    run = paragraph.add_run()
    run.text = text
    style_run(run, size, color, bold)
    run.hyperlink.address = url
    run.font.underline = True
    return box


def footer_link(slide):
    return link_text(slide, 0.55, 7.19, 8.5, 0.25,
                     "🌐 market-production-0e02ae9a.up.railway.app",
                     SITE_URL, size=8, color=WHITE)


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


# ---------- keep only the template cover ----------
sld_ids = list(prs.slides._sldIdLst)
cover = prs.slides[0]
for sld_id in sld_ids[1:]:
    prs.part.drop_rel(sld_id.rId)
    prs.slides._sldIdLst.remove(sld_id)

set_shape_text(cover.shapes.title, "02 前端：和 Agent 一起，把想法做成能点的产品", 30, WHITE, True)
for shp in cover.shapes:
    if shp.has_text_frame and "XXX" in shp.text_frame.text and "汇报人" in shp.text_frame.text:
        replace_run_text(cover, "XXX", "郝海栋")
    if shp.has_text_frame and "202X" in shp.text_frame.text:
        set_shape_text(shp, "2026 年 12 月 · 前端部分", 24, INK, False)
    if shp.has_text_frame and "XXXXX" in shp.text_frame.text and "答辩" in shp.text_frame.text:
        shp._element.getparent().remove(shp._element)

shape(cover, MSO_SHAPE.ROUNDED_RECTANGLE, 2.05, 5.48, 9.25, 0.58,
      fill=WHITE, line=RGBColor(0xC3, 0xD4, 0xEA), radius=0.28)
link_text(cover, 2.05, 5.48, 9.25, 0.58,
          "🌐 现场演示：market-production-0e02ae9a.up.railway.app/story/",
          STORY_URL, size=15, color=BLUE, bold=True, align=PP_ALIGN.CENTER)
textbox(cover, 2.05, 6.12, 9.25, 0.3,
        "流程：整体引入 → 02 前端（本段）→ 后端 → 数据分析　·　详细内容都在网站里",
        size=10.5, color=MUTED, align=PP_ALIGN.CENTER)


# ---------- content slide helper ----------
def new_slide(title, number, notes):
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text_frame.clear()
    run = slide.shapes.title.text_frame.paragraphs[0].add_run()
    run.text = title
    style_run(run, 24, INK, True)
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


# ---------- slide 2: 4 real agent interactions ----------
slide = new_slide(
    "和 Agent 的 4 个真实交互样例",
    2,
    "（约 45 秒）举 4 个真实例子。第一句我只给了目标和分类，Agent 先拆闲鱼的信息架构、定接口契约，再出第一版；体验报告那次我只说“根据这个修改一版”，它逐条修了 9 项；UI 冲突那次它先提醒我远端被队友改过，给了“保留后端和部署、只回退 UI”的方案；这个现场站，也是从一句“用最真实的网站讲”做出来的。共同点是：我说目标和约束，它落地并给出证据——测试、构建、浏览器截图。",
)
textbox(slide, 0.63, 0.83, 12.1, 0.32,
        "老师说重点看「怎么和 Agent 交互」——这 4 句都是人话，但都有**目标、约束、验收**。",
        size=11.5, color=MUTED)

cards = [
    ("01", "逆向拆解",
     "「参考闲鱼的信息架构，做一个校园二手前端；先做 MVP。」",
     "拆信息架构和状态 → 先定字段与接口契约 → 用 mock 先跑通首页、详情、发布、我的。",
     "→ 第一版能点的 MVP；不抄源码和素材。"),
    ("02", "体验报告迭代",
     "「根据这个修改一版。」（附上 100 人体验报告）",
     "读报告 → 9 项逐条改：注册即登录、首页分页、商品管理、订单一键确认、宽屏四列、拖拽上传……",
     "→ 平均响应 462ms 的体验版；每项都有验证。"),
    ("03", "冲突 & 决策",
     "「直接交到 main，覆盖之前 UI。」",
     "先提醒：远端 UI 已被队友改版。给方案——保留后端 / Dockerfile / Railway，只回退黄色 UI。",
     "→ 后端修复和部署都在；CI 全绿，main 更新。"),
    ("04", "把新想法变成站",
     "「用一个最真实的网站，从第一步到最后一步把完整步骤展现出来。」",
     "做成能点的 5 阶段站：代码 → 逆向 → 优化 → AI → 沟通；AI 页真的调接口。",
     "→ 就是你现在打开的 /story/。"),
]

for index, (num, title, quote, agent, result) in enumerate(cards):
    x = 0.63 + (index % 2) * 6.08
    y = 1.22 + (index // 2) * 2.13
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, 5.95, 2.0, fill=LIGHT, radius=0.07)
    label(slide, x + 0.17, y + 0.14, 0.58, 0.34, num, size=12.5)
    textbox(slide, x + 0.86, y + 0.11, 4.9, 0.4, title, size=14.5, color=BLUE, bold=True)
    textbox(slide, x + 0.18, y + 0.57, 5.6, 0.45, "**你说：**" + quote, size=11, color=INK, spacing=1.08)
    textbox(slide, x + 0.18, y + 1.02, 5.6, 0.55, "**Agent：**" + agent, size=10.5, color=INK, spacing=1.08)
    textbox(slide, x + 0.18, y + 1.62, 5.6, 0.3, result, size=10.5, color=ORANGE, bold=True)

shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.63, 5.58, 12.1, 0.55, fill=BLUE, radius=0.12)
textbox(slide, 0.63, 5.6, 12.1, 0.5,
        "交互公式：目标 + 约束 / 素材 + 验收标准　——　也让 Agent 先给方案、说“不”，再由你拍板。",
        size=12.5, color=WHITE, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
link_text(slide, 0.63, 6.4, 12.1, 0.35,
          "详细 7 次对话 →  /story/ 第 05 站「沟通」  ·  点击打开演示站",
          STORY_URL, size=10.5, color=BLUE, align=PP_ALIGN.CENTER)

# ---------- slide 3: iteration timeline ----------
slide = new_slide(
    "迭代过程：每一句「再改一版」，都进到了下一版",
    3,
    "（约 25 秒）这是迭代线：六轮，每一轮都是“你一句话 → Agent 做出来 → 我再提一遍”。每一步都有能点的东西可以验证。详细过程、7 次对话都在网站里，现在打开 /story/，我们一起看。",
)
textbox(slide, 0.63, 0.83, 12.1, 0.32,
        "6 轮迭代全部来自真实对话——不是写好的剧本，是一句句改出来的。",
        size=11.5, color=MUTED)

iterations = [
    ("01", "v0.1 MVP", "你：参考闲鱼做前端，先 MVP", "Agent：接口契约 + mock → 首页 / 详情 / 发布 / 我的"),
    ("02", "接上真后端", "你：把远程的账号、订单、聊天接进来", "Agent：合 7 个 PR，mock → 真数据"),
    ("03", "前端优化", "你：要完整、好看、老师一眼记住", "Agent：设计系统、微交互、PWA；主包 94 KB"),
    ("04", "加 AI", "你：加智能搜索、补测试、写话术", "Agent：qwen-flash 三场景 + 规则兜底 + CI"),
    ("05", "体验报告", "你：根据这 100 人报告改一版", "Agent：9 项修复；分页 / 管理 / 一键确认"),
    ("06", "现场站 & 上线", "你：用最真实的网站来讲", "Agent：5 阶段站 + main 上线 + 可点链接"),
]
for index, (num, title, said, did) in enumerate(iterations):
    x = 0.55 + (index % 3) * 4.14
    y = 1.2 + (index // 3) * 2.07
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, 3.96, 1.88, fill=LIGHT, radius=0.07)
    label(slide, x + 0.15, y + 0.13, 0.5, 0.3, num, size=11)
    textbox(slide, x + 0.75, y + 0.1, 3.1, 0.36, title, size=13.5, color=BLUE, bold=True)
    textbox(slide, x + 0.16, y + 0.56, 3.66, 1.2,
            ["**" + said + "**", did], size=10.5, color=INK, spacing=1.18, space_after=6)

shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 0.55, 5.52, 12.23, 0.55, fill=BLUE, radius=0.12)
textbox(slide, 0.55, 5.54, 12.23, 0.5,
        "怎么协作：你定方向、给约束；Agent 拆任务、写代码、跑测试、找坑 —— 先验证，再交付。",
        size=12.5, color=WHITE, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
link_text(slide, 0.55, 6.32, 12.23, 0.35,
          "现场演示 →  market-production-0e02ae9a.up.railway.app/story/  ·  第 05 站是完整的 7 次对话",
          STORY_URL, size=10.5, color=BLUE, align=PP_ALIGN.CENTER)

# cover speaker notes
cover.notes_slide.notes_text_frame.text = (
    "（约 10 秒）接下来是前端。我不念 PPT，详细过程都在这个网站里——这三页只讲清楚一件事：我是怎么和 Agent 交互，把它一步步做出来的。后面后端、数据分析的两位同学继续。"
)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(str(OUTPUT))
print("saved", OUTPUT, "slides:", len(prs.slides))
