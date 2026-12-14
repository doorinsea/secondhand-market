from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

SIZE = 512
BRAND = "#ffda00"
INK = "#111111"

img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)
draw.rounded_rectangle([0, 0, SIZE, SIZE], radius=120, fill=BRAND)

font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 320)
text = "换"
box = draw.textbbox((0, 0), text, font=font)
width = box[2] - box[0]
height = box[3] - box[1]
draw.text(
    ((SIZE - width) / 2 - box[0], (SIZE - height) / 2 - box[1]),
    text,
    font=font,
    fill=INK,
)

img.save(OUT / "icon-512.png")
img.resize((192, 192), Image.LANCZOS).save(OUT / "icon-192.png")

# maskable 版本：保留安全区，背景铺满
maskable = Image.new("RGBA", (SIZE, SIZE), BRAND)
mask_draw = ImageDraw.Draw(maskable)
inner = 300
scale = inner / SIZE
small = img.resize((inner, inner), Image.LANCZOS)
maskable.paste(small, ((SIZE - inner) // 2, (SIZE - inner) // 2), small)
maskable.save(OUT / "icon-maskable-512.png")

print("icons written to", OUT)
