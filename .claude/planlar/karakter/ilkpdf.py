import sys; sys.dont_write_bytecode=True
import minnos as m
from genc import kasket2,Kh,fotr,bere,Bo,harfli,lens,kitapk,CUB,KALEM,pth,ln,Ysl,Kv,Lcv
c=m.R['su']; BODY='M150 180c44 0 66 40 66 78 0 26-24 38-66 38s-66-12-66-38c0-38 22-78 66-78z'
def goz(t):
    n=lambda x,d=0,e=0:f'<ellipse cx="{x}" cy="124" rx="17" ry="18.500" fill="#241712"/><path d="M{x-12+d} {131+e}a14 14 0 0 0 24 0a16 18 0 0 1-24 0z" fill="#7a4d33"/><circle cx="{x+6+d}" cy="{117+e}" r="6.500" fill="#fff"/><circle cx="{x-6+d}" cy="{130+e}" r="3" fill="#fff" opacity=".85"/>'
    ar=lambda x:f'<path d="M{x-14} 128q14-18 28 0" fill="none" stroke="#241712" stroke-width="6.500" stroke-linecap="round"/>'
    kas=lambda x,y,s,h:f'<path d="M{x-15} {y+(h if s>0 else 0)}q{14} -9 30 {-h if s>0 else h}" fill="none" stroke="#4e3121" stroke-width="6" stroke-linecap="round"/>'
    if t=='ac': return n(100)+n(200)
    if t=='gulen': return ar(100)+ar(200)
    if t=='kirp': return n(100)+ar(200)+kas(100,94,-1,2)
    if t=='yan': return n(100,3,-3)+n(200,3,-3)+kas(100,92,-1,-2)+kas(200,86,1,-2)
    if t=='emin':  # üst kapak hafif inik, bir kaş kalkık
        k=lambda x,s:f'<path d="M{x-22} 96h44v{15 if s>0 else 19}q-22-7-44 {4 if s>0 else -4}z" fill="{c["k"]}"/><path d="M{x-19} {115 if s>0 else 112}q19-9 38 {-3 if s>0 else 3}" fill="none" stroke="#241712" stroke-width="5.500" stroke-linecap="round"/>'
        return n(100)+n(200)+k(100,-1)+k(200,1)+kas(100,99,-1,3)+kas(200,90,1,3)
def agiz(t):
    b='<path d="M150 155v8" stroke="#4a2c22" stroke-width="4" stroke-linecap="round"/>'
    if t=='yan': return '<path d="M133 163q18 7 36-5 1 21-18 23-16 0-18-18z" fill="#8c3029" stroke="#4a2c22" stroke-width="3" stroke-linejoin="round"/><path d="M136 165q17 5 31-4l-1 5q-14 7-29 3z" fill="#fff"/><path d="M142 176q9-7 20-1-3 5-10 6-7 0-10-5z" fill="#f59c93"/>'+b
    if t=='o': return b+'<ellipse cx="150" cy="172" rx="7.500" ry="8.500" fill="#8c3029" stroke="#4a2c22" stroke-width="3"/>'
    return m.agiz({'gul':'selam','sakin':'kitap','cok':'kutla'}[t],155)
def tut(alet,yon=1):  # yumruk: aleti gerçekten tutar
    X=lambda x:150+yon*x; y=f'M{X(48)} 222q{yon*46} 0 {yon*60} -34'; ux,uy=X(110),184
    return f'<path d="{y}" fill="none" stroke="{c["kk"]}" stroke-width="30" stroke-linecap="round"/><path d="{y}" fill="none" stroke="KOL" stroke-width="26" stroke-linecap="round"/><g transform="translate({ux} {uy}) scale(.78)">{alet}</g><ellipse cx="{ux}" cy="{uy}" rx="16" ry="15" fill="{c["pati"]}" stroke="{c["kk"]}" stroke-width="2"/><path d="M{ux-9} {uy-4}h17M{ux-9} {uy+3}h17" stroke="{c["kk"]}" stroke-width="2.400" stroke-linecap="round"/>'
def gozluk(d='#7a4b12',i='#ffd062'):
    g=lambda q,w:f'<g fill="none" stroke="{q}" stroke-width="{w}" stroke-linecap="round"><circle cx="100" cy="125" r="27"/><circle cx="200" cy="125" r="27"/><path d="M127 121q23-11 46 0M73 121l-20-5M227 121l20-5"/></g>'
    return g(d,7.5)+g(i,4)+ln('M84 109l-6 8M184 109l-6 8','#fff',3.5,.85)
sap=lambda s,dy=-42,k=.93:f'<g transform="translate({150-200*k} {dy}) scale({k})">{s}</g>'
def fular(a='#ffd062',b='#dca735'): return f'<path d="M98 194q52 24 104 0l5 16q-57 26-114 0z" fill="{a}"/><path d="M93 210q57 26 114 0l-1.500-5q-55 25-111 0z" fill="{b}"/><path d="M176 216l12 28-15-4-8 13-6-31z" fill="{a}"/><path d="M160 220l17-5 1 8-17 5z" fill="{b}"/>'
PAP='<path d="M150 210l-28-15q-7 15 0 31zM150 210l28-15q7 15 0 31z" fill="#d9604c" stroke="#7d2719" stroke-width="3" stroke-linejoin="round"/><rect x="143" y="203" width="14" height="14" rx="4" fill="#d9604c" stroke="#7d2719" stroke-width="3"/>'
def yelek(i,y): 
    a,l,d=y; return f'<clipPath id="b{i}"><path d="{BODY}"/></clipPath><g clip-path="url(#b{i})"><path d="M80 176h140v90q-70 14-140 0z" fill="#fffdf8"/>'+m_ikiz(pth('M150 254L178 196 230 180V272L166 280 150 288z',a,d,3)+ln('M157 246L181 200',l,3,.6)+pth('M184 244l16-2 1 5-16 2z',l,d,2))+f'<circle cx="156" cy="266" r="4" fill="#ffd062" stroke="#a9762a" stroke-width="2"/></g><path d="{BODY}" fill="none" stroke="{c["kk"]}" stroke-width="3"/>'+pth('M144 212h12l9 38-15 8-15-8z','#d9604c','#7d2719',3)+pth('M141 200h18l-4 13h-10z','#d9604c','#7d2719',3)
m_ikiz=lambda s:s+f'<g transform="translate(300 0) scale(-1 1)">{s}</g>'
YAKA=m_ikiz(pth('M150 206l32-16 13 13-26 24z','#fffdf8','#4a5a6e',3))
KULK='<path d="M50 118C46 10 254 10 250 118" fill="none" stroke="#17355a" stroke-width="16"/><path d="M50 118C46 10 254 10 250 118" fill="none" stroke="#5f9ad4" stroke-width="10"/>'+m_ikiz('<rect x="236" y="92" width="28" height="52" rx="13" fill="#5f9ad4" stroke="#17355a" stroke-width="3.500"/><path d="M256 104v28" stroke="#a9d3ff" stroke-width="4" stroke-linecap="round"/>')
CANTA='<path d="M78 196h144q18 0 18 18v58q0 18-18 18H78q-18 0-18-18v-58q0-18 18-18z" fill="#d9604c" stroke="#7d2719" stroke-width="3.500"/>'
ASKI=m_ikiz('<path d="M186 198q14 34 6 76" fill="none" stroke="#7d2719" stroke-width="15"/><path d="M186 198q14 34 6 76" fill="none" stroke="#d9604c" stroke-width="10"/>')
n=[0]
def S(sol='asagi',sag='yukari',alet=None,g='ac',a='gul',sapka='',yuz='',giy='',boyun=None,arka='',on='',kolc=None,perc=True,egik=0):
    n[0]+=1; k=c['k']; f=fular() if boyun is None else boyun
    kr=lambda t,y:(tut(alet,y) if t=='tut' else m.kol(c,y,t)).replace('KOL',kolc or k)
    kl=m.KITAP+m.kol(c,-1,'one')+m.kol(c,1,'one') if sol=='kitap' else kr(sol,-1)+kr(sag,1)
    if kolc: kl=kl.replace(f'stroke="{k}" stroke-width="26"',f'stroke="{kolc}" stroke-width="26"').replace(f'stroke="{c["kk"]}" stroke-width="30"','stroke="#4a5a6e" stroke-width="30"')
    if callable(giy): giy=giy(n[0])
    kulak=''.join(f'<circle cx="{x}" cy="86" r="17" fill="{k}" stroke="{c["kk"]}" stroke-width="3"/><circle cx="{x}" cy="88" r="9" fill="{c["al"]}" opacity=".75"/>' for x in(58,242))
    kafa=f'<path d="M150 42c62 0 104 34 104 84 0 46-42 74-104 74S46 172 46 126c0-50 42-84 104-84z" fill="{k}" stroke="{c["kk"]}" stroke-width="3"/>'+('' if sapka and not perc else f'<path d="M78 80c18-20 42-28 70-28" fill="none" stroke="{c["ka"]}" stroke-width="11" stroke-linecap="round"/>')+f'<path d="M150 132c10-14 34-12 48 2 16 4 40 2 47 12-9 32-46 52-95 52s-86-20-95-52c7-10 31-8 47-12 14-14 38-16 48-2z" fill="{c["t"]}"/>'+(f'<path d="M141 42q-3-15 8-20 0 7 5 9 5-6 12-3-4 6-4 14z" fill="{k}" stroke="{c["kk"]}" stroke-width="3" stroke-linejoin="round"/>' if perc else '')
    y=goz(g)+f'<ellipse cx="80" cy="156" rx="13" ry="8.500" fill="{c["al"]}" opacity=".6"/><ellipse cx="220" cy="156" rx="13" ry="8.500" fill="{c["al"]}" opacity=".6"/>'+agiz(a)+f'<path d="M133 140q17-11 34 0-3 15-17 15t-17-15z" fill="{c["burun"]}"/><path d="M141 141q8-4 14-1" stroke="#8d6a5c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M56 160l-24-5M58 171l-22 4M244 160l24-5M242 171l22 4" stroke="#fbe6cb" stroke-width="3" stroke-linecap="round" opacity=".9"/><g fill="{c["tk"]}"><circle cx="112" cy="164" r="2.300"/><circle cx="104" cy="172" r="2.300"/><circle cx="188" cy="164" r="2.300"/><circle cx="196" cy="172" r="2.300"/></g>'
    ayak=''.join(f'<ellipse cx="{x}" cy="292" rx="25" ry="14" fill="{c["pati"]}" stroke="{c["kk"]}" stroke-width="2.500"/><path d="M{x-7} 288v8M{x+7} 288v8" stroke="{c["kk"]}" stroke-width="2.400" stroke-linecap="round"/>' for x in(116,184))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -32 322 348">{arka}<ellipse cx="150" cy="303" rx="82" ry="8" fill="#0f2b45" opacity=".45"/><path d="M190 276c40 16 72 2 80-30 3-13 19-9 18 6-3 42-52 62-104 42z" fill="{k}" stroke="{c["kk"]}" stroke-width="3" stroke-linejoin="round"/>{ayak}<path d="{BODY}" fill="{k}" stroke="{c["kk"]}" stroke-width="3"/><path d="M150 200c26 0 36 26 36 56 0 24-14 38-36 38s-36-14-36-38c0-30 10-56 36-56z" fill="{c["t"]}"/>{giy}<g transform="rotate({egik} 150 200)">{kulak}{kafa}{y}{yuz}{sapka}</g>{f}{kl}{on}</svg>'
KAS=lambda i,x=Kh:sap(kasket2('z'+str(i),*x)); GOM=dict(kolc='#fffdf8',boyun=YAKA)
OGR=lambda i,**k:S(**{**dict(sapka=KAS(i),perc=False,yuz=gozluk(),giy=lambda n:yelek(n,Ysl),a='yan',egik=-2,**GOM),**k})
P2=[('Gözlüklü','Yuvarlak altın gözlük',S(yuz=gozluk())),
('Kasketli','Beğendiğiniz ekose kasket',S(sapka=KAS(1),perc=False)),
('Kasket ve gözlük','İkisi bir arada',S(sapka=KAS(2),perc=False,yuz=gozluk())),
('Bereli','Bordo ressam beresi',S(sapka=sap(bere(*Bo),-38),perc=False,g='kirp')),
('Fötr şapkalı','Yandan gülüş, kararlı bakış',S(sapka=sap(fotr('#5f86ad','#a3c2de','#17355a','#ffd062'),-44,.86),perc=False,a='yan',g='ac',egik=-3)),
('Kulaklıklı','Kelimeyi dinliyor',S(sapka=KULK,perc=False,g='gulen',a='sakin'))]
P3=[('Öğretmen','Gömlek, yelek, kravat, işaret çubuğu',S(sag='tut',alet=CUB,yuz=gozluk(),giy=lambda n:yelek(n,Kv),a='yan',egik=-2,**GOM)),
('Kasketli öğretmen','Beğendiğiniz yeşil yelekli öğretmenin kıyafeti',OGR(3,sag='tut',alet=CUB)),
('Dedektif','Büyüteçle harf arıyor',S(sag='tut',alet=harfli('A'),sapka=KAS(4),perc=False,boyun=fular('#d9604c','#a83f2e'))),
('Kitap kurdu','Gözlüklü, kitabını okuyor',S(sol='kitap',yuz=gozluk(),a='sakin',boyun='')),
('Gezgin','Sırt çantasıyla yola hazır',S(arka=CANTA,giy=ASKI,a='cok')),
('Yazar','Papyonlu, elinde kalem',S(sag='tut',alet=KALEM,boyun=PAP,a='sakin'))]
SORU='<text x="272" y="60" font-family="Outfit" font-weight="800" font-size="52" fill="#ffd062">?</text>'
P4=[('Neşeli','İlk çizimin yüzü',S()),('Kendinden emin','Bir kaşı kalkık, yandan gülüyor',S(g='emin',a='yan',egik=-3)),
('Göz kırpan','Sıcak ve samimi',S(g='kirp',a='yan',egik=-4)),('Meraklı','Soru sorarken',S(sag='asagi',g='yan',a='o',on=SORU,egik=4)),
('Sakin','Öğretirken, dikkat dağıtmaz',S(sag='asagi',a='sakin')),('Coşkulu','Ders bitince kutlarken',S(sol='yukari',g='gulen',a='cok',arka='<g transform="translate(0 -14)">'+m.YILDIZ+'</g>'))]
i=[0]
def kart(L):
    s=''
    for a,t,v in L: i[0]+=1; s+=f'<div class="k"><i>{i[0]}</i>{v}<b>{a}</b><p>{t}</p></div>'
    return f'<div class="g">{s}</div>'
def yaz():
    o1=OGR(11); o2=OGR(12,sag='tut',alet=CUB); o3=OGR(13,sol='yukari',g='gulen',a='cok')
    h=lambda b,t:f'<h1>{b}</h1><h3>{t}</h3>'
    boy=''.join(f'<div style="width:{w}px">{o2.replace("bz","by")}</div>' for w in(170,96,56))
    S1=f'<section class="kap"><div class="bk">{S()}</div><h1>Susamurumuz</h1><h3>İlk çizim, 18 yeni hâliyle. Kürk rengi hepsinde aynı.</h3></section>'
    S5=f'<section>{h("Benim önerim: 8 numara","İlk susamurunun yumuşak yüzü, beğendiğiniz öğretmenin kıyafeti")}<div class="on"><div class="tel2">{o1}<h2>Merhaba!</h2><p>Kelimeleri birlikte öğreneceğiz. Unutmadan önce tekrar soracağım.</p><div class="dg">Başlayalım</div></div><div class="sg"><div class="uc3"><div>{o2}<b>Öğretirken</b></div><div>{o3}<b>Kutlarken</b></div></div><div class="by"><b>Küçük boyda</b><div>{boy}</div></div></div></div></section>'
    css='''@page{size:1090px 1400px;margin:0}*{box-sizing:border-box}body{margin:0;width:1090px;background:#e9f0f7;font-family:Inter;color:#fff;-webkit-print-color-adjust:exact}section{width:1090px;height:1400px;padding:44px 34px;break-after:page;overflow:hidden}section:last-child{break-after:auto}h1{font:800 46px Outfit;color:#1f4468;margin:0}h3{font:500 23px Inter;color:#3f5f80;margin:6px 0 24px}.g{display:grid;grid-template-columns:1fr 1fr;gap:18px}.k{position:relative;background:#1f4468;border-radius:28px;height:394px;padding:12px 16px;text-align:center}.k svg{height:290px;display:block;margin:0 auto 4px}.k i{position:absolute;left:18px;top:18px;width:50px;height:50px;border-radius:50%;background:#ffd062;color:#1f4468;font:800 25px/50px Outfit}.k b{font:800 27px Outfit}.k p{margin:3px 0 0;font-size:18px;color:#cfdeee}.kap{background:#1f4468;text-align:center;padding-top:150px}.kap svg{height:800px}.kap h1{color:#fff;font-size:84px}.kap h3{color:#cfdeee;font-size:28px;margin-top:14px}.on{display:grid;grid-template-columns:480px 1fr;gap:22px;height:1150px}.tel2,.uc3>div,.by{background:#1f4468;border-radius:32px;text-align:center}.tel2{padding:70px 34px 34px;display:flex;flex-direction:column}.tel2 h2{font:800 54px Outfit;margin:24px 0 10px}.tel2 p{font-size:24px;line-height:1.45;color:#cfdeee;margin:0}.dg{margin-top:auto;background:#ffd062;color:#1f4468;border-radius:18px;padding:24px;font:800 26px Inter}.sg{display:flex;flex-direction:column;gap:22px}.uc3{flex:1;display:flex;flex-direction:column;gap:22px}.uc3>div{flex:1;padding:16px}.uc3 svg{height:345px;display:block;margin:0 auto}.uc3 b,.by b{font:800 27px Outfit}.by{padding:20px}.by>div{display:flex;align-items:flex-end;justify-content:space-around;margin-top:8px}.by svg{width:100%;display:block}'''
    open('ip.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT'+css+'</style>'+S1+f'<section>{h("Şapka ve gözlük","Yüz ve kürk aynı, yalnızca aksesuar değişiyor")}{kart(P2)}</section><section>{h("Öğretmen ve kâşif","Kıyafeti ve elindekiyle ne yaptığını anlatıyor")}{kart(P3)}</section><section>{h("Yüz ifadeleri","Seçilen karakter duruma göre bu yüzleri kullanır")}{kart(P4)}</section>'+S5)
yaz()
SZ=lambda **k:OGR(0,**{**dict(sapka='',perc=True),**k})
B=[('Selam verirken','Şapkasız',SZ()),('Selam verirken','Kasketli',OGR(21)),('Öğretirken','Şapkasız',SZ(sag='tut',alet=CUB)),('Öğretirken','Kasketli',OGR(22,sag='tut',alet=CUB)),('Kutlarken','Şapkasız',SZ(sol='yukari',g='gulen',a='cok')),('Kutlarken','Kasketli',OGR(23,sol='yukari',g='gulen',a='cok'))]
open('bir.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT*{box-sizing:border-box}body{margin:0;width:1090px;padding:30px;background:#e9f0f7;font-family:Inter;color:#fff}h1{font:800 40px Outfit;color:#1f4468;margin:0 0 20px}.g{display:grid;grid-template-columns:1fr 1fr;gap:20px}h2{font:800 32px Outfit;color:#1f4468;margin:0;text-align:center}.k{background:#1f4468;border-radius:28px;padding:18px 16px 22px;text-align:center}.k svg{width:86%;display:block;margin:0 auto 6px}.k b{font:800 28px Outfit}</style><h1>İki karakterin birleşimi</h1><div class="g"><h2>A · Şapkasız</h2><h2>B · Kasketli</h2>'+''.join(f'<div class="k">{v}<b>{a}</b></div>' for a,_,v in B)+'</div>')
