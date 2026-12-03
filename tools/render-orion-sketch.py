"""Stills of the Orion concept sketch, made with the page's own code (js/orion-sketch.js, js/sketch/).

    python3 tools/render-orion-sketch.py

Opens tools/harness/orion-sketch-still.html in Chrome (Playwright for Python, `channel='chrome'`),
answering every request from this folder, so no server is needed. Writes:

    assets/images/orion-concept.webp         the finished render (fallback for phones, reduced motion, no JS)
    assets/images/orion-concept-sketch.webp  the finished marker sketch
    assets/images/og-orion.jpg               1200 x 630 render for link previews (og:image)

Needs: pip install playwright, Google Chrome, cwebp and ImageMagick (magick).
"""
import base64
import mimetypes
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
W, H = 1600, 900


def serve(route):
    u = urlparse(route.request.url)
    f = ROOT / unquote(u.path).lstrip('/')
    if u.netloc != 'orion.test' or not f.is_file():
        return route.fulfill(status=404, body='not found')
    route.fulfill(status=200, body=f.read_bytes(), content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')


def main():
    mimetypes.add_type('text/javascript', '.js')
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-webgl'])
        pg = b.new_page(viewport={'width': W, 'height': H})
        pg.on('pageerror', lambda e: print('page error:', e))
        pg.route('**/*', serve)
        pg.goto(f'http://orion.test/tools/harness/orion-sketch-still.html?w={W}&h={H}')
        pg.wait_for_function('window.READY', timeout=60000)
        for name, out in (('real', 'orion-concept.webp'), ('sketch', 'orion-concept-sketch.webp')):
            data = pg.evaluate(f"window.STILL('{name}')")
            png = Path(tmp) / f'{name}.png'
            png.write_bytes(base64.b64decode(data.split(',', 1)[1]))
            dst = ROOT / 'assets/images' / out
            subprocess.run(['cwebp', '-quiet', '-q', '84', '-m', '6', str(png), '-o', str(dst)], check=True)
            print(f'{dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} KB')
        # link preview: the finished render at 1200 x 630
        pg.set_viewport_size({'width': 1200, 'height': 630})
        pg.goto('http://orion.test/tools/harness/orion-sketch-still.html?w=1200&h=630')
        pg.wait_for_function('window.READY', timeout=60000)
        png = Path(tmp) / 'og.png'
        png.write_bytes(base64.b64decode(pg.evaluate("window.STILL('real')").split(',', 1)[1]))
        dst = ROOT / 'assets/images/og-orion.jpg'
        subprocess.run(['magick', str(png), '-strip', '-quality', '86', str(dst)], check=True)
        print(f'{dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} KB')
        b.close()


if __name__ == '__main__':
    main()
