# When do they do something about the drone? python3 wits_log.py blokk cross [B] [seed=1] : every time a man gets behind something, runs, or loses it, and where
import simlib;simlib.nodraw()
exec(open('b9.py').read())
a=[x for x in sys.argv[1:] if '=' not in x];o=dict(x.split('=') for x in sys.argv[1:] if '=' in x)
mi,beat=a[0],a[1];sk=a[2] if len(a)>2 else 'B'
with sync_playwright() as p:
    b,g=boot(p,480,270)
    g.evaluate(f"simSeed({o.get('seed',1)});{skill(mi,sk)};0")
    print(g.evaluate("""([id,beat])=>{G.camp.from={id,beat,m:{lost:{},hurt:{},own:0,tank:0,deg:5.6}};G.start(id);const U=G.units,W=U.wits,L=[],was=new Map();
     for(let i=0;i<60*150&&G.state==='fly';i++){go1();const S=G.story;if(!S||S.failing||S.again||S.beat.id!==beat)break;const c={};
      U.men.forEach((m,j)=>{const w=m.wit;if(!w||!m.alive)return;const s=(w.c?w.c.s:'')+(m.pose==='reload'?' reload':'')+(m.pose==='cower'&&!w.c?' low':'')+(w.know>W.t?'':' unaware')+(m.gun&&m.gun.s?' fires':''),k=was.get(j);if(k!==s){was.set(j,s);if(k!==undefined)c[s]=(c[s]||[]).concat(j)}});
      for(const s in c)L.push((i/60).toFixed(2)+' '+s+': '+c[s].map(j=>{const m=U.men[j];return j+'@'+m.x.toFixed(0)+','+m.z.toFixed(0)}).join(' ')+'  drone '+G.q.p.map(v=>v.toFixed(0)))}
     return L.join('\\n')}""",[mi,beat]))
