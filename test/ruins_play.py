# A scripted pilot (stick values only, through the simulated radio, angle mode) flies one lap of "Ruin Run".
from lib import *
import json
src=open('play.py').read();exec(src.split('def shot')[0])
FOLLOW="""
// follows a line of points: P=[[x,y,z,speed]...]
const cl=(v,a,b)=>v<a?a:v>b?b:v;window.track=(P,o={})=>({P,i:1,...o});
window.follow=(T)=>{const q=G.q,p=q.p,P=T.P;let a=P[T.i-1],b=P[T.i];const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d)||1e-6;let t=((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/L;
 if(t>L-.15&&T.i<P.length-1){T.i++;return follow(T);}
 const sp=Math.min(b[3]||6,T.i<P.length-1?.7+Math.sqrt(Math.max(0,L-t-.4)*3.2)*.85:9),c=a.map((v,k)=>v+d[k]/L*Math.max(0,Math.min(L,t))),w=d.map((v,k)=>v/L*sp+Math.max(-3,Math.min(3,(c[k]-p[k])*2.2)));
 const f=q.rotate(0,0,-1,[]),hd=Math.atan2(f[0],-f[2]);let e=0;if(Math.hypot(d[0],d[2])>.6){const n=T.i<P.length-1&&L-t<2.2?P[T.i+1]:null;const want=n&&Math.hypot(n[0]-b[0],n[2]-b[2])>.8?Math.atan2(n[0]-p[0],-(n[2]-p[2])):Math.atan2(d[0],-d[2]);e=Math.atan2(Math.sin(want-hd),Math.cos(want-hd));}
 const fx=Math.sin(hd),fz=-Math.cos(hd),vf=q.v[0]*fx+q.v[2]*fz,vs=-q.v[0]*fz+q.v[2]*fx,wf=w[0]*fx+w[2]*fz,ws=-w[0]*fz+w[2]*fx;
 const pit=cl((wf-vf)*.2+wf*.018,-.6,.6),rol=cl((ws-vs)*.2+ws*.012,-.6,.6),tilt=q.rotate(0,1,0,[])[1],vy=cl(w[1],-7,7);window.vi=cl((window.vi||0)+(vy-q.v[1])*.0008,-.2,.25);const th=cl(q.hover/Math.max(.5,tilt)+(vy-q.v[1])*.06+window.vi,0,1);
 P_(rol,pit,(!q.armed&&!q.dead&&!G.link.failsafe?0:th)*2-1,cl(e*1.3,-.7,.7));};
window.P_=(r,p,t,y)=>{window.P.axes=[r,p,t,y,0,0,0,0]};0
"""
with sync_playwright() as p:
    b,g=page(p,1000,625,init=MOCK);g.evaluate(BOT);g.evaluate(FOLLOW)
    # the practice course: the same line as in ruins_routes.py
    line=open('ruins_routes.py').read().split("const T=w.ruins['Ruined Town']")[1].split('];')[0]
    g.evaluate("(()=>{const w=G.world;const T=w.ruins['Ruined Town']"+line+"];G.set.danger=1;ui.frame='five';G.start('course','five');const s=G.q.p;window.TT=track([[...s],[s[0],s[1]+2,s[2],3],...COURSE_LINE.map(q=>[...q,7])]);})()")
    n=0
    for i in range(60):
        g.evaluate("for(let i=0;i<300&&!(G.lost)&&TT.i<TT.P.length;i++){follow(TT);step();if(TT.i===TT.P.length-1&&Math.hypot(G.q.p[0]-TT.P[TT.i][0],G.q.p[2]-TT.P[TT.i][2])<1.5)break};0")
        if i in(5,9,13,20): g.evaluate("G.draw(.06);G.draw(.06);ui.tick(.3)");g.screenshot(path=f'/tmp/ruins/course_{i}.png')
        s=g.evaluate("[G.lap&&G.lap.i,TT.i,TT.P.length,G.t.toFixed(1),G.lost&&G.lost.why,G.q.p.map(v=>v.toFixed(1)).join()]")
        if s[4] or s[1]>=s[2]-1 and s[0]==0:break
    print('Ruinløypa: neste port, punkt, av, tid, tap:',s);b.close()
