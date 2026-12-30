import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from syn import *
B=((30,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,14000))
def dec(f,n,off=N(.5)):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).T.astype(float);return x[:,off:off+n],x
def sg(x,w=4096):
    o=[];h=np.hanning(w)
    for c in x:o.append(np.array([abs(np.fft.rfft(c[i:i+w]*h))**2 for i in range(0,len(c)-w,w)]))
    return np.array(o)
def compare(y,z,name):
    q=np.fft.rfftfreq(4096,1/SR);A,C=sg(y),sg(z);r=[];d=[]
    for a,b in B:
        m=(q>=a)&(q<b);p,k=A[:,:,m].sum(2),C[:,:,m].sum(2);r.append(10*np.log10(k.sum()/p.sum()));e=p>p.max()*1e-4;d.append(np.abs(10*np.log10((k[e]+1e-9)/(p[e]+1e-9))).mean())
    print(name,'level change by band dB:',' '.join('%d:%+.1f'%(b[0],v) for b,v in zip(B,r)),'| moment by moment:',' '.join('%.1f'%v for v in d),'| L/R corr %.2f -> %.2f'%(np.corrcoef(y)[0,1],np.corrcoef(z)[0,1]),'| lufs %.1f -> %.1f'%(lufs(y),lufs(z)))
if __name__=='__main__':
    y=np.load(D+'loop.npy').astype(float);n=y.shape[1]
    for k in sys.argv[1:]:
        z,full=dec(D+f'loop-{k}.ogg',n);compare(y,z,k+'k')
        a=full[:,N(.5)+n-200:N(.5)+n];b=full[:,N(.5):N(.5)+200];j=np.concatenate([a,b],1).mean(0);inner=np.abs(np.diff(z.mean(0)));print('   seam: step %.4f, typical %.4f, 99 %% %.4f; before and after the wrap the codec differs by %.4f'%(abs(j[200]-j[199]),inner.mean(),np.quantile(inner,.99),np.abs(full[:,N(.5)+n:N(.5)+n+200]-b).max()))
