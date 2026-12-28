from logos import *
from PIL import Image,ImageDraw
import sys
def dr(img,g,ox,oy,k,fill,bg):
    d=ImageDraw.Draw(img);gs=g if isinstance(g,list) else [g]
    for g in gs:
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            if p.geom_type!='Polygon':continue
            d.polygon([(ox+x*k,oy+y*k) for x,y in p.exterior.coords],fill=fill)
            for h in p.interiors:d.polygon([(ox+x*k,oy+y*k) for x,y in h.coords],fill=bg)
OWN={'A':'Static','B':'Low Ground','C':'One Way','D':'Nine Home','E':'Breakline'}
im=Image.new('RGB',(2800,2900),'white');y=40
for k in 'ABCDE':
    e=word(k,OWN[k]);v=e['vb'];s=min(1650/v[2],430/v[3])
    for r,g in e['raw']:
        if k=='C' and r!='mono':continue
        dr(im,g,40-v[0]*s,y-v[1]*s,s,'black','white')
    for j,z in enumerate((0,32,16)):
        q=syms(k,z)
        for r,g in q:
            if k=='C' and r!='mono':continue
            dr(im,g,1780+j*340,y+60,.3,'black','white')
    y+=560
im.resize((1400,1450),Image.LANCZOS).save('/tmp/logos.png')
