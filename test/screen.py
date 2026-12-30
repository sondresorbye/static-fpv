# Everything on the picture at once, in every mission with its own mix: does any text cover other text, or the sight?
# Also turns the drone all the way round in every mission, level, nose down and nose up, so that every marker is seen at every place on
# the picture, with full, normal and weak conditions. With pics: pictures in /tmp/screen.
# python3 screen.py [first second] [runs] [all] [pics]: half the missions each. In one size of window, the tightest, or with all in three
import simlib;simlib.parts(pictures='first second')
from lib import *
import all as W, feel
import os
O='/tmp/screen/';os.makedirs(O,exist_ok=True)
MORE="""
for(const [k] of [[1]]){const o=window.boxes;window.boxes=()=>{const n=TB.length;const bad=o();return bad}};
window.extra=()=>{const b=TB.slice(),bad=[],H=innerHeight,u=H/500,add=(s,r)=>r.width&&b.push({l:'dom',s,x0:r.left,x1:r.right,y0:r.top+2,y1:r.bottom-2});
 for(const e of document.querySelectorAll('#h-top,#map,#log p,#h-hint,#h-place.on,#h-obs'))add(e.id||e.textContent,e.getBoundingClientRect());
 if(G.bomb.on&&G.bomb.down&&!G.q.dead)b.push({l:'inset',s:'granatkamera',x0:44*u,x1:44*u+128*u*4/3,y0:272*u,y1:400*u});
 // the small pictures have their own name inside them
 const c=G.ops.cut,own=(p,q)=>p.l==='ops'&&q.l==='inset'&&p.s===q.own;b.forEach(q=>{if(q.l==='inset')q.own='DROP CAM'});
 if(c.on&&!G.obsOn&&!b.some(q=>q.l==='inset')){const r=c.rect(innerWidth,H);b.push({l:'inset',s:'observer',own:'OBSERVER DRONE',x0:r.x,x1:r.x+r.w,y0:r.y,y1:r.y+r.h})}
 if(!G.lost)b.push({l:'sight',s:'sight',x0:innerWidth/2-22*u,x1:innerWidth/2+22*u,y0:H/2-13*u,y1:H/2+13*u});
 for(const p of b)if(p.x0<0||p.x1>innerWidth||p.y0<0||p.y1>H)bad.push('outside: '+p.s);
 b.forEach((p,i)=>b.slice(i+1).forEach(q=>{if(p.x0<q.x1&&q.x0<p.x1&&p.y0<q.y1&&q.y0<p.y1&&!own(p,q)&&!(p.l==='osd'&&q.l==='osd'))bad.push(p.l+':'+p.s+' x '+q.l+':'+q.s)}));
 const v=b.filter(p=>p.l==='osd');v.forEach((p,i)=>v.slice(i+1).forEach(q=>{if(p.s!==q.s&&p.x0<q.x1&&q.x0<p.x1&&p.y0<q.y1&&q.y0<p.y1)bad.push('osd:'+p.s+' x '+q.s)}));return bad};
window.crowd=()=>{const S=G.ops.support,A=G.threats.air,p=G.q.p;S.stock={watch:2,swarm:1,arty:1};S.row=7;G.ops.log=[];for(const s of ['12 soldiers','2 Armored carrier','Machine gun nest','14 of ours'])G.ops.note(s,0,'');
 G.msgs.length=0;G.ops.radio.clear();G.ops.radio.say(['hit.2','veh.tank.2','down.all'],{wait:0});G.ops.radio.update(.1);G.ops.radio.say(['fr.ar.ask.t.tank','fr.ar.ask.h.v3'],{wait:0,rank:2});G.ops.radio.update(.1);
 if(!A.m)A.m={p:[p[0]+30,p[1]+8,p[2]-60],v:[-8,0,20],a:[0,0,0],t:1,guided:true,blind:0,look:1,puff:0,min:1e9,beep:1,d:68};if(!A.h){A.rise(p[0]-20,p[2]-40);A.h.s='chase';A.h.d=44;A.h.p=[p[0]-14,p[1]+4,p[2]-34]}
 const e=G.units.enemies()[0]||{x:p[0],z:p[2]-60};G.threats.mark('fire',e,9);G.threats.mark('hit',{x:p[0]+40,z:p[2]+5},9);G.thr=1;G.q.amps=120;G.osd.k=0;G.link.c=.4;
 if(G.story){G.camp.hint('Press <kbd>E</kbd> to let one go when the mark is on them.');G.camp.place('Block 9','Day fourteen, 05:12')}};
// the same place, seen in every direction. The picture itself is not drawn, only what lies over it.
window.round=()=>{const q=G.q,out=new Set(),R=G.post.render,Z=G.r.render,p=q.p.slice();let n=0,none=0;if(G.lost)return ['lost, nothing to turn'];G.post.render=()=>{};G.r.render=()=>{};
 for(const pitch of [-.5,0,.6])for(let i=0;i<24;i++){const y=i/24*6.2832,a=Math.cos(y/2),b=Math.sin(y/2),c=Math.cos(pitch/2),d=Math.sin(pitch/2);q.q=[a*c,a*d,b*c,-b*d];G.camera(.001);G.cam.updateMatrixWorld();
  if(i%6===0)crowd();if(i%6===3){G.ops.support.stock={watch:0,swarm:0,arty:0};G.ops.log.length=0;G.msgs.splice(1);G.showMsgs();G.link.c=1}G.osd.k=0;boxes();const m=G.m.targets&&G.set.nav?G.bomb.targets(G.m.targets(G)).filter(t=>t.main&&!t.map).length:0,w=TB.filter(t=>t.l==='nav').length;n+=m;if(m>w){const has=TB.filter(t=>t.l==='nav').map(t=>t.s);none+=m-w;G.bomb.targets(G.m.targets(G)).filter(t=>t.main&&!t.map&&!has.some(s=>s.startsWith(t.label||'')&&t.label)).forEach(t=>{const p=G.nav.proj(t.x,t.y,t.z);out.add('no label: '+JSON.stringify([t.label||'(empty)',Math.round(p.x*innerWidth),Math.round(p.y*innerHeight),+(p.z||0).toFixed?.(2),Math.round(p.d)+' m','yaw '+(i*15),'pitch '+pitch,'has '+has.join('/')]))})}extra().forEach(s=>out.add(s))}
 G.post.render=R;G.r.render=Z;q.p=p;if(none)out.add('markers without a label: '+none+' of '+n);return [...out]};
window.idle=()=>bot([G.q.p[0],G.world.height(G.q.p[0],G.q.p[2])+12,G.q.p[2]-20],{hold:99,agl:12});0"""
STORY=['front','tur','daggry','kroner','blokk','tower','blind','wire','bro','ship','train','lastbus','blood','nightdrive','snow']
SHOW=[('front',''),('storm','bomber'),('storm',''),('supply','bomber'),('course',''),('free',''),('tur',''),('daggry',''),('kroner',''),('blokk',''),('tower',''),('blind',''),('wire',''),('bro',''),('ship',''),('train',''),('lastbus',''),('blood',''),('nightdrive',''),('snow','')]

if __name__=='__main__':
    bad=0;A=sys.argv[1:];LIST=[x for i,x in enumerate(SHOW) if ('first','second')[i%2] in A]
    with sync_playwright() as p:
        for run in range(int(next((a for a in A if a.isdigit()),1))):
            before=bad;b,g=W.ready(p,1280,745,0)
            g.evaluate("window.draw0=G.draw;0");g.evaluate(feel.BOXES);g.evaluate(MORE)
            for w,h in [(1280,745),(1440,780),(1920,1080)] if 'all' in A else [(1280,745)]:
                size(g,w,h)
                def pic(n):
                    if 'pics' in A: g.evaluate('draw0.call(G,.001);0');g.screenshot(path=f'{O}{n}.png')
                def say(m,k,what,r):
                    global bad
                    bad+=len(r);print('FEIL' if r else 'OK  ',run+1,w,m,k,what,r[:9],flush=True)
                for m,k in LIST:
                    fly='idle' if m in STORY else 'brain'
                    r=g.evaluate(f"""(()=>{{G.set.tempo='high';G.start('{m}','{k}');window.S={{}};window.job=null;window.TT=null;window.vi=0;for(let i=0;i<60*22&&!(i>60*14&&!G.lost&&G.agl>4);i++){{{fly}();step()}}
                      G.camT={{t:9,s:'CAM 15\u00b0, MISSION MAX'}};if(G.frame==='bomber')G.ops.tv.note={{V:{{hit:'miss',title:'MISS, 10 M SHORT'}},t:0}};G.osd.k=0;const out=new Set();crowd();boxes();extra().forEach(s=>out.add('fly '+s));return [...out]}})()""")
                    pic(f'{m}{k}_{w}');say(m,k,'',r)
                    say(m,k,'round',g.evaluate("(()=>{for(let i=0;i<60*20&&(G.lost||G.ops.launch.hold);i++){%s();step()}G.ops.tv.note=null;return round()})()"%fly))
                    if (m!='storm' or k) and m not in ('course','free',*STORY):
                        r=g.evaluate("""(()=>{const out=new Set();if(!G.lost){G.ops.launch.t=99;G.ops.launch.hold='';G.loadLive=true;G.lose('crash')}for(let i=0;i<5;i++)step();if(!G.lost)return ['ikke tapt'];crowd();boxes();extra().forEach(s=>out.add('tapt '+s));return [...out]})()""")
                        pic(f'{m}{k}_tapt_{w}');say(m,k,'tapt',r)
            b.close()
            print('run',run+1,'feil:',bad-before,flush=True)
    print('\nfeil:',bad)
