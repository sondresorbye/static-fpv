"""Photographs brand/preview/static.html, and checks it: contrast, network, motion.

    node brand/preview/build.mjs && python brand/preview/shoot.py [folder]      default /tmp/static
Needs playwright and Chrome (CHROME=/path/to/chrome if it is not /usr/bin/google-chrome)."""
import os, sys
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/static'
os.makedirs(OUT, exist_ok=True)
PARTS = ['title', 'logo', 'names', 'glyphs', 'colors', 'card', 'report', 'parts']
bad = 0


def ok(name, good, note=''):
    global bad
    bad += not good
    print('ok  ' if good else 'BAD ', name, note)


def lum(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def ratio(a, b):
    a, b = sorted((lum(a), lum(b)))
    return (b + .05) / (a + .05)


# text on its surface. veil: rgba(22,20,29,.85) over pure white, the worst there is
T, D, P, HELD, SNOW, VEIL = '#16141d', '#221f2c', '#3b3650', '#5b5380', '#e6e3ec', '#39373f'
LOCK = '#221f2f'  # a locked part in the workshop
for n, a, b in [('snow on tube', SNOW, T), ('snow on deck', SNOW, D), ('snow on panel', SNOW, P), ('white on held', '#ffffff', HELD), ('tube on snow', T, SNOW),
                ('soft on deck', '#d3cfdd', D), ('dim on tube', '#b4aec6', T), ('dim on deck', '#b4aec6', D), ('dim on veil', '#b4aec6', VEIL), ('off on tube', '#928ba8', T), ('off on deck', '#928ba8', D),
                ('locked part', '#a19ab6', LOCK), ('sky on deck', '#b3a3e6', D), ('sky on veil', '#b3a3e6', VEIL), ('snow on veil', SNOW, VEIL), ('jam on deck', '#f08a98', D), ('jam on veil', '#f08a98', VEIL)]:
    ok(f'{n} {ratio(a, b):.1f}', ratio(a, b) >= 4.5)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
    for w, h in ((1440, 900), (1280, 745)):
        g = b.new_page(viewport={'width': w, 'height': h})
        net = []
        g.on('pageerror', lambda e: ok('page error', False, str(e)))
        g.on('request', lambda r: net.append(r.url) if r.url[:5] not in ('file:', 'data:') else None)
        g.goto('file://' + HERE + '/static.html')
        g.wait_for_timeout(300)
        for n in PARTS:
            if n == 'parts': g.hover('#hov')  # one row lit
            g.locator('#s-' + n).screenshot(path=f'{OUT}/{n}_{w}.png')
        g.evaluate('document.querySelector("#foc").focus()')
        g.screenshot(path=f'{OUT}/page_{w}.png', full_page=True)
        g.evaluate('scrollTo(0,0)')
        g.wait_for_timeout(300)
        g.evaluate('LIVE.draw(.8)')
        g.locator('#s-title').screenshot(path=f'{OUT}/slip_{w}.png')
        ok(f'{w}: nothing from the network', not net, str(net[:3]))
        ok(f'{w}: no sideways scroll', g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        g.close()
    # motion: count pictures drawn on the live logo
    COUNT = 'window.N=0;const f=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.id==="live")N++;return f.apply(this,a)};'
    for calm in (False, True):
        g = b.new_page(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce' if calm else 'no-preference')
        g.add_init_script(COUNT)
        g.goto('file://' + HERE + '/static.html')
        g.wait_for_timeout(800)
        a = g.evaluate('N')
        g.wait_for_timeout(7000)
        c = g.evaluate('N')
        g.wait_for_timeout(3200)
        d = g.evaluate('N')
        if calm: ok('reduced motion: stands still', a == d, f'{d - a} pictures in 10 s')
        else:
            ok('at rest nothing is drawn', a == c, f'{c - a} pictures in 7 s')
            ok('one slip in ten seconds', 8 <= d - c <= 24, f'{d - c} pictures')
            g.evaluate('scrollTo(0,99999)')
            g.wait_for_timeout(400)
            a = g.evaluate('N')
            g.wait_for_timeout(11000)
            ok('out of sight: waits', g.evaluate('N') == a)
        g.close()
    b.close()
print('pictures in', OUT)
sys.exit(bad > 0)
