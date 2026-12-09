#!/usr/bin/env python3
"""仮の OGP 画像（1200×630）とアイコンを作る。macOS のヒラギノ明朝を使う。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
FONT = "/System/Library/Fonts/ヒラギノ明朝 ProN.ttc"

def font(size, idx=1):
    return ImageFont.truetype(FONT, size, index=idx)

W, H = 1200, 630
img = Image.new("RGB", (W, H), "#0f1830")
d = ImageDraw.Draw(img)
# 青海波
for y in range(0, H + 40, 36):
    for x in range((y // 36) % 2 * 36, W + 72, 72):
        for r in (34, 24, 14):
            d.arc([x - r, y - r, x + r, y + r], 180, 360, fill="#1a2650", width=3)
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([600, 40, 1180, 620], fill=(242, 193, 78, 90))
img.paste(Image.alpha_composite(img.convert("RGBA"), glow.filter(ImageFilter.GaussianBlur(80))).convert("RGB"))
d = ImageDraw.Draw(img)

def card(x, y, w, h, frame, inner, ink, rarity, name, yomi, rot):
    c = Image.new("RGBA", (w + 40, h + 40), (0, 0, 0, 0))
    cd = ImageDraw.Draw(c)
    cd.rounded_rectangle([20, 20, w + 20, h + 20], 22, fill=frame)
    cd.rounded_rectangle([32, 32, w + 8, h + 8], 14, fill=inner)
    cd.text((50, 46), rarity, font=font(40), fill=frame)
    cd.text((w // 2 + 20, 120), yomi, font=font(24, 0), fill=ink, anchor="mm")
    cd.text((w // 2 + 20, h // 2 + 30), name, font=font(110 if len(name) <= 2 else 74), fill=ink, anchor="mm")
    c = c.rotate(rot, resample=Image.BICUBIC, expand=True)
    img.paste(c, (x, y), c)

card(640, 120, 250, 340, "#8a6b47", "#f4ede0", "#2b2118", "N", "石田", "いしだ", 8)
card(850, 70, 260, 350, "#d59a12", "#fff4d6", "#2a1d05", "SSR", "小早川", "こばやかわ", -6)

d.text((70, 150), "苗字ガチャ", font=font(120), fill="#f4ede0")
d.text((74, 310), "あなたの苗字は何レア？", font=font(54), fill="#f2c14e")
d.text((76, 400), "人数が少ない苗字ほどレア。", font=font(34, 0), fill="#d8d2e4")
d.text((76, 452), "無料・登録なし・何回でも。", font=font(34, 0), fill="#d8d2e4")
d.rounded_rectangle([70, 70, 128, 128], 10, fill="#d9452b")
d.text((99, 99), "苗", font=font(40), fill="#fff", anchor="mm")
img.save(ROOT / "public" / "ogp.png", optimize=True)

icon = Image.new("RGB", (180, 180), "#d9452b")
idr = ImageDraw.Draw(icon)
idr.rounded_rectangle([10, 10, 170, 170], 22, outline="#f7b8a8", width=5)
idr.text((90, 92), "苗", font=font(110), fill="#fff", anchor="mm")
icon.save(ROOT / "public" / "apple-touch-icon.png", optimize=True)
print("ok")
