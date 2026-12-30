import sys, os, glob
from PIL import Image, ImageDraw, ImageFont
a, b, o = sys.argv[1:]
F = ImageFont.truetype(next(f for f in glob.glob('/usr/share/fonts/**/*.ttf', recursive=True) if 'Bold' in f), 26)
for f in sorted(glob.glob(b + '/*.png')):
    n = os.path.basename(f)
    s = Image.new('RGB', (3840, 1080)); d = ImageDraw.Draw(s, 'RGBA')
    for x, p, t in ((0, a, '0.9.0'), (1920, b, 'new')):
        s.paste(Image.open(p + '/' + n).convert('RGB'), (x, 0))
        w = d.textlength(t, font=F); d.rectangle((x, 1040, x + w + 24, 1080), fill=(0, 0, 0, 170)); d.text((x + 12, 1044), t, font=F, fill=(255, 255, 255))
    # the eight strongest go in pairs/, the spare ones in pairs/extra/
    x = 'extra/' if n.startswith('x_') else ''
    os.makedirs(f'{o}/{x}', exist_ok=True); s.save(f'{o}/{x}{n[:-4]}.jpg', quality=88)
