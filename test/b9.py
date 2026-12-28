# Pictures and measurements for Block 9. python3 b9.py [house|...]
import re
exec(open('camp.py').read().split("if __name__=='__main__'")[0])
OUT='/tmp/play-m4/'
VIEW="""window.eye=(p,t,o={})=>{const h=G.story.h,c=G.cam,a=h.w(...p),b=h.w(...t);const P=G.post,u=P.u,w=G.world;c.up.set(0,1,0);c.position.set(...a);c.lookAt(...b);c.updateMatrixWorld();for(const k in G.models)G.models[k].visible=false;G.nose&&(G.nose.visible=false);w.update(.02,c.position);G.units.soldiers.draw(c);G.fx.update(.001,c.position);u.expo.value=w.exposure;u.sat.value=w.sat;P.sun=w.sunDir;u.mode.value=0;u.an.value=.6;u.q.value=.97;u.osdA.value=u.dark.value=u.hit.value=0;P.size(innerWidth,innerHeight);G.r.info.autoReset=false;for(let i=0;i<2;i++){G.r.info.reset();P.render(G.scene,c,(o.fov||120)/2*Math.PI/180,1)}const n=G.r.info.render;return n.calls+' calls '+(n.triangles/1e6).toFixed(2)+' M'};0"""
def eye(g,n,p,t,o='{}'):
    r=g.evaluate(f"eye({p},{t},{o})");g.screenshot(path=OUT+n+'.jpg',type='jpeg',quality=80);print(n,r,flush=True)
