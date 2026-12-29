# Are the flying lines through the ruins open? Slides a sphere of radius .3 m (the drone is about .13) along every
# planned route. Then shoots a drone at 40 m/s into thin walls and checks that it never comes out on the other side,
# and that soldiers inside cannot see through walls.
import simlib;simlib.nodraw()
from lib import *
with sync_playwright() as p:
    b,g=page(p,400,300)
    r=g.evaluate("""(()=>{const w=G.world,out=[];const test=(n,P,R=.3)=>{let bad=[],len=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),k=Math.ceil(l/.08);len+=l;for(let j=0;j<=k;j++){const q=a.map((v,m)=>v+(b[m]-v)*j/k),o=q.slice(),v=[0,0,0];const h=w.collide(q,v,R)||Math.hypot(q[0]-o[0],q[1]-o[1],q[2]-o[2])>1e-6||q[1]<w.height(q[0],q[2])+.1;if(h)bad.push([i-1,+(j/k).toFixed(2)])}}out.push((bad.length?'FEIL ':'OK   ')+n+' '+len.toFixed(0)+' m'+(bad.length?' '+JSON.stringify(bad.slice(0,1))+JSON.stringify(bad.slice(-1))+' '+bad.length:''))};
     let k=0;const seen=new Set();for(const n in w.ruins){const b=w.ruins[n];b.paths.forEach((P,i)=>test(n+' '+i,P.map(q=>b.w(...q))))}
     // the whole practice course, gate to gate
     const T=w.ruins['Ruined Town'],C=w.ruinCourse.map(g=>[g.x,g.y,g.z]),S=n=>w.ruins[n].paths,W=(n,...q)=>w.ruins[n].w(...q);window.COURSE_LINE=[T.w(150,2.5,0),C[0],T.w(112,2,0),T.w(86,1.8,5.2),C[1],T.w(74,1.8,2.5),T.w(66,1.8,.8),T.w(40,2.4,-5.2),T.w(20,2.2,-5.6),T.w(8,1.6,-6.6),C[2],C[3],T.w(7,2,-27),T.w(12,6,-40),C[4],W('Hospital',5,7.9,0),C[5],W('Hospital',29,7.4,0),W('Theater',-20,2.6,-5.6),C[6],W('Theater',-11,2.1,-5.2),W('Theater',-4,2.2,1),C[7],W('Theater',0,2.6,17),T.w(58,3,-9.6),T.w(20,3,-3),T.w(-1,2.4,4),C[8],C[9],T.w(-3,2.5,30),T.w(16,4.5,34),T.w(36,4.6,35.7),C[10],C[11],T.w(66,4.6,35.7)];
     test('Ruinløypa',COURSE_LINE,.25);test('gate 1',[T.w(134,2,0),T.w(100,2,1)]);
     for(let i=0;i<C.length;i++){/* gate centre open */const q=C[i].slice();if(w.collide(q,[0,0,0],.4))out.push('FEIL port '+(i+1)+' sperret')}
     w.ruinHides.forEach(h=>{const q=[h.x,h.y+1,h.z];out.push((w.collide(q,[0,0,0],.25)?'FEIL ':'OK   ')+'plass til mann i '+h.name);let s=0,n=0;for(let a=0;a<6.28;a+=.05){for(const d of [15,40,90]){n++;s+=w.sees(h.x,h.y+1.5,h.z,h.x+Math.cos(a)*d,h.y+4,h.z+Math.sin(a)*d)}}out.push('     ser ut i '+(s/n*100).toFixed(0)+' % av retningene')});
     return out.join('\\n')})()""");print(r)
    print(g.evaluate("""(()=>{const w=G.world;let through=0,n=0,free=0;for(const nm of ['Block 1','Block 2','School','Factory Hall','Hospital']){const b=w.ruins[nm];for(let i=0;i<400;i++){const x=Math.random()*b.o.w-b.o.w/2,y=.5+Math.random()*(b.fh>9?8:b.fh*b.o.floors-1);let p=b.w(x,y,b.o.d/2+3),e=b.w(x,y,b.o.d/2-1.2);const dir=b.w(x,y,b.o.d/2+2).map((v,j)=>v-p[j]);const v=dir.map(c=>c*40);const open=w.sees(...p,...e);n++;if(open){free++;continue}let hit=0;for(let t=0;t<.12;t+=.001){for(let j=0;j<3;j++)p[j]+=v[j]*.001;if(w.collide(p,v,.095)>0){hit=1;break}}if(!hit)through++;}}return n+' skudd i 40 m/s, '+free+' gjennom åpninger, '+through+' gjennom vegg'})()"""))
    b.close()
