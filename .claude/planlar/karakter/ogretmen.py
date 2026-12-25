import sys; sys.dont_write_bytecode=True
from cesit2 import *
import cesit2 as c2, otter2 as o
# temiz gülüş: bıyığa benzeyen kıvrım yok
GUL='<path d="M176 246h48v16h-48z" fill="#fffdf8"/>'+'<path d="M179 250Q202 260 229 243Q230 276 205 278Q184 277 179 250z" fill="#8c2f2b" stroke="#4a2418" stroke-width="3.500" stroke-linejoin="round"/><path d="M190 268q14-10 29-1-5 9-14 9.500-10 0-15-8.500z" fill="#ff9d97"/><path d="M182 252Q203 260 227 246l-1 7Q204 266 184 258z" fill="#fff"/>'+ln('M200 238v14','#4a2418',4)
o_ciz=o.ciz
def cerceve(tur,dis,ic,w=4.5,y=197):
    if tur=='yuvarlak': g=f'<circle cx="148" cy="{y}" r="37"/><circle cx="252" cy="{y}" r="37"/>'; k=f'M185 {y-4}q15-9 30 0M111 {y-4}l-16-5M289 {y-4}l16-5'
    else: g=''.join(f'<path d="M{x-39} {y-27}q39-9 78 0 3 30-9 50-30 16-60 0-12-20-9-50z"/>' for x in(148,252)); k=f'M187 {y-14}q13-8 26 0M109 {y-16}l-15-4M291 {y-16}l15-4'
    A=lambda c,q:f'<g fill="none" stroke="{c}" stroke-width="{q}" stroke-linejoin="round" stroke-linecap="round">{g}<path d="{k}"/></g>'
    return A(dis,w+4)+A(ic,w)+ln(f'M126 {y-20}l-7 9M230 {y-20}l-7 9','#fff',4,.85)
ALT=('#7a4b12','#ffd062'); KOY=('#1d120c','#4a3226')
USTTE='<g transform="translate(200 116) rotate(-3) scale(.8) translate(-200 -197)">'+'<g fill="#dff1fb" opacity=".55"><circle cx="148" cy="197" r="37"/><circle cx="252" cy="197" r="37"/></g>'+cerceve('yuvarlak',*ALT,w=6)+'</g>'
def gomlek(kr,kd,kl): return pth('M100 250h200v170H100z','#fffdf8','#a9b8c8')+ln('M150 300v110M250 300v110','#c9d6e4',3)+pth('M190 304h20l-4 14h-12z',kr,kd,3)+pth('M194 318h12l12 62-18 18-18-18z',kr,kd,3)+ln('M192 344l20-8M189 362l24-9',kl,5)
YAKA=ikiz(pth('M202 290l44-20 14 22-36 30z','#fffdf8','#a9b8c8'))
def acikyelek(i,c,l,d): return ekose('y'+i,c,l,d)+gomlek('#d9604c','#7d2719','#ff9c88')+ikiz(pth('M222 270q14 50-14 96l4 60h100V250z',f'url(#ey{i})',d)+pth('M250 372h30v8h-30z',l,d,2.5))+'<circle cx="204" cy="384" r="5.500" fill="#ffd062" stroke="#a9762a" stroke-width="2"/>'
def tahta(): return '<g transform="translate(338 64) rotate(5)">'+pth('M-56-62h118v96h-118z','#b0713f','#4a2a14')+pth('M-46-52h98v76h-98z','#2f6b57','#1b4236',3)+'<text x="3" y="-12" text-anchor="middle" font-family="Outfit" font-weight="800" font-size="30" fill="#fff">word</text><text x="3" y="14" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="22" fill="#ffd062">kelime</text></g>'
TEB='<g transform="rotate(-24)">'+pth('M-6-46h12v44h-12z','#fff','#a9b8c8',3)+'</g>'
KIT='<g transform="translate(8 -30)">'+kitapk('#d9604c','#ff9c88','#7d2719')+'</g>'
def acikkitap(): return '<g transform="translate(-34 -6) rotate(4)">'+pth('M-52-28q28-12 52 4 24-16 52-4v50q-28-10-52 4-24-14-52-4z','#d9604c','#7d2719')+pth('M-46-32q26-10 46 5 20-15 46-5v46q-26-9-46 5-20-14-46-5z','#fffdf8','#a9b8c8',3)+ln('M0-26v44','#a9b8c8',3)+ln('M-36-18q14-4 26 2M-36-6q14-4 26 2M12-16q12-6 24-2M12-4q12-6 24-2','#8ea6bf',3.5)+'</g>'
def T(i,yuz,**k):
    d=dict(yuz=GUL+kas2(1,7)+yuz,bak=(2,0),egik=-4,goz_=('emin6','emin8'),agiz='yan',kasli=False); d.update(k); return K(i,Kh,Y0,Dv,Kr,'#fff0da',**d)
KP=o.kep('#1e4a78','#3672ab','#0e2238')
V=[('Klasik öğretmen','İnce altın gözlük, işaret çubuğu',T('t1',cerceve('yuvarlak',*ALT),arac=CUBUK)),
('Tahta başında','Elinde tebeşir, yanında kelime tahtası',T('t2','',arac=TEB,arka='',sag='yana',on='')),
('Kitaplı öğretmen','Koyu çerçeveli gözlük, kitap',T('t3',cerceve('kose',*KOY),arac=KIT)),
('Genç öğretmen','Palto yok: gömlek, kravat, ekose yelek',T('t4',cerceve('yuvarlak',*ALT),arac=CUBUK,giysi=acikyelek('t4','#7d5a3a','#c49a6a','#3a2412'),yaka=YAKA,kol_c=('#fffdf8','#a9b8c8','#e3ecf5'))),
('Gözlüğü şapkasında','Yüzü tamamen açık, küçük boyda en net',T('t5','',arac=CUBUK,sapka=kasket2('t5',*Kh)+USTTE)),
('Profesör','Kep ve gözlük, elinde kitap',T('t6',cerceve('yuvarlak',*ALT),arac=KIT,sapka=KP))]
ESKI=ln('M200 236v9M200 245q-10 11-22 3M200 245q16 16 36-3q3-2 2-6','#4a2418',4.5)
assert all(ESKI in v[2] for v in V)
V=[(a,b,c.replace(ESKI,'')) for a,b,c in V]
V[1]=(V[1][0],V[1][1],V[1][2].replace('<ellipse cx="206" cy="456"',tahta()+'<ellipse cx="206" cy="456"',1))
if __name__=='__main__':
    sayfa('o1.html','Öğretmenin 6 farklı hâli',V)

    kut=lambda c,w:f'<div style="width:{w}px">{c}</div>'
    open('ok.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT body{margin:0;width:1090px;background:#1f4468;padding:20px;box-sizing:border-box}div.r{display:flex;justify-content:space-around;margin-bottom:20px}svg{display:block;width:100%}</style>'+''.join('<div class="r">'+''.join(kut(c.replace('viewBox="0 -44 420 516"','viewBox="64 -20 280 306"') if y else c,w) for _,_,c in V)+'</div>' for y,w in((1,150),(1,64),(0,64))))
