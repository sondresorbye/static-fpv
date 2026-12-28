# Renders the ruins: from above, from outside, from drone height and from inside, plain and through the FPV camera.
# python3 ruins_look.py [part of name ...]   ->  /tmp/ruins/<name>.png
from lib import *
import sys,os,json
os.makedirs('/tmp/ruins',exist_ok=True)
JS="""
document.querySelector('#ui').hidden=true;G.snd.start=()=>{};
window.shoot=(a,b,o={})=>{const c=G.cam,w=G.world,u=G.post.u;G.state='x';G.nose.visible=false;c.position.set(...a);if(o.down){c.up.set(0,0,-1);}c.lookAt(...b);c.up.set(0,1,0);w.update(.02,c.position);u.expo.value=w.exposure;u.mode.value=o.fpv?0:2;u.q.value=o.fpv?.93:1;u.osdA.value=0;u.hit.value=0;u.dark.value=0;u.time.value+=.1;
 const d=G.scene.fog.density;if(o.down)G.scene.fog.density=0;G.post.size(innerWidth,innerHeight);G.r.info.autoReset=false;G.r.info.reset();G.post.render(G.scene,c,o.f||(o.fpv?1.22:.62),o.fpv?1:0);G.scene.fog.density=d;return [G.r.info.render.triangles,G.r.info.render.calls]};
// position in a building's own frame: [name,x,y,z]
window.L=p=>typeof p[0]==='string'?G.world.ruins[p[0]].w(p[1],p[2],p[3]):[p[0],G.world.height(p[0],p[2])+p[1],p[2]];0
"""
V={
 'top_all':([0,1700,0],[0,0,0],{'down':1,'f':.62}),
 'top_town':([-450,190,900],[-450,0,900],{'down':1,'f':.62}),
 'top_factory':([470,150,930],[470,0,930],{'down':1,'f':.62}),
 'town_far':([-250,16,905],[-450,6,900],{}),
 'town_street':([-335,6,905],[-450,5,890],{}),
 'town_street_fpv':([-335,4,905],[-450,6,890],{'fpv':1}),
 'town_blokk1':(['Blokk 1',14,8,24],['Blokk 1',4,8,0],{}),
 'town_yard':(['Blokk 4',4,9,-12],['Blokk 1',-2,5,0],{}),
 'town_school':(['Skolen',12,8,30],['Skolen',-6,4,0],{}),
 'town_square':(['Kulturhuset',14,7,34],['Kulturhuset',0,5,0],{}),
 'town_old':(['Gamlegården',-14,8,20],['Gamlegården',0,5,0],{}),
 'town_corner':(['Hjørnegården',14,9,18],['Hjørnegården',0,5,0],{}),
 'in_corr':(['Skolen',28,4.8,0],['Skolen',0,4.7,0],{}),
 'in_corr_fpv':(['Skolen',28,4.8,0],['Skolen',0,4.7,0],{'fpv':1}),
 'in_class':(['Skolen',-7,4.9,3],['Skolen',-14,4,6],{}),
 'in_flat':(['Blokk 1',6,10.6,5.6],['Blokk 1',6.6,9.9,0],{}),
 'in_flatcorr':(['Blokk 2',18,7.5,0],['Blokk 2',0,7.4,0],{}),
 'in_flatcorr_fpv':(['Blokk 2',18,7.5,0],['Blokk 2',0,7.4,0],{'fpv':1}),
 'in_stair':(['Blokk 2',-10,4.5,-1.6],['Blokk 2',-11,5,-6],{}),
 'in_shop':(['Butikkene',7,1.6,5],['Butikkene',5,1.2,-3],{}),
 'in_hall':(['Kulturhuset',13,2.5,5],['Kulturhuset',-8,3,-2],{}),
 'in_hospital':(['Sykehuset',19,8,0],['Sykehuset',0,7.8,0],{}),
 'fact_far':([330,14,900],[470,8,930],{}),
 'fact_out':(['Fabrikkhallen',-44,14,32],['Fabrikkhallen',0,4,0],{}),
 'fact_in':(['Fabrikkhallen',31,3.4,1],['Fabrikkhallen',0,4,0],{}),
 'fact_in_fpv':(['Fabrikkhallen',31,3.4,1],['Fabrikkhallen',0,4,0],{'fpv':1}),
 'fact_sky':(['Fabrikkhallen',-9,17,8],['Fabrikkhallen',-13,0,-1],{}),
 'fact_yard':([505,8,880],[470,5,905],{}),
 'farm':(['Gården',18,9,20],['Gården',0,3,0],{}),
 'farm_in':(['Gården',9,2.5,1],['Gården',-9,3,0],{}),
 'petrol':([98,7,760],[76,2,742],{}),
 'petrol_in':(['Bensinstasjonen',-2,1.6,2.5],['Bensinstasjonen',-5,1.3,-3],{}),
 'viaduct':([-500,4,190],[-560,8,120],{}),
 'viaduct_fpv':([-545,6,235],[-562,6,130],{'fpv':1}),
 'tower':([-630,12,785],[-655,12,760],{}),
}
pick=[k for k in V if not sys.argv[1:] or any(a in k for a in sys.argv[1:])]
if __name__=='__main__':
  with sync_playwright() as p:
    b,g=page(p,960,600);g.evaluate(JS);print('solids',g.evaluate("G.world.ruinSolids"))
    for k in pick:
        a,t,o=V[k];r=g.evaluate(f"shoot({'L('+json.dumps(a)+')' if 'top' not in k else json.dumps(a)},{'L('+json.dumps(t)+')' if 'top' not in k else json.dumps(t)},{json.dumps(o)})")
        g.screenshot(path=f'/tmp/ruins/{k}.png');print(k,r[0],'tri',r[1],'calls')
    b.close()
