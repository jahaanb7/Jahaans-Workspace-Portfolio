import json, sys, os, mimetypes
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.abspath(__file__))
THREE='/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/pdf-work/site/vendor/three-r180'
def handler(route):
    u=route.request.url.replace('http://r.local/','')
    if u.startswith('three/'): f=os.path.join(THREE,u[6:])
    else: f=os.path.join(R,u)
    ct='text/javascript' if f.endswith('.js') else ('text/html' if f.endswith('.html') else 'application/octet-stream')
    route.fulfill(path=f, content_type=ct, headers={'Access-Control-Allow-Origin':'*'})
cfgs=json.load(open(sys.argv[1]))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.path.expanduser('~/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for cfg in cfgs:
        pg=b.new_page(viewport={'width':cfg['width'],'height':cfg['height']})
        pg.on('console', lambda m: print('console:',m.text))
        pg.on('pageerror', lambda e: print('err:',e))
        pg.route('http://r.local/**', handler)
        pg.goto('http://r.local/render.html'); pg.wait_for_function('window.__ready===true')
        anchors=pg.evaluate('cfg=>window.renderScene(cfg)', cfg)
        pg.locator('canvas').screenshot(path=cfg['out'], omit_background=True)
        json.dump(anchors, open(cfg['out'].rsplit('.',1)[0]+'.anchors.json','w'), indent=1)
        print('wrote',cfg['out'])
    b.close()
