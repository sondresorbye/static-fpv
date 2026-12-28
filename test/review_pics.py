# What the player sees through each part: python3 review_pics.py [tur,kroner,blokk,bro] [B] [every=5]   -> $OUT (default /tmp/review), one sheet for each part
import sys,os
A0=sys.argv[1:];src=open('review.py').read();JS=src.split('JS=r"""')[1].split('"""')[0];PARTS=eval(src.split('PARTS=')[1].split('\n')[0])
OUT=os.environ.get('OUT','/tmp/review/')
exec(open('camp.py').read().split("if __name__=='__main__'")[0]);OUT=OUT.rstrip('/')+'/'
import io
from PIL import Image,ImageDraw
w=([x for x in A0 if x in('A','B','high','level','hover','none')] or ['B'])[0];E=float(([x[6:] for x in A0 if x[:6]=='every='] or ['5'])[0]);only=[x[5:] for x in A0 if x[:5]=='part=']
SETUP="([m,b,w,s])=>{const c=clock0;window.clock0=()=>0;part0(m,b,w,s);window.clock0=c;const D=G.story.def.beats;let n=D.findIndex(x=>x.id===b)+1;while(n<D.length&&!D[n].cp)n++;window.stopN=n;R0={hot:-9}}"
STEP="([w,s])=>{for(let i=0;i<s*60&&G.state==='fly';i++){const S=G.story;if(TRICK[w]){if(!S.view)trick(w);step()}else go1();if(S.i>=stopN||S.over)return 'end'}return G.state==='fly'?(bad(G.story)?'fail':''):'end'}"
with sync_playwright() as p:
    for m in [x for a in A0 for x in a.split(',') if x in PARTS] or list(PARTS):
        b,g=page(p,1280,720,init=MOCK,clock=1)
        for q in (BOT,PILOT,open('pilots.js').read(),HARD,AGAIN,JS):g.evaluate(q)
        g.evaluate('G.set.danger=1;0');g.evaluate(f"{skill(m,w if w in('A','B','none') else 'B')};0")
        for part in only or PARTS[m]:
            g.evaluate(SETUP,[m,part,w,int(os.environ.get('SEED','1'))]);im=[];n=0;t=0;f=0
            while n<20:
                r=g.evaluate(STEP,[w,1.5 if not n else E]);t+=1.5 if not n else E;n+=1
                g.evaluate("G.draw(.06);G.draw(.06);ui.ht=0;ui.tick(.3)");raw=g.screenshot(type='jpeg',quality=88)
                open(f"{OUT}{m}-{part}-{w}-{int(t):03d}.jpg",'wb').write(raw);x=Image.open(io.BytesIO(raw)).resize((640,360));ImageDraw.Draw(x).text((4,346),f"{m} {part} {t:.0f}s {g.evaluate('G.story?kind(G.story):G.state')} {r}",fill=(255,255,0));im.append(x)
                f+=r=='fail'
                if r=='end' or f>1:break
            c=3;s=Image.new('RGB',(640*c,360*((len(im)+c-1)//c)))
            for i,x in enumerate(im):s.paste(x,(640*(i%c),360*(i//c)))
            s.save(f"{OUT}sheet-{m}-{part}-{w}.jpg",quality=80);print(m,part,len(im),t,r,flush=True)
        b.close()
