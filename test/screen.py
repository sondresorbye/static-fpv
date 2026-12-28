# Everything on the picture at once, in every mission with its own mix, at two sizes: does any text cover other text?
# Pictures in /tmp/screen. python3 screen.py
from lib import *
import all as W, feel
import os
O='/tmp/screen/';os.makedirs(O,exist_ok=True)
MORE="""
for(const [k] of [[1]]){const o=window.boxes;window.boxes=()=>{const n=TB.length;const bad=o();return bad}};
window.extra=()=>{const b=TB.slice(),bad=[],H=innerHeight,u=H/500,add=(s,r)=>r.width&&b.push({l:'dom',s,x0:r.left,x1:r.right,y0:r.top+2,y1:r.bottom-2});
 for(const e of document.querySelectorAll('#h-pick,#h-top,#map,#log p'))add(e.id||e.textContent,e.getBoundingClientRect());
 if(G.bomb.on&&G.bomb.down&&!G.q.dead)b.push({l:'inset',s:'granatkamera',x0:44*u,x1:44*u+128*u*4/3,y0:272*u,y1:400*u});
 b.forEach((p,i)=>b.slice(i+1).forEach(q=>{if(p.x0<q.x1&&q.x0<p.x1&&p.y0<q.y1&&q.y0<p.y1&&!(p.l==='osd'&&q.l==='osd'))bad.push(p.l+':'+p.s+' x '+q.l+':'+q.s)}));
 const v=b.filter(p=>p.l==='osd');v.forEach((p,i)=>v.slice(i+1).forEach(q=>{if(p.s!==q.s&&p.x0<q.x1&&q.x0<p.x1&&p.y0<q.y1&&q.y0<p.y1)bad.push('osd:'+p.s+' x '+q.s)}));return bad};
window.crowd=()=>{const S=G.ops.support,A=G.threats.air,p=G.q.p;S.stock={watch:2,swarm:1,arty:1};S.row=7;G.ops.log=[];for(const s of ['12 soldater','2 Terrengbil','Ammunisjonslager','14 egne'])G.ops.note(s,0,'');
 G.msgs.length=0;G.ops.radio.clear();G.ops.radio.say('Observatør','Treff bekreftet. Stridsvognen brenner. Tolv nede.',{wait:0});G.ops.radio.update(.1);G.ops.radio.say('Kommando','Stridsvogn med infanteri mot skyttergraven på midten. Bruk 7-tommeren.',{wait:0,rank:2});G.ops.radio.update(.1);
 if(!A.m)A.m={p:[p[0]+30,p[1]+8,p[2]-60],v:[-8,0,20],a:[0,0,0],t:1,guided:true,blind:0,look:1,puff:0,min:1e9,beep:1,d:68};if(!A.h){A.rise(p[0]-20,p[2]-40);A.h.s='chase';A.h.d=44;A.h.p=[p[0]-14,p[1]+4,p[2]-34]}
 const e=G.units.enemies()[0];G.threats.mark('fire',e,9);G.threats.mark('hit',{x:p[0]+40,z:p[2]+5},9);G.thr=1;G.q.amps=120;G.osd.k=0;G.link.c=.4};0"""
if __name__=='__main__':
    bad=0
    with sync_playwright() as p:
        for w,h in [(1440,780),(1280,720)]:
            b,g=W.ready(p,w,h,0)
            g.evaluate("window.draw0=G.draw;0");g.evaluate(feel.BOXES);g.evaluate(MORE)
            for m,k in [('front',''),('storm','bomber'),('storm',''),('forest','bomber'),('supply','bomber'),('convoy',''),('jammer','')]:
                r=g.evaluate(f"""(()=>{{G.set.tempo='high';G.start('{m}','{k}');window.S={{}};window.job=null;window.vi=0;for(let i=0;i<60*22&&!(i>60*14&&!G.lost&&G.agl>4);i++){{brain();step()}}
                  const out=new Set();crowd();boxes();extra().forEach(s=>out.add('fly '+s));return [...out]}})()""")
                g.screenshot(path=f'{O}{m}{k}_{w}.png');bad+=len(r);print('FEIL' if r else 'OK  ',w,m,k,r[:9],flush=True)
                if m!='storm' or k:
                    r=g.evaluate("""(()=>{const out=new Set();if(!G.lost){G.ops.launch.t=99;G.ops.launch.hold='';G.loadLive=true;G.lose('crash')}for(let i=0;i<5;i++)step();if(!G.lost)return ['ikke tapt'];G.ops.full=false;crowd();boxes();extra().forEach(s=>out.add('tapt '+s));return [...out]})()""")
                    g.screenshot(path=f'{O}{m}{k}_tapt_{w}.png');bad+=len(r);print('FEIL' if r else 'OK  ',w,m,k,'tapt',r[:9],flush=True)
            b.close()
    print('\nfeil:',bad)
