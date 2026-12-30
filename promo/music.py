# The music of the promo video: the theme, the Morse and the instruments of the opening, on a grid of 100 beats a minute. Every blow falls where something is hit.
#   python3 music.py <folder>      -> music.f32 (48 kHz, stereo). Only what is made here: none of the bought sounds.
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','music','tool'))
import subprocess
from syn import *
from ab import notes
H=hz;B=.6;s=.15;L=66;M=Track(L);out=sys.argv[1]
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
# the signal is found: one note, far down
M.add(sub(36.7,3.5,.45,1.6,1.5),.8,1,.05);M.add(felt(H('D4'),.5,7,1.2),2.4,1,.9);M.add(felt(H('D3'),.35,7,1.4),2.4,.8,.8)
M.add(sub(36.7,14,.5,1.2,1),4,1,.05);pulse(3.6,8.4,1.2,.42,.5)
low(6,15,.34,.56,0);pulse(8.4,15,1.2,.42,.62,1);theme(0,11.4,3.2,.55,1.4,.2)
low(15,19.8,.6,.78,1);pulse(15,19.8,.6,.45,.72,1);rise(17.4,2.4,.5,2) # and nothing in the last beat before the tank
M.add(hit(1.35,115,30,2.2,1),20.33,1.15,.6);M.add(sub(36.7,7,.6,.02,.6),20.33,1,.05);theme(0,20.4,4.2,1,.9)
low(22.2,28.05,.6,.72,1,.7);pulse(22.8,28,1.2,.5,.68,1);theme(1,25.2,2.6,.95,.6)
# down on the boat: it lets go
M.add(felt(H('Bb3'),.55,8,1.2),28.2,1,.9);M.add(strings(H('D3'),3.2,.42,.8,2.4,8),28.3,.7,.6);M.add(strings(H('Bb3'),2.6,.36,1.1,2.4,8),28.8,.55,.7);M.add(felt(H('D4'),.45,7),31.2,.8,.9)
M.add(bowed(H('Eb4')*2,2.8,.2,1.6,.35),32,.6,.8);M.add(heart(.42),33,1,.15);M.add(heart(.48),34.2,1,.15) # the smoke: one thin note, and a heart
# the doors
M.add(hit(1,105,33,1.4,.9),35.4,1.05,.4);low(35.4,42.75,.7,.85,1,.7);pulse(36,42.7,.6,.5,.66,1);theme(2,37.2,3.8,.8,.6);M.add(sub(36.7,7,.55,.3,.25),35.4,1,.05)
M.add(hit(1.45,118,29,2.4,1.1),43.2,1.2,.65);M.add(hit(.9,100,32,1.4,1),43.8,1,.5);M.add(hit(1,100,32,1.4,1),44.25,1,.5);theme(3,43.2,1.7,1,.5)
# it is right behind him: the heart twice as fast, and the red light's own note
def nearing(sec):
    n=N(sec);t=T(n);u=t/sec;p=np.cumsum(1244.5*2**(u**2.2*.25))/SR;am=1-.55*u*(.5+.5*np.sin(2*np.pi*np.cumsum(5+22*u**2)/SR));o=np.zeros((2,n))
    for m,a in((1,1),(1.0065,.7),(1.4983,.35)):o+=pan(np.sin(2*np.pi*p*m+rng.random()*6)*a,rng.uniform(-.3,.3))
    return o*am*.13*10**((u*24-24)/20)*env(n,.6,.004)
M.add(nearing(7.8),45,1,.12);pulse(45,49.2,.6,.5,.7);M.add(sub(36.7,7.7,.6,.4,.05),45,1.1,.05)
# the missile: everything, and then nothing
low(49.2,51.6,.75,.85,1,.8);pulse(49.2,52.8,.6,.7,.95,1)
for i in range(16):t=51.6+i*s/2;v=.6+.35*i/16;M.add(mute(73.4,v),t,1.6,.1);M.add(mute(155.6,v*.7),t,1.1,.12)
theme(4,49.2,3.55,.9,.03,.7);rise(49.8,2.97,.62,3)
STOP,BACK=52.77,55.0 # the hit in the film
# another drone, and the title
def title(X):
    X.add(sub(36.7,2.1,.4,1.4,.1),56,1,.05);X.add(heart(.45),56.4,1,.12);X.add(heart(.55),57.6,1,.12)
    t=58.2;X.add(hit(1.5,120,29,2.6,1.1),t,1.3,.75);X.add(felt(H('D1'),1,6),t,1.1,.8);X.add(strings(H('D2'),2.4,.8,.02,2.8,9),t,.6,.9);X.add(strings(H('Eb3'),1.5,.55,.05,1.2,8),t,.3,1)
    X.add(strings(H('D4'),1.4,.42,.5,2.2,8),59.9,.6,.8);X.add(felt(H('D4'),.5,5),60,1,.9);X.add(felt(H('D3'),.38,5),60,.8,.9)
E_=Track(L);title(E_)
x=mix(M,.62);i=N(STOP);x[:,i-N(.004):i]*=np.linspace(1,0,N(.004));x[:,i:]=0 # dead, the room too
y=mix(E_,.62);y[:,:N(BACK)]=0;x=x+y
x=x[:,:N(62.4)];x[:,-N(1.2):]*=np.cos(np.linspace(0,np.pi/2,N(1.2)))
x=master(x,-17,.8,1.05);x[:,N(STOP):N(BACK)]=0
r=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-','-ar','48000','-f','f32le',out+'/music.f32'],input=x.T.astype('f4').tobytes());print('music %.1f s, %.1f LUFS, peak %.2f, Morse %d steps'%(x.shape[1]/SR,lufs(x),abs(x).max(),LEN))
