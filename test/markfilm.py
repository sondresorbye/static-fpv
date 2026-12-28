# A film of the marks and the pulse in real flight, with the game's own sound: /tmp/play-mark/pulse.mp4. python3 markfilm.py [front block wood]
# The sound is made by the game in an OfflineAudioContext that is stopped at every picture, so it follows the pictures exactly.
import re,base64,subprocess,shutil
exec(open('marklook.py').read().split("if __name__=='__main__':\n    W=")[0])
D=OUT+'film/';FPS=30
AUDIO="""window.LEN=12;const OA=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OA(2,48000*LEN,48000);window.AC=c;c.realResume=c.resume.bind(c);c.resume=()=>Promise.resolve();return c};"""
NEXT="""
window.FR=0;window.sound=()=>{delete G.snd.start;G.snd.start();FR=0};
// one picture on: the game goes 1/30 s, and the sound up to there
window.next=async(draw)=>{fly1();fly1();draw();FR++;const p=AC.suspend(FR/30);if(FR===1)window.DONE=AC.startRendering();else AC.realResume();await p};
window.fly1=()=>{pilot();step();if(G.lost)window.LOSS=G.lost.why};
window.wav=async()=>{AC.realResume();const b=await DONE,n=Math.round(FR/30*48000),o=new Int16Array(n*2);for(const c of [0,1]){const d=b.getChannelData(c);for(let i=0;i<n;i++)o[i*2+c]=Math.max(-1,Math.min(1,d[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
window.pic=()=>{G.draw(1/30);ui.tick(1/30)};0"""
# where each part starts, and how the pilot flies. n: seconds
PARTS={
 'front':(5.0,"""G.start('front');G.set.danger=0;hang([20,60,560],[20,0,300]);window.sq=null;
   for(let i=0;i<150&&!sq;i++){hold(1);sq=G.front.F.squads.filter(s=>!s.side&&s.alive>=4&&s.order==='attack'&&s.cz>20&&s.men.filter(m=>m.alive).every(m=>!m.trench)).sort((a,b)=>b.cz-a.cz)[0]}
   window.at0=[sq.cx,sq.cz];hang([sq.cx+16,9,sq.cz+112],[sq.cx,1,sq.cz]);G.uav.wipe();G.uav.next=1.5;o_quiet=false;hold(.2);G.q.v=[0,0,-13];
   window.pilot=()=>bot([sq.cx,0,sq.cz-60],{v:15,agl:9,dive:0})"""),
 'block':(3.6,"""G.camp.mem.d.facts.pulse=1;G.camp.mem.d.at=null;G.start('blokk');G.set.danger=0;{const h=G.story.h,a=h.w(9,12.6,31),b=h.w(-4,11.5,0);hang(a,b,{abs:1})}hold(4.5);G.uav.wipe();G.uav.next=.7;
   window.t0=G.t;window.pilot=()=>{const h=G.story.h,k=G.t-t0,p=h.w(15-3.6*k,11.5,40-1.6*k),o=h.w(-3-1.2*k,12,0);thread([[8-2.6*k,12.6,29-2.6*k]],{look:[-2-.6*k,11.6,0],key:'f',v:5})}"""),
 'wood':(2.3,"""G.camp.mem.d.facts.pulse=1;G.camp.mem.d.at=null;G.start('kroner');G.set.danger=0;skill1();for(let i=0;i<60*6;i++){go1()}G.uav.next=.5;
   window.pilot=()=>{const S=G.story,r=S.r;SK.v=17;fly.kroner(S)}"""),
}
if __name__=='__main__':
    want=[k for k in sys.argv[1:] if k in PARTS] if sys.argv[1:] else list(PARTS);os.makedirs(D,exist_ok=True)
    for k in want: # one part again: the others are taken from the last time
        sec,go=PARTS[k];shutil.rmtree(D+k,ignore_errors=True);os.makedirs(D+k)
        with sync_playwright() as p:
            b,g=page(p,960,540,init=MOCK+AUDIO);g.evaluate(BOT);g.evaluate(PILOT);g.evaluate(HANG);g.evaluate(NEXT);g.evaluate("window.skill1=()=>{SK={v:19,miss:0,slow:0}};G.snd.start=()=>{};0");g.evaluate(go+';0')
            g.evaluate("pic();pic();sound();0");n=round(sec*FPS)
            for i in range(n):
                g.evaluate("next(pic)");g.screenshot(path=f'{D}{k}/{i:03}.png')
                # the same picture with the other ways to mark, only the marks are drawn again
                for x,c,l in [('b','blue','B'),('y','yellow','A')] if k=='wood' else []:
                    g.evaluate(f"G.nav.colours('{c}');G.nav.look='{l}';G.nav.k=-1;G.nav.draw(0,G.bomb.targets(G.m.targets(G)));G.gaps.draw(0);G.ops.draw(0);0");g.screenshot(path=f'{D}{k}/{x}{i:03}.png')
                if k=='wood': g.evaluate("G.nav.colours('blue');G.nav.look='A';G.nav.k=-1;0")
            open(D+k+'.pcm','wb').write(base64.b64decode(g.evaluate("wav()")))
            print(k,n,'pictures, lost:',g.evaluate("window.LOSS||'no'"),g.evaluate("[G.uav.pings.length,G.m.targets(G).map(t=>t.label).join()].join(' ')"),flush=True);b.close()
    # together: the last one three times, with a small letter in the corner
    from PIL import Image,ImageDraw,ImageFont
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',26);A=D+'all/';shutil.rmtree(A,ignore_errors=True);os.makedirs(A);n=0;pcm=b'';CUT={'wood':54} # after that he is under the picture
    for k,pre,cap in [('front','',''),('block','',''),('wood','','A'),('wood','b','B'),('wood','y','A yellow')]:
        for f in sorted(f for f in os.listdir(D+k) if len(f)==7+len(pre) and f.startswith(pre))[:CUT.get(k)]:
            im=Image.open(f'{D}{k}/{f}').convert('RGB')
            if cap: ImageDraw.Draw(im).text((50,96),cap,font=font,fill='white',stroke_width=3,stroke_fill=(10,9,14))
            im.save(f'{A}{n:04}.png');n+=1
        pcm+=open(D+k+'.pcm','rb').read()[:CUT[k]*6400 if k in CUT else None]
    open(D+'all.pcm','wb').write(pcm)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate',str(FPS),'-i',A+'%04d.png','-f','s16le','-ar','48000','-ac','2','-i',D+'all.pcm','-pix_fmt','yuv420p','-c:v','libx264','-crf','23','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',OUT+'pulse2.mp4'],check=True);print('film',round(n/FPS,1),'s')
