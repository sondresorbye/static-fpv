# The player for recorded lines, with real sound: a few lines are made with ffmpeg's flite voice (mp3, ogg and wav), packed into a
# copy of the game in /tmp/voice, and played. python3 voice.py [folder with clips, to test a full set]
from lib import *
import subprocess,lib,glob,json
D='/tmp/voice/';os.makedirs(D+'clips',exist_ok=True)
ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
SAY={'ll.picture.mp3':"Magpie, your picture's in. She's all yours.",'ll.pickup.ogg':"That's me in the pickup. Stay close.",'ll.trucks.wav':"Two trucks coming down off the hill. Men in the back. They're headed for the farm.",'hit.1.mp3':'Good hit.','down.n3.mp3':'Three down.','sup.watch.mp3':'Eyes on. You have them for twenty seconds.','fr.act.build.mp3':"We hold what we have. There's movement on the other side, so stay sharp."}
# FULL: the clips of the game itself. NONE: a line without a recording. CALL: a call for help
FULL=len(sys.argv)>1;NONE,TEXT,CALL=('fr.part.gun','That gun decides this one. Take it out, and our own squad can stop the rest.','fr.act.build') if FULL else ('done.none','No effect.','fr.act.build')
def build():
    src=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else D+'clips'
    if len(sys.argv)<2:
        for f,t in SAY.items():
            open(D+'t.txt','w').write(t);subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',f'flite=textfile={D}t.txt:voice=slt','-ac','1','-ar','24000',*(['-b:a','48k'] if f.endswith('mp3') else []),D+'clips/'+f],check=True)
    print(subprocess.run(['node','build.mjs'],cwd=ROOT,env={**os.environ,'VOICE':src,'OUT':D},capture_output=True,text=True,check=True).stdout.strip())
    lib.URL='file://'+max(glob.glob(D+'*.html'),key=os.path.getmtime)
if __name__=='__main__':
    build()
    with sync_playwright() as p:
        t=time.time();b,g=page(p,640,360);t1=time.time()-t;t=time.time()
        ok('klippene er i siden',g.evaluate("document.querySelectorAll('script[data-v]').length")>=len(SAY),f'oppstart {t1:.1f} s')
        g.mouse.click(5,5);g.evaluate("G.snd.start();G.m=MISSIONS.free;G.set.voice='on';window.V=G.ops.radio.voice;window.R=G.ops.radio;0")
        ok('lyd er i gang',g.evaluate("G.snd.on&&G.snd.x.state")=='running')
        # listens to what comes out of the field radio, after its limiter
        g.evaluate("""(()=>{const X=G.snd.x,r=V.rack(),a=X.createAnalyser();a.fftSize=2048;r.end.connect(a);const d=new Float32Array(2048);window.flat_=[0,0];window.rms=()=>{a.getFloatTimeDomainData(d);let s=0;for(const v of d){s+=v*v;flat_[0]+=Math.abs(v)>1;flat_[1]++}return Math.sqrt(s/2048)};window.top_=async(ms)=>{let m=0;const t=performance.now();while(performance.now()-t<ms){m=Math.max(m,rms());spec().forEach((v,i)=>sum_[i]+=10**(v/10));await new Promise(r=>setTimeout(r,20))}return +m.toFixed(3)};
          window.spec=()=>{const f=new Float32Array(1024);a.getFloatFrequencyData(f);const at=(a,b)=>{let s=0,n=0;for(let i=Math.ceil(a/(X.sampleRate/2048));i*X.sampleRate/2048<=b;i++){s+=10**(f[i]/10);n++}return 10*Math.log10(s/n+1e-20)};return [at(60,200),at(500,2500),at(4500,10000),at(200,300)]};window.sum_=[0,0,0,0];window.band=()=>sum_.map(v=>Math.round(10*Math.log10(v+1e-20)));0})()""")
        r=g.evaluate("""(async()=>{const t=performance.now();R.say('ll.picture',{wait:0});R.update(.01);const len=V.left;let a=0,wait=0;while(rms()<.02&&(wait=performance.now()-t)<2000)await new Promise(r=>setTimeout(r,4));sum_.fill(0);const m=await top_(1500),mid=V.left,s=band();const sub=G.msgs[G.msgs.length-1];await new Promise(r=>setTimeout(r,(V.left+.5)*1000));return {len,wait:Math.round(wait),topp:m,mid,spec:s,after:+rms().toFixed(4),sub:[sub.who,sub.s,+sub.t.toFixed(1)],left:V.left}})()""")
        ok('en linje spilles',r['len']>2.5 and r['wait']<400 and .03<r['topp']<.8 and r['after']<.004,json.dumps(r));ok('teksten står like lenge',r['sub'][2]>=r['len']);f=g.evaluate("flat_[0]/flat_[1]");ok('nesten ingenting over det maskinen kan spille',f<.02,round(f,4))
        ok('smalt bånd som i en radio',r['spec'][1]>max(r['spec'][0],r['spec'][2])+25 and r['spec'][1]>r['spec'][3]+12,r['spec'])
        for id in ('ll.pickup','ll.trucks'):
            r=g.evaluate("async(id)=>{R.say(id,{wait:0});R.update(.01);const m=await top_(1200);const l=V.left;V.stop();await new Promise(r=>setTimeout(r,150));return [m,+l.toFixed(1),+rms().toFixed(4)]}",id);ok(id+' og avbrudd',r[0]>.03 and r[1]>.3 and r[2]<.01,r)
        r=g.evaluate("""(async()=>{R.say(['hit.1','down.n3'],{wait:0});R.update(.01);const n=V.left;await new Promise(r=>setTimeout(r,300));return [+n.toFixed(2),V.now.length,G.msgs[G.msgs.length-1].s]})()""");ok('to deler i én melding',r[1]==2 and r[2]=='Good hit. Three down.',r)
        # the noise: under the speech, between the parts of a message and after the last word. Then the squelch, louder, and after it nothing at all
        r=g.evaluate("""(async()=>{const o={},w=(ms)=>new Promise(r=>setTimeout(r,ms)),now=()=>X.currentTime,X=G.snd.x,T=[];V.stop();await w(200);
          R.say(['hit.1','down.n3'],{wait:0});R.update(.01);while(!V.line)await w(2);const L=V.line,a=X.createAnalyser(),b=X.createAnalyser();a.fftSize=b.fftSize=1024;L.hiss.connect(a);L.voice.connect(b);const d=new Float32Array(1024),lev=(n)=>{n.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((s,v)=>s+v*v,0)/1024)};
          let end=V.end;while(now()<end+.5){T.push([now()-end,lev(a),lev(b),rms()]);await w(8)}
          const mean=(k,f)=>{const v=T.filter(f).map(t=>t[k]);return v.reduce((s,x)=>s+x,0)/v.length},say=(t)=>t[0]<-.2&&t[2]>.1;
          // 10.2 dB: how much of the white noise is stopped by the narrow band
          o.snr=+(20*Math.log10(mean(2,say)/mean(1,say))+10.2).toFixed(1);o.bed=+mean(3,t=>t[0]>-.045&&t[0]<-.01).toFixed(3);o.tail=+mean(3,t=>t[0]>.05&&t[0]<.17).toFixed(3);o.after=Math.max(...T.filter(t=>t[0]>.3).map(t=>t[3]));await w(200);o.line=V.line;return o})()""");ok('sus under talen, squelch og så helt stille',5<r['snr']<24 and .005<r['bed']<r['tail']<.5 and r['after']<1e-4 and r['line'] is None,r)
        # who sits where. As the owner chose it (A), until the link of the drone is nearly lost
        r=g.evaluate("""(async()=>{const o=[],f=(id)=>+V.rough(id).toFixed(2);G.state='menu';for(const id of ['fr.act.build','db.dont','ll.picture','ll.trucks','fr.mg.ask.a.w0'])o.push(f(id));G.state='fly';const c=G.link.c;for(const v of [1,.5,.25,0]){G.link.c=v;o.push(f('ll.picture'))}G.link.c=c;G.state='menu';return o})()""");ok('kommandoen renest, lytteposten og kampen verst, dårligere bare når linken svikter',r[0]<r[2]==r[3]<r[1]==r[4]<.4 and r[5]==r[6]==r[2] and r[2]<r[7]<r[8]<.75,r)
        # a line without a recording: text and a click, no computer voice unless it is chosen. An old save with "rec" is "on"
        r=g.evaluate("""(async([NONE])=>{const o=[],S=V.S,y=V.synth;V.stop();R.clear();V.S={speaking:false,pending:false,cancel(){},speak(u){o.push(u.text)}};V.synth={lang:'en-US'};window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};const c=R.click;let n=0;R.click=()=>{n++;c.call(R)};
          for(const m of ['on','synth']){G.set.voice=m;R.say(NONE,{wait:0});R.update(.01);o.push(m,n,G.msgs[G.msgs.length-1].s)}G.set.voice='rec';new V.constructor(G);o.push(G.set.voice,[...document.querySelector('[data-set=voice]').options].map(x=>x.value).join());G.set.voice='on';V.S=S;V.synth=y;R.click=c;R.clear();return o})""",[NONE]);ok('uten opptak: bare tekst og klikk',r==['on',1,TEXT,TEXT,'synth',1,TEXT,'on','on,synth,off'],r)
        # priority: small talk does not come in over a call for help, and a call for help cuts off small talk
        r=g.evaluate("""(async([CALL])=>{const o=[];V.stop();R.clear();R.say(CALL,{wait:0,rank:2});R.update(.01);await new Promise(r=>setTimeout(r,250));o.push(R.say('hit.1',{wait:0}),V.left>1);V.stop();R.clear();R.say('sup.watch',{wait:0});R.update(.01);await new Promise(r=>setTimeout(r,250));const j=V.job;R.say(CALL,{wait:0,rank:2});R.update(.01);await new Promise(r=>setTimeout(r,200));o.push(V.job>j,G.msgs[G.msgs.length-1].who);
          R.tell('dmg.fl');o.push(V.job===j+1,G.msgs[G.msgs.length-1].s);return o})""",[CALL]);ok('rang',r==[False,True,True,'Command',True,"You're hit. Losing power, front left."],r)
        r=g.evaluate("""(async()=>{const o=[];R.clear();G.state='fly';R.say('ll.trucks',{wait:0});R.update(.01);await new Promise(r=>setTimeout(r,300));G.pause();await new Promise(r=>setTimeout(r,200));o.push(V.left,rms()<.01);G.state='menu';ui.show('menu');G.set.voice='off';R.say('ll.trucks',{wait:0});R.update(.01);o.push(V.left);G.set.voice='on';G.set.radioSide=-.8;G.set.radioVol=40;V.level();o.push(V.rack().pan.pan.value.toFixed(1),+(V.rack().out.gain.value/G.snd.vol).toFixed(2));return o})()""");ok('pause, av, side og styrke',r==[0,True,0,'-0.8',.75],r)
        r=g.evaluate("""(async()=>{const t=[];for(const [id] of V.clips){const a=performance.now();await V.decode(id);t.push(performance.now()-a)}return [t.length,+(t.reduce((a,b)=>a+b,0)/t.length).toFixed(1),+Math.max(...t).toFixed(1),V.cache.size]})()""");ok('dekoding, ms (antall, snitt, størst, i minnet)',r[2]<400 and r[3]<=24,r)
        b.close()
