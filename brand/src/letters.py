"""Five drawn alphabets and symbols for the brand page. Units: cap height 700, y down, baseline at 700.

IDEA AND RISK, written before drawing
A Static. Picture and radio noise, and a front that does not move. Wide tube-shaped letters, one zone of lines slides sideways.
  Risk: "glitch" is worn out. So: no colour split, one zone only, bends the way lost sync bends, the rest is calm.
B Low Ground. Orre was a surveyor. Drafting lines that cross at the corners, three sight lines that nearly meet (feiltrekant).
  Risk: thin, looks like an architect. Three crossing lines may look like a six-armed rune: big hole, no vertical line, uneven arms.
C One Way. Krok repairs with tape and writes numbers. Letters laid from strips, cut by the dispenser's teeth.
  Risk: playful craft. So: few pieces, straight, heavy, small angles, matt colours.
D Nine Home. OSD horizon has nine dots, the team is nine. One open dot = one who does not answer. NINE and HOME are four letters each.
  Risk: too quiet, and nine dots vanish at 16 px. Flared, cut letters like a name plate; fewer dots in small sizes.
E Breakline. The front line goes through the word and moves with the campaign. Tall narrow letters, solid on our side, hatched on theirs.
  Risk: hatch is noisy when small; a wave in a circle is a soda logo. So: square map sheet, broken line, no hatch when small.
"""
import math, random
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import affinity as af
H=700
def sg(v): return (v>0)-(v<0)
def poly(*p): return Polygon(p)
def rect(x0,y0,x1,y1): return box(min(x0,x1),min(y0,y1),max(x0,x1),max(y0,y1))
def arc(cx,cy,rx,ry,a0,a1,n=2,k=40):
    o=[]
    for i in range(k+1):
        a=math.radians(a0+(a1-a0)*i/k);c,s=math.cos(a),math.sin(a)
        if abs(c)<1e-9:c=0
        if abs(s)<1e-9:s=0
        q=(abs(c)**n+abs(s)**n)**(-1/n);o.append((cx+rx*c*q,cy+ry*s*q))
    return o
def sell(cx,cy,rx,ry,n=2,k=200): return Polygon(arc(cx,cy,rx,ry,0,360,n,k)[:-1]).buffer(0)
def stroke(pts,wv,wh=None,wf=None,step=7):
    """variable width: wv where the line goes up and down, wh where it goes across"""
    wh=wh or wv;L=LineString(pts);n=max(2,int(L.length/step));P=[L.interpolate(i/n,normalized=True) for i in range(n+1)];P=[(p.x,p.y) for p in P];l=[];r=[]
    for i,(x,y) in enumerate(P):
        a=P[max(0,i-1)];b=P[min(n,i+1)];dx,dy=b[0]-a[0],b[1]-a[1];d=math.hypot(dx,dy) or 1;dx/=d;dy/=d
        w=math.hypot(wv*dy,wh*dx) if wf is None else wf(i/n,dx,dy)
        l.append((x-dy*w/2,y+dx*w/2));r.append((x+dy*w/2,y-dx*w/2))
    return unary_union([Polygon([l[i],l[i+1],r[i+1],r[i]]).convex_hull.buffer(.3,join_style=2) for i in range(n)]).buffer(-.3,join_style=2)
def bar(p,q,w,ext=0):
    dx,dy=q[0]-p[0],q[1]-p[1];d=math.hypot(dx,dy);dx/=d;dy/=d;p=(p[0]-dx*ext,p[1]-dy*ext);q=(q[0]+dx*ext,q[1]+dy*ext);nx,ny=-dy*w/2,dx*w/2
    return Polygon([(p[0]+nx,p[1]+ny),(q[0]+nx,q[1]+ny),(q[0]-nx,q[1]-ny),(p[0]-nx,p[1]-ny)])
U=lambda *g: unary_union([x for x in g if x is not None]).buffer(0)

def cbox(x0,y0,x1,y1,tl=0,tr=0,br=0,bl=0,n=2.5):
    """a box with rounded corners, each (rx,ry)"""
    f=lambda v:(v,v) if not isinstance(v,tuple) else v;o=[]
    for (rx,ry),cx,cy,a in((f(tl),x0,y0,180),(f(tr),x1,y0,270),(f(br),x1,y1,0),(f(bl),x0,y1,90)):
        if rx<=0 or ry<=0:o.append((cx,cy));continue
        o+=arc(cx+(rx if cx==x0 else -rx),cy+(ry if cy==y0 else -ry),rx,ry,a,a+90,n,26)
    return Polygon(o).buffer(0)
# ---------- heavy sans, two cuts: A wide tube, E tall narrow ----------
def grot(ch,p):
    S,B,n=p['S'],p['B'],p['n'];W=p['w'][ch];os=p.get('os',8);xl,xr=S/2,W-S/2;yt,yb=B/2,H-B/2;m=H*p.get('mid',.49);b2=B/2
    st=lambda x=0,s=S:rect(x,0,x+s,H)
    if ch=='I':return st()
    if ch=='L':return U(st(),rect(0,H-B,W,H))
    if ch=='T':return U(rect(0,0,W,B),rect(W/2-S/2,0,W/2+S/2,H))
    if ch in'EF':return U(st(),rect(0,0,W,B),rect(0,m-b2,W*p.get('arm',.88),m+b2),rect(0,H-B,W*1.02,H) if ch=='E' else None)
    if ch=='N':
        s=S*.93;d=S*p.get('nd',1.12);return U(st(0,s),st(W-s,s),poly((0,0),(d,0),(W,H),(W-d,H)))
    if ch=='M':
        s=S*.9;d=S*p.get('md',.98);v=H*p.get('mv',.74);k=d*.5;return U(st(0,s),st(W-s,s),poly((0,0),(d,0),(W/2+k,v),(W/2-k,v)),poly((W-d,0),(W,0),(W/2+k,v),(W/2-k,v)))
    if ch=='H':return U(st(),st(W-S),rect(0,m-b2,W,m+b2))
    if ch in'VAY':
        d=S*p.get('vd',1.1)
        if ch=='Y':j=H*.56;return U(rect(W/2-S/2,j-20,W/2+S/2,H),poly((0,0),(d,0),(W/2,j-S*.55),(W-d,0),(W,0),(W/2+S/2,j+10),(W/2-S/2,j+10)))
        f=S*.6*p.get('vf',1);an=S*p.get('an',.9);g=poly((0,H),(W/2-f,0),(W/2+f,0),(W,H),(W-d,H),(W/2,an),(d,H)).buffer(0)
        if ch=='V':return af.scale(g,1,-1,origin=(W/2,H/2))
        y=H*.67;return U(g,rect(0,y-B*.45,W,y+B*.45).intersection(poly((0,H),(W/2-f,0),(W/2+f,0),(W,H))))
    if ch=='W':
        d=S*p.get('wd',.92);f=S*.52;q=W*.27;an=S*p.get('wn',1.0);v=lambda x0,x1,x2:poly((x0,0),(x0+d,0),(x1,H-an),(x2-d,0),(x2,0),(x1+f,H),(x1-f,H)).buffer(0)
        return U(v(0,q,W/2+f*.92),v(W/2-f*.92,W-q,W))
    if ch=='K':
        d=S*1.14;return U(st(),poly((W-d-S*.05,0),(W-S*.05,0),(S*.9,H*.70),(S*.9,H*.70-d*p.get('kc',.95))),poly((S+W*p.get('kx',.09),H*.46),(S+W*p.get('kx',.09)+d*p.get('kd',.9),H*.34),(W+S*.03,H),(W+S*.03-d,H)))
    if ch=='O':return sell(W/2,H/2,W/2,H/2+os,n).difference(sell(W/2,H/2,W/2-S,H/2-B+os*.4,p.get('ni',n)))
    R=p['R'];r=p['r']
    lobe=lambda y0,y1,x:cbox(0,y0,x,y1,tr=(min(R,x*.62),min(R*p['q'],(y1-y0)/2)),br=(min(R,x*.62),min(R*p['q'],(y1-y0)/2))).difference(cbox(S*.99,y0+B,x-S*.98,y1-B,tr=(r,min(r*1.2,(y1-y0-2*B)/2)),br=(r,min(r*1.2,(y1-y0-2*B)/2))))
    if ch=='D':return U(st(),lobe(0,H,W))
    if ch in'PR':
        j=H*p['bowl']+b2;g=U(st(),lobe(0,j,W))
        if ch=='R':d=S*1.1;x=W*p.get('leg',.36);g=U(g,poly((x,j-B*.6),(x+d,j-B*.6),(W+S*.06,H),(W+S*.06-d,H)))
        return g
    if ch=='B':return U(st(),lobe(0,H*.485+b2,W-S*.1),lobe(H*.485-b2,H,W))
    if ch=='U':return cbox(0,0,W,H+os,br=(R,R*p['q']),bl=(R,R*p['q'])).difference(cbox(S,-9,W-S,H+os-B,br=(r,r*1.2),bl=(r,r*1.2)))
    rx=(W-S)/2;c=W/2
    if ch=='S':
        ms=H*.485;e=p.get('st',.3);ni=p.get('ni',n);q=W/2-S*.03
        def rg(y0,y1,r):return sell(c,(y0+y1)/2,r,(y1-y0)/2,n).difference(sell(c,(y0+y1)/2,r-S,(y1-y0)/2-B*.97,ni))
        b2*=.97;a=rg(-os,ms+b2,q).difference(rect(c,H*e,W+50,ms+b2+9));d=rg(ms-b2,H+os,W/2).difference(rect(-50,ms-b2-9,c,H*(1-e)));return U(a,d)
    e=p.get('ct',.32);ring=sell(c,H/2,c,H/2+os,n).difference(sell(c,H/2,c-S,H/2-B+os*.4,p.get('ni',n)))
    if ch=='C':return ring.difference(rect(c+S*.1,H*e,W+50,H*(1-e)))
    if ch=='G':return U(ring.difference(rect(c+S*.1,H*e,W+50,H*.56)),rect(W*.52,H*.48,W-S*.02,H*.48+B),rect(W-S,H*.48,W-S*.02,H*.6))
    raise KeyError(ch)
wide={'I':190,'L':575,'T':670,'E':620,'F':600,'N':750,'M':900,'H':745,'V':800,'A':810,'Y':770,'K':750,'O':800,'D':750,'P':680,'R':710,'B':720,'U':740,'S':700,'G':780,'C':750,'W':1130}
PA=dict(R=250,r=74,q=1,S=186,B=140,n=3.1,ni=3.4,w=wide,rx=250,ky=1.02,bowl=.6,jr=250,mid=.5,os=9,leg=.34)
nar={'I':146,'L':300,'T':352,'E':312,'F':302,'N':392,'M':508,'H':386,'V':402,'A':412,'Y':398,'K':402,'O':384,'D':384,'P':370,'R':386,'B':388,'U':380,'S':372,'G':384,'C':376,'W':600}
PE=dict(R=150,r=34,q=1.25,S=146,B=112,n=3.4,ni=4.2,w=nar,rx=150,ky=1.25,bowl=.54,jr=150,kc=1.75,kx=.0,kd=.86,sz=30,mid=.48,os=6,leg=.3,arm=.9,nd=1.0,vd=1.02,vf=.8,an=1.25,md=.86,mv=.8,wd=.9,wn=1.3)

# ---------- D: flared, cut letters ----------
W0=98
HX=(1,0)
def curveq(p,c,q,k=16): return [((1-t)**2*p[0]+2*t*(1-t)*c[0]+t*t*q[0],(1-t)**2*p[1]+2*t*(1-t)*c[1]+t*t*q[1]) for t in [i/k for i in range(k+1)]]
def fst(p,q,w,f0=1.32,f1=1.32,cut0=None,cut1=None):
    """a stroke with waist w, wider at the ends. cut: direction of the end cut, None = square"""
    dx,dy=q[0]-p[0],q[1]-p[1];d=math.hypot(dx,dy);dx/=d;dy/=d;nx,ny=-dy,dx
    def e(c,w,cut):
        if cut is None:return (c[0]+nx*w/2,c[1]+ny*w/2),(c[0]-nx*w/2,c[1]-ny*w/2)
        D=cut[0]*nx+cut[1]*ny;k=w/2/abs(D);s=1 if D>0 else -1;return (c[0]+cut[0]*k*s,c[1]+cut[1]*k*s),(c[0]-cut[0]*k*s,c[1]-cut[1]*k*s)
    a,b=e(p,w*f0,cut0);c,g=e(q,w*f1,cut1);k=26;L=[];R=[]
    for i in range(k+1):
        t=i/k;ww=w*(1+(f0-1)*max(0,1-t/.42)**2.1+(f1-1)*max(0,1-(1-t)/.42)**2.1)/2
        x,y=p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t;L.append((x+nx*ww,y+ny*ww));R.append((x-nx*ww,y-ny*ww))
    L[0],R[0]=a,b;L[-1],R[-1]=c,g
    return Polygon(L+R[::-1]).buffer(0)
def flare(ch):
    w=W0;t=w*.62;T=t/2;x=w*.67
    stem=lambda x,s=1:fst((x,0),(x,H),w*s,1.34,1.34)
    ar=lambda x0,x1,y,s=1,v=0:fst((x0,y),(x1,y),t*s,1,1.95,None,(math.sin(math.radians(v)),math.cos(math.radians(v))))
    def bowl(x0,X,y0,y1,k=1.12,s=1.02):
        cy=(y0+y1)/2;ry=(y1-y0)/2;c=X-ry*k;return U(rect(x0,y0,c,y1),sell(c,cy,X-c,ry,2.1).intersection(rect(c,-60,X+9,H+60))).difference(U(rect(x0,y0+t,c,y1-t*.9),sell(c,cy,X-c-w*s,ry-t*.95,2.1).intersection(rect(c,-60,X,H+60))))
    if ch=='I':return stem(x)
    if ch=='F':return U(stem(x),ar(x,408,T+4,1,-8),ar(x,350,H*.475))
    if ch=='E':return U(stem(x),ar(x,418,T+4,1,-8),ar(x,362,H*.475),ar(x,436,H-T-4,1,10))
    if ch=='L':return U(stem(x),ar(x,424,H-T-4,1,10))
    if ch=='T':return U(stem(276),fst((0,T+4),(552,T+4),t,1.95,1.95,(-.13,.99),(.13,.99)))
    if ch=='H':return U(stem(x),stem(556),fst((x,H*.475),(556,H*.475),t*.95,1,1))
    if ch=='N':
        r=592;return U(fst((56,0),(56,H),w*.66,1.5,1.45),fst((r-46,0),(r-46,H),w*.66,1.5,1),poly((4,0),(4+w*1.46,0),(r-46+w*.33,H*.97),(r-46+w*.33,H*1.014),(r-46-w*.42,H*1.014)))
    if ch=='M':
        W=760;c=W/2;return U(fst((78,0),(46,H),w*.66,1.0,1.5,HX,HX),fst((W-84,0),(W-58,H),w*1.0,1.0,1.34,HX,HX),poly((78-w*.33,0),(78+w*1.0,0),(c+w*.36,H*.86),(c-w*.36,H*.86)),poly((W-84-w*.12,0),(W-84+w*.5,0),(c+w*.34,H*.86),(c-w*.14,H*.86)))
    if ch=='O':
        c=372;return sell(c,H/2,c,H/2+12,2.06).difference(af.rotate(sell(c,H/2,c-w*1.08,H/2+12-t*.92,2.02),-14,origin=(c,H/2)))
    if ch=='D':return U(bowl(x,660,4,H-4,1.04,1.06),stem(x))
    if ch=='B':return U(bowl(x,424,4,H*.485),bowl(x,470,H*.485-t*.9,H-4),stem(x))
    if ch in'PR':
        y1=H*.545 if ch=='P' else H*.525;g=U(bowl(x,462,4,y1),stem(x))
        if ch=='R':g=U(g,Polygon(curveq((232,y1-t*.7),(372,H*.80),(560,H*.985),20)+[(560,H),(430,H)]+curveq((430,H),(300,H*.83),(150,y1-t*.4),20)).buffer(0))
        return g
    if ch=='U':
        a,b=62,540;ry=250;cy=H+6-ry-t*.5
        def wf(s,dx,dy):
            k=min(1,max(0,(s-.42)/.2));v=w*(1-.34*k);return math.hypot(v*dy,t*dx)*(1+.34*max(0,1-s/.2)**2.1+.5*max(0,1-(1-s)/.2)**2.1)
        return stroke([(a,0),(a,cy)]+arc((a+b)/2,cy,(b-a)/2,ry,180,0,2.2,60)+[(b,0)],w,wf=wf)
    if ch=='V':
        W=640;return U(fst((w*.70,0),(W/2+2,H),w*1.06,1.34,.6,HX,HX),fst((W-w*.52,0),(W/2+4,H),w*.62,1.55,.8,HX,HX))
    if ch=='W':
        def v(o,W):return U(fst((o+w*.70,0),(o+W/2+2,H),w*1.0,1.34,.6,HX,HX),fst((o+W-w*.52,0),(o+W/2+4,H),w*.62,1.55,.8,HX,HX))
        return U(v(0,520),v(376,520))
    if ch=='A':
        W=650;return U(fst((w*.5,H),(W/2+4,0),w*.62,1.55,.8,HX,HX),fst((W/2,0),(W-w*.7,H),w*1.06,.7,1.34,HX,HX),fst((W*.22,H*.655),(W*.76,H*.655),t*.92,1,1))
    if ch=='Y':
        W=600;j=H*.55;return U(fst((W/2,j-20),(W/2,H),w,1,1.34),fst((w*.68,0),(W/2-4,j+30),w*1.02,1.34,.9,HX,None),fst((W-w*.5,0),(W/2+12,j+22),w*.62,1.55,1,HX,None))
    if ch=='K':return U(stem(x),fst((x+20,H*.56),(470,0),w*.6,1,1.6,None,HX),Polygon(curveq((190,H*.36),(350,H*.74),(570,H*.985))+[(570,H),(430,H)]+curveq((430,H),(270,H*.76),(118,H*.46))).buffer(0))
    if ch=='S':
        X=430;c=X/2;tt=-10+T;bb=H+10-T;m=H*.485;r1=(m-tt)/2;r2=(bb-m)/2;rx1=c-w*.62;rx2=c-w*.46
        pts=arc(c+6,tt+r1,rx1,r1,-28,-90,2,14)+arc(c+6,tt+r1,rx1,r1,-90,-180,2,20)[1:]+curveq((c+6-rx1,tt+r1),(c+6-rx1,m-r1*.35),(c,m),14)[1:]+curveq((c,m),(c+rx2,m+r2*.38),(c+rx2,m+r2),14)[1:]+arc(c,m+r2,rx2,r2,0,90,2,20)[1:]+arc(c,m+r2,rx2,r2,90,152,2,14)[1:]
        return stroke(pts,w,wf=lambda s,dx,dy:(t+(w*1.1-t)*math.exp(-((s-.5)/.2)**2))*(1+.75*max(0,1-s/.13)**1.8+.75*max(0,1-(1-s)/.13)**1.8))
    if ch in'GC':
        c=360;rx=c-w*.52;ry=H/2+10-T;pts=arc(c,H/2,rx,ry,-40,-180,2.05,60)+arc(c,H/2,rx,ry,180,62 if ch=='G' else 42,2.05,50)[1:]
        g=stroke(pts,w,wf=lambda s,dx,dy:math.hypot(w*1.06*dy,t*dx)*(1+.7*max(0,1-s/.1)**1.8+(.35*max(0,1-(1-s)/.1)**1.8 if ch=='C' else 0)));return U(g,fst((590,H*.53),(590,H*.93),w,1.34,1.05)) if ch=='G' else g
    raise KeyError(ch)

# ---------- B: drafting lines ----------
def draft(ch,w=36,o=46,pt=True):
    L=lambda a,b,e=o:bar(a,b,w,e)
    ring=lambda cx,cy,r:Point(cx,cy).buffer(r+w/2,quad_segs=48).difference(Point(cx,cy).buffer(r-w/2,quad_segs=48))
    half=lambda cx,cy,r,a0,a1:stroke(arc(cx,cy,r,r,a0,a1,2,60),w)
    b=H*.5;V=L((0,0),(0,H))
    if ch=='I':return V
    if ch=='F':return U(V,L((0,0),(330,0)),L((0,b),(250,b)))
    if ch=='E':return U(V,L((0,0),(330,0)),L((0,b),(250,b)),L((0,H),(330,H)))
    if ch=='L':return U(V,L((0,H),(330,H)))
    if ch=='T':return U(L((220,0),(220,H)),L((0,0),(440,0)))
    if ch=='H':return U(V,L((440,0),(440,H)),L((0,b),(440,b)))
    if ch=='N':return U(V,L((470,0),(470,H)),L((0,0),(470,H)))
    if ch=='M':return U(V,L((560,0),(560,H)),L((0,0),(280,H*.8)),L((560,0),(280,H*.8)))
    if ch=='W':return U(L((0,0),(180,H)),L((370,0),(180,H)),L((370,0),(560,H)),L((740,0),(560,H)))
    if ch=='O':return U(ring(b,b,b),Point(b,b).buffer(w*1.2) if pt else None)
    if ch in'PRB':
        r=b*(.54 if ch!='B' else .5);x=170;g=U(V,L((0,0),(x,0)),L((0,2*r),(x,2*r)),half(x,r,r,-90,90))
        if ch=='R':g=U(g,L((x-20,2*r),(x+r*.96,H)))
        if ch=='B':g=U(g,half(x+20,H-b/2,b/2,-90,90),L((0,H),(x+20,H)),bar((x,b),(x+20,b),w))
        return g
    if ch=='U':return U(bar((0,-o),(0,H-220),w),bar((440,-o),(440,H-220),w),half(220,H-220,220,0,180))
    if ch=='V':return U(L((0,0),(240,H)),L((480,0),(240,H)))
    if ch=='A':return U(L((0,H),(250,0)),L((500,H),(250,0)),L((80,H*.68),(420,H*.68)))
    if ch=='Y':return U(L((0,0),(220,H*.52)),L((440,0),(220,H*.52)),bar((220,H*.52-o),(220,H+o),w))
    if ch=='K':return U(V,L((380,0),(0,H*.6)),L((115,H*.42),(400,H)))
    if ch=='D':return U(V,L((0,0),(170,0)),L((0,H),(170,H)),half(170,b,b,-90,90))
    if ch=='S':
        r=H*.255;R=b-r;c=R;return stroke(arc(c,r,r,r,-22,-180,2,40)+arc(c,r,r,r,180,90,2,30)[1:]+arc(c,H-R,R,R,-90,90,2,50)[1:]+arc(c,H-R,R,R,90,158,2,30)[1:],w)
    if ch=='C':return half(b,b,b,-44,-316)
    if ch=='G':return U(half(b,b,b,-42,-360),bar((b*1.02,b),(H+o,b),w))
    raise KeyError(ch)

# ---------- C: tape ----------
def strip(a,b,w=150,ea='c',eb='c',j=0):
    """ends: c straight, t the dispenser's teeth, or a number = slanted cut in degrees"""
    ang=math.atan2(b[1]-a[1],b[0]-a[0])
    if j:
        m=((a[0]+b[0])/2,(a[1]+b[1])/2);R=math.radians(j);r=lambda p:(m[0]+(p[0]-m[0])*math.cos(R)-(p[1]-m[1])*math.sin(R),m[1]+(p[0]-m[0])*math.sin(R)+(p[1]-m[1])*math.cos(R));a,b=r(a),r(b);ang+=R
    def end(p,e,an):
        c,s=math.cos(an),math.sin(an)
        if e=='t':
            n=9;return [(p[0]+c*(17 if i%2 else 0)-s*(-w/2+w*i/(2*n)),p[1]+s*(17 if i%2 else 0)+c*(-w/2+w*i/(2*n))) for i in range(2*n+1)]
        k=0 if e=='c' else math.tan(math.radians(e))*w/2
        return [(p[0]-k*c+s*w/2,p[1]-k*s-c*w/2),(p[0]+k*c-s*w/2,p[1]+k*s+c*w/2)]
    return Polygon(end(b,eb,ang)+end(a,ea,ang+math.pi)).buffer(0)
def tape(ch,rnd):
    w=148;h=w/2;j=lambda a=1.1:rnd.uniform(-a,a);S=lambda a,b,ea='c',eb='c',jj=None,ww=w:strip(a,b,ww,ea,eb,j() if jj is None else jj)
    v=lambda x,ea='c',eb='c':S((x,-6),(x,H+6),ea,eb,j(.5));m=H*.49
    if ch=='I':return [v(h,'t','c')]
    if ch=='F':return [v(h,'c','t'),S((-16,h),(450,h),'c','t'),S((8,m),(392,m),'c',6)]
    if ch=='E':return [v(h),S((-14,h),(442,h),'c',-5),S((10,m),(396,m),'c','t'),S((-10,H-h),(462,H-h),4,'t')]
    if ch=='L':return [v(h,'t','c'),S((-14,H-h),(430,H-h),'c','t')]
    if ch=='T':return [S((236,20),(236,H+6),'c','t',.6),S((-6,h),(480,h),'t',-6)]
    if ch=='H':return [v(h,'t','c'),v(500-h,'c','t'),S((-16,m),(518,m),'c',5)]
    if ch=='N':return [S((h+4,20),(516-h,H-20),'c','c',0,w*.94),v(h,'t','c'),v(520-h,'c','t')]
    if ch=='M':return [S((h+16,16),(330,H*.80),'c','c',0,w*.86),S((644-h,16),(330,H*.80),'c','c',0,w*.86),v(h,'c','t'),v(660-h,'t','c')]
    if ch=='W':return [S((h+4,-4),(214,H+4),12,8,0,w*.95),S((394,40),(222,H+4),-10,-10,0,w*.9),S((394,40),(560,H+4),10,10,0,w*.95),S((776-h,-4),(566,H+4),-12,-10,0,w*.95)]
    if ch=='O':return [v(h),v(506-h),S((-14,h),(520,h),'t','c'),S((-10,H-h),(516,H-h),'c','t')]
    if ch=='C':return [v(h),S((-14,h),(456,h),'c','t'),S((-10,H-h),(470,H-h),4,'t')]
    if ch=='U':return [v(h,'t','c'),v(500-h,-6,'c'),S((-12,H-h),(514,H-h),'c','t')]
    if ch=='D':return [S((330,30),(462,196),'c','c',0,w*.9),S((462,H-196),(330,H-30),'c','c',0,w*.9),S((506-h,150),(506-h,H-150),'c','c'),v(h,'t','c'),S((-14,h),(352,h),'c',30,0),S((-14,H-h),(352,H-h),'c',-30,0)]
    if ch in'PR':
        q=H*.56;g=[v(h,'c','t' if ch=='P' else 'c'),S((478-h,8),(478-h,q+h-8),'c','c')]
        if ch=='R':g.insert(0,S((262,q-20),(446,H+4),'c',-22,0))
        return g+[S((-14,h),(490,h),'t','c'),S((6,q),(486,q),'c','t')]
    if ch=='B':return [v(h),S((452-h,10),(452-h,m),'c','c'),S((496-h,m),(496-h,H-10),'c','c'),S((-14,h),(462,h),'t','c'),S((6,m),(478,m),'c',8),S((-12,H-h),(508,H-h),'c','t')]
    if ch=='V':return [S((h+6,-4),(262,H-10),12,12,0),S((520-h-6,-4),(258,H+6),-12,-14,0)]
    if ch=='A':return [S((h+2,H+4),(268,4),12,12,0),S((534-h-2,H+4),(268,-6),-12,-12,0),S((120,H*.67),(420,H*.67),'c','t',.8,w*.82)]
    if ch=='Y':return [S((250,H*.42),(250,H+6),'c','t',.6),S((h+4,-4),(262,H*.52),16,'c',0),S((500-h-4,-4),(226,H*.55),-16,'c',0)]
    if ch=='K':return [S((476-h*.6,-2),(110,H*.60),-22,'c',0),S((196,H*.34),(478-h*.4,H+4),'c',-16,0),v(h,'t','c')]
    if ch=='S':return [S((h,h),(h,m+30),'c','c'),S((474-h,m-30),(474-h,H-h),'c','c'),S((-10,h),(476,h),'c','t'),S((-6,m),(486,m),'t','c'),S((-8,H-h),(484,H-h),'t','c')]
    if ch=='G':q=H*.52;return [v(h),S((500-h,q-20),(500-h,H-10),'c','c'),S((-12,h),(494,h),'c','t'),S((232,q),(512,q),'t','c'),S((-10,H-h),(510,H-h),4,'c')]
    raise KeyError(ch)

# ---------- spacing: the same open area between every pair ----------
def prof(g,side,N=36):
    x0,y0,x1,y1=g.bounds;o=[]
    for i in range(N):
        y=H*(i+.5)/N;s=g.intersection(box(x0-9,y-6,x1+9,y+6));o.append(None if s.is_empty else (s.bounds[0] if side=='l' else s.bounds[2]))
    return o
def space(gl,gap,cap,chars='',adj={}):
    xs=[]
    for i,g in enumerate(gl):
        if i==0:xs.append(-g.bounds[0]);continue
        r,l=prof(gl[i-1],'r'),prof(g,'l');ar=max(v for v in r if v is not None);al=min(v for v in l if v is not None)
        d=[min(cap,ar-(v if v is not None else -1e9))+min(cap,(z if z is not None else 1e9)-al) for v,z in zip(r,l)]
        k=gap-sum(d)/len(d)*.86+adj.get(chars[i-1:i+1],0);k=max(k,-min(d)+gap*.28);xs.append(xs[-1]+ar+k-al)
    return xs
