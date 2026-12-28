# Foot sliding, solve time and a real mission with the bot. Pictures in /tmp/soldier/
from lib import *
import json
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
new=open('new.py').read();NB='window.nb='+new.split('window.nb=')[1].split('"""')[0]
JS=open('soldier_look.py').read().split('JS="""')[1].split('"""')[0]
with sync_playwright() as p:
    b,g=page(p,1200,700,init=MOCK);g.evaluate(BOT)
    g.evaluate("G.start('storm');0")
    # stance foot: how fast does the lowest ball of the foot move over the ground?
    g.evaluate("window._gs=G.state;0");g.evaluate(JS%'6,622')
    print('fot',g.evaluate("""(()=>{const out=[];for(const v of [1.3,3.2,4,5.5]){clr();const m=mk(0,0,{s:'run',v,A:{h:1,k3:.1}});adv(1.5);let pr=null,s=[],lo=9,hi=-9;
      for(let i=0;i<180;i++){adv(1/120,1/120);const q=[17,22].map(b=>{const d=S.data,k=b*12,r=[(b==17?1:-1)*.092,.02,.12],w=[0,1,2].map(a=>d[k+a*4]*r[0]+d[k+a*4+1]*r[1]+d[k+a*4+2]*r[2]+d[k+a*4+3]);return [w[0],w[1],w[2]+m.z]});
       if(pr)for(const j of [0,1])if(q[j][1]<.03&&pr[j][1]<.03)s.push(Math.abs(q[j][2]-pr[j][2])*120);for(const j of [0,1]){lo=Math.min(lo,q[j][1])}pr=q;}
      s.sort((a,b)=>a-b);out.push([v,'median glid m/s',+s[s.length>>1].toFixed(2),'90%',+s[s.length*.9|0].toFixed(2),'laveste',+lo.toFixed(3)])}return JSON.stringify(out)})()"""))
    print('ms per bilde, 90 mann',g.evaluate("(()=>{clr();for(let i=0;i<90;i++)mk(i%10*2,-(i/10|0)*2,{s:['run','idle','aim','prone'][i%4],v:i%4?0:4,own:i%2});adv(.5);const t=performance.now();adv(5,1/60);return ((performance.now()-t)/300).toFixed(2)})()"))
    g.evaluate("clr();S.all=false;if(G.world.grassMesh)G.world.grassMesh.visible=true;S.men=G.units.men;document.querySelector('#ui').hidden=false;G.state=window._gs;0")
    g.evaluate(NB)
    g.evaluate("G.set.danger=1;G.start('storm');window.sh=0;window.D=[];0");n=0
    for i in range(int(os.environ.get("N","60"))):
        g.evaluate("(()=>{for(let i=0;i<120&&G.state==='fly';i++){nb();step();const p=G.q.p;const d=Math.min(999,...G.all.filter(m=>m.alive&&!m.gone).map(m=>Math.hypot(m.x-p[0],m.z-p[2])));if(!G.q.dead&&d<26&&sh<=0&&G.t>6){sh=5;return}sh=Math.max(0,sh-1/60);if(i%40==0)G.units.soldiers.draw(G.cam)}})()")
        if g.evaluate("sh")==5 and n<4: shot(g,'n');os.replace('/tmp/p_n.png',f'/tmp/soldier/m{n}.png');n+=1;print('treff-bilde',g.evaluate("G.r.info.autoReset=false;G.r.info.reset();G.draw(.01);G.r.info.autoReset=true;JSON.stringify([G.r.info.render.calls,G.r.info.render.triangles,S.mesh.map(m=>m.count)])"))
        s=g.evaluate("stat()")
        if i%8==0 or s['state']!='fly':print(json.dumps(s))
        if s['state']!='fly':break
    # both trenches, seen from close by
    g.evaluate("""G.start('storm');for(let i=0;i<420;i++){P.axes=[0,0,-1,0,0,0,0,0];step()}
     window.trv=(m,a,h,f)=>{const c=G.cam,w=G.world;c.position.set(m.x+a[0],m.y+h,m.z+a[1]);c.lookAt(m.x,m.y+1,m.z);w.update(.02,c.position);const u=G.post.u;u.expo.value=w.exposure;u.mode.value=2;u.osdA.value=0;G.post.size(innerWidth,innerHeight);document.querySelector('#ui').hidden=true;G.post.render(G.scene,c,f,0);};0""")
    g.evaluate("trv(G.units.men.find(m=>m.own&&m.trench&&Math.abs(m.x)<60),[4,5],4.5,.5)");g.screenshot(path='/tmp/soldier/trench_own.png')
    g.evaluate("trv(G.units.men.find(m=>!m.own&&m.trench),[-3,-4],4.5,.5)");g.screenshot(path='/tmp/soldier/trench_en.png')
    g.evaluate("{const l=G.all.filter(m=>m.alive&&!m.gone);trv(l[0],[3.5,6],2.2,.55)}0");g.screenshot(path='/tmp/soldier/storm_run.png')
    b.close()
