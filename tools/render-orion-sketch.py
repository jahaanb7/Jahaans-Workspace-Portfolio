"""Stills of the Orion figure, made with the page's own code (js/orion-figure.js, js/sketch/).

    python3 tools/render-orion-sketch.py

Opens tools/harness/orion-sketch-still.html in Chrome (Playwright for Python, `channel='chrome'`),
answering every request from this folder, so no server is needed. Writes:

    assets/images/orion-exploded-wide.webp   the render taken apart (fallback for reduced motion, no JS)
    assets/images/orion-exploded-tall.webp   the same, nearly upright, for phones
    data/orion-figure-anchors.json           where the part numbers sit on those two (then build-catalogue)
    assets/images/orion-concept.webp         the assembled render (project card)
    assets/images/orion-concept-sketch.webp  the finished marker sketch (portfolio PDF)
    assets/images/og-orion.jpg               1200 x 630 render for link previews (og:image)

Needs: pip install playwright, Google Chrome, cwebp and ImageMagick (magick).
"""
import base64
import json
import mimetypes
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def serve(route):
    u = urlparse(route.request.url)
    f = ROOT / unquote(u.path).lstrip('/')
    if u.netloc != 'orion.test' or not f.is_file():
        return route.fulfill(status=404, body='not found')
    route.fulfill(status=200, body=f.read_bytes(), content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')


def main():
    mimetypes.add_type('text/javascript', '.js')
    anchors = {}
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-webgl'])
        pg = b.new_page(viewport={'width': 1600, 'height': 1200})
        pg.on('pageerror', lambda e: print('page error:', e))
        pg.route('**/*', serve)

        def shoot(query, name, out, w, h, fmt='webp'):
            pg.set_viewport_size({'width': w, 'height': h})
            pg.goto(f'http://orion.test/tools/harness/orion-sketch-still.html?w={w}&h={h}{query}')
            pg.wait_for_function('window.READY', timeout=60000)
            png = Path(tmp) / f'{Path(out).stem}.png'
            png.write_bytes(base64.b64decode(pg.evaluate(f"window.STILL('{name}')").split(',', 1)[1]))
            dst = ROOT / 'assets/images' / out
            if fmt == 'webp':
                subprocess.run(['cwebp', '-quiet', '-q', '82', '-m', '6', str(png), '-o', str(dst)], check=True)
            else:
                subprocess.run(['magick', str(png), '-strip', '-quality', '86', str(dst)], check=True)
            print(f'{dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} KB')

        for key, query, w, h in (('wide', '&explode=1&shown=720', 1600, 1200), ('tall', '&explode=1&tall=1&shown=358', 760, 1000)):
            shoot(query, 'real', f'orion-exploded-{key}.webp', w, h)
            anchors[key] = {'width': w, 'height': h, 'parts': pg.evaluate('window.MARKS()')}
        shoot('', 'real', 'orion-concept.webp', 1600, 900)
        shoot('', 'sketch', 'orion-concept-sketch.webp', 1600, 900)
        shoot('', 'real', 'og-orion.jpg', 1200, 630, fmt='jpg')
        b.close()
    out = ROOT / 'data/orion-figure-anchors.json'
    out.write_text(json.dumps(anchors, indent=1) + '\n')
    print(out.relative_to(ROOT))


if __name__ == '__main__':
    main()
