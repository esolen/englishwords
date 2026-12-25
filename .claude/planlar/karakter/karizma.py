import sys; sys.dont_write_bytecode=True
from dedektif import *
def kaslar(sag=0,d='#5a3420'):
    K='M282 163q-20-17-52-9l1 8q28-5 47 6z'
    return f'<g transform="translate(400 0) scale(-1 1)">{pth(K,d,d,3)}</g><g transform="translate(0 {-sag}) rotate({sag*.3} 252 158)">{pth(K,d,d,3)}</g>'
SAKAL=''.join(ln(q,'#fffaf0',3.5,.95) for q in('M170 272l-5 9','M184 279l-3 9','M200 281v9','M216 279l3 9','M230 272l5 9'))
o.ARM['sapka']=('M256 304Q344 306 312 186',311,184,-35)
def yakakalkik(c,l,d): return ikiz(pth('M246 262l44-12q8 26-14 54l-44-16z',l,d))
P=lambda c,**k: dict(kasli=False,pembe=0,kol_c=(c[0],c[2],c[1]),**k)
V=[('Şirin ama ağırbaşlı','Yüz küçüldü, gözler sakinleşti; gülüşü duruyor',ciz('r1','findik',kafa=.9,sol='bel',sag='yukari',arac=harfli('A'),goz_=('kar5','kar5'),agiz='gul',sapka=kasket2('r1',*Kh),yuz=kaslar(4),giysi=yelek2('r1','#6d5a45','#a89272','#2f2418'),yaka=palto(*Dv,kemerli=False)+atki2(*BK[0],BK[1]),ayak=B(Bt,'#a07a58'),**P(Dv))),
('Kendinden emin','Bir kaşı kalkık, yandan gülümsüyor',ciz('r2','findik',kafa=.84,sol='bel',sag='yukari',arac=harfli('A'),goz_=('kar10','kar6'),bak=(3,0),agiz='yan',sapka=kasket2('r2',*Kh),yuz=kaslar(13),giysi=yelek2('r2','#6d5a45','#a89272','#2f2418'),yaka=palto(*Dv)+atki2(*BK[0],BK[1]),ayak=B(Bt,'#a07a58'),egik=-5,**P(Dv))),
('Film dedektifi','Fötr şapkasıyla selam veriyor',ciz('r3','findik',kafa=.84,sol='bel',sag='sapka',goz_=('kar11','kar8'),bak=(3,1),agiz='yan',sapka=fotr('#8a6a49','#bd9870','#3d2817','#d9604c'),yuz=kaslar(10),giysi=yelek2('r3','#6d5a45','#a89272','#2f2418'),yaka=palto(*Dv)+atki2(*BK[0],BK[1]),ayak=B(Bt,'#a07a58'),egik=4,**P(Dv))),
('Usta dedektif','Daha olgun: koyu kürk, gri fötr, göz kırpıyor',ciz('r4','cikolata',kafa=.84,sol='bel',sag='yukari',arac=harfli('A'),goz_=('kar9','kirp'),bak=(2,0),agiz='yan',sapka=fotr(*Gr,'#d9604c'),yuz=kaslar(3,'#2a1810'),giysi=yelek2('r4','#4a5564','#8593a5','#1c232d'),yaka=palto(*Dv)+atki2(*BK[0],BK[1]),ayak=B(Bt,'#a07a58'),egik=-5,**P(Dv)))]
if __name__=='__main__': sayfa('r.html','Daha karizmatik dedektif',V)
