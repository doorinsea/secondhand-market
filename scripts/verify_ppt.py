import sys
from pathlib import Path
from zipfile import ZipFile

from pptx import Presentation

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent.parent / "闲置换换-前端答辩-郝海栋.pptx"
prs = Presentation(str(path))
print("slides:", len(prs.slides), "size:", prs.slide_width / 914400, "x", prs.slide_height / 914400)

with ZipFile(path) as zf:
    names = zf.namelist()
    duplicates = sorted({name for name in names if names.count(name) > 1})
    print("duplicate zip entries:", duplicates)
    print("pptx size KB:", round(path.stat().st_size / 1024, 1))

for index, slide in enumerate(prs.slides, 1):
    texts = []
    for shape in slide.shapes:
        if shape.has_text_frame and shape.text_frame.text.strip():
            texts.append(shape.text_frame.text.strip().replace("\n", " / "))
    print(f"\n--- {index} ---")
    print(" | ".join(texts)[:420])
    for shape in slide.shapes:
        right = (shape.left + shape.width) / 914400
        bottom = (shape.top + shape.height) / 914400
        if right > 13.36 or bottom > 7.52:
            print("  OUT OF BOUNDS:", shape.name, round(right, 2), round(bottom, 2))
