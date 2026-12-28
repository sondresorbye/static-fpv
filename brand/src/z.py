from sheet2 import *
from PIL import Image
im=Image.new('RGB',(2400,1000),'white')
for j,z in enumerate((0,32,16)):dr(im,symA(z,1),40+j*400,60,.28,'black','white');dr(im,symA(z,2),1240+j*400,60,.28,'black','white')
x=40
for z,px in((32,32),(16,16)):
    for k in 'ABCDE':
        q=syms(k,z);t=Image.new('RGB',(1300,1300),'white')
        off={'A':(30,250)}.get(k,(150,150))
        for r,g in q:
            if k=='C' and r!='mono':continue
            dr(t,g,off[0],off[1],1 if k!='A' else 1,'black','white')
        im.paste(t.resize((px,px),Image.LANCZOS).resize((px*6 if px==32 else px*12,)*2,Image.NEAREST),(x,700));x+=215
im.resize((1200,500)).save('/tmp/z.png')
