# Draws what the files from moments.py look like, before over after: python3 test/sound/spectra.py BEFORE_DIR AFTER_DIR OUTDIR
import sys,os,wave
import numpy as np,matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.signal import spectrogram
A,B,O=sys.argv[1:4];os.makedirs(O,exist_ok=True)
def read(f):
    w=wave.open(f);return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
for f in sorted(os.listdir(B)):
    if not f.endswith('.wav') or not os.path.exists(f'{A}/{f}'): continue
    fig,ax=plt.subplots(4,1,figsize=(13,10),sharex=True,gridspec_kw={'height_ratios':[1,3,1,3]})
    for j,(d,n) in enumerate([(A,'before'),(B,'after')]):
        x=read(f'{d}/{f}');m=x.mean(1);t=np.arange(len(m))/48000
        ax[j*2].plot(t[::20],x[::20,0],lw=.3,color='#2a78d6');ax[j*2].plot(t[::20],x[::20,1],lw=.3,color='#c0392b',alpha=.6);ax[j*2].set_ylim(-1,1);ax[j*2].set_ylabel(n)
        F,Tm,P=spectrogram(m,48000,nperseg=2048,noverlap=1536);ax[j*2+1].pcolormesh(Tm,F,10*np.log10(P+1e-13),vmin=-110,vmax=-35,cmap='magma',rasterized=True);ax[j*2+1].set_yscale('log');ax[j*2+1].set_ylim(40,20000);ax[j*2+1].set_ylabel('Hz')
    ax[0].set_title(f[:-4]+': wave (blue left, red right) and spectrum, before and after');ax[3].set_xlabel('seconds');fig.tight_layout();fig.savefig(f'{O}/{f[:-4]}.png',dpi=75);plt.close(fig)
