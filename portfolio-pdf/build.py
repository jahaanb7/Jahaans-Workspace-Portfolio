#!/usr/bin/env python3
"""Build Jahaan-Bhavsar-Engineering-Portfolio.pdf from src/index.html.

  python3 build.py            # PDF only
  python3 build.py --pages    # PDF + one PNG per page (needs pdftoppm) for review

Inline SVG sketches are spliced in from <!--inline:path--> markers so their CSS
classes pick up the print stylesheet. Rendering uses Playwright's Chromium
(set CHROME=/path/to/chrome to override; falls back to installed Google Chrome).
"""
import glob, os, re, subprocess, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT_PDF = os.path.join(ROOT, 'Jahaan-Bhavsar-Engineering-Portfolio.pdf')
PAGES_DIR = os.environ.get('PAGES_DIR', os.path.join(ROOT, 'build', 'pages'))


def code(m):
    """<!--code:file:a-b--> -> lines a..b of src/code/file, copied verbatim, with their line numbers.
    Set in JetBrains Mono, so indentation is kept as real spaces."""
    import html as H
    lines = open(os.path.join(SRC, 'code', m.group(1)), encoding='utf-8').read().split('\n')
    a, b = int(m.group(2)), int(m.group(3))
    rows = []
    for n in range(a, b + 1):
        t = lines[n - 1].rstrip()
        ind = len(t) - len(t.lstrip(' '))
        blank = ' blank' if not t.strip() else ''
        rows.append(f'<span class="ln{blank}">{n}</span><span class="lc{blank}">{H.escape(t) or "&#8203;"}</span>')
    return '<pre class="code">' + ''.join(rows) + '</pre>'


def splice():
    html = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
    def rep(m):
        svg = open(os.path.join(SRC, m.group(1)), encoding='utf-8').read()
        svg = re.sub(r'<\?xml[^>]*>', '', svg)
        return svg
    html = re.sub(r'<!--inline:([^>]+?)-->', rep, html)
    html = re.sub(r'<!--code:([^:]+):(\d+)-(\d+)-->', code, html)
    out = os.path.join(SRC, '_built.html')
    open(out, 'w', encoding='utf-8').write(html)
    return out


def browser(p):
    exe = os.environ.get('CHROME')
    if not exe:
        cands = sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell')))
        exe = cands[-1] if cands else None
    if exe:
        return p.chromium.launch(executable_path=exe)
    return p.chromium.launch(channel='chrome')


def main():
    built = splice()
    with sync_playwright() as p:
        b = browser(p)
        pg = b.new_page()
        pg.goto('file://' + built, wait_until='networkidle')
        pg.evaluate('document.fonts.ready')
        # overflow check: any element whose box spills outside its page
        issues = pg.evaluate('''() => {
          const out = [];
          document.querySelectorAll('.page').forEach((page, i) => {
            const pr = page.getBoundingClientRect();
            const mm = 96/25.4, safe = 10*mm;
            // every visible box, band and rail included, stays inside the 10 mm print-safe frame
            page.querySelectorAll('*').forEach(el => {
              const r = el.getBoundingClientRect();
              if (!r.width || !r.height) return;
              if (r.left < pr.left + safe - 0.5 || r.top < pr.top + safe - 0.5 || r.right > pr.right - safe + 0.5 || r.bottom > pr.bottom - safe + 0.5)
                out.push(`p${i+1}: outside 10 mm frame: ${el.tagName}.${el.getAttribute("class")} l=${((r.left-pr.left)/mm).toFixed(1)} t=${((r.top-pr.top)/mm).toFixed(1)} r=${((pr.right-r.right)/mm).toFixed(1)} b=${((pr.bottom-r.bottom)/mm).toFixed(1)} mm`);
              // A4 portrait: content stays inside a 13 mm margin
              if (r.bottom > pr.bottom - 13*mm + 0.5 || r.right > pr.right - 13*mm + 0.5 || r.top < pr.top + 13*mm - 0.5 || r.left < pr.left + 13*mm - 0.5)
                out.push(`p${i+1}: outside 13 mm margin: ${el.tagName}.${el.getAttribute("class")} b=${((pr.bottom-r.bottom)/mm).toFixed(1)} r=${((pr.right-r.right)/mm).toFixed(1)} mm`);
              // all text black
              if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && getComputedStyle(el).color !== 'rgb(0, 0, 0)')
                out.push(`p${i+1}: non-black text ${getComputedStyle(el).color}: ${el.textContent.trim().slice(0,40)}`);
            });
            page.querySelectorAll('p, li, dd, td').forEach(el => {
              if (el.closest('figcaption, .lbl, .code, .bom, .rail, .band, table.ds th') || el.matches('.credit, .strip-cap, table.kv td:first-child, table.ds.three td:last-child, td.v') ) return;
              if (el.matches('td:nth-child(3), td:last-child')) return;
              const fs = parseFloat(getComputedStyle(el).fontSize);
              if (fs < 12 - 0.01) out.push(`p${i+1}: small text ${(fs*0.75).toFixed(1)}pt: ${el.textContent.trim().slice(0,50)}`);
            });
          });
          return out.slice(0, 60);
        }''')
        for s in issues:
            print('check:', s)
        pg.pdf(path=OUT_PDF, prefer_css_page_size=True, print_background=True, tagged=True, outline=False)
        b.close()
    os.remove(built)
    print('wrote', OUT_PDF, os.path.getsize(OUT_PDF) // 1024, 'KB')
    if '--pages' in sys.argv:
        os.makedirs(PAGES_DIR, exist_ok=True)
        for f in glob.glob(os.path.join(PAGES_DIR, 'page-*.png')):
            os.remove(f)
        subprocess.run(['pdftoppm', '-png', '-r', '110', OUT_PDF, os.path.join(PAGES_DIR, 'page')], check=True)
        print('pages in', PAGES_DIR)


if __name__ == '__main__':
    main()
