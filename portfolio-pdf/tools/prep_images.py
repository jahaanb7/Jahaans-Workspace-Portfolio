"""Collect, crop and compress every figure the portfolio uses into src/img.

Sources (local clones / working folders, set W to where they live):
  W/render/       Orion STL renders made with tools/render.py (CAD files from the Orion repo)
  W/sketch/       colour marker sketches made with the sketch-to-3d skill from the CAD models
  W/repos/        clones of the project repositories
  W/site/         assets copied from the portfolio website
  SCH             KiCad SVG exports of the Orion schematic sheets
Only real CAD renders, KiCad exports, program screenshots and sketch-to-3d sketches are used.
"""
import json, os, re, sys
from PIL import Image

W = os.environ.get('W', '/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/pdf-work')
SCH = os.environ.get('SCH', '/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/orion-sch-svg')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'img')
os.makedirs(OUT, exist_ok=True)
R, SITE = W + '/repos', W + '/site'
WHITE = (255, 255, 255)


def flat(im, bg=WHITE):
    im = im.convert('RGBA'); b = Image.new('RGBA', im.size, bg + (255,)); b.alpha_composite(im); return b.convert('RGB')


def save(im, name, maxw=None, q=88):
    if maxw and im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    p = os.path.join(OUT, name)
    if name.endswith('.jpg'):
        im.convert('RGB').save(p, quality=q, optimize=True, progressive=True, subsampling=0)
    else:
        im.save(p, optimize=True)
    print(name, im.size, os.path.getsize(p) // 1024, 'KB')


def crop_alpha(path, pad=30):
    im = Image.open(path).convert('RGBA')
    bb = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    bb = (max(bb[0] - pad, 0), max(bb[1] - pad, 0), min(bb[2] + pad, im.width), min(bb[3] + pad, im.height))
    return im.crop(bb)


def sketch(name, out, padx=0.22, pady=0.25):
    """Crop a sketch-to-3d colour still around the object box the skill reports."""
    d = f'{W}/sketch/{name}'
    box = re.search(r'box (\d+),(\d+),(\d+),(\d+)', open(d + '/report.json').read()).groups()
    x0, y0, x1, y1 = map(int, box)
    im = Image.open(d + '/stills/colour.png').convert('RGB')
    w, h = x1 - x0, y1 - y0
    bb = (max(0, x0 - int(w * padx)), max(0, y0 - int(h * pady)), min(im.width, x1 + int(w * padx)), min(im.height, y1 + int(h * pady)))
    save(im.crop(bb), out, 2000)


# Orion: renders of the repo's STL files, and the KiCad sheets
save(crop_alpha(W + '/render/orion-hero.png', 40), 'orion-hero.png', 2400)
save(crop_alpha(W + '/render/orion-exploded.png', 40), 'orion-exploded.png', 3000)


def sch(src, dst, vb=None):
    """KiCad SVG export recoloured to black ink for print; vb crops to the drawn area."""
    s = open(src).read()
    M = {'#840000': '#000000', '#A90000': '#555555', '#006464': '#000000', '#009600': '#000000', '#FFFFC2': '#f4f4f4',
         '#0000C2': '#000000', '#000084': '#000000', '#725600': '#000000', '#0F0F0F': '#000000', '#F5F4EF': 'none'}
    for k, v in M.items():
        s = re.sub(k, v, s, flags=re.I)
    # KiCad adds invisible <text> copies of every label; drop them so no fallback font gets embedded
    s = re.sub(r'<text[^>]*?opacity="0"[^>]*>.*?</text>', '', s, flags=re.S)
    if vb is None:
        w, h = map(float, re.search(r'viewBox="0\.0000 0\.0000 ([\d.]+) ([\d.]+)"', s).groups())
        vb = '%.1f %.1f %.1f %.1f' % (4, 4, w - 8, h - 8)
    s = re.sub(r'width="[^"]+mm" height="[^"]+mm" viewBox="[^"]+"', 'viewBox="%s" preserveAspectRatio="xMidYMid meet"' % vb, s, count=1)
    open(os.path.join(OUT, dst), 'w').write(s); print(dst, os.path.getsize(os.path.join(OUT, dst)) // 1024, 'KB')


# all five Orion sheets (FCC_Peripherals from periph/, see orion-sch-facts.md)
sch(SCH + '/FlightController.svg', 'sch-root.svg')
sch(SCH + '/power/PowerSystem.svg', 'sch-power.svg', '10 11 279 150')
sch(SCH + '/FlightController-Flight Compute Module.svg', 'sch-fcm.svg')
sch(SCH + '/periph/FCC_Peripherals.svg', 'sch-periph.svg', '8 9 116 86')
sch(SCH + '/FlightController-Navigation Sensors.svg', 'sch-nav.svg', '11 11 279 186')

# ATLAS: renders of the public repo's cad/RadioTelescope_Master.step (tools/atlas_cfg.py + render.py)
save(crop_alpha(W + '/render/atlas-public.png', 30), 'atlas-dish.png', 2000)
save(crop_alpha(W + '/render/atlas-mount.png', 30), 'atlas-mount.png', 1400)

# Software screenshots
for n in ['wireframe', 'textured', 'rabbit']:
    save(Image.open(SITE + f'/images/rasterix-{n}.webp').convert('RGB'), f'rasterix-{n}.png')
for n in ['020', '160', '420']:
    save(Image.open(SITE + f'/images/fluid-seq-{n}.webp').convert('RGB'), f'fluid-{n}.jpg', 900, 90)
# drop anything the page doesn't reference (skip when PREVIEW is set)
if os.environ.get('PREVIEW'): sys.exit()
html = open(os.path.join(OUT, '..', 'index.html')).read()
for f in os.listdir(OUT):
    if 'img/' + f not in html:
        os.remove(os.path.join(OUT, f)); print('removed unused', f)
