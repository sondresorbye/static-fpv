# Pictures and numbers for the look of the game. python3 grade_look.py TAG [view,view] [weather] [season] [noise] [video]
from lib import *
import subprocess,sys,os,json
import numpy as np
from PIL import Image
src=open('play.py').read();exec(src.split('with sync_playwright')[0])
A=sys.argv[1:]+['']*6;TAG=A[0] or 'x';ONLY=[v for v in A[1].split(',') if v];WE=A[2] or 'summer';SE=A[3] or 'summer';NO=A[4] or '1';VI=A[5] or '0'
OUT='/tmp/grade/'+TAG;os.makedirs(OUT,exist_ok=True);REF='/tmp/refimg/ekte.jpg'
at=lambda x,z,h,yaw,pit:f"G.q.reset({x},G.world.height({x},{z})+{h},{z},{yaw});{{const a={yaw},b={pit},c=Math.cos(a/2),d=Math.sin(a/2),e=Math.cos(b/2),f=Math.sin(b/2);G.q.q=[c*e,c*f,d*e,-d*f]}}"
V={
 'low':"G.start('storm');"+at(150,330,2.2,.5,-.38),
 'field':"G.start('storm');"+at(-150,520,15,-.35,-.62),
 'recon':"G.start('recon');"+at(-60,560,40,0,-.72),
 'trench':"G.start('storm');"+at(62,452,9,.75,-.75),
 'village':"G.start('convoy');"+at(60,-230,14,.3,-.6),
 'ruins':"G.start('ruins');"+at(-330,930,13,1.4,-.5),
 'forest':"G.start('forest');"+at(560,455,7,.1,-.5),
 'men':"G.start('storm');for(let i=0;i<900;i++){G.q.p=[20,G.world.height(20,478)+1,478];G.q.v=[0,0,0];G.link.v=1;G.fly(1/60)};const e=G.all.filter(m=>m.alive)[1];"+at('(e.x+1.5)','(e.z+9)',2.9,.12,-.66),
 'sun':"G.start('recon');"+at(-60,560,22,'(-Math.PI/2-G.world.w.az)','-.35'),
 'inside':"G.start('ruins');"+"{const b=G.world.ruins['Skolen'],p=b.w(0,1.6,2);G.q.reset(p[0],p[1],p[2],b.yaw+1.2);G.q.q=[Math.cos((b.yaw+1.2)/2)*.96,-.27*Math.cos((b.yaw+1.2)/2),Math.sin((b.yaw+1.2)/2)*.96,.27*Math.sin((b.yaw+1.2)/2)]}",
}
def main():
  with sync_playwright() as p:
    b,g=page(p,1280,720,init=MOCK+f";localStorage.setItem('frontlinje.set',JSON.stringify({{look:4,season:'{SE}',weather:'{WE}'}}));");g.evaluate(BOT);fs=[]
    g.evaluate(f"G.set.weather='{WE}';G.world.weather('{WE}');G.set.noise={NO};G.set.video={VI};if(G.world.grassU&&!window.VEG)G.world.grassU.dry.value.set(.13,.13,.05);0")
    if TAG!='before':pass
    for n in (ONLY or V):
        t=time.time();g.evaluate("G.set.danger=0;"+V[n]+";G.q.armed=true;G.flown=5;G.fly(.004);G.fx.update(.02,G.cam.position);G.world.update(.02,G.cam.position);G.draw(.06);G.draw(.06);ui.tick(.3);0")
        f=f'{OUT}/{n}.png';g.screenshot(path=f);fs.append(f);print(n,round(time.time()-t,1),'s',flush=True)
    b.close()
  subprocess.run(['montage',REF,*fs,'-tile','2x','-geometry','1000x562+4+4',f'{OUT}/all.jpg'])
if __name__=='__main__':main()
