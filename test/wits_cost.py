# What the thinking costs in Chrome: python3 wits_cost.py [mission:beat ...]. ms per step (60 a second), the limit is 0.3.
from lib import *
import os,sys
os.environ['SIM']='0'
import camp
A=sys.argv[1:] or ['blokk:cross','blood:','front:','daggry:lettingen','tur:pair']
with sync_playwright() as p:
    for a in A:
        m,b=a.split(':');br,g=camp.boot(p,320,200)
        r=g.evaluate("""([m,b])=>{G.camp.mem.d.at=null;G.camp.from=b?{id:m,beat:b,m:{line:1,lost:{},krater:1,krok:0,harm:1,barn:1,fled:0}}:null;G.start(m);
          const W=G.units.wits,T=[];let s=0;for(const k of ['update','show','ready','knows','act','drive']){const f=W[k];if(!f)continue;let d=0;W[k]=function(...x){if(d)return f.apply(this,x);d=1;const t=performance.now();try{return f.apply(this,x)}finally{s+=performance.now()-t;d=0}}}
          for(let i=0;i<60*40;i++){s=0;try{bot([G.q.p[0],0,G.q.p[2]-20],{hold:200,agl:9})}catch(e){}G.input.poll();G.fly(1/60);G.world.time+=1/60;if(i>300)T.push(s)}
          const n=T.length,u=T.slice().sort((a,b)=>a-b);return {men:G.units.men.length,on:!!W.on,mean:+(T.reduce((a,b)=>a+b)/n).toFixed(4),p99:+u[Math.floor(n*.99)].toFixed(3),max:+u[n-1].toFixed(2)}}""",[m,b])
        print(a,r,flush=True);br.close()
