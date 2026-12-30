import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from syn import *
THEME=[('D',0,3),('A',3,1),('Bb',4,4),('Eb',8,5),('D',13,3)] # note, beat, beats. D down to A, a step up, a leap to Eb, home
def notes(o): # D4 A3 Bb3 Eb4 D4 for o=4
    return [hz('D%d'%o),hz('A%d'%(o-1)),hz('Bb%d'%(o-1)),hz('Eb%d'%o),hz('D%d'%o)]
def A():
    bpm=72;b=60/bpm;s=b/4;L=12*4*b;P=Track(L+6);S=Track(L+6);W=Track(L+6)
    W.add(wind(L+5,.32)*env(N(L+5),3,5),0,1,.1);W.add(lp(fx('guns',.5),700),4*b-2.6,.55,.5);W.add(lp(fx('guns',.5),420),28*b-2.6,.6,.5);W.add(bp(fx('radio',.5),350,3000),0,.10,.1);W.add(lp(fx('metal',.5),1600),30*b,.22,.9);W.add(flyby(11,.5,.3),20*b,.5,.3)
    P.add(sub(36.7,L-1,.62,4,4),0,1,.05)
    W.add(keyed(622,s,'MAGPIE',.34),.6*b,.6,.12);W.add(keyed(622,s,'MAGPIE',.34),16.6*b,.2,.1);W.add(keyed(622,s,'MAGPIE',.34),32*b,.16,.1) # alone first
    for r in(1,2): # then the low strings take the same rhythm
        for i,(p,l) in enumerate(morse('MAGPIE')):
            t=(16*r+0)*b+p*s;v=(.42 if r==1 else .62)*(1.15 if p%16==0 else .9 if l==3 else .72)
            P.add(mute(73.4,v,l==3),t,2.1,.16);P.add(mute(146.8,v*.7,0),t,1.1 if r==1 else .4,.2)
            if r==2:P.add(mute(146.8 if i%5!=3 else 155.6,v*.7,0),t,1.6,.25);P.add(ping(1244,.2,.07),t,1.1,.4)
    for k in range(4,12):P.add(hit(.42 if k<8 else .6,88,34,.8,.35),k*4*b,1,.4)
    for k in range(8,12):P.add(hit(.34,84,34,.5,.25),(k*4+2.5)*b,1,.4)
    for (n,t,l),f,g in zip(THEME,notes(3),notes(4)):
        S.add(strings(f,l*b,.62,.5,1.5,9),(16+t)*b,.95,.55)
        S.add(strings(f,l*b,.8,.35,1.6,9),(32+t)*b,.95,.5);S.add(strings(g,l*b,.72,.5,1.8,8),(32+t)*b,.62,.75);S.add(felt(g,.5,6),(32+t)*b,.55,.9)
    for f,t,l,v in((hz('D2'),12,20,.5),(hz('A2'),16,16,.32),(hz('D2'),32,17,.62),(hz('Bb1'),36,4,.6),(hz('Eb2'),40,5,.55),(hz('A2'),32,17,.42)):S.add(strings(f,l*b,v,2.2,2.5,8),t*b,.8,.5)
    S.add(bowed(622,14*b,.25,5,4),22*b,.6,1);S.add(bowed(1244,9*b,.2,4,4),36*b,.5,1)
    P.add(hit(1,96,31,1.7,.9),48*b,.9,.8);return mix(P,.8)*1.15+mix(S,.62)*.85+mix(W,.8)
def B():
    bpm=52;b=60/bpm;L=32*b;P=Track(L+7);S=Track(L+7);W=Track(L+7)
    W.add(wind(L+6,.42)*env(N(L+6),2,6),0,1,.15);W.add(sub(36.7,L,.5,6,6),0,.8,.05)
    for t,g,c in((1.5,.55,520),(13,.4,380),(21.5,.65,620),(30.5,.5,450)):W.add(lp(fx('guns',.5),c),t*b-2.6,g,.6)
    W.add(lp(fx('metal',.5),2200),9*b,.26,1);W.add(lp(fx('metal',.5)[:,::-1],1500),25*b,.2,1);W.add(flyby(12,.45,.34,164,-1),16*b,.55,.35);W.add(bp(fx('radio',.5),500,2600),0,.05,.2)
    # the piano has the theme, twice, with more room the first time
    for (n,t,l),f in zip(THEME,notes(4)):S.add(felt(f,.55,8,1.2),(1+t*.95)*b,1,.95);S.add(felt(f/2,.32,8,1.5),(1+t*.95)*b,.8,.8)
    for i,((n,t,l),f) in enumerate(zip(THEME,notes(4))):S.add(felt(f,.68,8),(17+t*.95)*b,1,.9);S.add(felt(f/4,.5,8),(17+t*.95)*b,.8,.6);S.add(strings(f,l*b*.95,.42,1.1,2.4,7),(17+t*.95)*b,.62,.9)
    for f,t,l,v in((hz('D2'),4,13,.42),(hz('A2'),6,10,.3),(hz('Eb3'),9,7,.24),(hz('D2'),16,16,.6),(hz('A2'),17,15,.45),(hz('Bb2'),21,4,.45),(hz('Eb3'),25,5,.42),(hz('D3'),29.5,3,.45)):S.add(strings(f,l*b,v,3,3.5,8,swell=.5),t*b,.85,.7)
    S.add(bowed(293.7,10*b,.4,5,5),3*b,.6,1);S.add(bowed(311.1,8*b,.36,4,5),14*b,.6,1);S.add(bowed(587,12*b,.3,5,5),19*b,.55,1)
    for i,(p,l) in enumerate(morse('MAGPIE')):S.add(ping(1174.7 if l==1 else 1244.5,.3+.1*(l==3),.22),(8.5+p*.125)*b,.6,1);S.add(ping(1174.7,.34,.25),(24.5+p*.125)*b,.6,1) # the signal as ice
    for k in range(8):P.add(heart(.34+.04*k),(16+2*k)*b,.95,.3)
    P.add(hit(.8,80,30,1.8,.5),32*b,.8,.9);return mix(P,.8)*.9+mix(S,.75)+mix(W,.8)*1.1
if __name__=='__main__':
    for f,n in((A,'A'),(B,'B')):
        if len(sys.argv)<2 or n in sys.argv[1:]:save(master(f(),-18),f'menu-{n}.mp3')
