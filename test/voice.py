# The player for recorded lines, with real sound: a few lines are made with ffmpeg's flite voice (mp3, ogg and wav), packed into a
# copy of the game in /tmp/voice, and played. python3 voice.py [folder with clips, to test a full set]
from lib import *
import subprocess,lib,glob,json
D='/tmp/voice/';os.makedirs(D+'clips',exist_ok=True)
ok=lambda n,c,x='':print(('OK   ' if c else 'FEIL ')+n,x,flush=True)
SAY={'ll.picture.mp3':"Magpie, your picture's in. She's all yours.",'ll.pickup.ogg':"That's me in the pickup. Stay close.",'ll.trucks.wav':"Two trucks coming down off the hill. Men in the back. They're headed for the farm.",'hit.1.mp3':'Good hit.','down.n3.mp3':'Three down.','sup.watch.mp3':'Eyes on. You have them for twenty seconds.','fr.act.peak.mp3':'Here they come. Help where it hurts most.'}
def build():
    src=sys.argv[1] if len(sys.argv)>1 else D+'clips'
    if len(sys.argv)<2:
        for f,t in SAY.items():
            open(D+'t.txt','w').write(t);subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',f'flite=textfile={D}t.txt:voice=slt','-ac','1','-ar','24000',*(['-b:a','48k'] if f.endswith('mp3') else []),D+'clips/'+f],check=True)
    print(subprocess.run(['node','build.mjs'],cwd=ROOT,env={**os.environ,'VOICE':src,'OUT':D},capture_output=True,text=True,check=True).stdout.strip())
    lib.URL='file://'+glob.glob(D+'*.html')[0]
if __name__=='__main__':
    build()
    with sync_playwright() as p:
        t=time.time();b,g=page(p,640,360);t1=time.time()-t;t=time.time()
        ok('klippene er i siden',g.evaluate("document.querySelectorAll('script[data-v]').length")>=len(SAY),f'oppstart {t1:.1f} s')
        g.mouse.click(5,5);g.evaluate("G.snd.start();G.m=MISSIONS.free;G.set.voice='on';window.V=G.ops.radio.voice;window.R=G.ops.radio;0")
        ok('lyd er i gang',g.evaluate("G.snd.on&&G.snd.x.state")=='running')
        # listens to what comes out of the field radio
        g.evaluate("""(()=>{const X=G.snd.x,r=V.rack(),a=X.createAnalyser();a.fftSize=2048;r.out.connect(a);const d=new Float32Array(2048);window.rms=()=>{a.getFloatTimeDomainData(d);let s=0;for(const v of d)s+=v*v;return Math.sqrt(s/2048)};window.top_=async(ms)=>{let m=0;const t=performance.now();while(performance.now()-t<ms){m=Math.max(m,rms());spec().forEach((v,i)=>sum_[i]+=10**(v/10));await new Promise(r=>setTimeout(r,20))}return +m.toFixed(3)};
          window.spec=()=>{const f=new Float32Array(1024);a.getFloatFrequencyData(f);const at=(a,b)=>{let s=0,n=0;for(let i=Math.ceil(a/(X.sampleRate/2048));i*X.sampleRate/2048<=b;i++){s+=10**(f[i]/10);n++}return 10*Math.log10(s/n+1e-20)};return [at(60,200),at(500,3000),at(5000,10000)]};window.sum_=[0,0,0];window.band=()=>sum_.map(v=>Math.round(10*Math.log10(v+1e-20)));0})()""")
        r=g.evaluate("""(async()=>{const t=performance.now();R.say('ll.picture',{wait:0});R.update(.01);const len=V.left;let a=0,wait=0;while(rms()<.02&&(wait=performance.now()-t)<2000)await new Promise(r=>setTimeout(r,4));sum_.fill(0);const m=await top_(1500),mid=V.left,s=band();const sub=G.msgs[G.msgs.length-1];await new Promise(r=>setTimeout(r,(V.left+.5)*1000));return {len,wait:Math.round(wait),topp:m,mid,spec:s,after:+rms().toFixed(4),sub:[sub.who,sub.s,+sub.t.toFixed(1)],left:V.left}})()""")
        ok('en linje spilles',r['len']>2.5 and r['wait']<400 and .03<r['topp']<.8 and r['after']<.004,json.dumps(r));ok('teksten står like lenge',r['sub'][2]>=r['len'])
        ok('smalt bånd som i en radio',r['spec'][1]>max(r['spec'][0],r['spec'][2])+12,r['spec'])
        for id in ('ll.pickup','ll.trucks'):
            r=g.evaluate("async(id)=>{R.say(id,{wait:0});R.update(.01);const m=await top_(1200);const l=V.left;V.stop();await new Promise(r=>setTimeout(r,150));return [m,+l.toFixed(1),+rms().toFixed(4)]}",id);ok(id+' og avbrudd',r[0]>.03 and r[1]>.3 and r[2]<.01,r)
        r=g.evaluate("""(async()=>{R.say(['hit.1','down.n3'],{wait:0});R.update(.01);const n=V.left;await new Promise(r=>setTimeout(r,300));return [+n.toFixed(2),V.now.length,G.msgs[G.msgs.length-1].s]})()""");ok('to deler i én melding',r[1]==2 and r[2]=='Good hit. Three down.',r)
        # priority: small talk does not come in over a call for help, and a call for help cuts off small talk
        r=g.evaluate("""(async()=>{const o=[];V.stop();R.clear();R.say('fr.act.peak',{wait:0,rank:2});R.update(.01);await new Promise(r=>setTimeout(r,250));o.push(R.say('hit.1',{wait:0}),V.left>1);V.stop();R.clear();R.say('sup.watch',{wait:0});R.update(.01);await new Promise(r=>setTimeout(r,250));const j=V.job;R.say('fr.act.peak',{wait:0,rank:2});R.update(.01);await new Promise(r=>setTimeout(r,200));o.push(V.job>j,G.msgs[G.msgs.length-1].who);
          R.tell('dmg.fl');o.push(V.job===j+1,G.msgs[G.msgs.length-1].s);return o})()""");ok('rang',r==[False,True,True,'Command',True,"You're hit. Losing power, front left."],r)
        r=g.evaluate("""(async()=>{const o=[];R.clear();G.state='fly';R.say('ll.trucks',{wait:0});R.update(.01);await new Promise(r=>setTimeout(r,300));G.pause();await new Promise(r=>setTimeout(r,200));o.push(V.left,rms()<.01);G.state='menu';ui.show('menu');G.set.voice='off';R.say('ll.trucks',{wait:0});R.update(.01);o.push(V.left);G.set.voice='on';G.set.radioSide=-.8;G.set.radioVol=40;V.level();o.push(V.rack().pan.pan.value.toFixed(1),+(V.rack().out.gain.value/G.snd.vol).toFixed(2));return o})()""");ok('pause, av, side og styrke',r==[0,True,0,'-0.8',.75],r)
        r=g.evaluate("""(async()=>{const t=[];for(const [id] of V.clips){const a=performance.now();await V.decode(id);t.push(performance.now()-a)}return [t.length,+(t.reduce((a,b)=>a+b,0)/t.length).toFixed(1),+Math.max(...t).toFixed(1),V.cache.size]})()""");ok('dekoding, ms (antall, snitt, størst, i minnet)',r[2]<400 and r[3]<=24,r)
        b.close()
