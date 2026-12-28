from sheet2 import *
im=Image.new('RGB',(3600,1500),'white')
for j,P in enumerate((PA,PE)):
    x=20
    for c in 'BRPDOUG':
        g=grot(c,P);dr(im,g,x,20+j*740,.95 if j else .62,'black','white');x+=(g.bounds[2]*(.95 if j else .62)+40)
im.resize((1800,750),Image.LANCZOS).save('/tmp/z2.png')
