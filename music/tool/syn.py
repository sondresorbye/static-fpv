# The instruments. Everything is stereo float arrays at 44100 Hz
import numpy as np,subprocess,os
SR=44100;D=os.path.join(os.environ.get('MUSIC','.'),'');rng=np.random.default_rng(11)
N=lambda s:int(round(s*SR));T=lambda n:np.arange(n)/SR;st=lambda c:2**(c/12)
HZ={'D':0,'Eb':1,'E':2,'F':3,'G':5,'A':7,'Bb':8,'C':10}
def hz(n):o=int(n[-1]);return 36.708*st(HZ[n[:-1]])*2**(o-1)*(1 if n[:-1] not in('A','Bb','C') else 1) # D1 A1 Bb1 lie above D1
def fft_eq(x,g):
    n=x.shape[-1];m=int(2**np.ceil(np.log2(n+8192)));X=np.fft.rfft(x,m);f=np.fft.rfftfreq(m,1/SR);return np.fft.irfft(X*g(f),m)[...,:n]
lp=lambda x,f,p=2:fft_eq(x,lambda q:1/np.sqrt(1+(q/f)**(2*p)));hp=lambda x,f,p=2:fft_eq(x,lambda q:1/np.sqrt(1+(f/np.maximum(q,1e-3))**(2*p)))
def bp(x,a,b,p=2):return hp(lp(x,b,p),a,p)
def noise(n,ch=2):return rng.standard_normal((ch,n))
def slow(n,f,lo=0,hi=1): # a smooth random curve
    k=max(4,int(n/SR*f)+4);y=rng.random(k);x=np.linspace(0,k-1.001,n);i=x.astype(int);u=x-i;u=u*u*(3-2*u);return lo+(hi-lo)*(y[i]*(1-u)+y[np.minimum(i+1,k-1)]*u)
def pan(x,p):a=(p+1)*np.pi/4;return np.stack([x*np.cos(a),x*np.sin(a)])
def env(n,a,r,c=1.6):
    e=np.ones(n);k=min(n,N(a));e[:k]=np.sin(np.linspace(0,np.pi/2,k))**c;k=min(n,N(r));e[n-k:]*=np.cos(np.linspace(0,np.pi/2,k))**c;return e
class Track:
    def __init__(s,sec):s.n=N(sec);s.dry=np.zeros((2,s.n));s.wet=np.zeros((2,s.n))
    def add(s,x,t,g=1,send=.3):
        if x.ndim==1:x=pan(x,0)
        i=N(t)
        if i<0:x=x[:,-i:];i=0
        k=min(x.shape[1],s.n-i)
        if k>0:s.dry[:,i:i+k]+=x[:,:k]*g;s.wet[:,i:i+k]+=x[:,:k]*g*send
def hall(sec=6.5,seed=5):
    r=np.random.default_rng(seed);n=N(sec);t=T(n);o=np.zeros((2,n))
    for a,b,t60,g in((30,160,5.2,.75),(160,600,4.8,1),(600,1800,3.6,.8),(1800,4500,2.1,.5),(4500,11000,1.0,.28)):
        o+=bp(r.standard_normal((2,n)),a,b)*10**(-3*t/t60)*g
    o*=1-np.exp(-t/.05)
    for i in range(14):
        k=N(.018+.11*r.random());o[:,k]+=(r.random(2)-.3)*3*np.exp(-i/9)
    o=np.concatenate([np.zeros((2,N(.022))),o],1);return o/np.sqrt((o**2).sum(1,keepdims=True))
HALL=hall()
def conv(x,ir,loop=False):
    n=x.shape[1]
    if loop:
        k=np.zeros((2,n))
        for i in range(0,ir.shape[1],n):q=ir[:,i:i+n];k[:,:q.shape[1]]+=q
        return np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(k),n)
    m=int(2**np.ceil(np.log2(n+ir.shape[1])));return np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(ir,m),m)[:,:n]
def table(f,cut,tilt):
    L=4096;k=np.arange(1,max(2,min(110,int(9000/f))));q=k*f
    body=1+1.1*np.exp(-((np.log2(q/280))/.35)**2)+.8*np.exp(-((np.log2(q/560))/.3)**2)-.35*np.exp(-((np.log2(q/1300))/.4)**2)+.5*np.exp(-((np.log2(q/2600))/.4)**2)
    a=k**-tilt*body/(1+(q/cut)**3);ph=np.random.default_rng(int(f*10)).random(len(k))*6.28*.25
    x=np.arange(L)/L*2*np.pi;w=(a[:,None]*np.sin(k[:,None]*x+ph[:,None])).sum(0);return w/np.sqrt((w**2).mean())
def look(w,p):
    p=(p%1)*len(w);i=p.astype(int);u=p-i;return w[i]*(1-u)+w[(i+1)%len(w)]*u
def strings(f,dur,vel=.6,atk=1.2,rel=1.6,players=8,width=.8,trem=0,swell=0,vib=1,slide=0):
    n=N(dur+rel);t=T(n);o=np.zeros((2,n));dk,br=table(f,1000+900*vel,1.15),table(f,2600+4200*vel,.82)
    for j in range(players):
        e=env(n,atk*(.75+.5*rng.random()),rel*(.8+.4*rng.random()));e=e*(1+swell*np.linspace(-.7,.8,n))
        c=rng.normal(0,5)+slow(n,1.1,-5,5)+vib*(6+3*rng.random())*np.minimum(1,t/1.5)*np.sin(2*np.pi*(4.9+.7*rng.random())*t+rng.random()*6)*slow(n,.7,.3,1)
        if slide:c=c+slide*100*np.linspace(0,1,n)**1.5
        p=np.cumsum(f*2**(c/1200)/SR)+rng.random();b=np.clip(e*vel*slow(n,.6,.6,1.1),0,1)
        y=(look(dk,p)*(1-b)+look(br,p)*b)*e*slow(n,3,.88,1.05)
        if trem:y*=1-.75*(.5+.5*np.sin(2*np.pi*trem*(1+.05*rng.standard_normal())*t+rng.random()*6))
        o+=pan(y,width*(2*(j+.5)/players-1)+rng.normal(0,.05))
    bow=bp(noise(n),1400,5200)*env(n,atk,rel)*.05*vel*slow(n,6,.4,1);return (o/np.sqrt(players)+bow)*vel*.22
def felt(f,vel=.5,dur=7,soft=1.):
    n=N(dur);t=T(n);o=np.zeros((2,n));B=.00035
    for k in range(1,26):
        q=f*k*np.sqrt(1+B*k*k)
        if q>7000:break
        a=k**-.9*np.exp(-q/(900+2200*vel/soft))*abs(np.sin(np.pi*k*.12))*3.2;d=(1.1+4.2*np.exp(-q/420))
        for s in(-1,1):
            y=np.sin(2*np.pi*q*2**(s*.7/1200)*t+rng.random()*.6)*(np.exp(-t/d)*.55+.45*np.exp(-t/(d*.22)))*a*.5
            o+=pan(y,s*.28+.1*np.sin(k))
    a=1-np.exp(-t/.004);th=bp(noise(n),70,420)*np.exp(-t/.03)*.12;fe=bp(noise(n),900,3000)*np.exp(-t/.012)*.03
    o=(o*a+th+fe)*env(n,.001,.8);return o*vel*.8
def bowed(f,dur,vel=.5,atk=2.5,rel=3): # steel under a bow
    n=N(dur+rel);t=T(n);o=np.zeros((2,n))
    for r,a in((1,1),(2.013,.35),(2.756,.55),(4.07,.2),(5.404,.3),(8.93,.09)):
        for s in(-1,1):o+=pan(np.sin(2*np.pi*f*r*(1+s*.0011)*t+slow(n,.8,-1.2,1.2)+rng.random()*6)*slow(n,1.4,.15,1)*a,s*.6)
    return o*env(n,atk,rel)*vel*.16
def sub(f,dur,vel=.5,atk=2,rel=2):
    n=N(dur+rel);t=T(n);l=slow(n,.35,.7,1);x=np.sin(2*np.pi*f*t)*.8+.5*np.sin(2*np.pi*2*f*t+.4)*l+.16*np.sin(2*np.pi*3.004*f*t)*slow(n,.5)+.1*np.sin(2*np.pi*4.01*f*t)*slow(n,.5)
    y=np.tanh(x*1.5)*env(n,atk,rel)*vel*.3;return np.stack([y,np.roll(y,N(.0015))])
def hit(vel=1,f0=105,f1=33,d=1.5,grit=1):
    n=N(d*2.6);t=T(n);p=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/.045))/SR;y=np.sin(p)*np.exp(-t/(d*.42));y=np.tanh(y*2.2)*.7
    b=lp(noise(n),260)*np.exp(-t/.16)*2.2*grit+bp(noise(n),500,2600)*np.exp(-t/.018)*.55*grit;o=(y+b)*(1-np.exp(-t/.0015))*env(n,.001,.3);return o*vel*.75
def heart(vel=.5):
    a=hit(vel,72,38,.42,.18);b=hit(vel*.62,66,36,.36,.12);o=np.zeros((2,N(1.6)));o[:,:min(a.shape[1],o.shape[1])]+=a[:,:o.shape[1]];i=N(.23);k=min(b.shape[1],o.shape[1]-i);o[:,i:i+k]+=b[:,:k];return o
def mute(f,vel=.5,long=0): # a muted low string hit with wood
    n=N(.55 if not long else 1.1);t=T(n);d=.07+.12*long+.03*vel;w=table(f,900+4200*vel,.8);o=np.zeros((2,n))
    for j in(-1,0,1):o+=pan(look(w,f*2**(j*4/1200)*t+rng.random())*np.exp(-t/(d*(1+.1*j))),j*.4)
    k=bp(noise(n),900,5200)*np.exp(-t/.014)*3.2+bp(noise(n),300,900)*np.exp(-t/.02)*1.2;o=(o*.55+k*vel*.6)*(1-np.exp(-t/.002))*env(n,.0005,.1);return o*vel*.42
def ping(f,vel=.4,d=.5):
    n=N(d*4);t=T(n);o=sum(np.sin(2*np.pi*f*r*t+rng.random()*6)*a*np.exp(-t/(d/s)) for r,a,s in((1,1,1),(2.32,.5,1.6),(4.25,.35,2.6),(6.63,.2,4),(9.4,.1,6)));return pan(o*(1-np.exp(-t/.001))*env(n,.0005,.05),rng.uniform(-.5,.5))*vel*.25
CODE={'M':'--','A':'.-','G':'--.','P':'.--.','I':'..','E':'.','S':'...','T':'-','C':'-.-.'}
def morse(w): # (start,length) in sixteenths
    o=[];p=0
    for c in w:
        for s in CODE[c]:l=3 if s=='-' else 1;o.append((p,l));p+=l+1
        p+=2
    return o
def keyed(f,step,word,vel=.3,wob=1.5): # the signal as the radio hears it
    m=morse(word);n=N((m[-1][0]+m[-1][1])*step+.3);t=T(n);g=np.zeros(n)
    for a,l in m:g[N(a*step):N((a+l)*step-.02)]=1
    k=N(.006);g=np.convolve(g,np.hanning(2*k)/np.hanning(2*k).sum(),'same');fade=slow(n,1.4,.25,1);x=np.sin(2*np.pi*f*t+wob*np.sin(2*np.pi*.6*t))*g*fade
    return pan(bp(np.tanh(2*x)+.05*noise(n,1)[0]*(.3+g),380,2300),0)*vel*.3
def wind(sec,vel=.3,loop=False):
    n=N(sec);x=noise(n);a=bp(x,120,420,1)*slow(n,.35,.25,1)+.55*bp(x,420,1100)*slow(n,.5,.05,1)**2+.12*bp(x,1800,4200)*slow(n,.8,0,1)**2;return a*vel*.5
def flyby(sec=9,near=.5,vel=.4,f=172,side=1): # four motors going past high up
    n=N(sec);t=T(n);v=24;d0=26;x=(t-sec*near)*v;d=np.hypot(x,d0);dop=1/(1+(x*v/d)/343);o=np.zeros(n)
    for m in(1,1.013,.991,1.024):o+=look(table(f,3800,.8),np.cumsum(f*m*dop*(1+.012*slow(n,5,-1,1)))/SR)
    nz=bp(noise(n,1)[0],700,3000)*.5;y=(o*.35+nz)*d0/d*(d0/d)**.5;far=lp(y,900);k=np.clip((d0/d)**1.4,0,1);y=far*(1-k)+y*k;p=np.clip(x/45,-1,1)*.8*side;a=(p+1)*np.pi/4;return np.stack([y*np.cos(a),y*np.sin(a)])*vel*.3*env(n,1.5,1.5)
def fx(name,gain=1,mono=False):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+'fx/'+name+'.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).T.astype(float);return x/abs(x).max()*gain
def cross(x,sec): # a loop made as long as needed
    k=N(1.2);n=x.shape[1]-k;y=x[:,:n].copy();u=np.sin(np.linspace(0,np.pi/2,k));y[:,:k]=y[:,:k]*u+x[:,n:]*u[::-1];r=int(np.ceil(N(sec)/n));return np.tile(y,(1,r))[:,:N(sec)]
def mix(tr,wet=1,loop=False):return tr.dry+conv(tr.wet,HALL,loop)*wet
def lufs(x):
    y=fft_eq(x,lambda f:np.sqrt((1+(f/1500)**2*2.51)/(1+(f/1500)**2))/np.sqrt(1+(38/np.maximum(f,1e-3))**4));w=N(.4);c=np.concatenate([[0],np.cumsum((y**2).sum(0))]);e=(c[w::w//4]-c[:-w:w//4][:len(c[w::w//4])])/w;L=-.691+10*np.log10(e+1e-12);a=e[L>-70];g=-.691+10*np.log10(a.mean())-10;return -.691+10*np.log10(e[(L>-70)&(L>g)].mean())
def master(x,target=-18,ceil=.89,drive=1.1):
    x=hp(x,26);x=fft_eq(x,lambda f:(1-.38*np.exp(-(np.log2(np.maximum(f,1)/42)/.8)**2))*(1-.3*np.exp(-(np.log2(np.maximum(f,1)/270)/.7)**2))*np.sqrt((1+(f/900)**2*4.5)/(1+(f/900)**2)));x=x*10**((target-lufs(x))/20)
    for _ in range(2):
        y=np.tanh(x*drive)/drive;w=N(.004);pk=abs(y).max(0);k=N(.002);p=np.max([np.roll(pk,i) for i in range(-k,k,11)],0);g=np.minimum(1,ceil/np.maximum(p,1e-6));h=np.hanning(2*N(.03));h/=h.sum();g=np.minimum(g,np.convolve(np.pad(g,N(.03),'edge'),h,'same')[N(.03):-N(.03)]);y=y*g;x=y*10**((target-lufs(y))/20) if _==0 else y
    return np.clip(x,-ceil,ceil)
def save(x,name,kb=192):
    p=D+name;subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a',f'{kb}k',p],input=x.T.astype('f4').tobytes(),check=True);print(name,'%.1f s, %.1f LUFS, peak %.2f, %d kB'%(x.shape[1]/SR,lufs(x),abs(x).max(),os.path.getsize(p)//1024))
