import sys; sys.dont_write_bytecode=True
import otter2 as o
from otter2 import *
o.ARM['goz']=('M256 304Q336 336 306 272',306,272,-28); o.ARM['kutla']=('M256 304Q326 326 340 238',341,234,12); o.ARM['cene']=('M256 304Q318 350 262 300',258,296,-40)
o.ARM['asagi']=('M256 304Q312 330 304 374',304,376,0)
def ekose(i,c,l,d): return f'<defs><pattern id="e{i}" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="36" height="36" fill="{c}"/><path d="M0 9h36M9 0v36" stroke="{d}" stroke-width="9" opacity=".28"/><path d="M0 27h36M27 0v36" stroke="{l}" stroke-width="3.500" opacity=".8"/></pattern></defs>'
def golge(d): return pth(d,'#1a0d06','none',0,'opacity=".13"')
def kasket2(i,c,l,d,siper=None):
    K='M90 120C76 60 136 24 206 26c70 2 118 36 108 90-68 26-156 28-224 4z'
    s=siper or c
    return ekose(i,c,l,d)+pth(K,f'url(#e{i})',d)+golge('M90 120c70 24 158 20 224-4 4-20 0-38-10-52 2 26-18 40-104 42-60 2-96-4-112-16-2 10-2 20 2 30z')+''.join(ln(q,d,3,.5) for q in('M200 30c-32 22-46 56-46 92','M200 30c32 20 46 52 50 90','M196 30c-54 14-82 44-90 84','M206 30c52 10 80 38 92 76'))+ln('M112 82c14-24 38-38 66-44',l,10,.6)+f'<ellipse cx="202" cy="27" rx="11" ry="8" fill="{s}" stroke="{d}" stroke-width="3.500"/>'+pth('M100 112c62 24 142 24 204-2 22 24 2 42-26 38-46-14-108-14-156 0-28 4-46-14-22-36z',s,d)+ln('M126 134q74-18 148-2',l,6,.75)+ln('M114 142c50-18 124-18 172-2',d,2.5,.45)
def avci(i,c,l,d):
    s=ekose(i,c,l,d)+pth('M104 120C96 52 146 22 200 22s104 30 96 98q-96 28-192 0z',f'url(#e{i})',d)+ln('M200 24c-6 30-6 62 0 100',d,3,.5)
    s+=ikiz(pth('M298 118C304 70 272 36 208 34l4 30c36 6 52 24 54 58z',c,d)+ln('M284 104c0-28-18-46-50-54',l,6,.6))
    s+=pth('M200 36l-32-20q-10 16 0 34zM200 36l32-20q10 16 0 34z',l,d)+pth('M191 27h18v18h-18z',l,d)
    return s+pth('M92 114c66 24 150 24 216 0 24 26 0 44-28 38-48-14-112-14-160 0-28 6-52-12-28-38z',f'url(#e{i})',d)+ln('M122 138q78-20 156 0',l,5,.6)
def fotr(c,l,d,bant):
    return pth('M122 112C116 60 132 20 164 18c16 0 22 12 36 12s20-12 36-12c32 2 48 42 42 94z',c,d)+ln('M144 76c2-24 10-36 22-40',l,9,.8)+ln('M200 32c-6 18-6 32 0 46M172 40c-4 12-4 22 0 32M228 40c4 12 4 22 0 32',d,3,.4)+pth('M121 84q79 26 158 0v28q-79 26-158 0z',bant,d)+pth('M250 92l26-10 4 20-28 8z',bant,d,3)+pth('M50 104c22 10 46 12 74 8 50 14 102 14 152 0 28 4 52 2 74-8 2 38-62 52-150 52S48 142 50 104z',c,d)+ln('M74 126c30 14 74 18 126 18 40 0 74-4 100-12',l,7,.7)
def bere(c,l,d): return pth('M96 108C76 60 130 22 210 26c84 4 128 44 104 82-10 20-50 24-114 24s-94-4-104-24z',c,d)+ln('M118 82c16-22 42-34 74-36',l,10,.7)+pth('M104 106q96 34 196-2v18q-98 34-196 2z',l,d)+pth('M206 28c-2-10 2-18 10-20l6 4c-6 4-8 10-6 18z',c,d)+golge('M314 80c2 30-60 34-114 34-50 0-84-4-104-18 6 24 44 36 104 36 64 0 124-6 114-52z')
def palto(c,l,d,kemerli=True,pel=False):
    yan=pth('M246 266c34 18 58 80 64 156q-48 20-98 4l-4-96 26-54z',c,d)+ln('M282 330c10 28 14 56 16 84',d,3,.35)+ln('M226 344v72',l,5,.5)+pth('M250 374l34-6 4 14-35 7z',l,d,3)
    s=ikiz(yan)
    if kemerli: s+=ikiz(pth('M212 350q46 0 82-12l4 18q-40 14-86 14z',l,d,3))+pth('M176 346h26v28h-26z','#ffd062','#a9762a')+pth('M183 354h12v12h-12z',l,'#a9762a',2.5)
    s+=ikiz(pth('M240 262l30 14-22 60-36 22-4-30z',l,d)+ln('M250 286l-26 44',d,2.5,.35))
    if pel: s+=ikiz(pth('M236 262c40 6 70 40 82 82q-30 18-66 6 2-40-28-72z',c,d)+ln('M270 290c14 16 22 34 28 52',l,6,.6))
    return s
def yelek2(i,c,l,d): return ekose('y'+str(i),c,l,d)+pth('M100 250h200v170H100z',f'url(#ey{i})',d)+pth('M166 250h68l-34 84z','#fffdf8','#a9b8c8')+ln('M200 334v84',d,3.5)+''.join(f'<circle cx="209" cy="{y}" r="5.500" fill="#ffd062" stroke="#a9762a" stroke-width="2"/>' for y in(350,372,394))
def atki2(c,l,d,s): return pth('M124 268q76 50 152 0c14 8 18 20 12 32-52 40-124 40-176 0-6-12-2-24 12-32z',c,d)+ln('M130 282q70 44 140 0',l,6,.6)+''.join(ln(q,s,9,.95) for q in('M146 284l-9 24','M174 297l-4 24','M228 297l4 24','M255 284l9 24'))+pth('M214 306l44-10 22 82-14-5-5 11-13-7-7 11-12-8z',c,d)+ln('M224 332l40-10M230 356l40-10',s,9)+pth('M208 296q24-14 48 0l-4 24q-20 10-40 0z',c,d)+ln('M218 304q14-8 28 0',l,5,.7)
def lens(cx,cy,r,ic,x0,y0):
    a=math.atan2(y0-cy,x0-cx); u=(math.cos(a),math.sin(a)); A=(cx+u[0]*(r+6),cy+u[1]*(r+6)); Bb=(x0+u[0]*34,y0+u[1]*34); C=(cx+u[0]*(r+22),cy+u[1]*(r+22))
    ek=ln(f'M{C[0]:.1f} {C[1]:.1f}L{Bb[0]:.1f} {Bb[1]:.1f}','#48290f',21)+ln(f'M{C[0]:.1f} {C[1]:.1f}L{Bb[0]:.1f} {Bb[1]:.1f}','#94603a',14)+ln(f'M{A[0]:.1f} {A[1]:.1f}L{C[0]:.1f} {C[1]:.1f}','#a9762a',17)+ln(f'M{A[0]:.1f} {A[1]:.1f}L{C[0]:.1f} {C[1]:.1f}','#ffd062',10)
    return ek+f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#dff1fb"/>{ic}<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#a9762a" stroke-width="16"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#ffd062" stroke-width="9"/>'+ln(f'M{cx-r*.62} {cy-r*.3}q{r*.12}-{r*.36} {r*.48}-{r*.46}','#fff',6,.9)
def harfli(h): return lens(16,-86,45,f'<text x="16" y="-66" text-anchor="middle" font-family="Outfit" font-weight="800" font-size="56" fill="#1f4468">{h}</text>',0,0)
def gozlu(i,kurk): # gözün önündeki büyüteç: göz kocaman görünür (el 306,272 → göz 250,190)
    f=FUR[kurk]; return lens(-58,-82,52,f'<clipPath id="l{i}"><circle cx="-58" cy="-82" r="51"/></clipPath><g clip-path="url(#l{i})"><rect x="-112" y="-136" width="110" height="110" fill="{f[4]}"/><path d="M-112-136h110v40q-52-22-110 14z" fill="{f[0]}"/><g transform="translate(-58 -76) scale(1.42)">{goz(0,0,"ac",f)}</g></g>',0,0)
def defter(c,l,d): return '<g transform="rotate(-6)">'+pth('M-40-40h70q6 0 6 6v74q0 6-6 6h-70z',c,d)+pth('M-32-46h66v78h-66z','#fffdf8','#a9b8c8',3)+''.join(ln(f'M-22 {y}h{w}','#8ea6bf',4) for y,w in((-28,42),(-14,32),(0,44)))+''.join(ln(f'M-26 {y}h-14',d,4) for y in(-32,-14,4,22))+'</g>'
KALEM='<g transform="rotate(20)">'+pth('M-6-58h12v80h-12z','#ffd062','#a9762a',3)+pth('M-6-58L0-76l6 18z','#fbe6cf','#a9762a',3)+pth('M-2.500-69L0-76l2.500 7z','#2a1710','#2a1710',2)+pth('M-6 22h12v10h-12z','#ff9a86','#a9762a',3)+'</g>'
def harfler(L): return ''.join(f'<g transform="translate({x} {y}) rotate({r})"><rect x="-19" y="-19" width="38" height="38" rx="9" fill="{c}"/><text y="11" text-anchor="middle" font-family="Outfit" font-weight="800" font-size="30" fill="#1f4468">{h}</text></g>' for h,x,y,r,c in L)
Kh=('#a87f55','#dcb685','#4f3420'); Dv=('#c9a06a','#ecca98','#6b4a22'); Bt=('#6b4a30','#a07a58','#352112'); Lac=('#2a568a','#5f96cc','#10243a'); Bo=('#93394b','#cf6f80','#4c1520'); Ys=('#567a4d','#92b681','#263f20'); Gr=('#5f6b7c','#94a3b6','#262e3a')
BK=(( '#d9604c','#ff9c88','#7d2719'),'#fff0da')
def klasik(i,**k):
    d=dict(kurk='findik',sapka=kasket2(i,*Kh),giysi=yelek2(i,'#6d5a45','#a89272','#2f2418'),yaka=palto(*Dv,kemerli=False)+atki2(*BK[0],BK[1]),kol_c=(Dv[0],Dv[2],Dv[1]),ayak=B(Bt,'#a07a58')); d.update(k); return ciz(i,**d)
G=lambda i,kurk:gozlu(i,kurk)
V=[('Klasik dedektif','Beğendiğinizin gelişmiş hâli: ekose kasket, palto, atkı',klasik('k1',sag='goz',arac=G('k1','findik'),agiz='gul')),
('Usta dedektif','Kulaklıklı avcı şapkası, pelerinli palto',ciz('k2','kahve',sol='bel',sag='yukari',arac=harfli('A'),agiz='yan',kas=4,bak=(4,1),sapka=avci('k2',*Kh),giysi=yelek2('k2','#7d5a3a','#c49a6a','#3a2412'),yaka=palto('#8f6d49','#c39f74','#402a16',False,True)+yaka(*Ys),kol_c=('#8f6d49','#402a16','#c39f74'),ayak=B(Bt,'#a07a58'))),
('Deniz mavisi dedektif','Uygulamanın renkleri: lacivert palto, sarı atkı',ciz('k3','findik',sol='bel',sag='yukari',arac=harfli('B'),sapka=fotr(*Lac,'#ffd062'),giysi=yelek2('k3','#39506b','#7f9cbb','#142233'),yaka=palto(*Lac)+atki2('#f4bf47','#ffe39a','#8a5f14','#fffdf8'),kol_c=(Lac[0],Lac[2],Lac[1]),ayak=B(Bt,'#ffd062'))),
('Çaylak dedektif','Not defteri ve kalemiyle ipucu topluyor',ciz('k4','bal',sol='on',sag='yukari',arac=KALEM,arac_sol='<g transform="translate(8 4) scale(-1 1)">'+defter(*Kz)+'</g>',agiz='kahkaha',sapka=kasket2('k4','#5d8a86','#a5d0c8','#22403e'),giysi=yelek2('k4','#5d8a86','#a5d0c8','#22403e'),yaka=papyon('#d9604c','#7d2719'),ayak=B(Bt,'#5d8a86'))),
('Gece dedektifi','Fötr şapka, kemerli palto, elinde fener',ciz('k5','cikolata',sol='bel',sag='yana',arac=FENER,goz_=('ac','kirp'),agiz='yan',sapka=fotr(*Gr,'#d9604c'),giysi=yelek2('k5','#4a5564','#8593a5','#1c232d'),yaka=palto(*Dv)+yaka(*Gr,False),kol_c=(Dv[0],Dv[2],Dv[1]),ayak=B(('#3c4552','#76859a','#171c24'),'#76859a'))),
('Zarif dedektif','Bordo bere ve palto, meraklı bakış',ciz('k6','kizil',sol='bel',sag='goz',arac=G('k6','kizil'),agiz='o',sapka=bere(*Bo),giysi=yelek2('k6','#e8d3b4','#fff6e6','#a98a5e'),yaka=palto(*Bo)+atki2('#f3dfc0','#fffaf0','#a98a5e','#cf6f80'),kol_c=(Bo[0],Bo[2],Bo[1]),ayak=B(Bt,'#cf6f80')))]
YLD=star(40,60,13,'#ffd062',-12)+star(372,40,15,'#ffd062',14)+star(18,170,9,'#a9d3ff',8)+star(398,150,9,'#a9d3ff',-8)+star(96,6,8,'#ff9a86')+star(318,-14,8,'#ff9a86')
D=[('Karşılarken','"Merhaba, ben sana yol göstereceğim."',klasik('p1',sol='bel',sag='selam',avuc=True,agiz='gul')),
('Ararken','Seviye testinde, yeni kelime çıkınca',klasik('p2',sag='goz',arac=G('p2','findik'),agiz='o')),
('Öğretirken','Derslerde ve açıklamalarda',klasik('p3',sol='on',sag='yukari',arac=KALEM,arac_sol='<g transform="translate(8 4) scale(-1 1)">'+defter(*Kz)+'</g>',agiz='gul')),
('Kutlarken','Ders bitince, seviye atlayınca',klasik('p4',sol='kutla',sag='kutla',avuc=True,goz_=('gulen','gulen'),agiz='kahkaha',arka=YLD))]
def sayfa(ad,bas,L,no=True):
    kart=''.join(f'<div class="k">{f"<i>{n}</i>" if no else ""}{s}<b>{a}</b><p>{t}</p></div>' for n,(a,t,s) in enumerate(L,1))
    open(ad,'w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT*{box-sizing:border-box}body{margin:0;width:1090px;padding:30px;background:#e9f0f7;font-family:Inter}h1{font:800 40px Outfit;color:#1f4468;margin:0 0 20px}.g{display:grid;grid-template-columns:1fr 1fr;gap:20px}.k{position:relative;background:#1f4468;border-radius:28px;padding:18px 20px 24px;text-align:center;color:#fff}.k i{position:absolute;left:20px;top:20px;width:54px;height:54px;border-radius:50%;background:#ffd062;color:#1f4468;font:800 28px/54px Outfit}.k svg{width:84%;display:block;margin:0 auto 6px}.k b{font:800 30px Outfit}.k p{margin:4px 0 0;font-size:19px;color:#cfdeee}</style><h1>'+bas+'</h1><div class="g">'+kart+'</div>')
if __name__=='__main__':
    sayfa('d1.html','Kelime Dedektifi: 6 farklı hâli',V); sayfa('d2.html','Uygulamadaki duruşları (1 numarayla)',D,False)
