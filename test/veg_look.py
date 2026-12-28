# Pictures of the vegetation through the real FPV camera, to /tmp/veg/. python3 veg_look.py [names...] [autumn] [clean]
from lib import *
import sys, json, time, subprocess
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
A=sys.argv[1:];SET=[a for a in A if a not in('autumn','clean','low','high')]
OUT='/tmp/veg/'+('h_' if 'autumn' in A else '')+('c_' if 'clean' in A else '')
import os;os.makedirs('/tmp/veg',exist_ok=True)
JS="""
G.set.danger=0;G.set.video=%d;G.set.nav=0;G.start('free');G.units.clear();
window.W=G.world;window.Vg=W.veg;
// drone at x,z, y above the ground, looking yaw (0 = north) and pitch in radians
window.view=(x,y,z,yaw,pitch,abs)=>{G.q.reset(x,(abs?0:W.height(x,z))+y,z,yaw);const t=G.set.tiltfive*Math.PI/180,p=pitch-t,a=Math.cos(p/2),b=Math.sin(p/2),c=Math.cos(yaw/2),d=Math.sin(yaw/2);G.q.q=[c*a,c*b,d*a,-d*b];G.q.armed=true;G.flown=5;G.fly(.0001);G.fx.update(.02,G.cam.position);W.time=3;W.update(.02,G.cam.position);G.draw(.06);const I=G.r.info;I.autoReset=false;I.reset();G.draw(.06);window.cnt=I.render.calls+' kall '+I.render.triangles+' trekanter';I.autoReset=true;ui.tick(.3)};
// moves plant number i to a place of our choice
window.plant=(i,v,x,z,s)=>{const t=Vg.items[i],m=Vg.models[v];t.x=x;t.z=z;t.y=W.height(x,z)-.1;t.v=v;t.s=s||m.H;t.sx=t.sy=t.s/m.H;t.lx=t.lz=0;t.tint=[1,1,1];t.low=Vg.isLow(v);t.r=t.s;t.yaw=v*1.3;const c=Math.cos(t.yaw),q=Math.sin(t.yaw);Vg.mats.set([c*t.sx,0,-q*t.sx,0,0,t.sy,0,0,q*t.sx,0,c*t.sx,0,t.x,t.y,t.z,1],i*16);Vg.cols.set(t.tint,i*3);const k=Math.floor(x/40)*4096+Math.floor(z/40);(Vg.grid.get(k)||Vg.grid.set(k,[]).get(k)).push(i);const g=Vg.farMesh.geometry.attributes;g.iP.array.set([t.x,t.y,t.z,t.yaw],i*4);g.iS.array.set([m.rad*t.sx,m.top*t.sy,m.frame,t.low?1:0],i*4);g.iC.array.set([1,1,1,.5],i*4);g.iL.array.set([0,0,0,0],i*4);for(const e of ['iP','iS','iC','iL'])g[e].needsUpdate=true;};
window.setR=(a,b)=>{Vg.R0=a;Vg.R1=b;Vg.B0=a;Vg.B1=b;for(const u of Vg.uRs||[])u.value.set(a,b);Vg.farMesh.material.userData.uR.value.set(a,b,a,b)};
window.names=Vg.names;0
"""
with sync_playwright() as p:
    st={'season':'autumn','weather':'gray','look':4} if 'autumn' in A else {'look':4}
    if 'low' in A: st['quality']='low'
    if 'high' in A: st['quality']='high'
    t0=time.time()
    init=MOCK+";try{localStorage.setItem('frontlinje.set',JSON.stringify(%s));}catch(e){}"%json.dumps(st)
    b,g=page(p,1280,720,init=init);print('ready',round(time.time()-t0,1));g.evaluate(BOT);g.evaluate(JS%(2 if 'clean' in A else 0))
    if 'clean' in A: g.evaluate("G.osd.draw=()=>{};document.querySelector('#ui').style.display='none';0")
    names=g.evaluate("names");files=[]
    def s(n,js):
        if SET and not any(n.startswith(a) for a in SET): return
        g.evaluate(js+";0");f=OUT+n+'.jpg';g.screenshot(path=f,type='jpeg',quality=88);files.append(f)
        print(n,g.evaluate("window.cnt"))
    def want(n): return not SET or any(n.startswith(a) or a.startswith(n) for a in SET)
    # an open field west of the base, sun from the south-east
    X,Z=g.evaluate("(()=>{let b=[0,0,0];for(let x=-500;x<500;x+=20)for(let z=-1100;z<1000;z+=20){let m=99;for(let e=0;e<=60;e+=8)if(W.solids.get(x,z+e))m=0;for(const t of Vg.items)if(!t.low&&t.z>z-30){const q=Math.min(1,Math.max(0,(t.z-z)/60)),d=Math.hypot(t.x-x,t.z-z-q*60);if(d<m)m=d}if(m>b[2])b=[x,z,m]}return b})()")[:2]
    if want('sp'):
        for i,n in enumerate(names):
            if n in names[:i] and not (SET and f'sp_{i}' in SET): continue
            low=n in('bush','low')
            for d in ([2] if low else [5,15,60]):
                g.evaluate(f"plant({i},{i},{X},{Z});0")
                s(f'sp_{i:02d}_{n}_{d}',f"view({X+.8*(d<9)},{1.2 if low else 1.7 if d<9 else 3},{Z+d},0,{-.15 if low else .35 if d<9 else .25 if d==15 else 0})")
            g.evaluate(f"plant({i},{i},{X+900},{Z});0")
    s('row','names.forEach((n,i)=>plant(i,i,-250+(i%13)*13,600-Math.floor(i/13)*22));view(-172,14,634,0,-.25)')
    s('wood_in','view(590,3,330,0,.02)')
    s('wood_in2','view(560,2.2,240,.9,.02)')
    s('wood_up','view(600,2,200,2.3,.55)')
    s('wood_top','view(600,40,460,0,-.35)')
    s('edge','view(600,4,505,0,0)')
    s('pines','view(-560,3,-330,.6,0)')
    s('line','{const b=W.belts[%d],x=(b[0][0]+b[1][0])/2,z=(b[0][1]+b[1][1])/2,a=Math.atan2(b[1][0]-b[0][0],b[1][1]-b[0][1])+1.57;view(x+Math.sin(a)*60,40,z+Math.cos(a)*60,a,-.45)}'%29)
    s('line2','{const b=W.belts[%d],x=(b[0][0]+b[1][0])/2,z=(b[0][1]+b[1][1])/2,a=Math.atan2(b[1][0]-b[0][0],b[1][1]-b[0][1])+1.57;view(x+Math.sin(a)*35,3,z+Math.cos(a)*35,a+.5,0)}'%29)
    s('bush','{const t=Vg.items.filter(t=>t.v===22||t.v===21).sort((a,b)=>Math.hypot(a.x+100,a.z-500)-Math.hypot(b.x+100,b.z-500))[0];view(t.x+.6,1,t.z+2.3,.2,-.05)}')
    s('field','{const f=(Vg.fields||[]).filter(f=>f.green).sort((a,b)=>Math.hypot(a.x+100,a.z-600)-Math.hypot(b.x+100,b.z-600))[0]||{q:[[-150,600],[-100,600]]};const a=f.q[0],b=f.q[1],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;view(x,1.5,z+3,.9,-.1)}')
    s('against','{const d=W.sunDir,a=Math.atan2(-d.x,-d.z);const t=Vg.items.filter(t=>Vg.names[t.v]==="maple"||Vg.names[t.v]==="oak").sort((a,b)=>Math.hypot(a.x+100,a.z-500)-Math.hypot(b.x+100,b.z-500))[0];view(t.x-d.x*14,2,t.z-d.z*14,a,.5)}')
    s('village','view(60,14,-230,.3,-.05)')
    s('village2','view(20,3,-290,.5,.05)')
    s('high','view(-60,38,560,-.2,-.12)')
    s('storm','view(120,14,470,.25,-.1)')
    s('valley','view(-420,6,230,.8,-.05)')
    s('crop','{const f=(Vg.fields||[]).find(f=>f.tall)||{x:0,z:0};view(f.x,3.2,f.z,.4,-.1)}')
    if want('lod'):
        # the same trees as full model, middle model and picture: distances are moved, not the trees
        for i in (0,3,5,8,10,13,19,21):
            g.evaluate(f"plant({i},{i},{-250+[0,3,5,8,10,13,19,21].index(i)*11},600);0")
        for k,(a,c) in enumerate([(900,1000),(1,1000),(1,2)]):
            s(f'lod{k}',f"setR({a},{c});view(-212,6,640,0,.02)")
        g.evaluate("setR(26,74);0")
        subprocess.run(['convert']+[OUT+f'lod{k}.jpg' for k in range(3)]+['-crop','1280x330+0+170','+repage','-append',OUT+'lod.jpg'])
    b.close();print(round(time.time()-t0),'s')
