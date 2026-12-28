import base64,json,re,os
from dirs import DIRS
p=open('page.html').read().replace('%%DIRS%%',DIRS).replace('%%LOGOS%%',open('logos.json').read()).replace('%%JS%%',open('page.js').read())
used=set(re.findall(r'%%IMG_(\w+)%%',p))
for n in used:
    d='data:image/jpeg;base64,'+base64.b64encode(open(f'img/{n}.jpg','rb').read()).decode()
    if p.count(f'%%IMG_{n}%%')>1:print('bilde brukt to ganger:',n)
    p=p.replace(f'%%IMG_{n}%%',d)
assert '%%' not in p;assert '—' not in p and '–' not in p
open('../merkevare.html','w').write(p);print(os.path.getsize('../merkevare.html')//1024,'kB',sorted(used))
