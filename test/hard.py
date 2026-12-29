# How hard are the parts of Last Light and Daybreak? Scripted pilots with the same hands and different knowledge.
# A does not know what is coming: reacts late, takes what is nearest. B knows the order and the ways. S flies straight at the nearest enemy. N does nothing.
# python3 hard.py [tur|daggry] [A|B|S|N] [n=20] [lv=0.5,1,2] [part=veien] [full] [trace]
#   without full: every part from its checkpoint, n times: how often it is done on the first try, how it is lost, and tries until done.
#   tries: how many attempts a part takes for A, who has read the hint after the second failure and flies like B from then on.
#   full: the whole mission without failing once. The guns that enforce a gap are imitated here while src/gaps.js is missing.
import sys,os,json,time,simlib
if __name__=='__main__': simlib.nodraw()
os.chdir(os.path.dirname(os.path.abspath(__file__)))
exec(open('camp.py').read().split("if __name__=='__main__'")[0]);AUTO=0
HARD=r"""
window.rs=1;window.rn=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};window.gs=()=>Math.sqrt(-2*Math.log(rn()+1e-9))*Math.cos(6.283*rn());
window.W={A:{react:2,know:0},B:{react:.35,know:1},S:{react:.8,know:0,straight:1},N:{none:1}};
window.HAND={sd:2.6,v:20};
window.pi=null;
// the bot slows down in front of its target. One that runs away needs its own speed on top
window.cl=(v,a,b)=>v<a?a:v>b?b:v;
window.bot=eval('('+bot.toString().replace('term&&!o.hold?17:Math.min(o.v||24,6+d*.4)','term&&!o.hold?17+(o.tv||0)*.6:Math.min(o.v||24,6+d*.4+(o.tv||0))')+')');
window.fire=(u,o={})=>{ // at something, with this drone's error, ahead of it when it moves
  const q=G.q.p,d=D2(u,q),v=(u.driver?u.driver.sp:u.v||0)||0,t=d/21,s=u.yaw||0,e=pi.err,k=pi.straight?0:1;
  const a=[u.x+Math.sin(s)*v*t*k+e[0],u.y+(u.d?u.d.size[1]*.5:.8)+e[1]*.3-.35*Math.max(0,q[1]-u.y-2),u.z+Math.cos(s)*v*t*k+e[2]];
  if(window.hand&&!(o.run&&d<45)&&(d>24||v>3))return weave(a);
  if(o.run)return bot(a,{v:pi.straight?22:33,agl:3.5,dive:o.run,tv:pi.straight?0:v});
  return bot(a,{v:HAND.v+(o.fast||0),agl:o.agl||6,dive:o.dive||32})};
// with test/pilots.js there: low, from side to side, breaks away when a round cracks past. B also picks the way in with the fewest eyes on it
window.weave=(a)=>{if(pi.hs!==G.sent){pi.hs=G.sent;window.vi=0;pi.h={style:{...STYLES[pi.straight?'level 5 m':pi.know&&G.mid==='tur'&&pi.beat!=="jordet"?'low cover weave':'low weave']},t:0}}
  pi.h.t+=1/60;if(pi.last>(pi.h.t0||0))pi.h.last=pi.h.t,pi.h.t0=pi.last;
  if(pi.hg&&Math.hypot(pi.hg[0]-a[0],pi.hg[2]-a[2])>25)pi.h.way=null;pi.hg=a;return hand(pi.h,a)};
window.route=(w,o={})=>{ // waypoints for this drone. true when flown
  const q=G.q.p;if(pi.rt!==o.id+G.sent){pi.rt=o.id+G.sent;pi.wi=0}
  while(pi.wi<w.length&&Math.hypot(w[pi.wi][0]-q[0],w[pi.wi][1]-q[2])<(w[pi.wi][3]||7))pi.wi++;
  if(pi.wi>=w.length)return true;const p=w[pi.wi];if(window.hand&&!o.tight){weave([p[0],G.world.height(p[0],p[1])+3,p[1]]);return false}bot([p[0],G.world.height(p[0],p[1])+(p[2]||4),p[1]],{v:p[4]||HAND.v,agl:p[2]||4,dive:p[2]<3?99:0});return false};
window.drift=()=>{const q=G.q.p,y=G.base.yaw,f=G.q.rotate(0,0,-1,[]);return bot([q[0]+f[0]*40,0,q[2]+f[2]*40],{agl:6,dive:0,v:15})};
window.BARN=[[112,1061.5,2.4,6,15],[128,1054.6,2,4,13],[142,1048.7,1.9,4,13],[166,1038.4,1.9,4,13],[184,1030.6,2.4,6,15]];
window.PIL={
 tur(S,b,s){const K=S.k;
  if(b==="jordet"){if(s<2.2)return drift();if(S.uaz.alive&&s>3)return fire(S.uaz,{run:16});const p=S.pick;return bot([p.x-20,p.y+3,p.z],{agl:4,dive:0,v:Math.max(8,p.v+(D2(p,G.q.p)-22)*.3)})}
  if(b==='veien'){if(!pi.straight&&S.thru!==G.sent&&!route(BARN,{id:'barn',tight:1}))return;
   const l=S.l.filter(l=>l.v.alive);if(!l.length)return drift();
   const t=pi.know?l[0].v:near(l.map(l=>l.v));
   // the way out of the yard goes north, between the barn and the house
   if(!pi.straight&&!route([[196,1016,5,8]],{id:'out',tight:1}))return;
   return fire(t)}
  if(b==='hill'){const v=S.l[1].v;if(!v.alive)return drift();return fire(v,{run:18})}
  if(b==='kvern'){const T=K.v.tank;if(T.alive&&T.driver&&pi.know===0)return fire(T);
   const open=K.net.some(n=>n.open);const e=pi.err;
   if(pi.know){if(!route([[90,880,5,14],[215,800,5,14],[200,705,6,14],[140,688,7,12]],{id:'e',tight:1}))return;return bot([102.4+e[0],G.world.height(104,742)+1.8+e[1]*.3,740+e[2]],{v:HAND.v,agl:6,dive:32})}
   if(!open){const n=K.net[0];return bot([n.x+e[0]*.5,G.world.height(n.x,n.z)+2.4,n.z+e[2]],{v:HAND.v,agl:6,dive:30})}return bot([95.6+e[0],G.world.height(95,742)+1.8+e[1]*.3,742.5+e[2]],{v:HAND.v,agl:6,dive:34})}
  return drift()}
};
PIL.daggry=(S,b,s)=>{const E=S.foes.filter(a=>a.alive&&!a.m.gone&&!a.m.yields).map(a=>a.m),V=G.units.vehicles.filter(v=>v.alive&&!v.old&&!v.own&&v.type!=='nest'),q=G.q.p,
  idle=()=>bot([24+10*Math.sin(S.t*.2),0,q[2]-60],{hold:Math.abs(q[2]-458)<4?99:q[2]<458?99:0,agl:7,dive:0,v:8});
 if(b==='lytteposten'){if(pi.know&&s<2)return drift();
  const L=S.sq.q.lo.a.m,l=E.filter(m=>D2(m,L)>5);if(!l.length)return idle();return fire(near(l),{agl:5})}
 if(b==='royken'){const c=V.filter(v=>v.driver&&!v.driver.done);if(pi.know&&c.length)return fire(near(c),{agl:5});const l=V.concat(E);if(!l.length)return idle();return fire(pi.know&&E.length?E.slice().sort((x,y)=>y.z-x.z)[0]:near(l),{agl:5})}
 if(b==='krateret'){const n=S.nest;if(n&&n.alive&&(pi.know||s>6)){if((pi.know||S.sand&&!pi.straight)&&!route([[-120,436,5,14],[-142,372,5,14],[-128,322,5,12]],{id:'n'}))return;return fire(n,{agl:5})}return E.length?fire(near(E),{agl:5}):idle()}
 if(b==='lettingen'){const l=V.filter(v=>/tank|ifv/.test(v.type)),U=G.ops.support;if(S.cease)return idle();
  if(U.stock.arty&&!pi.straight){window.k3=(window.k3||0)+1;const ok=pi.know?s>0:1;G.input.keys.Digit3=ok&&k3%90>10&&k3%90<60;if(ok&&k3%90===11)G.input.edge.Digit3=1}else G.input.keys.Digit3=false;
  const o=l.slice().sort((x,y)=>(S.sq.line(x.x)-x.z)-(S.sq.line(y.x)-y.z));return l.length?fire(near(l),{agl:7,dive:36}):idle()}
 if(b==='siste'){const v=S.last;if(!v||!v.alive)return idle();
  if(pi.know||S.caged&&!pi.straight){const e=pi.sd2===G.sent?pi.sx:(pi.sd2=G.sent,pi.sx=q[0]>v.x?1:-1);if(!route([[v.x+e*50,v.z+26,4,12,24],[v.x+e*44,v.z-20,4,12,24],[v.x+e*14,v.z-34,4,9,16],[v.x+e*2,v.z-27,5,8,9]],{id:'l',tight:1}))return;const y=v.yaw;return fire({x:v.x-Math.sin(y)*2.8,z:v.z-Math.cos(y)*2.8,y:v.y,d:v.d,v:v.v,yaw:y,driver:v.driver},{agl:4,dive:18})}return fire(v,{agl:pi.know?4:5,dive:pi.know?18:32})}
 return idle()};
window.mayD=()=>{ // outside the barn, on the far side of the door line: the guns have it
  const S=G.story;if(!S||S.gate||S.beat.id!=='veien'||G.q.dead||S.thru===G.sent||S.failed)return;const B=G.world.ruins['Farm'],q=G.q.p,x=q[0]-B.x,z=q[2]-B.z,u=x*Math.cos(B.yaw)-z*Math.sin(B.yaw),v=x*Math.sin(B.yaw)+z*Math.cos(B.yaw);
  if(u>-B.half-1&&u<B.half+60&&(u>B.half||Math.abs(v)>7)){S.note('gapdeath');G.lose('shot')}};
window.tick1=()=>{const S=G.story;
  if(pi.beat!==S.beat.id){pi.beat=S.beat.id;pi.t0=S.t}
  if(pi.sent!==G.sent){pi.sent=G.sent;pi.err=[gs()*HAND.sd,gs()*HAND.sd,gs()*HAND.sd];pi.t1=S.t}
  if(pi.none||G.q.dead||G.ops.launch.hold||S.failed){P.axes=[0,0,-.2,0,0,0,0,0];if(pi.none&&!G.q.dead&&!S.failed)bot([G.q.p[0],0,G.q.p[2]-30],{hold:200,agl:14,dive:0})}
  else if(S.t-pi.t0<pi.react||S.t-pi.t1<(pi.know?.1:.5))drift();else PIL[S.id](S,S.beat.id,S.t-pi.t0);
  step();mayD()};
window.play=(m,who,lv,seed,beat,o={})=>{ // {ok, why, t, sent}
  rs=seed*7919+13;Math.random=rn;pi={...W[who],who,err:[0,0,0],east:0,...o};G.set.danger=lv;
  G.camp.mem.d.at=null;G.camp.from=beat?{id:m,beat,m:{line:1,lost:{},krater:1,krok:0,harm:1,barn:1,fled:0}}:null;G.start(m);lastS=G.story;const S=G.story,B=S.def.beats.map(b=>b.id),i0=beat?B.indexOf(beat):0,nx=S.def.beats.slice(i0+1).find(b=>b.cp);
  let n=0;const lim=(o.sec||(beat?200:900))*60,sent0=G.sent;
  while(n<lim){tick1();n++;if(S.failed)return {ok:0,why:Object.keys(S.fails)[0],beat:S.beat.id,t:+(n/60).toFixed(1),sent:G.sent-sent0};
   if(G.state!=='fly'||S.over||(beat?B.indexOf(S.beat.id)>i0:/^(brannen|tallet|opprop)$/.test(S.beat.id)))return {ok:1,beat:S.beat.id,t:+(n/60).toFixed(1),sent:G.sent-sent0,m:JSON.stringify(S.m)}}
  return {ok:0,why:'time',beat:S.beat.id,t:lim/60,sent:G.sent-sent0}};0
"""
PARTS={'tur':['jordet','veien','hill','kvern'],'daggry':['lytteposten','royken','krateret','stille','lettingen','siste']}
if __name__=='__main__':
    a=sys.argv[1:];opt=dict(x.split('=') for x in a if '=' in x);n=int(opt.get('n',12));lvs=[float(x) for x in opt.get('lv','1').split(',')]
    def open_(p):
        b,g=boot(p,320,200)
        g.evaluate("(()=>{const T=G.threats,n=T.near;T.near=function(b,x,y,z,d){if(b.s&&b.s.aim&&d<4&&window.pi)pi.last=(pi.last||0)+1;return n.call(T,b,x,y,z,d)}})()")
        if 'sd' in opt: g.evaluate("HAND.sd=%s"%opt['sd'])
        if 'tries' in a:
            for m in [x for x in a if x in PARTS] or ['tur']:
                for bt in PARTS[m]:
                    T=[]
                    for i in range(n):
                        k=1
                        while k<9 and not g.evaluate("([m,w,l,s,b])=>play(m,w,l,s,b)",[m,'A' if k<3 else 'B',lvs[0],i*10+k,bt])['ok']: k+=1
                        T.append(k)
                    print(f"{m} tries for A, lv{lvs[0]:g} {bt:12s} mean {sum(T)/n:.1f}  median {sorted(T)[n//2]}  most {max(T)}",flush=True)
            b.close();sys.exit()
        return b,g
    def work(g,j):
        (m,w,lv,bt),i=j;r=g.evaluate("([m,w,l,s,b,o])=>play(m,w,l,s,b,o)",[m,w,lv,i+1,bt,{'east':int('east' in a)}])
        if 'trace' in a and i==n-1: r['log']=g.evaluate("lastS.log.map(l=>l.join(' ')).slice(-60).join(' | ')")
        return r
    rows=[(m,w,lv,bt) for m in [x for x in a if x in PARTS] or ['tur'] for w in [x for x in a if x in 'ABSN'] or ['A','B','S'] for lv in lvs for bt in ([None] if 'full' in a else [opt['part']] if 'part' in opt else PARTS[m])]
    with sync_playwright() as p:
        T0=time.time()
        for (m,w,lv,bt),R in simlib.rounds(open_,work,rows,n,p):
            ok=[r for r in R if r['ok']];why={}
            for r in R:
                if not r['ok']: k=(r['beat']+':' if not bt else '')+str(r['why']);why[k]=why.get(k,0)+1
            md=lambda l:sorted(l)[len(l)//2] if l else '-'
            print(f"{m} {w} lv{lv:g} {bt or 'WHOLE':12s} {len(ok)}/{n}  t ok {md([r['t'] for r in ok])}  t fail {md([r['t'] for r in R if not r['ok']])}  drones {md([r['sent'] for r in R])}  lost {why}  ({time.time()-T0:.0f}s)",flush=True)
            if 'trace' in a: print('   ',R[-1]['log'])
