from PIL import Image,ImageEnhance,ImageOps
import numpy as np,os
C='clean/';S='../shots/';os.makedirs('img',exist_ok=True)
def sv(im,n,w,q=58):
    im=im.convert('RGB');h=round(im.height*w/im.width);im.resize((w,h),Image.LANCZOS).save(f'img/{n}.jpg',quality=q,optimize=True,progressive=True);print(n,w,h,os.path.getsize(f'img/{n}.jpg')//1024,'kB')
o=lambda f:Image.open(f).convert('RGB')
def cr(im,x,y,w,h):return im.crop((x,y,x+w,y+h))
def lev(im,lo,hi,sat=1,tint=None):
    a=np.asarray(im).astype(float);g=a.mean(2,keepdims=True);a=g+(a-g)*sat;a=lo+a/255*(hi-lo)
    if tint:a=a*np.array(tint)
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))
sv(cr(o(C+'tur04lave_inna.jpg'),0,0,1280,660),'At',1280,56)
sv(cr(o(C+'tur02jakta.jpg'),0,40,1280,600),'Ao',760,46)
sv(cr(o(C+'daggry08storma.jpg'),420,60,860,480),'Ac',640,46)
sv(cr(o(C+'tur15brannc.jpg'),0,0,1280,640),'Bt',1280,72)
sv(cr(o(C+'daggry13linjac.jpg'),0,40,1280,520),'Bo',760,58)
sv(cr(o(S+'1_verksted.png'),640,0,800,560),'Ct',1000,80)
sv(cr(o(C+'tur11jakta.jpg'),380,60,900,560),'Co',760,46)
im=o(C+'daggry05loperc.jpg')
import cv2
m=np.zeros((720,1280),'uint8');m[225:300,425:500]=255;q=np.asarray(im)[...,::-1].copy();im=Image.fromarray(cv2.inpaint(q,m,9,cv2.INPAINT_TELEA)[...,::-1]);im=cr(im,40,20,1200,630)
a=np.asarray(im).astype(float)/255;a=np.power(a,.84);im=Image.fromarray((a*255).astype('uint8'));sv(lev(im,8,292,.62,(1.03,1.01,.98)),'Dt',1200,84)
sv(lev(cr(o(C+'daggry03blussc.jpg'),0,60,1280,560),18,262,.8),'Dc',760,58)
sv(cr(o(C+'daggry08storma.jpg'),0,40,1280,600),'Do',760,44)
sv(cr(o(C+'tur08veienc.jpg'),0,0,1280,720),'Et',1280,62)
sv(cr(o(C+'daggry18morgena.jpg'),0,40,1280,560),'Eo',760,46)
sv(cr(o(C+'tur19tallc.jpg'),200,60,1080,560),'R',760,56)
