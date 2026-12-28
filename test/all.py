# The whole game: every mission is started from its briefing, played by a scripted pilot, ended, reported, counted once in the
# service record and left for the menu. Fails on page errors.
# python3 all.py [missions, comma] [drones: kamikaze,bomber] [tempo: high,real]   RUNS=1 DANGER=1 WEAVE=1 SUPPORT=1
from lib import *
import json,os,sys
ns={};exec(open('play.py').read().split('with sync_playwright')[0],ns)
cut=lambda f,a,b='"""':open(f).read().split(a,1)[1].split(b,1)[0]
# weaves on the way in, and flies a little nearer the ground in the forest
BOT=ns['BOT'].replace('[0,15,30,50,75]','(o.near?[0,6,12,18]:[0,15,30,50,75])').replace("P.axes=[rol,","P.axes=[cl(rol+(window.WV&&d>(o.free||45)?.75*(Math.floor(G.t/.6)%2?1:-1):0),-1,1),")
NB='window.nb='+cut('new.py','window.nb=').replace('v:17,','v:17,near:1,')
MORE=cut('dodge_missions.py','MORE="""').replace('hold:75,','hold:75,free:115,')
BOMB=cut('bomber.py','PILOT="""')+';0'
FRONT=cut('front.py','PILOT="""')
FOLLOW=cut('ruins_play.py','FOLLOW="""').replace('const cl=(v,a,b)=>v<a?a:v>b?b:v;','')
RUIN='window.route='+cut('ruins_play.py','window.route=','\n')
LINE=open('ruins_routes.py').read().split("const T=w.ruins['Ruinbyen']")[1].split('];')[0]
ALL="""
P_=(r,p,t,y)=>{window.P.axes=[r,p,t,y,0,0,0,0]};
// what a decent player does: weaves, breaks away from a missile, dives away from the hunter, uses the support he has earned
window.wits=()=>{const q=G.q,A=G.threats.air;if(q.dead||!window.WV)return;
 if(A.m&&A.m.guided&&A.m.d<46)P.axes[0]=1;else if(A.h&&A.h.s==='ram'&&A.h.d<16)P.axes[0]=Math.floor(G.t/1.1)%2?1:-1;
 else if(S_.far)P.axes[0]=cl(P.axes[0]+(G.mid==='forest'?.4:.7)*(Math.floor(G.t/.7)%2?1:-1),-1,1)};
window.S_={};G.store={x:95-.6*Math.cos(.25)+.3*Math.sin(.25),z:-112+.6*Math.sin(.25)+.3*Math.cos(.25)};
window.help=()=>{if(!window.SUP||!G.ops.fast||G.q.dead||G.ops.launch.hold)return;const s=G.ops.support,K=G.input.keys;if(K.Digit3){if(s.aim&&s.aim.ok)K.Digit3=0;return}
 if((G.t*60|0)%90)return;for(const [k,c] of [['watch','Digit1'],['swarm','Digit2'],['arty','Digit3']])if(s.stock[k]&&!s.busy&&!(k==='watch'&&G.uav.live>0)){G.input.edge[c]=1;if(k==='arty')K.Digit3=1;return}};
window.brain=()=>{const m=G.mid;S_.far=false;
 if(G.frame==='bomber'){window.S=window.S||{};pilot0(aims[m]||aims.near,m==='forest'?{v:13,agl:15}:m==='storm'?{v:11,agl:13}:{});S_.far=S.far;return}
 if(m==='front')return pilot();
 if(m==='ruins'){if(G.lost){TT=null;return}if(!TT||TT.sent!==G.sent){TT=route();if(TT)TT.sent=G.sent}if(TT)follow(TT);return}
 if(m==='course'){if(!TT){const s=G.q.p;TT=track([[...s],[s[0],s[1]+2,s[2],3],...COURSE_LINE.map(q=>[...q,7])])}return follow(TT)}
 if(m==='free')return bot([150,G.world.height(150,500)+14,500],{hold:40,agl:14});
 PILOT[m]()};
// marks on the way in, with the nose down, flies on past and comes round again
PILOT.recon=()=>{const p=G.q.p,L=G.marks.filter(m=>!m.marked).sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2])),m=L[0];if(G.lost)S.by=0;
 if(!m)return bot([G.base.x,G.world.height(G.base.x,G.base.z)+9,G.base.z],{hold:30,dive:40,v:26,agl:18});
 const d=Math.hypot(m.x-p[0],m.z-p[2]),v=Math.hypot(G.q.v[0],G.q.v[2])||1;if(d<38&&!S.by){S.by=1;S.dir=[G.q.v[0]/v,G.q.v[2]/v]}if(S.by&&d>150)S.by=0;
 if(S.by)return bot([p[0]+S.dir[0]*90,0,p[2]+S.dir[1]*90],{v:28,agl:18,dive:.1,free:1});
 bot([m.x,m.y,m.z],{v:27,agl:15,dive:.1,free:160})};
aims.near=()=>{const p=G.q.p,m=G.units.enemies().filter(m=>m.floor===undefined).sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2]))[0];return m&&{id:1,x:m.x,z:m.z,r:2.6,wait:.6}};
window.whole=(m,kind,tempo,max)=>{const err=[],c0=G.career.r.missions,x0=G.career.r.xp;G.set.tempo=tempo;window.TT=null;window.job=null;window.S={};window.HD=null;window.vi=0;
 G.input.keys={};localStorage.setItem('frontlinje.alt',JSON.stringify(kind));ui.brief(m);if(ui.cur!=='brief')err.push('ingen oppdragsside');if(document.querySelector('#brief').scrollHeight>document.querySelector('#brief').clientHeight+1)err.push('oppdragssiden er for høy '+document.querySelector('#brief').scrollHeight);
 document.querySelector('#b-start').click();if(G.state!=='fly')err.push('startet ikke');
 if(kind==='bomber'&&m!=='front'&&G.frame!=='bomber')err.push('feil drone '+G.frame);
 const W={},stop=m==='free'||m==='course'?60*75:60*max;let i=0,bad=0,spam=0,last=null,left=0;const said=[];
 for(;i<stop&&G.state==='fly';i++){brain();wits();help();step();
  if(!G.q.dead&&!isFinite(G.q.p[0])){err.push('NaN');break}
  const L=G.lost;if(L&&!L.seen){L.seen=1;const w=L.why+(L.boom?'*':'');W[w]=(W[w]||0)+1;last=G.sent}
  if(!L&&last===G.sent-1&&G.sent>1){last=null;const A=G.threats.air;if(A.m||A.h)left++}
  for(const s of G.msgs)if(!s.cnt){s.cnt=1;said.push(G.t)}}
 for(let k=0;k+7<said.length;k++)if(said[k+7]-said[k]<4)spam++;
 if(left)err.push('missil eller jeger fulgte med '+left+' ganger');
 return {err,win:!!(G.result&&G.result.win),why:G.result?G.result.why:'',t:Math.round(G.t),sent:G.sent,men:G.men,hits:G.hits,tap:W,end:G.state,spam,said:said.length,st:G.threats.stat,dodge:G.ops.st.dodge[0],c0,x0,m:G.front?G.front.F.gained():null,q:G.front?[G.front.tally.ok,G.front.tally.no]:null}};
window.after=(r)=>{const err=[];if(r.end==='end'){if(ui.cur!=='debrief')err.push('ingen rapport: '+ui.cur);const D=document.querySelector('#debrief');if(!/Poeng/.test(D.textContent))err.push('rapport uten poeng');if(D.scrollHeight>D.clientHeight+1)err.push('rapporten er for høy '+D.scrollHeight);if(document.querySelector('#d-car').hidden)err.push('tjenesten mangler i rapporten');document.querySelector('#d-menu').click()}else G.toMenu();
 if(G.state!=='menu'||ui.cur!=='menu')err.push('ikke i menyen');if(G.career.r.missions!==r.c0+1)err.push('telt '+(G.career.r.missions-r.c0)+' ganger');if(!(G.career.r.xp>r.x0))err.push('ingen erfaring');
 if(G.units.men.length||G.threats.live.length||G.threats.air.m||G.threats.air.h)err.push('noe er igjen etter oppdraget');return err};0
"""
BOTH=['storm','forest','convoy'];BOMBER=['supply']
def ready(p,w=1440,h=780,danger=1):
    b,g=page(p,w,h,init=ns['MOCK']);g.evaluate("window.ER=[];addEventListener('error',e=>ER.push(e.message));0")
    for s in ('window.cl=(v,a,b)=>v<a?a:v>b?b:v;0',BOT,NB,MORE,BOMB,'window.pilot0=pilot;0',FRONT,FOLLOW,RUIN+';0',"(()=>{const w=G.world;const T=w.ruins['Ruinbyen']"+LINE+"]})();0",ALL):g.evaluate(s)
    g.evaluate(f"G.set.danger={danger};G.set.voice='off';window.WV={os.environ.get('WEAVE','1')};window.SUP={os.environ.get('SUPPORT','1')};0");return b,g
if __name__=='__main__':
    A=sys.argv[1:]+['']*3;RUNS=int(os.environ.get('RUNS','1'));bad=0
    M=[m for m in A[0].split(',') if m] or ['front','storm','forest','ruins','course','supply','convoy','jammer','recon','free']
    KIND=[k for k in A[1].split(',') if k] or ['kamikaze','bomber'];TEMPO=[t for t in A[2].split(',') if t] or ['high','real']
    with sync_playwright() as p:
        b,g=ready(p,danger=float(os.environ.get('DANGER','1')))
        for m in M:
            for k in KIND:
                if k=='bomber' and m not in BOTH+BOMBER or k=='kamikaze' and m in BOMBER:continue
                for t in TEMPO:
                    R=[]
                    for i in range(RUNS):
                        g.evaluate("G.career.wipe();0");r=g.evaluate(f"whole('{m}',{json.dumps('bomber' if k=='bomber' else '')},'{t}',{780 if m=='front' else 600})");g.wait_for_timeout(30)
                        r['err']+=g.evaluate("r=>after(r)",r);er=g.evaluate("ER.splice(0)");r['err']+=er;R.append(r)
                    e=[x for r in R for x in r['err']];bad+=len(e);n=len(R);av=lambda f:sum(f(r) for r in R)/n
                    L={}
                    for r in R:
                        for w,c in r['tap'].items():L[w]=L.get(w,0)+c
                    S={x:sum(r['st'].get(x,0) for r in R) for x in ('hits','mhit','ram')}
                    print(f"{'FEIL' if e else 'OK  '} {m:7s} {k:8s} {'høyt' if t=='high' else 'realistisk':10s} vunnet {sum(r['win'] for r in R)}/{n}  tid {av(lambda r:r['t']):.0f}  droner {av(lambda r:r['sent']):.1f}  menn {av(lambda r:r['men']):.1f}  tap {json.dumps(L)} {json.dumps(S)}"+(f"  meter {[r['m'] for r in R]} hjelp {[r['q'] for r in R]}" if m=='front' else '')+(f"  mas {sum(r['spam'] for r in R)}" if any(r['spam'] for r in R) else '')+f"  {'; '.join(sorted(set(r['why'] for r in R if r['why'])))} {sorted(set(e)) if e else ''}",flush=True)
        b.close()
    print('\nfeil:',bad)
