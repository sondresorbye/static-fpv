import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from syn import *
from ab import notes
H=lambda n:hz(n)
def tick(v=.3):n=N(.05);t=T(n);return pan(bp(noise(n,1)[0],1800,6500)*np.exp(-t/.004),rng.uniform(-.6,.6))*v
def scratch(sec,v=.2): # a line being drawn: a pencil and a relay
    n=N(sec);return pan(bp(noise(n,1)[0],1500,6000)*slow(n,28,0,1)**2*env(n,.05,.08),rng.uniform(-.4,.4))*v*.5
def tracer(v=.4,p=0):
    n=N(.7);t=T(n);x=noise(n,1)[0];y=bp(x,1800,5200)*np.exp(-((t-.12)/.05)**2)+bp(x,500,1500)*np.exp(-((t-.22)/.11)**2)*.8;y[N(.09):N(.095)]+=1.3;return pan(y,p)*v*.55
def burst(k=4,v=.4):
    o=np.zeros((2,N(1.6)));p=rng.uniform(-.8,.8)
    for i in range(k):x=tracer(v*rng.uniform(.7,1),p+rng.uniform(-.15,.15));a=N(i*.105);o[:,a:a+x.shape[1]]+=x[:,:o.shape[1]-a]
    return o
def nearing(sec): # the red light: thin, high, and it only comes nearer
    n=N(sec);t=T(n);u=t/sec;f=1244.5*2**(u**2.2*1.0/12*3);p=np.cumsum(f)/SR;am=1-.55*u*(.5+.5*np.sin(2*np.pi*np.cumsum(5+22*u**2)/SR));o=np.zeros((2,n))
    for m,a in((1,1),(1.0065,.7),(1.4983,.35),(.5,.5*1),(2.01,.16)):o+=pan(np.sin(2*np.pi*p*m+rng.random()*6)*a*(u if m in(.5,2.01) else 1),rng.uniform(-.3,.3))
    mot=look(table(207,5200,.7),np.cumsum(207*(1+.1*u**2)*(1+.01*slow(n,6,-1,1)))/SR)*u**2.4*1.6
    return (o*am*.13*(10**((u*34-34)/20))+pan(mot,0)*.28)*env(n,1.5,.004)
def motors(sec,up=2.6):
    n=N(sec);t=T(n);r=np.clip(t/up,0,1);r=r*r*(3-2*r);f=(38+300*r)*(1+.05*np.sin(2*np.pi*.9*t)*r*slow(n,1.5)) ;o=np.zeros((2,n))
    for m,p in((1,-.5),(1.011,.5),(.987,-.2),(1.019,.25)):o+=pan(look(table(190,6000,.62),np.cumsum(f*m*(1+.006*slow(n,9,-1,1)))/SR),p)
    return (o*.22+bp(noise(n),900,4200)*.4*r**2)*(.12+.88*r)*.32*env(n,.02,.6)
def beeps():
    o=np.zeros((2,N(1.5)))
    for a,f,l in((0,1174.7,.12),(.17,1760,.12),(.34,2489,.3)):n=N(l);x=np.sign(np.sin(2*np.pi*f*T(n)))*.5+np.sin(2*np.pi*f*T(n));o[:,N(a):N(a)+n]+=pan(lp(x,4200)*env(n,.004,.02),0)
    return o*.16
Q={}
def cue(name,at,sec,fade,layers):Q[name]=dict(at=at,sec=sec,fade=fade,l=layers)
def part1(): # 0 to 20: the map
    L=23;M=Track(L);X=Track(L)
    M.add(sub(36.7,19,.42,7,3),0,1,.05);M.add(bowed(H('Eb4')*2,9,.22,5,3),11,.6,1)
    for t,f,v in((4.6,H('D4'),.42),(8.6,H('A3'),.4),(12.2,H('Bb3'),.42),(16.2,H('Eb4'),.5)):M.add(felt(f,v,9,1.2),t,1,.9);M.add(felt(f/2,v*.5,9,1.5),t,.7,.8)
    M.add(strings(H('D2'),8,.42,5,2.2,8,swell=.8),12,.8,.6);M.add(strings(H('A2'),5,.34,4,2.2,8,swell=.8),15,.8,.6)
    X.add(wind(L,.26)*env(N(L),3,3),0,1,.1);r=bp(fx('radio',.5),350,3200);X.add(r,.3,.34,.1);X.add(r[:,::-1],10.5,.2,.1)
    X.add(keyed(622,.1,'MAGPIE',.4),2.2,.55,.1);X.add(keyed(790,.085,'MAGPIE',.3),13.2,.3,.1)
    for t in(5.3,7.0,9.4,10.1,13.0,14.6,17.0):
        X.add(scratch(rng.uniform(.7,1.3),.3),t,1,.25);X.add(tick(.7),t,1,.5)
    for t in(6.4,8.0,11.2,11.5,14.0,15.8,16.0,16.2,18.2):X.add(tick(.45),t,1,.5)
    X.add(lp(fx('guns',.5),500),17.0-2.6+1.4,.55,.5);return M,X
def part2(): # 20 to 45: the night the line broke. 8 bars
    b=25/32;s=b/4;L=25.4;M=Track(L);X=Track(L)
    M.add(sub(36.7,25,.6,2,.2),0,1,.05)
    for k in range(4):M.add(heart(.5+.06*k),k*2*b,1,.2)
    for k in range(4,16):M.add(hit(.42+.025*k,92,34,.7,.4),k*2*b,1,.25)
    for r,o in((0,8),(1,16)):
        for i,(p,l) in enumerate(morse('MAGPIE')):
            t=o*b+p*s;v=(.55 if not r else .72)*(1.12 if p%16==0 else .9 if l==3 else .75)
            if o==16 and p>=32:continue
            M.add(mute(73.4,v,l==3),t,2,.15);M.add(mute(146.8 if i%5!=3 else 155.6,v*.7),t,1.2,.2)
            if r:M.add(ping(1244,.2,.06),t,1,.4)
    for i in range(32): # the last two bars: every step
        t=24*b+i*s;v=.55+.35*i/32;M.add(mute(73.4,v*(1.2 if i%4==0 else .8)),t,2,.12);M.add(mute(155.6 if i%8>4 else 146.8,v*.7),t,1.3,.15)
        if i>=16:M.add(mute(293.7,v*.5),t+s/2,1,.2)
    seq=notes(3)
    for f,t,l in((seq[0],8,6),(seq[1],14,2),(seq[2],16,6),(seq[3],22,10.5)):M.add(strings(f,l*b,.85,.4,.25 if t==22 else 1.2,10),t*b,.95,.35);M.add(strings(f*2,l*b,.7,.5,.25 if t==22 else 1.3,8),t*b,.45 if t<16 else .65,.45)
    for f,g in((H('D3'),.5),(H('A3'),.42),(H('Bb3'),.4),(H('Eb4'),.42),(H('A4'),.3)):M.add(strings(f,8.6*b,.8,5,.05,8,trem=11,swell=.9,slide=.5),23.6*b,g,.35)
    X.add(wind(L,.3),0,1,.1);c=fx('column',.5);C=np.concatenate([c[:,:N(4.2)],cross(c[:,N(2.3):N(5.6)],22)],1);k=C.shape[1];C=lp(C,1100)*(1-np.linspace(0,1,k)**1.5)+C*np.linspace(0,1,k)**1.5;X.add(C[:,:N(25)]*np.linspace(.5,1.5,N(25)),0,.62,.12)
    for t,g,q in((1.2,.6,500),(8.6,.6,800),(14.2,.75,1100),(20.3,.9,1700)):X.add(lp(fx('guns',.5)[:,N(2.45):],q),t,g,.35)
    for t,k in((6.2,3),(9.9,5),(12.4,3),(15.6,6),(17.3,4),(18.6,3),(19.9,6),(21.2,5),(22.4,7),(23.5,6)):X.add(burst(k,.55),t,.75,.35)
    X.add(lp(fx('metal',.5),2600),18.5,.4,.6);X.add(nearing(12),13,1.15,.12);return M,X
def part3(): # 45 to 50: static, nothing, one hit
    L=8;M=Track(L);X=Track(L);n=N(.36);r=noise(n);z=(bp(r,900,9000)*.5+bp(r,150,500)*.4)*(.55+.45*np.sign(np.sin(2*np.pi*50*T(n))))*env(n,.001,.003);X.add(z*.62,0,1,0)
    t=1.5;M.add(hit(1.5,120,29,2.6,1.1),t,1.25,.75);M.add(felt(H('D1')*1,1,6),t,1.1,.8);M.add(strings(H('D2'),2.2,.8,.02,2.8,9),t,.6,.9);M.add(strings(H('Eb3'),1.6,.55,.05,2.8,8),t,.3,1);X.add(lp(fx('metal',.5),2400),t-.1,.42,1);return M,X
def part4(): # 50 to 70: in the pickup, and then it is yours
    L=21;b=60/72;M=Track(L);X=Track(L);c=cross(fx('cab',.6),20.5)*env(N(20.5),.8,3.2);X.add(c,0,.62,.04)
    for t,a,g in((3.1,0.1,.75),(7.4,1.4,.8),(7.95,.45,.6),(11.0,.05,.95)):X.add(fx('bullets',.8)[:,N(a):N(a+1.1)]*env(N(1.1),.002,.4),t,g,.25)
    br=np.tanh(bp(fx('breath',.9),180,3600)*1.4);X.add(np.concatenate([br,br[:,N(.4):]],1)*env(br.shape[1]*2-N(.4),1,1.5),5.2,.5,.05)
    M.add(sub(36.7,14,.45,3,4),0,1,.05)
    for k in range(7):M.add(heart(.5),(1+2*k)*b,1,.12)
    for i,(p,l) in enumerate(morse('MAGPIE')):M.add(mute(73.4,.42*(1.1 if l==3 else .8),l==3),3*b+p*b/4,1.7,.15)
    M.add(strings(H('D2'),12,.5,3,3,8),1,.8,.45);M.add(strings(H('A2'),9,.36,3,3,8),4,.7,.45)
    for f,t,l in((H('A3'),4.5,2.5),(H('Bb3'),7,3),(H('Eb4'),10,4)):M.add(strings(f,l,.5,.8,1.4,8),t,.7,.55)
    M.add(strings(H('D4'),1.6,.42,.7,2.6,8),14,.6,.8);M.add(felt(H('D4'),.45,6),14,.9,.9);M.add(felt(H('D3'),.35,6),14,.7,.9)
    X.add(beeps(),11.9,1,.12);X.add(motors(7.6,3.4)*env(N(7.6),.05,.35),12.9,1.35,.05);return M,X
PARTS=[('map',0,20,part1,2.5),('line',20,25.36,part2,.004),('title',45,5,part3,1.2),('pickup',50,20,part4,.35)]
if __name__=='__main__':
    n=N(70.6);tot=np.zeros((2,n));st_={}
    for name,at,sec,f,tail in PARTS:
        for kind,tr in zip(('music','sound'),f()):
            x=mix(tr,.62 if kind=='music' else .7);e=N(sec+(tail if name!='line' else 0));x=x[:,:e].copy();k=min(N(tail),x.shape[1]);x[:,-k:]*=np.cos(np.linspace(0,np.pi/2,k))**1.2
            if name=='title' and kind=='sound':x[:,N(.36):N(1.38)]=0
            if name=='title' and kind=='music':x[:,:N(1.49)]=0
            if name=='line' :pass
            st_[name,kind]=(at,x)
    # what is before the title is cut off with the static, also the room
    G={('map','music'):.42,('map','sound'):1.5,('line','music'):1.15,('line','sound'):1.45,('title','music'):1.1,('title','sound'):1.7,('pickup','music'):.72,('pickup','sound'):2.3}
    q=lambda f:(1-.3*np.exp(-(np.log2(np.maximum(f,1)/42)/.8)**2))*(1-.25*np.exp(-(np.log2(np.maximum(f,1)/270)/.7)**2))*np.sqrt((1+(f/900)**2*3)/(1+(f/900)**2))
    for k,(at,x) in st_.items():
        x=fft_eq(x,q) if k[1]=='music' else x;x=x*G[k]*(np.linspace(.8,1.35,x.shape[1]) if k[0]=='line' else 1);
        if k[0]=='title' and k[1]=='music':x[:,:N(1.49)]=0
        st_[k]=(at,x);i=N(at);m=min(x.shape[1],n-i);tot[:,i:i+m]+=x[:,:m]
    g=10**((-17-lufs(tot))/20);y=master(tot,-17)
    y[:,N(45.37):N(46.48)]=0;save(y,'intro-draft.mp3');J=[]
    for k,(at,x) in st_.items():save(np.tanh(x*g*.85)/.85*.8 if abs(x*g).max()>1 else x*g*.8,f'stems/intro-{k[0]}-{k[1]}.mp3',128);J.append(dict(id=f'{k[0]}-{k[1]}',file=f'intro-{k[0]}-{k[1]}.mp3',at=at,sec=round(x.shape[1]/SR,2)))
    json.dump(dict(length=70,gain=1.25,cuts=[dict(at=45.37,to=46.48)],cues=J),open(D+'stems/cues.json','w'),indent=1)
    for a,e in((0,20),(20,32),(32,45.3),(45.4,46.4),(46.5,50),(50,62),(62,66),(66,70)):print('%g to %g s: %.1f dB'%(a,e,20*np.log10(np.sqrt((y[:,N(a):N(e)]**2).mean())+1e-9)))
