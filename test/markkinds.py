# Every kind of mark over sky, field, wood, a brook, a grey day and indoors, and on the map, in both pairs of colours.
# -> /tmp/play-mark/kinds.png, and the contrast of each colour against what is behind it. python3 markkinds.py
import numpy as np
from PIL import Image,ImageDraw,ImageFont
exec(open('marklook.py').read().split("if __name__=='__main__':\n    W=")[0])
PUT="""
// the marks at given places in the picture (x, y from 0 to 1), d metres away, in front of whatever is there
window.put=(L)=>{const c=G.cam,V=G.view,F=Math.hypot(innerWidth,innerHeight)/2/(V.curve?V.diag:Math.tan(V.diag)),T=[],K=[];
 const at=(x,y,d)=>{const X=(x-.5)*innerWidth/F,Y=(.5-y)*innerHeight/F,r=Math.hypot(X,Y),t=V.curve?r:Math.atan(r),s=r?Math.sin(t)/r:0,v=c.position.clone().set(X*s,Y*s,-Math.cos(t)).applyQuaternion(c.quaternion);return{x:c.position.x+v.x*d,y:c.position.y+v.y*d,z:c.position.z+v.z*d}};
 for(const [k,x,y,d,l] of L){const p=at(x,y,d);if(k==='foe'){p.y-=.9;const m={...p,alive:true};K.push({m,...p,t:.5,v:false,b:null,room:null,weak:false})}else if(k==='goal'){p.y-=.9;T.push({...p,label:l,kind:k,u:p,main:true})}else T.push({...p,label:l,kind:k,main:true})}
 G.m.targets=()=>T;G.uav.pings=K;G.uav.r=-1;G.msgs.length=0;G.gaps.draw=()=>{};G.say=()=>{};document.querySelectorAll('#hud>*:not(#map)').forEach(e=>e.style.visibility='hidden');G.nav.k=-1};0"""
KINDS="[['place',.14,.62,60,'Place'],['foe',.25,.6,38],['foe',.32,.6,60],['goal',.44,.62,30,'Mission enemy'],['gap',.58,.62,40,'Gap'],['own',.7,.62,40,'Ours']]"
SCENES=[('Sky',"G.start('front');G.world.weather('summer');hang([20,30,500],[20,75,440])"),
 ('Field',"G.start('front');G.world.weather('summer');hang([20,14,500],[20,0,455])"),
 ('Grey day',"G.start('front');G.world.weather('gray');hang([20,20,500],[20,30,440])"),
 ('Wood',"G.camp.mem.d.at=null;G.start('kroner');{const v=G.story.r.v,y=v.yaw;hang([v.x-Math.sin(y)*24,3.2,v.z-Math.cos(y)*24],[v.x,1,v.z])}"),
 ('Brook',"{const c=G.story.span?G.story.span.box:{x:0,z:0};hang([c.x-4,5,c.z+16],[c.x-7,0,c.z])}"),
 ('Indoors',"G.camp.mem.d.at=null;G.start('blokk');{const h=G.story.h,r=h.rf[3].find(r=>r.k==='corr'),a=h.w(r.x1>r.x0+6?r.x0+2:r.x,r.y+1.5,r.z),b=h.w(r.x1-2,r.y+1.3,r.z);hang(a,b,{abs:1})}")]
if __name__=='__main__':
    tiles=[];F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
    lum=lambda c:(np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)*[.2126,.7152,.0722]).sum(-1)
    con=lambda a,b:(max(a,b)+.05)/(min(a,b)+.05)
    with sync_playwright() as p:
        b,g=page(p,960,540,init=MOCK);g.evaluate(BOT);g.evaluate(HANG);g.evaluate(PUT);g.evaluate("G.snd.start=()=>{};window.pic=()=>{pin();G.camera(.01);G.draw(.03)};0")
        for n,go in SCENES:
            g.evaluate(go+";o_quiet=true;hold(.1);put([]);pic();pic();0");g.screenshot(path='/tmp/play-mark/_bare.png')
            bg=np.asarray(Image.open('/tmp/play-mark/_bare.png').convert('RGB'))[270:380,:730]/255.;l=lum(bg);q=[np.percentile(l,k) for k in(10,50,90)]
            row=[]
            for sc,lk in [('blue','A'),('yellow','A'),('blue','B')]:
                g.evaluate(f"G.nav.colours('{sc}');G.nav.look='{lk}';put({KINDS});pic();0");f=f'/tmp/play-mark/_{sc}{lk}.png';g.screenshot(path=f);row.append(Image.open(f).convert('RGB'))
            if n=='Field': # the map, with the same marks further apart
                far=re.sub(r',(\.\d+),(\.\d+),\d+',lambda m:f",{m[1]},{m[2]},{190 if float(m[1])>.3 else 120}",KINDS);maps=[]
                for sc in ('blue','yellow'): g.evaluate(f"G.nav.colours('{sc}');G.nav.look='A';put({far});pic();0");g.screenshot(path='/tmp/play-mark/_map.png');maps.append(Image.open('/tmp/play-mark/_map.png').convert('RGB').crop((738,240,945,445)))
            tiles.append((n,row));print(n.ljust(9),'contrast behind dark/mid/light part of the picture:',' '.join(f"{k} "+'/'.join(f'{con(lum(np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.),v):.1f}' for v in q) for k,h in dict(blue='#55c8ff',green='#a9f0b0',yellow='#ffe21c',oldblue='#5aa2ff',red='#ff5a3c').items()),flush=True)
        b.close()
    # the strip with the marks, at its real size, and one map for each pair
    Y0,Y1=232,392;W=Image.new('RGB',(960*2+240,60+len(tiles)*(Y1-Y0+8)),(22,20,29));d=ImageDraw.Draw(W)
    for x,t in [(12,'1  Mission blue, friends green'),(972,'2  Mission yellow, friends blue')]: d.text((x,18),t,font=F(20),fill='white')
    d.text((1932,20),'Map 1 and 2',font=F(18),fill='white')
    for i,(n,r) in enumerate(tiles):
        y=60+i*(Y1-Y0+8)
        for k in (0,1): W.paste(r[k].crop((0,Y0,960,Y1)),(960*k,y));d.text((960*k+12,y+8),n,font=F(16),fill='white',stroke_width=2,stroke_fill='black')
    for k in (0,1): W.paste(maps[k],(1935,60+k*230))
    d.text((1932,530),'Mission enemy,',font=F(16),fill='white');d.text((1932,552),'variant A and B',font=F(16),fill='white')
    for k,j in ((0,0),(1,2)): W.paste(tiles[1][1][j].crop((340,262,510,372)),(1935,585+k*120))
    W.save('/tmp/play-mark/kinds.png');print(W.size)
