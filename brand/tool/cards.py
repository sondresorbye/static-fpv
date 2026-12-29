# The pictures on the mission cards, taken in the real game through the drone's camera, without the OSD.
#   python brand/tool/cards.py            all of them -> assets/cards/<mission>.jpg, src/cards.js, /tmp/s-cards/sheet.png
#   python brand/tool/cards.py tur front  only these, the others stay as they are
# Needs playwright, Pillow and Chrome. No graphics card needed: a picture takes a few seconds.
# Chance is fixed (Math.random is replaced), so the same code gives nearly the same picture. After a change in the maps or in a
# mission: look at the sheet, and move the camera in CARDS if something is in the way.
import glob, io, os, subprocess, sys
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TMP = '/tmp/s-cards/'
OUT = ROOT + '/assets/cards/'
SIZE = (1000, 563)
MAX = 41000  # bytes for each picture: twelve of them are at most 660 kB as base64
W, H = 1280, 720  # what the camera sees. the files are SIZE
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']

INIT = """
localStorage.setItem('frontlinje.set', JSON.stringify({ look: 4, feel: 2, quality: 'high', weather: 'summer', season: 'summer', voice: 'off', vol: 0 }));
window.seed = (a) => { Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
seed(7);
"""
LIB = """
document.head.append(Object.assign(document.createElement('style'), { textContent: '#hud,#ui,#nav,#toast,#load{display:none!important}' }));
G.snd.start = () => {}; G.snd.on = false;
const Y = (p) => (p[3] === 'abs' ? p[1] : G.world.height(p[0], p[2]) + p[1]);
// a point in a building's own frame
window.inside = (name, x, y, z) => [...G.world.ruins[name].w(x, y, z), 'abs'];
// start a mission with the drone parked out of the way
window.begin = (id, n = 7) => { seed(n); G.R = () => Math.random(); G.start(id); G.ops.launch.hold = ''; G.camp.hint(''); park(G.base.x, 60, G.base.z + 80); };
window.park = (x, h, z) => { window.PARK = [x, G.world.height(x, z) + h, z]; };
// let the mission run for some seconds with nobody flying. at: where the camera will be, for the light and the smoke. f: stops it
window.run = (sec, at, f) => {
  const q = G.q, c = G.cam.position, off = { active: false, p: [0, -99, 0], v: [0, 0, 0] };
  if (at) c.set(at[0], Y(at), at[2]);
  for (let i = 0; i < sec * 30; i++) {
    const dt = 1 / 30;
    q.dead = false; G.lost = null; G.ops.launch.hold = ''; q.p = PARK.slice(); q.v = [0, 0, 0];
    G.t += dt;
    G.units.update(dt, off);
    if (G.m.tick) G.m.tick(G, dt);
    G.world.time += dt;
    G.fx.update(dt, c);
    if (i % 30 === 0) G.units.soldiers.draw(G.cam);
    if (f && f(G.story)) return i / 30;
  }
  return sec;
};
// The picture: from p towards t, heights over the ground unless the fourth value is 'abs'. fov: whole diagonal in degrees, as in the
// settings. roll in degrees. grain: how worn the picture is. nose: the load of the drone at the bottom of the picture.
window.look = (p, t, o = {}) => {
  const c = G.cam, w = G.world, P = G.post, u = P.u;
  for (const k in G.models) G.models[k].visible = false;
  G.nose.visible = false;
  c.up.set(0, 1, 0);
  c.position.set(p[0], Y(p), p[2]);
  c.lookAt(t[0], Y(t), t[2]);
  c.rotateZ(((o.roll || 0) * Math.PI) / 180);
  c.updateMatrixWorld();
  w.update(0.001, c.position);
  G.units.soldiers.draw(c);
  G.fx.update(0.001, c.position);
  u.expo.value = w.exposure * (o.expo || 1); u.sat.value = w.sat * (o.sat || 1);
  P.sun = w.sunDir; P.glare = 1 - (w.w.cov || 0);
  u.mode.value = o.mode ?? 0; u.an.value = o.grain ?? 0.6; u.q.value = o.q ?? 0.97;
  u.osdA.value = u.dark.value = u.hit.value = 0;
  u.time.value = o.time ?? 12.4;
  P.size(innerWidth, innerHeight);
  P.camP.set(1e9, 0, 0);
  for (let i = 0; i < 3; i++) { P.render(G.scene, c, ((o.fov || 100) / 2) * Math.PI / 180, 1); u.time.value += 1 / 30; }
};
0"""

# scene: brings the mission to the moment. view: where the camera is, see look() above. The weather is one of those in the settings.
CARDS = {
    # the pickup comes out of the barn, low sun behind it
    'tur': ("""begin('tur'); park(-231, 3, 1086);
        run(30, [183, 2, 1023], (S) => { PARK[0] = S.pick.x - 26; PARK[2] = S.pick.z; return S.pick.x > 174; });""",
        "[183,1.2,1023],[162,4.2,1042],{fov:112,roll:7}"),
    # the second part: flares, headlights and men in the fog, and a carrier that burns
    'daggry': ("""begin('daggry'); G.story.cp = { id: 'royken', m: G.story.m }; G.story.rewind(); park(20, 40, 560);
        run(10, [23, 3, 388]); G.story.sky.flare(2, 340, { up: 30 }); run(8, [23, 3, 388]);""",
        "[21,1.5,387],[24,4.2,358],{fov:108,roll:-6,expo:.8}"),
    # the messenger between the trunks, leaning, dust behind him and light through the crowns
    'kroner': ("""begin('kroner'); run(30, [-700, 3, 500], (S) => { const v = S.first.v; PARK = [v.x - Math.sin(v.yaw) * 11, v.y + 2, v.z - Math.cos(v.yaw) * 11]; return S.t > 11 && Math.abs(S.first.bank) > .5; });
        window.by = (f, r, h) => { const v = G.story.first.v, s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + s * f + c * r, v.y + h, v.z + c * f - s * r, 'abs']; };""",
        "by(3.6,1.5,.75),by(-1.6,-.3,1.25),{fov:104,roll:-8,expo:.9}"),
    # the front of the block has just come down, and they stand there and look out
    'blokk': ("""begin('blokk'); G.story.cp = { id: 'wall', m: G.story.m }; G.story.rewind(); const h = () => [...G.story.h.w(-4, 6, 21), 'abs'];
        for (let i = 0; i < 40 && !G.story.fell; i++) run(1, h()); run(6.4, h());""",
        "[...G.story.h.w(-5.5,4.6,19.5),'abs'],[...G.story.h.w(3.2,6.3,4),'abs'],{fov:104,roll:-5,expo:.85}"),
    # the middle of the viaduct falls with the column on it, lightning behind
    # the big spotter plane close above, against the clouds, over the farm
    'blind': ("""begin('blind'); G.camp.from = { id: 'blind', beat: 'big', m: {} }; G.start('blind'); G.ops.launch.hold = ''; G.camp.hint(''); park(120, 40, 900);
        run(9, [120, 100, 900]); window.near = (x, y, z) => [...G.story.hunt.a.at(x, y, z, []), 'abs'];""",
        "near(2.6,-1.7,4.6),near(-.4,.5,-.4),{fov:96,roll:-9,expo:.95}"),
    'bro': ("""begin('bro'); G.camp.from = { id: 'bro', beat: 'fall', m: { n: 10, over: 1, col: [['tank', 192, 0, 0, 'z'], ['truck', 171, 0, 0, 'z'], ['lorry', 149, 0, 0, 'z'], ['truck', 127, 0, 0, 'z'], ['ifv', 106, 0, 0, 'z'], ['lorry', 84, 0, 0, 'z']], br: [0, 0, 100], order: [0, 1] } }; G.start('bro'); park(-500, 20, 130);
        run(12, [-500, 20, 130], (S) => S.B.down > 1.62); G.story.storm.strike(1, [-900, 60], 900); run(.12, [-500, 20, 130]);""",
        "[-519,-17.8,150,'abs'],[-560,-9.5,133,'abs'],{fov:88,roll:-5,expo:.95}"),
    # our squad goes forward behind smoke, wrecks and a shell in front of them
    'front': ("""begin('front'); G.wx = 1; G.world.weather('wind'); run(40, [43, 2, 258]);
        for (const [t, x, z] of [['tank', 21, 214], ['tank', -6, 200], ['ifv', 66, 190]]) { const v = G.units.vehicle(t, x, z, .9); v.damage(1e3, [v.x, v.y, v.z]); }
        G.front.F.adv[1] = .6; G.front.F.screen(30, 196, 60); run(3, [43, 2, 258]); G.front.F.push(1); run(2.2, [43, 2, 258]);
        G.fx.blast(38, G.world.height(38, 222), 222, 1.8); run(.3, [43, 2, 258]);""",
        "[39.5,1.3,257],[34,3,218],{fov:108,roll:6,expo:.72}"),
    # through one gate towards the next
    'free': ("""begin('free'); run(1, [260, 3, 760]);
        window.by = (i, d, s, h) => { const g = G.world.gates[i]; return [g.x - g.nx * d + g.nz * s, g.y + h, g.z - g.nz * d - g.nx * s, 'abs']; };""",
        "by(5,-4.2,1.2,.3),by(4,-2,14,2),{fov:120,roll:24}"),
    # the wrecked bus is the second gate
    'course': ("""begin('course'); run(1, [-400, 8, 880]);
        window.by = (i, d, s, h) => { const g = G.world.ruinCourse[i]; return [g.x - g.nx * d + g.nz * s, g.y + h, g.z - g.nz * d - g.nx * s, 'abs']; };""",
        "by(1,-6,-1.6,.2),by(1,9,3,1.2),{fov:118,roll:14}"),
    # a patrol and its jeep between the trees, low sun
    'forest': ("""begin('forest'); G.world.weather('gold'); G.wx = 1; run(3, [600, 3, 170]);""",
        "[677,1.5,350],[673,2.4,358],{fov:112,roll:7,expo:.9}"),
    # two of them on the third floor of a block that is torn open
    'ruins': ("""begin('ruins'); G.world.weather('gray'); G.wx = 1; run(6, [-400, 8, 880]);
        G.hides[0].m[0].x -= .55; G.hides[0].m[1].x += .5; /* the game puts them almost inside each other in this room */
        window.out = (k, s) => { const h = G.hides[0], d = h.door, L = Math.hypot(d.x - h.x, d.z - h.z), a = (d.x - h.x) / L, b = (d.z - h.z) / L; return [d.x + a * k + b * s, d.y + .2, d.z + b * k - a * s, 'abs']; };
        window.room = (s) => { const h = G.hides[0], d = h.door, L = Math.hypot(d.x - h.x, d.z - h.z); return [h.x + ((d.z - h.z) / L) * s, h.y + 1.3, h.z - ((d.x - h.x) / L) * s, 'abs']; };""",
        "out(3.2,-2.6),room(1.7),{fov:104,roll:9,expo:.75}"),
    # the first truck burns, the others drive on into the evening sun
    'convoy': ("""begin('convoy'); G.world.weather('gold'); G.wx = 1; run(22, [0, 5, -950]); window.V = G.units.vehicles;
        V[1].damage(1e3, [V[1].x, V[1].y, V[1].z]); G.fx.blast(V[1].x, V[1].y + 1, V[1].z, 1.5, { metal: 1 }); run(5, [0, 5, -950]);""",
        "[V[3].x-6,3.2,V[3].z-13],[V[1].x-3,2.5,V[1].z],{fov:104,roll:-8,expo:.9}"),
}


def build():
    subprocess.run(['node', 'build.mjs'], cwd=ROOT, env={**os.environ, 'OUT': TMP + 'build'}, check=True)
    return 'file://' + max(glob.glob(TMP + 'build/*.html'), key=os.path.getmtime) + '#test'


def boot(p, url):
    b = p.chromium.launch(executable_path=CHROME, args=ARGS)
    g = b.new_page(viewport={'width': W, 'height': H})
    g.set_default_timeout(280000)
    g.on('pageerror', lambda e: print('ERROR', e))
    g.add_init_script(INIT)
    g.goto(url)
    g.wait_for_function('window.ready', timeout=240000)
    g.evaluate(LIB)
    return b, g


def take(g, view):
    g.evaluate(f'look({view});0')
    return Image.open(io.BytesIO(g.screenshot())).convert('RGB')


# as good as it can be within MAX
def save(im, path):
    im = im.resize(SIZE, Image.LANCZOS)
    for q in range(88, 20, -1):
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
        if b.tell() <= MAX:
            break
    open(path, 'wb').write(b.getvalue())
    return q, b.tell()


# every card as 16:9, as it stands on a card 550 wide, and cut to 21:9
def sheet():
    w, h, k = 550, 310, 236
    s = Image.new('RGB', (w * 2 + 30, len(CARDS) * (h + 34) + 10), '#16141d')
    d = ImageDraw.Draw(s)
    for i, id in enumerate(CARDS):
        im, y = Image.open(f'{OUT}{id}.jpg'), 10 + i * (h + 34)
        s.paste(im.resize((w, h), Image.LANCZOS), (10, y))
        s.paste(im.resize((w, h), Image.LANCZOS).crop((0, (h - k) // 2, w, (h + k) // 2)), (20 + w, y))
        d.text((12, y + h + 6), id, fill='#e6e3ec')
    s.save(TMP + 'sheet.png')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    pick = [k for k in CARDS if not sys.argv[1:] or k in sys.argv[1:]]
    url = build()
    with sync_playwright() as p:
        for id in pick:
            # a fresh page for each, so that one card does not change the next
            b, g = boot(p, url)
            g.evaluate(CARDS[id][0] + ';0')
            q, n = save(take(g, CARDS[id][1]), f'{OUT}{id}.jpg')
            print(f'{id}: {n / 1000:.0f} kB, quality {q}', flush=True)
            b.close()
    if all(os.path.exists(f'{OUT}{id}.jpg') for id in CARDS):
        sheet()
        subprocess.run(['node', 'brand/tool/cards.mjs'], cwd=ROOT, check=True)
        print(TMP + 'sheet.png')
