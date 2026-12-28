# Is the field radio in radio.mjs still the one in the game?     python3 voice/tool/radio_test.py     exit code 1 if not
# src/voice.js and src/hitsound.js, as they are now, play a made-up voice in Chrome, and radio.mjs works out the same. Then the two are compared
# sample by sample. Needs Chrome, Playwright and node, no recordings and no game built. Costs nothing, sends nothing.
import array,functools,http.server,json,math,os,random,subprocess,sys,tempfile,threading
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
LIMIT=.02 # the difference that is allowed, as a part of the sound itself
SR=48000

# a "voice": a buzz with overtones from 110 Hz, in syllables from a whisper to a shout, and a breath of noise
R=random.Random(3);ph=0;voice=array.array('f')
for i in range(3*SR):
    t=i/SR;ph+=2*math.pi*(110+60*math.sin(t*2.1))/SR
    voice.append((.04+.5*(int(t*4)%4)/3)*max(0,math.sin(math.pi*t*4))**.5*(sum(math.sin(k*ph)/k for k in range(1,24))*.5+R.uniform(-.1,.1)))
noise=array.array('f',(R.uniform(-1,1) for _ in range(SR*3)))
# One line from each place, and all three versions.
CASES=[['base','ll.picture',0],['command','db.heads',0],['trench','db.pinned',0],['post','db.dont',0],['noise','fr.mg.ask.a.w0',0],['rough B','ll.picture',.55],['rough C','db.dont',.85],['silence','db.dont',0]]

DICE='const dice=(s)=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);'
# The game: Voice.play() with everything in it, from the key goes down until the squelch has shut. The dice are the same on both sides.
# From the squelch on they stand still, so that both take the same piece of noise there
GAME='async([voice,noise,cases])=>{'+DICE+'''
  const {Voice,placeOf}=await import('/src/voice.js'),{SOUNDS}=await import('/src/hitsound.js'),SR=48000,
    buf=(X,a)=>{const b=X.createBuffer(1,a.length,SR);b.getChannelData(0).set(a);return b},
    snd=async(X)=>[...(await X.startRendering()).getChannelData(0)],out={},open=SOUNDS.open;
  SOUNDS.open=(...a)=>{Math.random=()=>0;open(...a)};
  for(const [name,id,rough] of cases){
    const v=name==='silence'?voice.map(()=>0):voice,X=new OfflineAudioContext(1,v.length+SR,SR),G={snd:{x:X,nb:buf(X,noise),vol:.6,on:true},set:{voice:'on'}},V=new Voice(G);
    X._nb=buf(X,noise);V.decode=async()=>buf(X,v);if(rough)V.rough=()=>rough;
    Math.random=dice(7);await V.play([id],V.job);out[name]=await snd(X);
  }
  Math.random=()=>0;
  for(const name of ['open','close']){const X=new OfflineAudioContext(1,SR/4,SR);X._nb=buf(X,noise);SOUNDS[name](X,X.destination,.01);out[name]=await snd(X)}
  return out}'''
TOOL=DICE+'''import {transmit,speaker,squelch} from './voice/tool/radio.mjs';
import {RADIO,placeOf} from './src/voice.js';
const {voice,noise,cases}=JSON.parse(await new Response(process.stdin).text()),SR=48000,at=.01*SR,out={};
for(const [name,id,rough] of cases){
  const place=placeOf(id),R=dice(7),from=(n,k)=>{const a=k==='bed'?Math.floor(R()*noise.length):0;return Float32Array.from({length:n},(_,i)=>noise[(a+i)%noise.length])},
    {y}=transmit([Float32Array.from(voice,(v)=>name==='silence'?0:v)],{q:rough||Math.min(1,Math.max(0,RADIO+place.rough)),place,rnd:R,noise:from}),x=new Float32Array(voice.length+SR);
  x.set(y,at);out[name]=[...speaker(x)]}
for(const name of ['open','close']){const x=new Float32Array(SR/4);squelch(x,name,.01,(k)=>Float32Array.from(noise.slice(0,k)));out[name]=[...x]}
process.stdout.write(JSON.stringify(out))'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
web=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT));threading.Thread(target=web.serve_forever,daemon=True).start()
data={'voice':[round(v,6) for v in voice],'noise':[round(v,6) for v in noise],'cases':CASES}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME);g=b.new_page();g.goto(f'http://127.0.0.1:{web.server_port}/package.json')
    game=g.evaluate(GAME,[data['voice'],data['noise'],CASES]);b.close()
r=subprocess.run(['node','--input-type=module','-e',TOOL],cwd=ROOT,input=json.dumps(data),capture_output=True,text=True)
if r.returncode:sys.exit(r.stderr)
tool=json.loads(r.stdout)
bad=0
for name in game:
    a,b=game[name],tool[name];end=len(a)
    if len(b)!=end:sys.exit(f'{name}: {end} samples in the game, {len(b)} in the tool')
    size=math.sqrt(sum(v*v for v in a)/end);off=math.sqrt(sum((v-w)**2 for v,w in zip(a,b))/end)
    ok=size>1e-5 and off<LIMIT*size;bad+=not ok
    print(('OK    ' if ok else 'FAIL  ')+f'{name}: the difference is {100*off/(size or 1):.3f} % of the sound',flush=True)
if bad:print('voice/tool/radio.mjs no longer sounds like src/voice.js and src/hitsound.js. Bring it in line, then mix the sample again (free: node voice/tool/radio.mjs).')
sys.exit(1 if bad else 0)
