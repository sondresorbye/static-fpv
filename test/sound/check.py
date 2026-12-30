# Measures the sound of the fight in the real game: python3 test/sound/check.py [part ...]. Nobody listens, so it looks at times, levels and peaks.
# Every part has a page of its own, three at a time. The last line says how many are wrong.
import sys,os,base64,json,subprocess;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from moments import *
from scipy.signal import butter,sosfilt
START="S.begin('%s',%g);G.units.men.length=0;const X=20,Z=300,Y=H(X,Z)+8;S.om=0;S.path([[0,X,Y,Z],[30,X,Y,Z]],[X,Y,Z-50]);"
bad=0
def say(ok,t):
    global bad;bad+=not ok;print('OK  ' if ok else 'FAIL',t,flush=True)
def fly(g,js,sec):
    g.evaluate('{'+W+js+'};0');g.evaluate(f'S.run({sec})');return np.frombuffer(base64.b64decode(g.evaluate('S.wav()')),np.float32).reshape(-1,2)
db=lambda v:20*np.log10(np.sqrt((np.asarray(v)**2).mean())+1e-9)
def band(v,a,b):
    m=v.mean(1);f=np.fft.rfft(m);F=np.fft.rfftfreq(len(m),1/48000);f[(F<a)|(F>b)]=0;return db(np.fft.irfft(f,len(m)))
def onset(x,t0,t1,lim): # the first moment louder than lim
    v=abs(x[int(t0*48000):int(t1*48000)]).max(1);k=np.argmax(v>lim);return t0+k/48000 if v[k]>lim else None
def rounds(g): # the crack comes with the round, the gun comes with its distance
    x=fly(g,START%('free',6)+"G.snd.c.front.frame=()=>{};S.at.push([1,()=>S.burst([X+300,H(X+300,Z)+2,Z],{v:740,gap:.1,r:.034},1,[1.2,1.2])]);",4)
    c=onset(x,1,1.7,.05);y=butter(4,[60,170],'band',fs=48000,output='sos');y=sosfilt(y,x,axis=0);r=onset(y,1.6,3,.35*abs(y[int(1.6*48000):]).max());say(c and abs(c-1-300/740)<.05,'crack after %.2f s, the round needs %.2f'%(c-1,300/740));say(r and abs(r-1-300/343)<.05,'gun after %.2f s, sound needs %.2f'%(r-1,300/343))
def burst(g): # a stream that walks in gets louder all the way
    x=fly(g,START%('free',6)+"G.snd.c.front.frame=()=>{};S.at.push([.5,()=>S.burst([X,H(X,Z-260)+2,Z-260],MG,36,[14,.8])]);",4)
    p=[abs(x[int((.9+i*.45)*48000):int((1.35+i*.45)*48000)]).max() for i in range(6)];say(p[0]<p[2]<p[5] and p[5]>3*p[0],'peaks while it walks in: '+' '.join('%.2f'%v for v in p))
    l=x[int(2.8*48000):int(3.6*48000)];print('     side by side:',' '.join('%.1f/%.1f'%(db(x[int((.9+i*.45)*48000):int((1.35+i*.45)*48000),0]),db(x[int((.9+i*.45)*48000):int((1.35+i*.45)*48000),1])) for i in range(6)));say(db(l[:,1])>db(l[:,0])+3,'passing at the right: right %.1f dB, left %.1f dB'%(db(l[:,1]),db(l[:,0])))
def blasts(g): # the same charge near and far, and six at once
    x=fly(g,START%('free',18)+"G.snd.c.front.frame=()=>{};const B=(t,d,k)=>S.at.push([t,()=>G.fx.blast(X,H(X,Z-d)+.5,Z-d,k)]);B(1,20,1);B(7,300,1);for(let i=0;i<6;i++)S.at.push([13,()=>G.fx.blast(X+18*Math.cos(i),Y-6,Z+18*Math.sin(i),1.5,{metal:1})]);",17)
    n=x[int(1.02*48000):int(2*48000)];f=x[int(7.8*48000):int(9.8*48000)];t=onset(x,7.1,9,.03)-7
    say(abs(t-300/343)<.08,'300 m away it is heard after %.2f s'%t)
    cen=lambda v:(lambda P,F:(P*F).sum()/P.sum())(abs(np.fft.rfft(v.mean(1)))**2,np.fft.rfftfreq(len(v),1/48000));say(cen(n)>1.4*cen(f),'middle of the spectrum: near %.0f Hz, far %.0f Hz'%(cen(n),cen(f)));say(db(n)>db(f)+6,'near %.1f dB, far %.1f dB'%(db(n),db(f)))
    say(abs(x).max()<1,'peak with six at once %.3f'%abs(x[13*48000:]).max());i=g.evaluate('G.snd.c.most');say(i<=34,'%d voices at most'%i)
    e=[db(x[int(a*48000):int((a+.05)*48000)]) for a in (14.2,14.7,15.5)];print('     after the six: '+' '.join('%.1f'%v for v in e)+' dB')
def echo(g): # one shot in the street and one in the open, without motors: what is left of it later
    street=M['street'][1].split("const f=s")[0].replace('S.path(all);','S.path(all);S.om=0;G.snd.c.front.frame=()=>{};G.snd.air.b.disconnect();').replace("{S.begin","S.begin")
    x=fly(g,street+"for(const s of [3.2,6,9])S.at.push([s,()=>{const q=S.pos(s);G.units.shots.push([q[0]-25,q[1]-1,q[2],RIFLE])}]);",12.5)
    pk=max(db(x[int(s*48000):int((s+.12)*48000)]) for s in (3.2,6,9));l=[np.mean([db(x[int((s+a)*48000):int((s+a+.08)*48000)]) for s in (3.2,6,9)])-pk for a in (.25,.45,.8,1.4)]
    fl=np.mean([db(x[int((s-.3)*48000):int((s-.05)*48000)]) for s in (3.2,6,9)])-pk;print('     wind before it %.0f dB'%fl)
    say(-26<l[0]<-10,'a street, against the shot: after .25 s %.0f dB, .45 %.0f, .8 %.0f, 1.4 %.0f'%tuple(l))
def radio(g): # everything gives way for the radio, and comes back
    js=START%('free',12)+"G.snd.c.front.frame=()=>{};S.om=1700;G.set.voice='on';const V=G.ops.radio.voice;Object.defineProperty(V,'busy',{get:()=>S.talk,configurable:true});V.play=V.say=()=>{};S.at.push([4,()=>S.talk=1],[8,()=>S.talk=0]);const e=[X+60,H(X+60,Z-60)+2,Z-60];for(let t=1;t<11;t+=.2)S.at.push([t,()=>G.units.shots.push([...e,MG])]);"
    x=fly(g,js,11);a,b,c=[band(x[int(s*48000):int((s+2)*48000)],400,3400) for s in (1.8,5,9)];say(a-b>9,'pitches of speech: %.1f dB, while the radio talks %.1f'%(a,b));say(abs(a-c)<2,'and after it %.1f'%c)
def quiet(g): # nothing going on
    js=START%('front',61)+"G.front&&(G.front.update=()=>{});"
    x=fly(g,js,60);s=np.array([db(x[i*24000:(i+1)*24000]) for i in range(2,120)]);L=g.evaluate('G.snd.c.front.log');say(np.quantile(s,.3)<-55,'still moments %.0f dB, half of the time under %.0f, loudest half second %.0f'%(np.quantile(s,.1),np.median(s),s.max()));say(s.max()<-24,'the far front stays under the motors (-30 dB)' )
    t=[v[1] for v in L];gap=np.diff(t);say(len(t)>=2,'%d far things in a minute, %s'%(len(t),' '.join('%.0f'%v for v in gap)+' s between them'))
def window(g): # in through the window and out again
    x=fly(g,M['window'][1].replace("S.path(all)","S.path(all);S.rm=[];S.each=T=>S.rm.push([T,G.snd.c.room.w.room+G.snd.c.room.w.stair])"),11.5);a=g.evaluate('S.rm');m=g.evaluate('S.marks');k=lambda t:min(a,key=lambda z:abs(z[0]-t))[1]
    mid=(m[1]+m[3])/2;say(k(m[1]-1.2)<.2 and k(mid)>.8 and k(m[3]+2.5)<.2,'indoors: before %.2f, inside %.2f, after %.2f'%(k(m[1]-1.2),k(mid),k(m[3]+2.5)))
    v=[z for z in a if m[1]-1<z[0]<mid];lo=[z[0] for z in v if z[1]<.2];hi=[z[0] for z in v if z[1]>.8];d=(min(t for t in hi if t>max(t for t in lo if t<min(hi)+.5)) if hi else 9)-max([t for t in lo if t<min(hi)+.5]);say(d<.5,'the room is there %.2f s after the window'%d)
def cost(g): # what it costs, and that it takes nothing from the game
    fly(g,M['gunfire'][1],15);ms=np.sort(g.evaluate('S.ms'));say(ms.mean()<.4 and ms[int(len(ms)*.99)]<1.5,'a frame costs %.3f ms, 99%% under %.2f, worst %.1f'%(ms.mean(),ms[int(len(ms)*.99)],ms[-1]))
def card(g): # what the sound card has to do: ten seconds with everything on, worked out at once. Street, field and walls are the most there is
    g.evaluate('{'+W+M['street'][1].replace("'free',13","'free',24")+'};0');g.evaluate('S.run(4)')
    t=g.evaluate("(async()=>{const a=simClock.real();await S.wav();return simClock.real()-a})()");n=g.evaluate("LEN")-4
    say(t/n/10<7,'the sound itself takes %.1f %% of one core here (%.0f ms for %.0f s)'%(t/n/10,t,n))
def live(g): # the game as he plays it, with a real sound card and its own loop: no error, and the wires stay as many as they were
    with_err=[]
    g.on('pageerror',lambda e:with_err.append(str(e)));g.on('console',lambda m:m.type=='error' and with_err.append(m.text))
    g.add_init_script(lib.simlib.NOFILM);g.goto(lib.URL);g.wait_for_function('window.ready');g.wait_for_timeout(4000);j=g.evaluate("G.snd.c.job");g.evaluate("G.start('front');G.snd.start();0")
    r=g.evaluate('''(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),c=G.snd.c;await w(3000);const p=G.cam.position;for(let i=0;i<6;i++)G.fx.blast(p.x+15+i,p.y,p.z-10,1.2,i%2?{metal:1}:{});G.snd.setFx(.5);await w(1500);G.pause&&G.pause();await w(400);G.resume&&G.resume();await w(1500);G.snd.setFx(1);G.start('blokk');await w(3000);return{state:G.snd.x.state,on:G.snd.on,count:c.count,most:c.most,live:c.live.length,due:c.due.length,ear:c.ear.frequency.value,duck:c.duck.gain.value}})()''')
    say(not with_err and r['on'] and r['state']=='running' and r['count']>10 and r['most']<=34,'live: %s, waves made in the menu: %s%s'%(json.dumps(r),j,' '.join(with_err)[:300]))
def opening(g): # the opening film from end to end with its sound switched on: the motors in it belong to no real drone
    r=g.evaluate("""(()=>{G.snd.start();G.camp.mem.d.facts.intro=0;G.start('tur');let m=0,n=0;for(let i=0;i<60*75;i++){G.input.poll();const F=G.story.film;if(F&&F.motors)m++;if(F&&F.scenes)n++;G.fly(1/60)}return{film:n/60,motors:m/60,over:!(G.story.film&&G.story.film.scenes),tight:!!G.snd.tight}})()""")
    say(r['film']>40 and r['motors']>1 and r['over'] and not r['tight'],'the opening plays through with sound: '+json.dumps(r))
def words(g): # the radio before the ceiling, at normal volume: nothing over full, and the last words of the film as loud as the first of the mission
    r=g.evaluate("""async(ids)=>{const out=[],OA=OfflineAudioContext;G.set.voice='on';for(const id of ids){const V=G.ops.radio.voice,X=new OA(2,Math.round(48000*(V.length(id)+.3)),48000);window.AudioContext=function(){return X};X.resume=()=>Promise.resolve();G.snd.on=false;G.snd.start();G.snd.pass.disconnect();G.snd.pass.connect(X.destination);V.r=V.line=null;V.now=[];V.cache.clear();V.end=0;
      V.say(id);for(let i=0;i<400&&!V.line;i++)await new Promise(r=>setTimeout(r,5));const c=(await X.startRendering()).getChannelData(0);let pk=0;const e=[];for(let i=0;i<c.length;i++)pk=Math.max(pk,Math.abs(c[i]));for(let i=0;i+4800<c.length;i+=4800){let s=0;for(let k=i;k<i+4800;k++)s+=c[k]*c[k];e.push(s/4800)}e.sort((a,b)=>b-a);const n=Math.ceil(e.length*.6);out.push([id,10*Math.log10(e.slice(0,n).reduce((a,b)=>a+b)/n),pk])}return out}""",['in.hers','in.now','ll.up','ll.goodday','hit.1'])
    t=' '.join('%s %.1f dB peak %.2f,'%tuple(x) for x in r);say(max(x[2] for x in r)<1,'the radio at normal volume: '+t);say(abs(r[1][1]-r[2][1])<2.5,'from the film to the mission: %.1f dB'%(r[2][1]-r[1][1]))
PARTS=dict(opening=opening,words=words,card=card,live=live,echo=echo,rounds=rounds,burst=burst,blasts=blasts,radio=radio,quiet=quiet,window=window,cost=cost)
if __name__=='__main__':
    want=[a for a in sys.argv[1:] if a in PARTS]
    if len(want)==1:
        with sync_playwright() as p:
            b,g=page(p,320,200,test=False) if want==['live'] else page(p,320,200,init=AUDIO,clock=5);want==['live'] or g.evaluate(open(HERE+'/kit.js').read());PARTS[want[0]](g);b.close()
        sys.exit(bad>0)
    n=[f for f in os.listdir(HERE+'/../../src/sound') if 'Math.random(' in open(HERE+'/../../src/sound/'+f).read()];say(not n,'nothing in src/sound draws from the random numbers of the game')
    L=want or list(PARTS);from concurrent.futures import ThreadPoolExecutor
    def one(k): return k,subprocess.run([sys.executable,__file__,k],capture_output=True,text=True,timeout=280)
    n=bad
    with ThreadPoolExecutor(3) as ex:
        for k,r in ex.map(one,L):
            n+=r.returncode!=0;print('--',k);print(r.stdout.rstrip()+(('\n'+r.stderr[-900:]) if r.stderr else ''),flush=True)
    print('all right' if not n else '%d parts are wrong'%n);sys.exit(n>0)
