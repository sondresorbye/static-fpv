# The intro film's cues after docs/intro.md and src/story/intro.js (play/intro). The music is the approved one, note for note: only when it starts and stops is new.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import os,subprocess
from intro import *
KB={'map-music':16,'map-sound':20,'night-music':26,'night-sound':28,'static':48,'hit':44,'pickup-music':16,'pickup-sound':24}
MONO={'map-music','map-sound','static','pickup-music','pickup-sound'}
# What the film makes itself (pencil, lamp, shots, motors, engines, the click at the end) is not here
def new1(): # the map: radio, Morse far away, the column from 6.5 to 10, engines at the end
    L=23;X=Track(L);X.add(wind(L,.2)*env(N(L),3,3),0,1,.1);r=bp(fx('radio',.5),350,3200);X.add(r,.3,.34,.1);X.add(r[:,::-1],13.2,.14,.1)
    X.add(keyed(622,.1,'MAGPIE',.4),2.2,.4,.1);X.add(keyed(790,.085,'MAGPIE',.3),13.6,.26,.1)
    c=lp(fx('column',.5)[:,:N(4.4)],420)*env(N(4.4),1.6,.5);X.add(c,5.7,.95,.15)
    X.add(lp(fx('guns',.5),500),15.8,.55,.5);e=lp(cross(fx('column',.5),6),260);X.add(e*env(e.shape[1],2.5,2.6),17.4,.5,.15);return X
def new3():n=N(1.2);r=noise(n);t=T(n);return (bp(r,900,9000)*.5+bp(r,150,500)*.4)*(.55+.45*np.sign(np.sin(2*np.pi*50*t)))*env(n,.001,.003)*.62*1.6
def new4(): # the pickup, 11.4 s. The goggles go on at the end
    L=13;X=Track(L);c=cross(fx('cab',.6),12.4)*env(N(12.4),.25,1.2);X.add(c,0,.62,.04)
    br=np.tanh(bp(fx('breath',.9),180,3600)*1.4)[:,:N(2.6)];X.add(br*env(br.shape[1],.3,.6),9.7,.6,.05);return X
if __name__=='__main__':
    n=N(70.6);tot=np.zeros((2,n));F={};R={}
    for name,at,sec,f,tail in PARTS:R[name]=f() # the old order of the random numbers, so that the music is the same
    q=lambda f:(1-.3*np.exp(-(np.log2(np.maximum(f,1)/42)/.8)**2))*(1-.25*np.exp(-(np.log2(np.maximum(f,1)/270)/.7)**2))*np.sqrt((1+(f/900)**2*3)/(1+(f/900)**2))
    GM=dict(map=.42,line=1.15,title=1.1,pickup=.72);GS=dict(map=1.5,line=1.45,title=1.7,pickup=2.3)
    def tail(x,sec,k):x=x[:,:N(sec)].copy();k=N(k);x[:,-k:]*=np.cos(np.linspace(0,np.pi/2,k))**1.2;return x
    ramp=lambda x:x*np.linspace(.8,1.35,x.shape[1])
    mu=lambda k,sec,tl:fft_eq(tail(mix(R[k][0],.62),sec,tl),q)*GM[k];so=lambda k,X,sec,tl:tail(mix(X,.7),sec,tl)*GS[k]
    A={}
    A['map-music']=(0,mu('map',22.5,2.5));A['map-sound']=(0,so('map',new1(),22.5,2.5))
    a,e=N(.8),N(25.0) # the night ends dead where the signal does, 24.2 s in
    x=ramp(mu('line',25.36,.004))[:,a:e];y=ramp(so('line',R['line'][1],25.36,.004))[:,a:e]
    for v in(x,y):v[:,-N(.004):]*=np.linspace(1,0,N(.004))
    A['night-music']=(20,x);A['night-sound']=(20,y);A['static']=(27,new3()*GS['title'])
    m=R['title'][0];x=mu('title',6.2,1.2)[:,N(1.45):];A['hit']=(47.75,x)
    m=mu('pickup',17.4,2.4)[:,N(2.6):];m[:,:N(.5)]*=np.linspace(0,1,N(.5));A['pickup-music']=(50,m);A['pickup-sound']=(50,so('pickup',new4(),12.4,.6)) # the last D of the theme falls where the mission takes over, 11.4 s in
    ref=json.load(open(D+'stems/g.json'))['g'] if os.path.exists(D+'stems/g.json') else None
    if ref is None: # the level of the approved mix
        z,_=(lambda b:(b,0))(np.zeros((2,n)))
        for name,at,sec,f,tl in PARTS:
            for kind,tr in zip(('music','sound'),R[name]):
                x=tail(mix(tr,.62 if kind=='music' else .7),sec+(tl if name!='line' else 0),tl);x=fft_eq(x,q)*GM[name] if kind=='music' else x*GS[name]
                if name=='line':x=ramp(x)
                i=N(at);k=min(x.shape[1],n-i);z[:,i:i+k]+=x[:,:k]
        ref=10**((-17-lufs(z))/20);json.dump(dict(g=ref),open(D+'stems/g.json','w'))
    os.makedirs(D+'film',exist_ok=True);tb=0
    for k,(at,x) in A.items():
        x=x*ref;p=abs(x).max();x=np.tanh(x*.85)/.85 if p>1 else x;x=x*.8
        if abs(x).max()>.97:x*=.97/abs(x).max()
        if k in MONO:w=lufs(x);x=x.mean(0,keepdims=True).repeat(2,0);x*=10**((w-lufs(x))/20) # one channel, as loud as the two were
        A[k]=(at,x);np.save(D+f'film/{k}.npy',x.astype('f4'));r=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-','-ac','1' if k in MONO else '2','-c:a','libopus','-b:a',f'{KB[k]}k','-vbr','on','-compression_level','10','-frame_duration','60','-application','audio',D+f'film/{k}.ogg'],input=x.T.astype('f4').tobytes());b=os.path.getsize(D+f'film/{k}.ogg');tb+=b
        print('%-13s at %5.2f, %5.2f s, peak %.2f, %.1f LUFS, %d kB'%(k,at,x.shape[1]/SR,abs(x).max(),lufs(x),b/1000))
    b=os.path.getsize(D+'loop-32.ogg');print('film %.0f kB, menu %.0f kB, in the page together %.3f MB'%(tb/1e3,b/1e3,(tb+b)*4/3/1e6))
    from cmpr import dec,compare
    for k,(at,x) in A.items():z,_=dec(D+f'film/{k}.ogg',x.shape[1],0);m=min(z.shape[1],x.shape[1]);compare(x[:,:m],z[:,:m],k)
