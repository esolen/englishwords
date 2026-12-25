import sys,math; sys.dont_write_bytecode=True
from dedektif import *
import dedektif as D0
BY={'ince':('M200 240c14-6 29-3 43 4 17 8 33 3 37-11 3-11-6-17-13-12 4-13 24-10 24 9 0 23-26 33-50 24-16-6-28-6-41-4z','M212 243q16-1 30 7 18 8 36-2'),
'pala':('M200 236c14-9 34-7 48 4 14 10 28 6 31-6 2-9-5-15-12-12 6-13 29-9 28 12-1 27-28 40-54 34-19-4-29-13-41-15z','M210 242q20-4 36 9 20 12 38-2M212 249q14 1 26 10'),
'burma':('M200 237c16-8 34-4 48 3 18 7 34-8 42-36 10 34-4 64-38 66-22 1-36-13-52-18z','M210 242q18-2 34 8 22 10 40-14M214 249q12 3 24 10'),
'minik':('M200 239c10-7 24-4 31 3 7 6 14 3 16-5 6 15-5 25-20 23-12-2-18-9-27-10z','M210 244q12 0 20 7')}
def biyik(tur,don=0,k=('#5a3420','#2e180d','#a06a45')):
    p,h=BY[tur]; g=pth(p,k[0],k[1],3.2)+ln(h,k[2],3,.8)
    return f'<g transform="translate(400 0) scale(-1 1)">{g}</g><g transform="rotate({don} 236 246)">{g}</g>'
def kl(i,tur='pala',don=0,**k): return klasik(i,yuz=biyik(tur,don),**k)
C=('#8a5a38','#4a2a16','#c99468')
S=[('A · Kıvrık ve ince','Uçları içe dönük, kibar',kl('m1','ince',sag='yukari',arac=harfli('A'))),
('B · Gür Osmanlı bıyığı','Kalın, uçları kıvrılmış',kl('m2','pala',sag='yukari',arac=harfli('A'))),
('C · Burma bıyık','Uçları yukarı kalkık, iddialı',kl('m3','burma',sag='yukari',arac=harfli('A'))),
('D · Minik bıyık','Küçücük, en şirini',kl('m4','minik',sag='yukari',arac=harfli('A')))]
def kare(t):  # 0..1 : bıyık burma hareketi
    s=lambda a,b:(lambda x:x*x*(3-2*x))(min(1,max(0,(t-a)/(b-a))))
    u=s(.16,.30)-s(.76,.92); tw=1 if .30<=t<=.76 else 0; f=(t-.30)/.46
    bur=tw*math.sin(f*math.pi*6)*(1-abs(2*f-1)**6)
    hx=270+(297-270)*u+34*math.sin(math.pi*u)+bur*4; hy=356+(240-356)*u-abs(bur)*5; cx=322+(340-322)*u; cy=334
    o.ARM['kare']=(f'M256 304Q{cx:.1f} {cy} {hx:.1f} {hy:.1f}',hx,hy,-70*u+bur*22)
    # el yukarıdayken parmaklar bıyığın ucunu tutar
    return kl('a','pala',don=-bur*9-2*tw,sol='bel',sag='kare',arac='<g/>' if u>.25 else '',goz_=('ac','kirp' if tw and .18<f<.86 else 'ac'),kas=-5*u,agiz='yan' if u>.4 else 'gul',egik=-3-3*u)
if __name__=='__main__':
    import json
    sayfa('b1.html','Dedektife Osmanlı bıyığı',S,False)
    N=44; json.dump([kare(n/N) for n in range(N)],open('kareler.json','w'))
