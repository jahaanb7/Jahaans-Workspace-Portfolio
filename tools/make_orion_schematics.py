"""Orion schematic sheets, restyled for the site.

    python3 tools/make_orion_schematics.py <folder of KiCad SVG exports>

Input: the five sheets exported from the Orion repository's Schematic/ folder with KiCad's SVG
export (KiCad default colours), at these paths inside the folder:

    FlightController.svg, power/PowerSystem.svg, FlightController-Flight Compute Module.svg,
    periph/FCC_Peripherals.svg, FlightController-Navigation Sensors.svg

For each sheet it
  1. drops the drawing frame, the zone ruler and the title block (by position: KiCad puts the
     title block in the bottom-right corner, 108 x 32 mm, 12 mm from the sheet edge),
  2. recolours KiCad's defaults to the site palette (navy ink on paper, steel wires),
  3. crops to the drawing and renders two WebP files with rsvg-convert and cwebp:
     assets/images/orion-sch-<id>.webp (2000 px wide, on the page) and
     assets/images/orion-sch-<id>-full.webp (3600 px wide, opened on click),
  4. records where every reference designator (U10, J14, …) sits, as a percentage of the cropped
     image, in data/orion-sch-refs.json. tools/build-catalogue.mjs places the callouts from it.

Needs rsvg-convert and cwebp (Homebrew: librsvg, webp).
"""
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEETS = [
    ('root', 'FlightController.svg'),
    ('power', 'power/PowerSystem.svg'),
    ('compute', 'FlightController-Flight Compute Module.svg'),
    ('peripherals', 'periph/FCC_Peripherals.svg'),
    ('navigation', 'FlightController-Navigation Sensors.svg'),
]
# KiCad default schematic colours -> site palette (style.css: navy, slate, steel, sky, paper)
COLOURS = {
    '#F5F4EF': '#F7F8FA',   # background -> paper
    '#840000': '#1B3A57',   # symbol outlines, frame -> navy
    '#A90000': '#2C3E50',   # power symbols, sheet pins -> slate
    '#006464': '#1B3A57',   # reference/value text -> navy
    '#009600': '#4A6E8D',   # wires, junctions -> steel
    '#0000C2': '#2C3E50',   # net labels -> slate
    '#000084': '#4A6E8D',   # buses / no-connects -> steel
    '#725600': '#4A6E8D',   # global labels -> steel
    '#FFFFC2': '#E4EDF5',   # symbol body fill -> pale sky
    '#000000': '#1B3A57',
}
SVG = '{http://www.w3.org/2000/svg}'
NUM = re.compile(r'-?\d+(?:\.\d+)?')
WIDTH, FULL = 2000, 3600


def bbox(el):
    """Bounding box of a leaf element (or a stroked-text group), from its coordinates."""
    tag = el.tag.replace(SVG, '')
    if tag == 'path':
        n = [float(x) for x in NUM.findall(el.get('d', ''))]
        xs, ys = n[0::2], n[1::2]
    elif tag == 'rect':
        x, y, w, h = (float(el.get(k, 0)) for k in ('x', 'y', 'width', 'height'))
        xs, ys = [x, x + w], [y, y + h]
    elif tag == 'circle':
        x, y, r = (float(el.get(k, 0)) for k in ('cx', 'cy', 'r'))
        xs, ys = [x - r, x + r], [y - r, y + r]
    elif tag == 'text':
        xs, ys = [float(el.get('x', 0))], [float(el.get('y', 0))]
    elif tag == 'g':
        boxes = [bbox(c) for c in el if c.tag.replace(SVG, '') in ('path', 'rect', 'circle', 'text')]
        boxes = [b for b in boxes if b]
        if not boxes:
            return None
        return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    else:
        return None
    if not xs or not ys:
        return None
    return (min(xs), min(ys), max(xs), max(ys))


def inside(b, r, pad=0.3):
    return b[0] >= r[0] - pad and b[1] >= r[1] - pad and b[2] <= r[2] + pad and b[3] <= r[3] + pad


def clean(src):
    tree = ET.parse(src)
    svg = tree.getroot()
    W, H = (float(v) for v in svg.get('viewBox').split()[2:])
    inner = (12, 12, W - 12, H - 12)
    title = (W - 12 - 108, H - 12 - 32, W - 12, H - 12)
    refs, keep = {}, []

    def visit(parent):
        for el in list(parent):
            tag = el.tag.replace(SVG, '')
            if tag in ('title', 'desc'):
                continue
            leaf = tag != 'g' or el.get('class') == 'stroked-text'
            if not leaf:
                visit(el)
                if not len(el) and tag == 'g':
                    parent.remove(el)
                continue
            b = bbox(el)
            if b is None:
                continue
            frame = (b[2] - b[0]) > 0.8 * (W - 24) or (b[3] - b[1]) > 0.8 * (H - 24)
            border = not inside(b, inner, pad=0.05)
            if frame or border or inside(b, title):
                parent.remove(el)
                continue
            if tag == 'text':
                t = (el.text or '').strip()
                if re.fullmatch(r'(U|J|MT|Y|D|Q|L|FB|JP)\d+', t):
                    refs.setdefault(t, (float(el.get('x')), float(el.get('y'))))
            keep.append(b)

    visit(svg)
    # the background rect was removed with the frame (it spans the sheet); crop to what is left
    x0 = min(b[0] for b in keep) - 5
    y0 = min(b[1] for b in keep) - 5
    x1 = max(b[2] for b in keep) + 5
    y1 = max(b[3] for b in keep) + 5
    svg.set('viewBox', f'{x0:.3f} {y0:.3f} {x1 - x0:.3f} {y1 - y0:.3f}')
    svg.set('width', f'{x1 - x0:.3f}mm')
    svg.set('height', f'{y1 - y0:.3f}mm')
    bg = ET.Element(f'{SVG}rect', {'x': f'{x0:.3f}', 'y': f'{y0:.3f}', 'width': f'{x1 - x0:.3f}', 'height': f'{y1 - y0:.3f}', 'fill': '#F7F8FA'})
    svg.insert(0, bg)
    ET.register_namespace('', 'http://www.w3.org/2000/svg')
    ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
    text = ET.tostring(svg, encoding='unicode')
    for k, v in COLOURS.items():
        text = re.sub(re.escape(k), v, text, flags=re.I)
    # a touch heavier than KiCad's hairlines, so lines survive the downscale
    text = re.sub(r'stroke-width:0\.1524', 'stroke-width:0.22', text)
    text = re.sub(r'stroke-width:0\.1500', 'stroke-width:0.2', text)
    pos = {k: [round((x - x0) / (x1 - x0) * 100, 2), round((y - y0) / (y1 - y0) * 100, 2)] for k, (x, y) in refs.items()}
    return text, pos, (x1 - x0) / (y1 - y0)


def render(svg_text, width, out):
    with tempfile.TemporaryDirectory() as tmp:
        s, p = Path(tmp) / 's.svg', Path(tmp) / 's.png'
        s.write_text(svg_text)
        subprocess.run(['rsvg-convert', '-w', str(width), '-b', '#F7F8FA', '-o', str(p), str(s)], check=True)
        subprocess.run(['cwebp', '-quiet', '-q', '82', '-m', '6', str(p), '-o', str(out)], check=True)


def main(folder):
    folder = Path(folder)
    refs = {}
    for sid, rel in SHEETS:
        text, pos, ratio = clean(folder / rel)
        small = ROOT / f'assets/images/orion-sch-{sid}.webp'
        full = ROOT / f'assets/images/orion-sch-{sid}-full.webp'
        render(text, WIDTH, small)
        render(text, FULL, full)
        h = round(WIDTH / ratio)
        refs[sid] = {'width': WIDTH, 'height': h, 'fullWidth': FULL, 'fullHeight': round(FULL / ratio), 'refs': dict(sorted(pos.items()))}
        print(f'{sid:12s} {WIDTH}x{h}  {small.stat().st_size // 1024} KB, full {full.stat().st_size // 1024} KB, {len(pos)} refs')
    out = ROOT / 'data/orion-sch-refs.json'
    out.write_text(json.dumps({'_about': 'Generated by tools/make_orion_schematics.py: where each reference designator sits on the cropped sheet, in percent (x from the left, y from the top). Do not edit by hand.', 'sheets': refs}, indent=1))
    print(f'wrote {out.relative_to(ROOT)}')


if __name__ == '__main__':
    main(sys.argv[1])
