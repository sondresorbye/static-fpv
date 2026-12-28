"""Puts the letters together to logos and symbols, writes logos.json with SVG paths."""
import json,random,sys
from letters import *
FN={'A':lambda c:grot(c,PA),'B':lambda c:draft(c,44,48),'D':flare,'E':lambda c:grot(c,PE)}
GAP={'A':(104,150,430),'B':(215,170,430),'C':(100,150,215),'D':(290,210,620),'E':(66,80,230)}
ADJ={'A':{},'B':{},'C':{},'D':{'NI':14,'IN':14,'OM':-6},'E':{}}
def setw(k,word,seed=3):
    """letters of one line, placed. C gives a list of strips per letter"""
    gap,cap,sp=GAP[k];x=0;pos=0;out=[];rnd=random.Random(seed)
    for w in word.split(' '):
        last=word.rfind('O');raw=[tape(c,rnd) if k=='C' else draft(c,44,48,pos+i==last) if k=='B' else FN[k](c) for i,c in enumerate(w)];pos+=len(w)+1;gl=[U(*r) if k=='C' else r for r in raw];xs=space(gl,gap,cap,w,ADJ[k])
        if out:x+=sp
        x0=x
        for r,g,dx in zip(raw,gl,xs):
            out.append(([af.translate(s,x0+dx,0) for s in r] if k=='C' else af.translate(g,x0+dx,0)));x=x0+dx+g.bounds[2]
    return out
def flat(o):
    r=[]
    for g in o:r+=g if isinstance(g,list) else [g]
    return r
bnd=lambda g:g.bounds
# --- A: loss of sync
def tear(g,y0,y1,amp,row=20,gap=6,neg=False):
    x0,_,x1,_=g.bounds;b=[g.difference(rect(x0-9,y0,x1+9,y1))];n=max(2,round((y1-y0)/row));h=(y1-y0)/n
    for i in range(n):
        u=i/(n-1);off=amp*((1-u)**2.2)-amp*.16*math.sin(u*math.pi)
        b.append(af.translate(g.intersection(rect(x0-9,y0+i*h+(gap if i==0 else gap/2),x1+9,y0+(i+1)*h-(gap if i==n-1 else gap/2))),off,0))
    return U(*b)
def sight(cx,cy,r0,r1,w,sq=.62):
    """the four dashes of the X sight"""
    o=[]
    for sx in(-1,1):
        for sy in(-1,1):o.append(bar((cx+sx*r0,cy+sy*r0*sq),(cx+sx*r1,cy+sy*r1*sq),w))
    return U(*o)
def symA(size=0,var=2):
    """the picture as lines in the shape of a tube; sync is lost and some of the lines slide out"""
    n,gp={0:(8,24),32:(6,40),16:(4,66)}[size];hh=800;g=sell(500,hh/2,500,hh/2,4.4);h=(hh+gp)/n
    off={1:{8:[0,0,0,300,190,105,45,10],6:[0,0,290,150,55,0],4:[0,260,90,0]},2:{8:[300,190,115,62,28,8,0,0],6:[280,150,70,22,0,0],4:[260,110,25,0]}}[var][n];o=[]
    for i in range(n):o.append(af.translate(g.intersection(rect(-9,i*h,1009,i*h+h-gp)),off[i],0))
    return U(*o)
# --- B: three sight lines, the triangle of error
def symB(size=0):
    """three sight lines that should have met in one point leave a triangle; the lower one is the ground. You are the point inside"""
    w,p={0:(46,44),32:(84,74),16:(128,0)}[size];k={0:0,32:10,16:20}[size]
    return U(bar((20,800),(980,800),w),bar((85,965+k*0),(455,40),w),bar((235,120),(925,960),w),Point(410,625).buffer(p) if p else None)
def ix(a,b,c,d):
    x1,y1=a;x2,y2=b;x3,y3=c;x4,y4=d;D=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);p=x1*y2-y1*x2;q=x3*y4-y3*x4;return ((p*(x3-x4)-(x1-x2)*q)/D,(p*(y3-y4)-(y1-y2)*q)/D)
# --- C: two strips
def symC(size=0):
    a=strip((20,215),(980,785),230,'t' if size==0 else 'c','t' if size==0 else 'c');b=strip((30,800),(970,200),230,'t' if size==0 else 'c','t' if size==0 else 'c')
    return [a,b]
def seams(st,gap):
    """one colour: the upper strip leaves a thin gap in the ones below"""
    o=[]
    for i,s in enumerate(st):
        for t in st[i+1:]:s=s.difference(t.buffer(gap,join_style=2))
        o.append(s)
    return U(*o)
# --- D: nine dots
def dots(n,x0,x1,y,tilt,r,open_=None,ring=.34):
    c=(x0+x1)/2;o=[]
    for i in range(n):
        x=x0+(x1-x0)*i/(n-1);p=Point(x,y-(x-c)*math.tan(math.radians(tilt)));g=p.buffer(r,quad_segs=24)
        if i==open_:g=g.difference(p.buffer(r*(1-ring),quad_segs=24))
        o.append(g)
    return o
def symD(size=0):
    if size==0:return dots(9,70,930,500,33,47,6,.3)
    if size==32:return dots(5,95,905,500,33,86,3,.36)
    return dots(3,150,850,500,33,150,2,.36)
# --- E: the front line
def front(x0,x1,y,amp,step,seed,slope=0):
    r=random.Random(seed);n=max(2,round((x1-x0)/step));P=[]
    for i in range(n+1):
        t=i/n;P.append((x0+(x1-x0)*t,y+slope*(t-.5)+amp*(math.sin(t*7.3+seed)*.55+math.sin(t*17+seed*2)*.3)+r.uniform(-1,1)*amp*.42))
    return P
def split(g,P,gap):
    x0,y0,x1,y1=g.bounds;L=[(x0-900,P[0][1])]+P+[(x1+900,P[-1][1])];up=Polygon(L+[(x1+900,y0-900),(x0-900,y0-900)]).buffer(0);ln=LineString(L).buffer(gap,join_style=2,cap_style=2)
    return g.intersection(up).difference(ln),g.difference(up).difference(ln)
def hatch(g,w,p,ang=-52):
    x0,y0,x1,y1=g.bounds;d=(x1-x0)+(y1-y0);c=((x0+x1)/2,(y0+y1)/2);n=int(d/p)
    return g.intersection(U(*[af.rotate(rect(c[0]-d,c[1]+i*p-w/2,c[0]+d,c[1]+i*p+w/2),ang,origin=c) for i in range(-n,n+1)]))
def symE(size=0):
    """a map sheet: the line runs from top to bottom, with a bulge where one side has pushed in"""
    s=rect(60,60,940,940);P={0:[(470,60),(505,140),(430,215),(455,290),(585,340),(735,395),(770,480),(700,560),(560,600),(520,680),(575,760),(530,850),(560,940)],32:[(450,60),(420,250),(740,390),(740,560),(500,650),(560,940)],16:[(430,60),(430,280),(720,400),(720,600),(500,700),(500,940)]}[size]
    lf=Polygon(P+[(60,940),(60,60)]).buffer(0);ln=LineString(P).buffer({0:17,32:34,16:0}[size],join_style=2,cap_style=2);up=s.intersection(lf).difference(ln);lo=s.difference(lf).difference(ln)
    if size==0:return [up,hatch(lo,24,60)]
    if size==32:return [up,hatch(lo,62,150)]
    return [up,s.difference(s.buffer(-105,join_style=2)).intersection(lo)]
# ---------- output ----------
def path(g,t=.4):
    if isinstance(g,list):g=U(*g)
    g=g.simplify(t);o=[]
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon' or p.area<30:continue
        for r in [p.exterior,*p.interiors]:
            c=[(round(x),round(y)) for x,y in r.coords[:-1]];s='M%d %d'%c[0];a=c[0]
            for q in c[1:]:
                if q==a:continue
                s+='l%d %d'%(q[0]-a[0],q[1]-a[1]);a=q
            o.append(s.replace(' -','-')+'z')
    return ''.join(o)
def vb(g,pad=0):
    b=U(*g).bounds if isinstance(g,list) else g.bounds;return [round(b[0]-pad),round(b[1]-pad),round(b[2]-b[0]+2*pad),round(b[3]-b[1]+2*pad)]
def word(k,name):
    """{'vb':..., 'layers':[(role,path)]}: roles are main, alt (second tone), line, dots"""
    n=name.upper();L=[]
    if k=='A':
        b=U(*setw('A',n));L=[('main',tear(b,392,560,150,21,7)),('base',b)]
    if k=='B':
        ls=setw('B',n);g=U(*ls);x0,_,x1,_=g.bounds;L=[('main',g),('line',rect(x0-150,H-9,x1+150,H+9))]
    if k=='C':
        st=flat(setw('C',n));L=[('strip%d'%(i%3),s) for i,s in enumerate(st)];ov=[]
        for i,s in enumerate(st):
            for t in st[i+1:]:
                if s.intersects(t):ov.append(s.intersection(t))
        L.append(('over',U(*[o for o in ov if o.area>40])));L.append(('mono',seams(st,9)))
    if k=='D':
        w=n.split(' ')
        if len(w)==2 and max(map(len,w))<=6:
            a=U(*setw('D',w[0]));b=U(*setw('D',w[1]));W=max(a.bounds[2],b.bounds[2])
            def fit(t,g):  # same width by opening the letter space
                gl=setw('D',t);m=len(gl)-1;e=(W-g.bounds[2]);z=[0,.29,.58,1] if m==3 else [i/m for i in range(m+1)];return U(*[af.translate(q,e*z[i],0) for i,q in enumerate(gl)])
            a,b=fit(w[0],a),fit(w[1],b);tilt=3.4;rise=W*math.tan(math.radians(tilt));mid=H+205+rise/2;L=[('main',U(a,af.translate(b,0,H+410+rise))),('dots',dots(9,46,W-46,mid,tilt,46,6,.32))]
        else:
            g=U(*setw('D',n));W=g.bounds[2];L=[('main',g),('dots',dots(9,30,W-30,H+300,3.4,46*min(1.2,W/3000),6))]
    if k=='E':
        g=U(*setw('E',n));W=g.bounds[2];P=front(-120,W+120,H*.60,120,95,5,-230);up,lo=split(g,P,15);ln=LineString(P).buffer(8,join_style=2,cap_style=2);L=[('main',up),('alt',hatch(lo,17,38)),('line',ln),('base',g)]
    al=[g for r,g in L if r not in('mono','base')];al=[q for g in al for q in (g if isinstance(g,list) else [g])]
    return {'vb':vb(al,6),'raw':L}
NAMES=['Nine Home','Low Ground','Static','One Way','Breakline','Roll Call','Failsafe']
HEADS=['First Flight','Daybreak','Menu'][:2]
def headings(k,t):
    n=t.upper()
    if k=='C':
        st=flat(setw('C',n,8));return [('mono',seams(st,9))]
    return [('main',U(*setw(k,n)))]
def syms(k,s):
    if k=='A':return [('main',symA(s))]
    if k=='B':return [('main',symB(s))]
    if k=='C':
        a,b=symC(s);return [('strip0',a),('strip1',b),('over',a.intersection(b)),('mono',seams([a,b],{0:16,32:30,16:46}[s]))]
    if k=='D':return [('dots',symD(s))]
    if k=='E':
        u,l=symE(s);return [('main',u),('alt',l)]
def build():
    o={}
    for k in 'ABCDE':
        o[k]={'w':{},'h':{},'s':{}}
        for n in NAMES:o[k]['w'][n]=word(k,n)
        for n in HEADS:
            L=headings(k,n);o[k]['h'][n]={'vb':vb(L[0][1],4),'raw':L}
        for s in(0,32,16):
            L=syms(k,s);o[k]['s'][str(s)]={'vb':{'A':[0,-110,1090,1000] if s==0 else [-10,-120,1220 if s!=32 else 1190,1020]}.get(k,[0,0,1000,1000]) if 0 else [0,0,1000,1000],'raw':L}
            if k=='A':
                b=L[0][1].bounds;c=(500,(b[1]+b[3])/2);W=max(b[2]-0,1000);o[k]['s'][str(s)]['vb']=[round((b[0]+b[2])/2-W/2)-10,round(c[1]-W/2)-10,round(W)+20,round(W)+20]
    return o
if __name__=='__main__':
    o=build()
    for k in o.values():
        for grp in k.values():
            for e in grp.values():
                e['l']=[[r,[path(q) for q in g] if r=='dots' else path(g)] if r!='dots' else [r,[[round(U(q).bounds[0]/2+U(q).bounds[2]/2),round(U(q).bounds[1]/2+U(q).bounds[3]/2),round((q.bounds[2]-q.bounds[0])/2),len(q.interiors)] for q in g]] for r,g in e.pop('raw')]
    json.dump(o,open('logos.json','w'));print({k:len(json.dumps(v)) for k,v in o.items()})
