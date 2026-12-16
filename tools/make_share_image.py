"""Builds img/share.jpg, the 1200x630 link-preview image (Open Graph / Twitter card).

Run from the repo root: python tools/make_share_image.py
Uses the site's palette (css/site.css): ink background, light text, one teal accent.
Needs Pillow and the Segoe UI fonts that ship with Windows.
"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
INK = (22, 26, 33)          # --charcoal
ON_DARK = (233, 236, 241)   # --on-dark
MUTED = (160, 168, 182)     # soft grey on ink (~7:1)
ACCENT = (15, 118, 110)     # --accent
ACCENT_LIGHT = (94, 190, 178)  # lighter teal for text on ink (~8:1)

FONTS = "C:/Windows/Fonts/"
name_font = ImageFont.truetype(FONTS + "segoeuib.ttf", 76)
tag_font = ImageFont.truetype(FONTS + "segoeui.ttf", 36)
small_font = ImageFont.truetype(FONTS + "segoeuisl.ttf", 30)
url_font = ImageFont.truetype(FONTS + "segoeuib.ttf", 30)

img = Image.new("RGB", (W, H), INK)
d = ImageDraw.Draw(img)

# Teal bar down the left edge
d.rectangle([0, 0, 18, H], fill=ACCENT)

# Round photo with a thin light ring
size = 320
photo = Image.open("img/home/me.jpg").convert("RGB").resize((size, size), Image.LANCZOS)
mask = Image.new("L", (size * 4, size * 4), 0)
ImageDraw.Draw(mask).ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
mask = mask.resize((size, size), Image.LANCZOS)
px, py = 110, (H - size) // 2
ring = 6
d.ellipse([px - ring, py - ring, px + size + ring, py + size + ring], fill=(60, 66, 78))
img.paste(photo, (px, py), mask)

# Text block
tx = px + size + 80
d.text((tx, 150), "Myles Barrett", font=name_font, fill=ON_DARK)
d.text((tx, 250), "Game developer · Computer scientist", font=tag_font, fill=ON_DARK)
d.text((tx, 298), "University of Utah graduate", font=tag_font, fill=MUTED)
d.text((tx, 346), "Husband and father", font=tag_font, fill=MUTED)
d.rectangle([tx, 420, tx + 64, 424], fill=ACCENT_LIGHT)
d.text((tx, 446), "Projects · Games · Anime · Melee · Speedruns", font=small_font, fill=MUTED)
d.text((tx, 498), "mylesbarrett.com", font=url_font, fill=ACCENT_LIGHT)

img.save("img/share.jpg", quality=88, optimize=True, progressive=True)
print("wrote img/share.jpg", img.size)
