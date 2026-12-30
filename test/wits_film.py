# A film of the enemy noticing the drone, in real flight by the scripted pilot, with the sound of the game, seen from a place on the ground.
# python3 wits_film.py out.mp4 mission:beat:from:seconds:camera[:seed[:pilot]] ...    (wits_log.py tells when and where things happen)
# camera: goggles, or x,up,z/man[/fov[/k]] : world metres, up over the ground, looks at that man in G.units.men and k (0 to 1) of the way to the drone
# still=1 in the environment: one picture from the start, the middle and the end of each, and no film.  Pictures go to /tmp/wits/<n>/
import subprocess,base64,shutil
from concurrent.futures import ThreadPoolExecutor
exec(open('b9.py').read())
AUDIO=r"""window.LEN=30;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};"""
PAGE=r"""([id,beat,from,cam])=>{
window.FR=0;
window.pic=()=>{G.world.update(1/30,G.cam.position);G.fx.update(1/30,G.cam.position);G.draw(1/30);ui.tick(1/30)};
window.next=async()=>{go1();go1();pic();FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
G.snd.start=()=>{};
G.camp.from={id,beat,m:{lost:{},hurt:{},own:0,tank:0,deg:5.6}};G.start(id);
const own=G.r.render;G.r.render=()=>{};
for(let i=0;i<Math.round(from*60);i++)go1();
G.r.render=own;
if(cam!=='goggles'){
  const [p,man,fov=0.5,k=0.25]=cam.split('/'),[x,up,z]=p.split(',').map(Number),P=G.post,render=P.render,C=G.cam.clone(false),V=G.cam.position.constructor,at=new V(),to=new V();let first=1;
  const E=document.createElement('style');G.r.domElement.classList.add('gl');E.textContent='body *{visibility:hidden!important}canvas.gl{visibility:visible!important}';document.head.append(E);
  P.render=function(scene,c0){
    const u=P.u,clean={mode:2,q:1,osdA:0,hit:0,card:0,dark:0,an:0},keep={},m=G.units.men[+man],q=G.q;
    for(const n in clean)if(u[n])keep[n]=u[n].value,u[n].value=clean[n];
    const air=u.air.value.clone(),sat=u.sat.value;u.air.value.set(0,0,0,0);u.sat.value=G.world.sat;
    const M=G.models[G.frame],vis=M.visible,nose=G.nose&&G.nose.visible;M.visible=!(G.lost&&G.lost.boom);if(G.nose)G.nose.visible=false;
    C.position.set(x,G.world.height(x,z)+up,z);
    to.set(m.x,m.y+1.3,m.z);const d=new V(...q.p).sub(C.position).normalize(),e=to.clone().sub(C.position).normalize();e.lerp(d,q.dead||G.ops.launch.hold?0:+k).normalize();
    first?at.copy(e):at.lerp(e,.12).normalize();first=0;
    C.near=.05;C.up.set(0,1,0);C.lookAt(at.clone().add(C.position));
    render.call(P,scene,C,+fov,0);
    M.visible=vis;if(G.nose)G.nose.visible=nose;for(const n in keep)u[n].value=keep[n];u.air.value.copy(air);u.sat.value=sat};
}
pic();pic();delete G.snd.start;G.snd.start();FR=0;return G.story?G.story.beat.id:''}"""
def one(j):
    k,w=j;id,beat,fr,sec,cam,*r=w.split(':');seed=int(r[0]) if r else 1;sk=r[1] if len(r)>1 else 'B'
    d='/tmp/wits/%d/'%k;shutil.rmtree(d,ignore_errors=True);os.makedirs(d)
    with sync_playwright() as p:
        b,g=page(p,960,540,init=MOCK+';'+AUDIO,clock=seed);pilots(g)
        g.evaluate("G.post.rt.samples=0;G.post.rt.dispose();0")
        g.evaluate(f"simSeed({seed});{skill(id,sk)};0")
        print(w,g.evaluate(PAGE,[id,beat,float(fr),cam]),flush=True)
        n=round(float(sec)*30);S=os.environ.get('still')
        for i in range(n):
            g.evaluate('next()')
            if not S or i in (0,n//3,2*n//3,n-1): g.screenshot(path=d+'%04d.jpg'%i,type='jpeg',quality=92)
        if not S:
            open(d+'a.pcm','wb').write(base64.b64decode(g.evaluate('wav()')))
            subprocess.check_call(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',d+'%04d.jpg','-f','s16le','-ar','48000','-ac','2','-i',d+'a.pcm','-pix_fmt','yuv420p','-crf','20','-c:a','aac','-shortest',d+'part.mp4'])
        b.close()
if __name__=='__main__':
    out,*want=sys.argv[1:]
    with ThreadPoolExecutor(3) as x: list(x.map(one,enumerate(want)))
    if not os.environ.get('still'):
        open('/tmp/wits/list.txt','w').write('\n'.join("file '/tmp/wits/%d/part.mp4'"%k for k in range(len(want))))
        subprocess.check_call(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i','/tmp/wits/list.txt','-c','copy','-movflags','+faststart',out])
