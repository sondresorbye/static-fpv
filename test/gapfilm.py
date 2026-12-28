# A film of a drone that flies beside the gap and goes down, frame by frame: /tmp/gap/down.mp4. python3 gapfilm.py [km/h] [metres to the side]
import sys;ARG=sys.argv[1:];sys.argv=['gap.py']
exec(open('gap.py').read().split("if __name__=='__main__':")[0])
import glob,subprocess
V=float(ARG[0]) if ARG else 60;S=float(ARG[1]) if len(ARG)>1 else 17;D=OUT+'film/';os.makedirs(D,exist_ok=True)
for f in glob.glob(D+'*'):os.remove(f)
with sync_playwright() as p:
    b,g=ready(p,1280,744);g.evaluate(VIEW)
    g.evaluate(f"G.start('gapbarn');{{const L=G.row.list[0],v={V/3.6};eye([L.x+{S},L.y+3,L.z+v*2.6],[L.x+{S-2},L.y+2,L.z]);G.q.v=[0,0,-v]}};window.SH=[];const G0=G.threats.snd.gun;window.mx=[0,0];0")
    for i in range(150):
        r=g.evaluate(f"(()=>{{if(!G.lost){{const q=G.q.q.slice();fly1(1/30,[0,0,{-V/3.6}],30);if(!G.threats.hits){{G.q.q=q;G.q.w=[0,0,0]}}}}else G.fly(1/30);mx[0]=Math.max(mx[0],G.threats.fx.n);mx[1]=Math.max(mx[1],G.fx.live.length);G.fx.update(1/30,G.cam.position);G.osd.k=0;G.draw(1/30);ui.tick(1/30);return [G.row.warnT>0,!!G.row.doom,G.threats.hits,!!G.lost]}})()")
        if i==0 or r!=last:print(f'{i/30:.2f} s',r,flush=True)
        last=r;g.screenshot(path=f'{D}{i:03}.jpg',type='jpeg',quality=88)
    print('most streaks, particles',g.evaluate('mx'));b.close()
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',D+'%03d.jpg','-pix_fmt','yuv420p','-crf','20',OUT+'down.mp4'],check=True)
