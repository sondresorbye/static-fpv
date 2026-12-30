# The music of the promo video: the theme, the Morse and the instruments of the opening, on a grid of 100 beats a minute. Every blow falls where something is hit.
#   python3 music.py <folder> [stand]     -> music.f32 or music_stand.f32 (48 kHz, stereo). Only what is made here: none of the bought sounds.
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','music','tool'))
import subprocess
from syn import *
from ab import notes
H=hz;B=.6;s=.15;L=66;M=Track(L);out=sys.argv[1];STAND=len(sys.argv)>2
MOR=morse('MAGPIE');LEN=MOR[-1][0]+MOR[-1][1]+3
def low(a,b,v0,v1,oct2=1,ping_=0): # the Morse in the low strings, from a to b, again and again
    n=int(round((b-a)/s))
    for q in range(0,n,LEN):
        for i,(p,l) in enumerate(MOR):
            k=q+p
            if k>=n:return
            v=(v0+(v1-v0)*k/n)*(1.15 if k%4==0 else .92)
            M.add(mute(73.4,v,l==3),a+k*s,2,.13)
            if oct2:M.add(mute(146.8 if i%5!=3 else 155.6,v*.7),a+k*s,1.2,.2)
            if ping_:M.add(ping(1244,.2,.06),a+k*s,ping_,.4)
def pulse(a,b,step,v0,v1,f=None): # blows
    t=a
    while t<b-.01:
        k=(t-a)/(b-a);v=v0+(v1-v0)*k;M.add(heart(v) if f is None else hit(v,92,34,.7,.4),t,1,.2);t+=step
th=notes(3) # D A Bb Eb D
def theme(i,t,l,g=.95,rel=1.1,up=.5):M.add(strings(th[i],l,.85,.12,rel,10),t,g,.35);M.add(strings(th[i]*2,l,.7,.15,rel,8),t,up,.45)
def rise(t,l,g=.45,to=1): # tremolo that climbs and stops dead
    for f in(H('D3'),H('A3'),H('Eb4')):M.add(strings(f,l,.8,l*.8,.03,8,trem=11,swell=.9,slide=to),t,g,.2)
def nearing(sec): # the red light has a note of its own, and it climbs
    n=N(sec);t=T(n);u=t/sec;p=np.cumsum(1244.5*2**(u**2.2*.25))/SR;am=1-.55*u*(.5+.5*np.sin(2*np.pi*np.cumsum(5+22*u**2)/SR));o=np.zeros((2,n))
    for m,a in((1,1),(1.0065,.7),(1.4983,.35)):o+=pan(np.sin(2*np.pi*p*m+rng.random()*6)*a,rng.uniform(-.3,.3))
    return o*am*.13*10**((u*24-24)/20)*env(n,.6,.004)
def missile(a,hit_): # everything, and then nothing
    e=hit_-1.2;low(a,e,.75,.85,1,.8);pulse(a,hit_,.6,.7,.95,1)
    for i in range(16):t=e+i*s/2;v=.6+.35*i/16;M.add(mute(73.4,v),t,1.6,.1);M.add(mute(155.6,v*.7),t,1.1,.12)
    l=hit_-a;theme(4,a,l-.05,.9,.03,.7);rise(a+.6*(l>2),l-.63*(l>2)-.03,.62,3)
def fire(t):M.add(hit(1.45,118,29,2.4,1.1),t,1.2,.65);M.add(hit(.9,100,32,1.4,1),t+.6,1,.5)
def title(X,t):
    X.add(hit(1.5,120,29,2.6,1.1),t,1.3,.75);X.add(felt(H('D1'),1,6),t,1.1,.8);X.add(strings(H('D2'),2.4,.8,.02,2.8,9),t,.6,.9);X.add(strings(H('Eb3'),1.5,.55,.05,1.2,8),t,.3,1)
    a=t+(1.2 if not STAND else .6);X.add(strings(H('D4'),1.4,.42,.4,2.2,8),a-.1,.6,.8);X.add(felt(H('D4'),.5,5),a,1,.9);X.add(felt(H('D3'),.38,5),a,.8,.9)
E_=Track(L)
if not STAND:
    # the signal is found: one note, far down
    M.add(sub(36.7,3.5,.45,1.6,1.5),.8,1,.05);M.add(felt(H('D4'),.5,7,1.2),2.4,1,.9);M.add(felt(H('D3'),.35,7,1.4),2.4,.8,.8)
    M.add(sub(36.7,14,.5,1.2,1),4,1,.05);pulse(3.6,8.4,1.2,.42,.5)
    low(6,15,.34,.56,0);pulse(8.4,15,1.2,.42,.62,1);theme(0,11.4,3.2,.55,1.4,.2)
    low(15,19.2,.6,.78,1);pulse(15,19.2,.6,.5,.72,1);rise(17.4,1.8,.5,2) # and nothing in the last beat before the tank
    M.add(hit(1.35,115,30,2.2,1),19.73,1.15,.6);M.add(sub(36.7,7,.6,.02,.6),19.73,1,.05);theme(0,19.8,3.6,1,.9)
    low(21.6,27,.6,.76,1,.7);pulse(22.2,27,1.2,.5,.68,1);theme(1,23.4,3.4,.95,.4);M.add(hit(1.3,112,30,2,1),27,1.1,.6) # the drone in front of the bus
    # down on the boat: it lets go
    M.add(felt(H('Bb3'),.55,8,1.2),27.9,1,.9);M.add(strings(H('D3'),2.4,.42,.7,2,8),27.9,.7,.6);M.add(strings(H('Bb3'),2,.36,.9,2,8),28.3,.55,.7);M.add(felt(H('D4'),.45,6),30,.8,.9)
    M.add(bowed(H('Eb4')*2,1.9,.22,1.2,.35),30.7,.6,.8);M.add(heart(.42),31.2,1,.15);M.add(heart(.5),32.4,1,.15) # the smoke: one thin note, and a heart
    # the doors
    M.add(hit(1.25,108,32,1.6,1),33,1.1,.4);low(33,41.35,.7,.86,1,.7);pulse(33.6,41.3,.6,.5,.7,1);theme(2,34.8,4,.8,.6);M.add(sub(36.7,8,.55,.3,.2),33,1,.05);rise(39.6,1.77,.4,2)
    fire(41.4);theme(3,41.4,1.2,1,.5)
    # it is right behind him: a heart twice as fast
    M.add(nearing(7.8),42.6,1.15,.12);pulse(42.6,46.8,.6,.5,.72);M.add(sub(36.7,7.7,.6,.4,.05),42.6,1.1,.05);M.add(hit(.8,95,34,1,.6),43.8,1,.4)
    missile(46.8,50.4);STOP,BACK,END=50.37,52.6,60
    E_.add(sub(36.7,2.1,.4,1.4,.1),53.6,1,.05);E_.add(heart(.45),54,1,.12);E_.add(heart(.55),55.2,1,.12);title(E_,55.8)
else:
    M.add(sub(36.7,3,.5,.3,1),0,1,.05);M.add(felt(H('D4'),.5,5,1.2),.6,1,.9);M.add(heart(.5),1.2,1,.2)
    low(2.4,7.65,.6,.8,1,.7);pulse(2.4,7.7,.6,.5,.75,1);theme(0,4.2,3.4,.9,.3);M.add(sub(36.7,5,.5,.3,.2),2.4,1,.05);rise(6,1.77,.45,2)
    fire(7.8);theme(1,7.8,1.2,1,.5);low(9,12.6,.7,.8,1,.7);pulse(9,12.6,.6,.55,.75,1);theme(2,9,2,.8,.4);M.add(nearing(5.3),9,1.1,.12)
    missile(12.6,14.4);STOP,BACK,END=14.37,16.1,19.2;title(E_,16.2)
x=mix(M,.62);i=N(STOP);x[:,i-N(.004):i]*=np.linspace(1,0,N(.004));x[:,i:]=0 # dead, the room too
y=mix(E_,.62);y[:,:N(BACK)]=0;x=x+y
x=x[:,:N(END)];x[:,-N(1.2):]*=np.cos(np.linspace(0,np.pi/2,N(1.2)))
x=master(x,-17,.8,1.05);x[:,N(STOP):N(BACK)]=0
r=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-','-ar','48000','-f','f32le',out+('/music_stand.f32' if STAND else '/music.f32')],input=x.T.astype('f4').tobytes());print('music %.1f s, %.1f LUFS, peak %.2f, Morse %d steps'%(x.shape[1]/SR,lufs(x),abs(x).max(),LEN))
