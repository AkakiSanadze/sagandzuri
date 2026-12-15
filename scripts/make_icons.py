#!/usr/bin/env python3
# Builds the favicon suite and the OG image from favicon/icon-master.webp.
# ASCII-only source: Georgian strings come from data/labels.json.
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAV = os.path.join(ROOT, 'favicon')
IMG = os.path.join(ROOT, 'img')
BG = (28, 18, 12)
GOLD = (226, 161, 60)
CREAM = (245, 236, 220)
MUTED = (185, 167, 138)
SERIF = '/usr/share/fonts/truetype/noto/NotoSerifGeorgian-Bold.ttf'
SANS = '/usr/share/fonts/truetype/noto/NotoSansGeorgian-Regular.ttf'


def main():
    labels = json.load(open(os.path.join(ROOT, 'data', 'labels.json'), encoding='utf-8'))
    master = Image.open(os.path.join(FAV, 'icon-master.webp')).convert('RGB')
    for size in (512, 192, 180, 32, 16):
        im = master.resize((size, size), Image.LANCZOS)
        name = {512: 'icon-512.png', 192: 'icon-192.png', 180: 'apple-touch-icon.png',
                32: 'favicon-32x32.png', 16: 'favicon-16x16.png'}[size]
        im.save(os.path.join(FAV, name), 'PNG')

    # maskable: 80% art inside a solid safe zone
    mask = Image.new('RGB', (512, 512), BG)
    art = master.resize((410, 410), Image.LANCZOS)
    mask.paste(art, (51, 51))
    mask.save(os.path.join(FAV, 'icon-512-maskable.png'), 'PNG')

    master.resize((256, 256), Image.LANCZOS).save(os.path.join(FAV, 'favicon.ico'), format='ICO',
                                                  sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

    # OG image 1200x630
    og = Image.new('RGB', (1200, 630), BG)
    d = ImageDraw.Draw(og)
    for y in range(630):
        t = y / 630.0
        d.line([(0, y), (1200, y)], fill=(int(28 + 10 * t), int(18 + 7 * t), int(12 + 4 * t)))
    icon = master.resize((320, 320), Image.LANCZOS)
    og.paste(icon, (70, 155))
    f_title = ImageFont.truetype(SERIF, 96)
    f_tag = ImageFont.truetype(SANS, 34)
    x = 440
    d.text((x, 190), labels['brand'], font=f_title, fill=CREAM)
    d.line([(x, 325), (760, 325)], fill=GOLD, width=3)
    words = labels['tagline'].split(' ')
    lines, cur = [], ''
    for w in words:
        test = (cur + ' ' + w).strip()
        if d.textlength(test, font=f_tag) > 680:
            lines.append(cur)
            cur = w
        else:
            cur = test
    if cur:
        lines.append(cur)
    y = 360
    for ln in lines:
        d.text((x, y), ln, font=f_tag, fill=MUTED)
        y += 52
    og.save(os.path.join(IMG, 'og.png'), 'PNG')
    print('icons + og.png written')


if __name__ == '__main__':
    main()
