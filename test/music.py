# The music of the menu in a browser that wants a click first: python3 music.py. When it starts, stops, steps back and is silent. Exit code 1 if something is wrong
# Then the same page on a slow line, where the music is asked for before all of it has come. python3 music.py line: only that
import json,threading,http.server
from lib import *
ARGS=[a for a in ARGS if 'autoplay' not in a]
TAP="""window.dec=0;const D0=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(b){dec++;return D0.apply(this,arguments)};
const C=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...r){if(d instanceof AudioDestinationNode&&!(this.context instanceof OfflineAudioContext)){const X=this.context;if(!X.tap){X.tap=X.createAnalyser();X.tap.fftSize=16384;window.TX=X}C.call(this,X.tap)}return C.call(this,d,...r)};
window.rms=()=>{if(!window.TX)return null;const a=new Float32Array(16384);TX.tap.getFloatTimeDomainData(a);let s=0;for(const v of a)s+=v*v;return +(10*Math.log10(s/16384+1e-12)).toFixed(1)}"""
bad=0
def ok(n,c,x=''):
    global bad;bad+=not c;print(('OK    ' if c else 'FAIL  ')+n,x,flush=True)
R="rms()";W=lambda s:g.wait_for_timeout(s*1000)
# A small server that sends the page at 60 Mbit/s, but no further than to byte `to`. There the line stands still until the test moves it.
# short: it does not say how long the page is, and ends there when cut is set. Then the browser takes what came for the whole page
class Line(http.server.BaseHTTPRequestHandler):
    to=0;short=cut=False
    def log_message(s,*a): pass
    def do_GET(s):
        if s.path!='/': s.send_error(404);return
        s.send_response(200);s.send_header('content-type','text/html; charset=utf-8');Line.short or s.send_header('content-length',str(len(HTML)));s.end_headers();at=0
        try:
            while at<len(HTML):
                n=min(Line.to,at+75000)
                if n>at: s.wfile.write(HTML[at:n]);s.wfile.flush();at=n
                elif Line.cut: break
                time.sleep(.01)
        except OSError: pass # the page was loaded again, or closed
        s.close_connection=True
def line(p):
    global HTML,g;HTML=open(FILE,'rb').read();tune=HTML.index(b'data-m="menu"');half=(tune+HTML.index(b'</script>',tune))//2
    group=HTML.index(b'got("music")',tune);group=HTML.index(b'\n',group)+1
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Line);srv.daemon_threads=True;threading.Thread(target=srv.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);said=[]
    def new(to,short=False):
        global g
        Line.to,Line.short,Line.cut=to,short,False;g=b.new_context(viewport={'width':480,'height':300}).new_page();simlib.watch(g);g.add_init_script(TAP)
        g.on('console',lambda m:said.append(m.text) if m.type in('warning','error') and m.text.startswith('music') else None);g.on('pageerror',lambda e:said.append(str(e)))
        g.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='commit');there()
    # the game is up, and the tune is there, but only its beginning
    def there(): g.wait_for_function("window.ready&&document.querySelector('script[data-m=menu]')?.textContent.length>50000",timeout=120000)
    S=lambda:g.evaluate("({asked:!!G.tune.on,plays:!!G.tune.src,dec,loading:document.readyState==='loading',part:document.querySelector('script[data-m=menu]').textContent.length,state:G.state})")
    full=HTML.index(b'</script>',tune)-HTML.index(b'>',tune)-1
    def early(name):
        g.wait_for_function("G.tune.on",timeout=20000);W(2);q=S()
        ok(name+': asked for with half the file here, and nothing is decoded',q['asked'] and q['loading'] and 0<q['part']<full and q['dec']==0 and not q['plays'] and not said,[q,full,said])
        Line.to=group
        try: g.wait_for_function("G.tune.src",timeout=30000)
        except Exception: pass
        W(3);q=S();r=g.evaluate(R);ok(name+': it plays by itself when it has come, long before the whole page',q['plays'] and q['dec']==1 and q['loading'] and q['part']==full and r>-60 and not said,[q,r,said])
    new(half);g.keyboard.press('ArrowDown');early('a key on a slow line')
    # loaded again: the browser remembers the key, so the game asks for the tune without a new one
    Line.to=half;g.reload(wait_until='commit');there();early('loaded again, without a key')
    Line.to=len(HTML);g.wait_for_function("document.readyState==='complete'",timeout=60000);W(1);q=S();ok('the rest comes, and it goes on',q['plays'] and q['dec']==1 and not said,[q,said]);g.context.close()
    # the page ends in the middle of the tune: there is none, and nothing fails. The game goes on
    new(half,True);g.keyboard.press('ArrowDown');g.wait_for_function("G.tune.on");Line.cut=True;g.wait_for_function("document.readyState!=='loading'",timeout=30000);W(2);q=S()
    ok('the page ends in the middle of the tune: nothing is decoded, nothing fails',q['part']<full and q['dec']==0 and not q['plays'] and not said and q['state']=='menu',[q,said]);g.context.close()
    b.close();srv.shutdown()
with sync_playwright() as p:
    line(p)
    if 'line' in sys.argv: sys.exit(1 if bad else 0)
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=ARGS);g=b.new_page(viewport={'width':480,'height':300});simlib.watch(g)
    g.add_init_script(TAP);g.add_init_script("""const t0=setInterval(()=>{if(window.G&&window.ready){clearInterval(t0);setTimeout(()=>console.log('SELF '+JSON.stringify([!!G.tune.on,G.snd.on,dec,navigator.userActivation.hasBeenActive])),4000);let n=0;addEventListener('keydown',()=>{const L=[],i=setInterval(()=>{L.push(rms());if(L.length>20){clearInterval(i);console.log('SELF '+JSON.stringify([!!G.tune.src,dec,L]))}},500)},{once:true})}},100)""")
    with g.expect_console_message(lambda m:m.text.startswith('SELF'),timeout=90000) as e:g.goto(URL)
    q=json.loads(e.value.text[5:]);ok('silent, and nothing decoded, before the first key or click',q==[False,False,0,False] or q[:3]==[False,None,0],q)
    with g.expect_console_message(lambda m:m.text.startswith('SELF'),timeout=90000) as e:g.keyboard.press('ArrowDown')
    q=json.loads(e.value.text[5:]);ok('a key starts it, softly',q[0] and q[1]==1 and q[2][0]<q[2][5]-3,q);print('context',g.evaluate("TX.state"))
    g.evaluate("G.set.music=0;G.tune.look()");W(2.5);ok('Music 0: gone',g.evaluate(R)<-85 and not g.evaluate("G.tune.on"),g.evaluate(R))
    g.evaluate("window.dec=0;G.tune.buf=null");g.keyboard.press('ArrowDown');W(1);ok('and nothing is decoded',g.evaluate("dec===0&&!G.tune.on&&!G.tune.buf"))
    g.evaluate("G.set.music=55;G.tune.look()");W(6);g.evaluate("G.ops.radio.voice.say(['ll.picture']);window.V=G.tune.out.gain;0");W(1.2);print('speech is at',g.evaluate(R));ok('steps back when somebody speaks',g.evaluate("V.value")<.005,g.evaluate("V.value"));W(8);ok('and comes back',g.evaluate("V.value")>.2,g.evaluate("V.value"))
    g.evaluate("Object.defineProperty(document,'hidden',{get:()=>!!window.HID,configurable:true});window.HID=1;document.dispatchEvent(new Event('visibilitychange'))");W(1.5);ok('hidden: silent',g.evaluate(R)<-85,[g.evaluate(R),g.evaluate("G.tune.pos")])
    g.evaluate("window.HID=0;document.dispatchEvent(new Event('visibilitychange'))");W(4);ok('seen again: goes on',g.evaluate(R)>-60,g.evaluate(R))
    g.evaluate("G.start('free','five')");W(2.2);ok('a mission: gone',g.evaluate("!G.tune.on&&!G.tune.buf"),g.evaluate(R))
    g.evaluate("G.end(true,'')");g.wait_for_function("ui.cur==='debrief'");W(1);ok('the report: still none',g.evaluate("!G.tune.on"));g.evaluate("G.toMenu()");W(5);ok('back in the menu: back',g.evaluate("G.tune.on&&!!G.tune.src"),g.evaluate(R))
    g.evaluate("window.PL=[];const u=G.tune.ui.bind(G.tune);G.tune.ui=n=>{PL.push(n);u(n)};0");g.keyboard.press('ArrowDown');g.keyboard.press('ArrowDown');W(.2);g.evaluate("document.querySelector('#m-ms').click();document.querySelector('#missions [data-id=free]').click()");g.keyboard.press('Escape');g.evaluate("document.querySelector('#missions [data-id=free]').click();document.querySelector('#b-start').click()");W(.5);q=g.evaluate("PL");ok('the small sounds',q.count('mmove')>=2 and q.count('mpick')==3 and 'mback' in q and q[-1]=='mgo',q)
    ok('and the music stops on Start',g.evaluate("!G.tune.on"))
    b.close()
sys.exit(1 if bad else 0)
