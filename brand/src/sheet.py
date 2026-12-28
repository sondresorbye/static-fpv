import sys,random
from letters import *
from PIL import Image,ImageDraw
def draw(img,g,ox,oy,k,fill):
    d=ImageDraw.Draw(img)
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon':continue
        d.polygon([(ox+x*k,oy+y*k) for x,y in p.exterior.coords],fill=fill)
        for h in p.interiors:d.polygon([(ox+x*k,oy+y*k) for x,y in h.coords],fill='white')
FN={'A':lambda c:grot(c,PA),'B':draft,'C':lambda c:unary_union(tape(c,random.Random(ord(c)))),'D':flare,'E':lambda c:grot(c,PE)}
if __name__=='__main__':
    im=Image.new('RGB',(2800,2500),'white');y=30
    for k,f in FN.items():
        for row in ['ABCDEFGHIKL','MNOPRSTUWY']:
            gl=[f(c) for c in row];xs=space(gl,{'A':90,'B':190,'C':95,'D':210,'E':62}[k],{'A':150,'B':170,'C':150,'D':200,'E':80}[k],row)
            for g,x in zip(gl,xs):draw(im,g,40+x*.28,y,.28,'black')
            y+=245
    im.resize((1400,1250),Image.LANCZOS).save('/tmp/alph.png')
