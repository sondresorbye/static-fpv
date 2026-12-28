# Numbers against the real photo. python3 grade_num.py TAG [TAG..]
import sys,numpy as np
from PIL import Image
from skimage import color
from scipy.ndimage import gaussian_filter as gf
B={'ref':((.16,.33,.88,.68),(.05,.02,.75,.2)),'recon':((.05,.58,.55,.95),(.2,.05,.45,.3)),'field':((.1,.52,.6,.95),(.2,.05,.45,.3)),'low':((.1,.6,.6,.95),(.2,.05,.45,.3))}
def st(im,b):
    h,w=im.shape[:2];a=im[int(b[1]*h):int(b[3]*h),int(b[0]*w):int(b[2]*w)]
    a=np.dstack([gf(a[...,i],1.2) for i in range(3)]);hsv=color.rgb2hsv(a);lab=color.rgb2lab(a);L=lab[...,0];C=np.hypot(lab[...,1],lab[...,2]);q=lambda x:'/'.join('%.2f'%v for v in np.percentile(x,[5,50,95]))
    loc=np.sqrt(np.maximum(gf(L**2,6)-gf(L,6)**2,0)).mean();mid=(gf(L,4)-gf(L,30)).std();hue=np.hypot((gf(lab[...,1],3)-lab[...,1].mean()).std(),(gf(lab[...,2],3)-lab[...,2].mean()).std())
    return f"S {q(hsv[...,1])} sd {hsv[...,1].std():.2f} | V {q(hsv[...,2])} | L* {q(L)} | krom {C.mean():.0f} | lokal L {loc:.1f} mellom {mid:.1f} farge {hue:.1f}"
def go(n,f):
    im=np.asarray(Image.open(f).convert('RGB').resize((1280,720),Image.LANCZOS))/255.;g,s=B[n];print(n,'BAKKE',st(im,g));print(' '*len(n),'HIMMEL',st(im,s))
go('ref','/tmp/refimg/ekte.jpg')
import os
for t in sys.argv[1:]:
    print('---',t)
    for n in ('low','field','recon'):
        f=f'/tmp/grade/{t}/{n}.png'
        if os.path.exists(f):go(n,f)
