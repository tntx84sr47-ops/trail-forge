"""Tile images side by side with a caption under each (Pillow): `python contact_sheet.py OUT.png LABEL=FILE [LABEL=FILE ...]` (cell height 560 px)."""
import sys

from PIL import Image, ImageDraw

out, items = sys.argv[1], [a.split("=", 1) for a in sys.argv[2:]]
cells = []
for label, path in items:
    im = Image.open(path).convert("RGB")
    h = 560
    cells.append((label, im.resize((int(im.width * h / im.height), h), Image.LANCZOS)))
W = sum(c.width for _, c in cells) + 10 * (len(cells) + 1)
sheet = Image.new("RGB", (W, 560 + 52), (28, 30, 36))
d = ImageDraw.Draw(sheet)
x = 10
for label, im in cells:
    sheet.paste(im, (x, 10))
    d.text((x + 8, 560 + 22), label, fill=(235, 235, 235))
    x += im.width + 10
sheet.save(out)
print("sheet", out, sheet.size)
