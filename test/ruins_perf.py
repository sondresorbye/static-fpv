# Build time, size of the ruins and cost per view with and without them, and how fast collide() and sees() are.
from lib import *
from ruins_look import JS,V
import json
with sync_playwright() as p:
    b,g=page(p,960,600);g.evaluate(JS)
    print('verden bygget på nytt, ms:',g.evaluate("(()=>{const W=G.world.constructor,t=[];for(let i=0;i<4;i++){const s=new (G.scene.constructor)(),a=performance.now();new W(s,G.ql);t.push(Math.round(performance.now()-a))}return t})()"),'derav ruiner',g.evaluate("G.world.ruinMs"))
    print(g.evaluate("""(()=>{let t=0,d=0,m=0;G.scene.traverse(o=>{if(o.isMesh&&o.material===G.world.ruinMat){const n=o.geometry.index.count/3;m++;o.parent.isLOD?d+=n:t+=n;}});let mx=0;for(const a of G.world.solids.m.values())mx=Math.max(mx,a.length);return 'skall '+t+' tri, detaljer '+d+' tri, '+m+' nett, '+G.world.ruinSolids+' kollisjonsbokser, flest i en rute '+mx})()"""))
    for k in ['town_far','town_street_fpv','in_flatcorr_fpv','in_corr_fpv','fact_in_fpv','viaduct_fpv','top_town']:
        a,t,o=V[k];f=lambda q:json.dumps(q) if 'top' in k else 'L('+json.dumps(q)+')'
        c=f"shoot({f(a)},{f(t)},{json.dumps(o)})"
        w=g.evaluate(c);n=g.evaluate("(()=>{const l=[];G.scene.traverse(o=>{if(o.isMesh&&o.material===G.world.ruinMat){o.visible=false;l.push(o)}});const r="+c+";l.forEach(o=>o.visible=true);return r})()")
        print(k,'med',w,'uten',n)
    print(g.evaluate("""(()=>{const w=G.world,o=[];const B=w.ruins['Blokk 1'],n=20000;let t=performance.now(),h=0;for(let i=0;i<n;i++){const p=B.w(Math.random()*46-23,Math.random()*15,Math.random()*13-6.5),v=[1,0,0];h+=w.collide(p,v,.13)>0}o.push('collide '+((performance.now()-t)/n*1000).toFixed(2)+' us');
     t=performance.now();h=0;for(let i=0;i<n;i++){const p=B.w(Math.random()*46-23,1.5+3*(i%5),Math.random()*13-6.5),q=[-450+Math.random()*200-100,20+Math.random()*12,900+Math.random()*200-100];h+=w.sees(...p,...q)}o.push('sees '+((performance.now()-t)/n*1000).toFixed(2)+' us, fri sikt '+(h/n*100).toFixed(1)+' %');return o.join(' | ')})()"""))
    b.close()
