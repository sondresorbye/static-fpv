# Five moments of the fight as sound files, made by the game itself: python3 test/sound/moments.py OUTDIR [game.html] [moment ...]
# The same script on an older build gives the same flight and the same rounds with the old sound. No picture is drawn.
import base64,sys,os
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE+'/..')
import lib
from lib import page,sync_playwright
import numpy as np
AUDIO="window.LEN=20;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};"
W="const RIFLE={v:640,gap:.1,r:.022},MG={v:700,gap:.075,r:.026},CAN={v:740,gap:.12,r:.034},H=(x,z)=>G.world.height(x,z);"
# where: over no man's land, in the open
OPEN="const X=20,Z=300,Y=H(X,Z)+7;"
CAR="""S.begin('free',14);const X=20,Z=300,far=%d,Y=H(X,Z+far)+3.5;G.units.men.length=0;S.om=1450;
 const v=G.units.vehicle('truck',X+far*.2,Z,0);const at=[v.x,v.y+1,v.z];S.path([[0,X,Y,Z+far],[14,X,Y,Z+far+1]],[at[0]-far*.35,at[1],at[2]]);
 S.at.push([2,()=>{const was=v.alive;v.alive=false;G.fx.blast(...at,1.7,{metal:1});}]);"""
M={
 # a machine gun walks its fire in from the right, a second one from the left, a rifle, then the heavy gun. One round hits the frame
 'gunfire':(16,"S.begin('free',16);"+OPEN+"""G.units.men.length=0;S.path([[0,X,Y,Z+60],[16,X-20,Y+1,Z-90]]);
  const a=[X+95,H(X+95,Z-70)+1.5,Z-70],b=[X-150,H(X-150,Z-120)+1.5,Z-120],c=[X+40,H(X+40,Z-60)+1.5,Z-60],e=[X-60,H(X-60,Z-330)+2,Z-330];
  S.at.push([.8,()=>S.burst(a,MG,36,[13,.7],1)],[4.9,()=>S.burst(b,MG,30,[9,1.2],-1)],[8.2,()=>S.burst(c,RIFLE,9,[3,1],1)],[10.2,()=>S.burst(e,CAN,20,[10,1.5],1)],[12.1,()=>G.threats.snd.thud(.6)]);"""),
 'vehicle_20m':(12,CAR%20),
 'vehicle_300m':(12,CAR%300),
 # through the ground floor of Block 1: towards the wall, in by a window, the length of the house, out on the other side. A gun far off, all the way
 'window':(12,"""S.begin('free',12);G.units.men.length=0;const P=G.world.ruins['Block 1'].paths[1].map(q=>G.world.ruins['Block 1'].w(...q)),A=P[0],B=P[P.length-1],u=[B[0]-A[0],0,B[2]-A[2]],l=Math.hypot(...u);
  const p=s=>[A[0]+u[0]/l*s,A[1],A[2]+u[2]/l*s];S.line=[];const V=4.2;const all=[[0,...p(-7)]];let t=7/V;for(let i=0;i<P.length;i++){if(i)t+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2])/V;all.push([t,...P[i]])}all.push([t+14/V,...p(l+14)]);S.path(all);S.marks=all.map(a=>a[0]);
  const g=[A[0]-150,H(A[0]-150,A[2]-120)+2,A[2]-120],fire=()=>{for(let i=0;i<5;i++)S.at.push([T0+i*.1,()=>G.units.shots.push([...g,MG])])};let T0;for(const s of [.6,3.2,5.6,8.2,10.6])S.at.push([s,()=>{T0=s;fire()}]);"""),
 # down the street in the ruined town, with rifles, and one charge 45 m ahead
 'street':(13,"""S.begin('free',13);G.units.men.length=0;const P=G.world.ruins['Ruined Town'].paths[0].map(q=>G.world.ruins['Ruined Town'].w(...q));let t=0;const all=[];for(let i=0;i<P.length;i++){if(i)t+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2])/9.5;all.push([t,...P[i]])}S.path(all);
  const f=s=>{const q=S.pos(s);return q},r=(s,n,W,dx,dz)=>{for(let i=0;i<n;i++)S.at.push([s+i*W.gap*1.6,()=>{const q=f(s);G.units.shots.push([q[0]+dx,q[1]-1,q[2]+dz,W])}])};
  r(1,3,RIFLE,-30,2);r(3.2,1,RIFLE,-50,3);r(4.3,1,RIFLE,-45,2);r(8.6,6,MG,-30,3);const b=f(9.4);S.at.push([6,()=>{const q=f(6);G.fx.blast(q[0]-38,q[1]-1,q[2]+1,1)}]);"""),
}
def render(name,seed=5):
    sec,go=M[name]
    with sync_playwright() as p:
        b,g=page(p,320,200,init=AUDIO+';window.simLoose=(()=>{let a=77;return()=>{a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}})();',clock=seed)
        g.evaluate(open(HERE+'/kit.js').read());g.evaluate('{'+W+go+'};0')
        g.evaluate(f'S.run({sec})');x=np.frombuffer(base64.b64decode(g.evaluate('S.wav()')),np.float32).reshape(-1,2)
        info=g.evaluate("({ms:S.ms,most:G.snd.c?G.snd.c.most:0,count:G.snd.c?G.snd.c.count:0,marks:S.marks||null,room:G.snd.c?{...G.snd.c.room.w}:null,p:[...G.q.p]})");b.close()
    return x,info
def write(path,x):
    import wave
    w=wave.open(path,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(48000);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());w.close()
if __name__=='__main__':
    out=sys.argv[1];os.makedirs(out,exist_ok=True);a=sys.argv[2:]
    if a and a[0].endswith('.html'): lib.URL='file://'+os.path.abspath(a.pop(0))
    for k in a or M:
        x,i=render(k);write(f'{out}/{k}.wav',x);ms=np.array(i['ms'])
        rms=lambda v:20*np.log10(np.sqrt((v**2).mean())+1e-9)
        print(k,'peak %.2f'%abs(x).max(),'loud %.1f dB'%rms(x),'most voices',i['most'],'of',i['count'],'ms mean %.3f p99 %.2f max %.1f'%(ms.mean(),np.quantile(ms,.99),ms.max()),flush=True)
        print('   each second:',' '.join('%.0f'%rms(x[s*48000:(s+1)*48000]) for s in range(len(x)//48000)),flush=True)
