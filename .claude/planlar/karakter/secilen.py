import sys; sys.dont_write_bytecode=True
import otter2 as o
from dedektif import *
from otter2 import *
# Beğenilen büyük parlak göz; "emin" hâlinde yalnızca üst kapak biraz iner (uykulu değil, kararlı)
_goz=o.goz
def goz2(x,y,tur,f,bak=(0,0)):
    if not tur.startswith('emin'): return _goz(x,y,tur,f,bak)
    kp=int(tur[4:] or 9); s=1 if x>200 else -1; dis,ic=y-26+kp-1,y-26+kp+4   # iç uç biraz aşağıda
    L=f'M{x+s*29} {dis}Q{x+s*2} {dis-9} {x-s*27} {ic}'; n=f'{x}{kp}'
    return f'<clipPath id="u{n}"><path d="{L}V{y+40}H{x+s*29}z"/></clipPath><g clip-path="url(#u{n})">{_goz(x,y,"ac",f,bak)}</g>'+ln(L,'#2a1710',7)
o.goz=goz2
def kas2(a,b,c='#5a3519'): return ln(f'M124 {160-a}Q142 {146-a} 170 {158-a*.3:.1f}',c,8)+ln(f'M276 {160-b}Q258 {146-b} 230 {158-b*.3:.1f}',c,8)
SIRIT='<path d="M182 250q22 8 48-6 0 28-24 30-20 0-24-24z" fill="#8c2f2b" stroke="#4a2418" stroke-width="3" stroke-linejoin="round"/><path d="M190 266q14-9 30-1-5 9-14 9.500-11 0-16-8.500z" fill="#ff9d97"/><path d="M185 251q22 6 43-5l-1 8q-20 8-41 3z" fill="#fff"/>'+ln('M200 236v9M200 245q-10 11-22 3M200 245q16 13 34-4q3-3 3-7','#4a2418',4.5)
CUBUK='<g transform="rotate(16)">'+ln('M0 34V-118','#4a2a14',12)+ln('M0 34V-112','#b0713f',6)+ln('M0-112V-122','#fff',9)+ln('M0 22V34','#ffd062',9)+'</g>'
def K(i,kasket,yel,pal,atk,ser,ayak=None,**k):
    d=dict(sapka=kasket2(i,*kasket),giysi=yelek2(i,*yel),yaka=palto(*pal,kemerli=False)+atki2(*atk,ser),kol_c=(pal[0],pal[2],pal[1]),ayak=B(Bt,ayak or '#a07a58')); d.update(k); kr=d.pop('kurk','findik'); return ciz(i,kr,**d)
Y0=('#6d5a45','#a89272','#2f2418'); Mv=('#4a86c2','#8dbbe6','#17355a'); Sr=('#f4bf47','#ffe39a','#8a5f14'); Kr=BK[0]; Tk=('#2f9c95','#83d3c9','#0f4a48'); Kc=('#f1dfc0','#fffaf0','#8f744a')
EM=dict(goz_=('emin8','emin11'),agiz='yan',kasli=False)
V=[('Beğendiğiniz hâli','Neşeli yüz, büyüteç, ekose kasket',K('v1',Kh,Y0,Dv,Kr,'#fff0da',sag='yukari',arac=lens(16,-86,45,'',0,0))),
('Kendinden emin','Aynı yüz, kararlı bakış, bir kaşı kalkık',K('v2',Kh,Y0,Dv,Kr,'#fff0da',arac=lens(16,-86,45,'',0,0),yuz=SIRIT+kas2(0,8),bak=(3,0),egik=-5,**EM)),
('Öğretmen','Gözlük ve işaret çubuğu; ders anlatıyor',K('v3',Kh,Y0,Dv,Kr,'#fff0da',arac=CUBUK,yuz=SIRIT+kas2(2,6)+gozluk,egik=-4,**EM)),
('Deniz mavisi öğretmen','Uygulamanın renkleri: mavi palto, sarı atkı, kitap',K('v4',('#3f6fa3','#8dbbe6','#17355a'),('#39506b','#7f9cbb','#142233'),Mv,Sr,'#fffdf8',arac='<g transform="translate(8 -30)">'+kitapk('#d9604c','#ff9c88','#7d2719')+'</g>',yuz=SIRIT+kas2(0,7),bak=(2,0),egik=-4,**EM)),
('Harf avcısı','Büyüteçte harf, krem palto, turkuaz atkı',K('v5',('#8b6a48','#d2a878','#4f3420'),Y0,Kc,Tk,'#fffdf8',arac=harfli('A'),agiz='kahkaha')),
('Göz kırpan','Bordo palto, sıcak ve samimi',K('v6',('#8a4552','#d99aa4','#4c1520'),Y0,Bo,('#f3dfc0','#fffaf0','#a98a5e'),'#cf6f80',arac=lens(16,-86,45,'',0,0),goz_=('ac','kirp'),yuz=SIRIT+kas2(6,2),agiz='yan',kasli=False,egik=-6))]
if __name__=='__main__':
    sayfa('c1.html','Beğendiğiniz karakterin 6 hâli',V)
