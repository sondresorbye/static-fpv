# The menu's loop: A as it was approved for the first 40 s, then it falls back, answers itself, and thins out into its own start. 24 bars, 80 s
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from syn import *
from ab import notes,THEME
bpm=72;b=60/bpm;s=b/4;L=96*b;n=N(L)
def wrap(tr): # what rings on after the end lies on the start
    for k in('dry','wet'):
        x=getattr(tr,k);y=x[:,:n].copy();r=x[:,n:2*n];y[:,:r.shape[1]]+=r;setattr(tr,k,y)
    return tr
def ring(x): # endless: the end is laid over the start
    k=x.shape[1]-n;u=np.sin(np.linspace(0,np.pi/2,k));y=x[:,:n].copy();y[:,:k]=y[:,:k]*u+x[:,n:]*u[::-1];return y
def loop():
    P,S_,W=Track(L+9),Track(L+9),Track(L+9)
    W.add(ring(wind(L+4,.32)),0,1,.1);P.add(ring(sub(36.7,L+4,.62,.01,.01)),0,1,.05)
    for t,c,g in((4,700,.55),(28,420,.6),(52,520,.5),(82,420,.5)):W.add(lp(fx('guns',.5),c),t*b-2.6,g,.5)
    W.add(bp(fx('radio',.5),350,3000),0,.10,.1);W.add(bp(fx('radio',.5)[:,::-1],350,3000),50*b,.06,.1);W.add(lp(fx('metal',.5),1600),30*b,.22,.9);W.add(lp(fx('metal',.5)[:,::-1],1300),78*b,.18,.9)
    W.add(flyby(11,.5,.3),20*b,.5,.3)
    for t,g in((.6,.6),(16.6,.2),(32,.16),(50.6,.3),(64,.14),(82,.34)):W.add(keyed(622,s,'MAGPIE',.34),t*b,g,.12)
    def pulse(at,k,over,upto=99):
        for i,(p,l) in enumerate(morse('MAGPIE')):
            if p>=upto:return
            t=at*b+p*s;v=k*(1.15 if p%16==0 else .9 if l==3 else .72);P.add(mute(73.4,v,l==3),t,2.1,.16);P.add(mute(146.8,v*.7,0),t,.4 if over else 1.1,.2)
            if over:P.add(mute(146.8 if i%5!=3 else 155.6,v*.7,0),t,1.6,.25);P.add(ping(1244,.2,.07),t,1.1,.4)
    pulse(16,.42,0);pulse(32,.62,1);pulse(64,.46,0)
    for k in range(4,12):P.add(hit(.42 if k<8 else .6,88,34,.8,.35),k*4*b,1,.4)
    for k in range(8,12):P.add(hit(.34,84,34,.5,.25),(k*4+2.5)*b,1,.4)
    P.add(hit(1,96,31,1.7,.9),48*b,.9,.8)
    for k in range(16,21):P.add(hit(.44-.04*(k-16),88,34,.8,.3),k*4*b,1,.4)
    for i,((q,t,l),f,g) in enumerate(zip(THEME,notes(3),notes(4))):
        S_.add(strings(f,l*b,.62,.5,1.5,9),(16+t)*b,.95,.55)
        S_.add(strings(f,l*b,.8,.35,1.6,9),(32+t)*b,.95,.5);S_.add(strings(g,l*b,.72,.5,1.8,8),(32+t)*b,.62,.75);S_.add(felt(g,.5,6),(32+t)*b,.55,.9)
        S_.add(strings(f,l*b,.6,.6,1.6,9),(64+t)*b,.9,.6);S_.add(felt(g,.42,7),(64+t+.02)*b,.6,.9)
        if i<4:S_.add(felt(g,.34,8,1.2),(80+t*.9)*b,.7,1) # once more, alone, and the last note is the first of the next round
    for f,t,l,v in((hz('D2'),12,20,.5),(hz('A2'),16,16,.32),(hz('D2'),32,17,.62),(hz('Bb1'),36,4,.6),(hz('Eb2'),40,5,.55),(hz('A2'),32,17,.42),(hz('D2'),60,22,.48),(hz('A2'),64,15,.34),(hz('Eb2'),73,5,.36)):S_.add(strings(f,l*b,v,2.2,2.5,8),t*b,.8,.5)
    for f,t,l,v in((622,22,14,.25),(1244,36,9,.2),(587,52,10,.2),(622,70,12,.18)):S_.add(bowed(f,l*b,v,5,4),t*b,.6,1)
    for t in(P,S_,W):wrap(t)
    x=mix(P,.8,True)*1.15+mix(S_,.62,True)*.85+mix(W,.8,True);y=master(np.tile(x,(1,3)),-18);return y[:,n:2*n]
if __name__=='__main__':
    y=loop();np.save(D+'loop.npy',y.astype('f4'));k=N(.5);save(y,'loop-wav.mp3')
    q=y.mean(0);print('step over the seam %.4f, typical step %.4f'%(abs(q[0]-q[-1]),np.abs(np.diff(q)).mean()))
    r=[20*np.log10(np.sqrt((np.roll(q,N(2))[i:i+N(.25)]**2).mean())) for i in range(0,N(4),N(.25))];print('level across the seam, each 1/4 s:',' '.join('%.0f'%v for v in r))
    print('each 4 s:',' '.join('%.0f'%(20*np.log10(np.sqrt((q[i:i+N(4)]**2).mean()))) for i in range(0,n-10,N(4))))
