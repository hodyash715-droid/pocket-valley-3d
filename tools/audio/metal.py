# The sound of metal blows, worked out from scratch: struck bars and plates as sums of ringing partials, a ratchet and a thud. Nothing recorded.
import numpy as np, wave
R=44100; rng=np.random.default_rng(7)
def env(n,a,d): t=np.arange(n)/R; return np.minimum(1,t/a)*np.exp(-t/d)
def ring(dur,f0,ratios,amps,decays,detune=0.002):
    n=int(dur*R); t=np.arange(n)/R; y=np.zeros(n)
    for r,a,d in zip(ratios,amps,decays):
        for k in (1-detune,1+detune*rng.uniform(.4,1)): y+=a*.5*np.sin(2*np.pi*f0*r*k*t+rng.uniform(0,6.28))*np.exp(-t/d)
    return y*np.minimum(1,t/.0006)
def noise(dur,lo,hi,d,a=.001):
    n=int(dur*R); x=np.fft.rfft(rng.normal(size=n)); f=np.fft.rfftfreq(n,1/R); x*=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**4); y=np.fft.irfft(x,n); return y/np.abs(y).max()*env(n,a,d)
def mix(dur,*parts):
    y=np.zeros(int(dur*R))
    for at,g,p in parts:
        i=int(at*R); m=min(len(p),len(y)-i); y[i:i+m]+=g*p[:m]
    return y
BAR=[1,2.756,5.404,8.933,13.34]; PLATE=[1,1.52,2.31,3.18,4.27,5.66,7.4,9.8]
def clang(f,dur,g=1,hard=1): return g*(ring(dur,f,PLATE,[1,.8,.7,.55,.5,.35,.3,.2],np.array([.62,.5,.36,.26,.2,.14,.1,.07])*dur/1.2)+.55*ring(dur,f*2.13,BAR,[.8,.6,.4,.25,.12],np.array([.5,.3,.18,.1,.06])*dur/1.2)+hard*.9*noise(dur,1800,9000,.018)+.9*noise(dur,60,420,.07)+.8*ring(dur,92,[1,1.6],[1,.4],[.09,.05]))
def ratchet(dur,rate0,rate1,f=1900):
    parts=[]; t=.0; 
    while t<dur-.05:
        k=t/dur; parts.append((t,.55*(.5+.5*k),ring(.07,f*rng.uniform(.94,1.06)*(1+.25*k),BAR[:3],[1,.5,.3],[.012,.008,.005])+.5*noise(.07,2500,9000,.006))); t+=1/(rate0+(rate1-rate0)*k)
    return mix(dur,*parts)
def servo(dur,lo,hi):
    n=int(dur*R); t=np.arange(n)/R; w=noise(dur,500,3800,9,.05); s=np.sin(np.pi*np.minimum(1,t/dur))**.7; f=lo+(hi-lo)*(t/dur)**1.6; ph=2*np.pi*np.cumsum(f)/R
    return s*(.35*w+.22*np.sign(np.sin(ph))*.35+.18*np.sin(ph*2.01))
takes=[('cast',mix(.72,(0,1,ratchet(.5,22,46)),(.02,.5,servo(.68,140,420)))),('cast',mix(.66,(0,1,ratchet(.42,30,54,2300)),(.03,.5,servo(.6,170,520)))),
('hit',mix(1.45,(0,1,clang(310,1.4)),(.07,.35,clang(520,.9,1,.5)),(.0,.5,ratchet(.22,30,18,1500)))),('hit',mix(1.7,(0,1.05,clang(236,1.65)),(.055,.4,clang(405,1.0,1,.6)))),('hit',mix(1.2,(0,.95,clang(388,1.15)),(.09,.4,clang(655,.8,1,.4)),(.17,.2,clang(840,.5,1,.3))))]
out=[]; at=.03; cur=[np.zeros(int(.03*R))]; spec={'cast':[],'hit':[]}
for k,y in takes:
    y=y/np.abs(y).max()*(.62 if k=='cast' else .9); y=np.tanh(y*1.25)/np.tanh(1.25); m=int(.03*R); y[-m:]*=np.linspace(1,0,m)
    spec[k].append([round(at,3),round(len(y)/R,3)]); cur+= [y,np.zeros(int(.06*R))]; at+=len(y)/R+int(.06*R)/R
y=np.concatenate(cur); w=wave.open('metal.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((y*32000).astype('<i2').tobytes()); w.close(); print(spec,at)
