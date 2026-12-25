import sys; sys.dont_write_bytecode=True
# susamuru.py ile aynı klasörde çalışır
from susamuru import otter,star,kitap,K
def sapka(c,c2,bant,tuy,tuy2,y=78,w=92,don=-7):
    # geniş kenarlı, tek yanı kıvrık, uzun tüylü şapka; y = kenarın yüksekliği
    f=f'<path d="M{150+38} {y-24}c22-52 66-66 98-44-10 4-14 8-16 14 8-2 14 0 18 4-12 2-18 8-22 16 6-2 11-1 15 2-24 4-42 22-86 26z" fill="{tuy}" stroke="{tuy2}" stroke-width="3" stroke-linejoin="round"/><path d="M{150+44} {y-24}c22-30 46-42 78-44" fill="none" stroke="{tuy2}" stroke-width="3" stroke-linecap="round"/>'
    return f'''<g transform="rotate({don} 150 {y})"><path d="M{150-56} {y}c0-44 14-66 34-66 10 0 14 7 24 7s16-7 26-5c18 4 28 26 28 64z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/><path d="M{150-40} {y-34}q6-20 20-23" fill="none" stroke="#fff" opacity=".3" stroke-width="7" stroke-linecap="round"/>
<path d="M{150-57} {y-20}q56 18 113 0v18q-56 16-113 0z" fill="{bant}"/>{f}
<path d="M{150-w} {y-14}c-4 26 40 34 {w} 34s{w+10}-12 {w+6}-44c-22 20-56 28-{w+4} 28-34 0-70-6-{w+2}-18z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/><path d="M{150-w+12} {y+2}q34 16 {w} 14" fill="none" stroke="#fff" opacity=".22" stroke-width="5" stroke-linecap="round"/>
<circle cx="{150+42}" cy="{y-12}" r="9" fill="#ffd062" stroke="#c9942a" stroke-width="2.500"/></g>'''
def sivri(c,c2,bant,y=80):
    return f'''<g transform="rotate(-5 150 {y})"><path d="M94 {y}c10-40 26-66 52-92 14-12 40-14 50 2-14-2-22 2-24 10 14 24 28 48 34 80z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/><path d="M93 {y-20}q57 18 113 0l3 20q-58 14-119 0z" fill="{bant}"/><path d="M54 {y-6}c10 26 50 28 96 28s88-4 98-30c-26 14-60 18-98 18s-72-4-96-16z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/>{star(134,y-42,9,'#ffd062',-10)}{star(166,y-58,6,'#ffd062',12)}{star(172,y-30,5,'#ffd062')}{star(200,y-90,11,'#ffd062',10,'#d29a2c')}</g>'''
def pelerin(c,c2,ic): return f'<path d="M96 206c-26 26-42 58-48 88 22 8 44 2 60-6h84c16 8 38 14 60 6-6-30-22-62-48-88z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/><path d="M106 214c-16 22-24 46-28 72M194 214c16 22 24 46 28 72" stroke="{ic}" stroke-width="4" fill="none" stroke-linecap="round"/>'
def yaka(c,c2,y=212): return f'<path d="M94 {y-8}q56 30 112 0l5 14q-61 34-122 0z" fill="{c}" stroke="{c2}" stroke-width="3" stroke-linejoin="round"/><circle cx="150" cy="{y+17}" r="10" fill="#ffd062" stroke="#c9942a" stroke-width="2.500"/><circle cx="147" cy="{y+14}" r="3" fill="#fff" opacity=".8"/>'
def degnek(x=256,y=190): # ucu ışıklı, boğumlu değnek
    return f'<g transform="translate({x} {y}) rotate(16)"><circle cx="0" cy="-88" r="30" fill="#ffd062" opacity=".16"/><circle cx="0" cy="-88" r="19" fill="#ffd062" opacity=".25"/><path d="M-5 28L-3-78h6L5 28q-5 6-10 0z" fill="#8a5a34" stroke="#4d3019" stroke-width="2.500" stroke-linejoin="round"/><path d="M-6 14h12M-5.500 4h11M-4.500-24h9" stroke="#d9a35c" stroke-width="4"/>{star(0,-88,14,"#ffd062",-10,"#d29a2c")}{star(-26,-104,5,"#fff3c4")}{star(23,-112,4,"#fff3c4")}{star(26,-76,4.5,"#fff3c4")}</g>'
def cetvel(x=256,y=190):
    c=''.join(f'<path d="M-9 {k}h{9 if i%2==0 else 5}" stroke="#7b5320" stroke-width="2.200"/>' for i,k in enumerate(range(-88,22,9)))
    return f'<g transform="translate({x} {y}) rotate(16)"><rect x="-10" y="-96" width="20" height="126" rx="4" fill="#ffd062" stroke="#a9762a" stroke-width="3"/>{c}</g>'
def P(i,arac,vb='-22 -34 346 346',**k):
    # araç elin ARKASINDA kalsın: sağ kolun çiziminden hemen önce girer
    d=dict(rx=98,ry=76,hy=138,eye='iri',er=19,ex=44,ey=12,bw=58,mz=.95,arms=('asagi','selam'),mouth='gul',tuft=False); d.update(k)
    s=otter(i,**d).replace('viewBox="-6 0 316 316"',f'viewBox="{vb}"')
    j=s.rindex(f'<path d="M{150+d["bw"]*.72}'); j=s.rindex('<path d="M',0,j) if s[:j].rstrip().endswith('/>') and s[j-1]=='>' and s.count(f'<path d="M{150+d["bw"]*.72}')>1 else j
    # kapalı yumruk: pembe avuç yerine aracı saran parmaklar
    kk,_,dd,_,pp=K[d['kurk']]; son=s[j:]; m=son.index('<ellipse',son.index('<circle')); e=son.index('</svg>')
    x=150+d['bw']*.72+64; y=d['hy']+d['ry']-28
    par=''.join(f'<rect x="{x-15}" y="{y-14+n*9.5}" width="27" height="10.500" rx="5.200" fill="{pp}" stroke="{dd}" stroke-width="2.200"/>' for n in range(3))
    return s[:j]+son[:m]+arac+f'<g transform="rotate(12 {x} {y})">{par}</g>'+son[e:]
V=[('Tüylü şapka ve değnek','Pelerinli, elinde yıldızlı değnek',P(1,degnek(),kurk='kahve',back=pelerin('#2f8fa3','#165463','#6cc3d2'),neck=yaka('#3aa3b8','#165463'),hat=sapka('#3aa3b8','#165463','#165463','#ffd062','#c9942a'))),
('Öğretmen ve cetvel','Aynı şapka, elinde yol gösteren cetvel',P(2,cetvel(),kurk='findik',back=pelerin('#d9654f','#8c3427','#f2a08e'),neck=yaka('#ef7c63','#8c3427'),hat=sapka('#7a4b33','#40251a','#ef7c63','#fff3dc','#b9a37c'))),
('Bilge ve kitap','Bir elinde kitap, bir elinde değnek',P(3,degnek(),kurk='krem',rx=102,ry=82,hy=134,er=21,back=pelerin('#7a63b8','#3f2f70','#b3a1e6'),neck=yaka('#8d76cc','#3f2f70'),hat=sapka('#8d76cc','#3f2f70','#3f2f70','#ff9f8c','#c75a4b',y=70))),
('Küçük büyücü','Sivri yıldızlı şapka, değnek',P(4,degnek(),kurk='cikolata',back=pelerin('#e0a93a','#8a5f14','#ffe19a'),neck=yaka('#ffd062','#a9762a'),hat=sivri('#3c6fb0','#14304f','#ffd062',82)))]
k3='<g transform="translate(-4 34) rotate(-10 95 235)"><path d="M62 206h54q6 0 6 6v52q0 6-6 6H62z" fill="#3f9fb4" stroke="#1d5a73" stroke-width="3" stroke-linejoin="round"/><path d="M62 206v64" stroke="#1d5a73" stroke-width="7" stroke-linecap="round"/><path d="M68 264h50" stroke="#fffaf0" stroke-width="5"/>'+star(80,222,10,'#ffd062')+'</g>'
a=V[2]; s=a[2]; j=s.index(f'<path d="M{150-58*.72}'); V[2]=(a[0],a[1],s[:j]+k3+s[j:])
if __name__=='__main__':
    kart=''.join(f'<div class="k"><i>{n}</i>{s}<b>{a}</b><p>{t}</p></div>' for n,(a,t,s) in zip('ABCD',V))
    open('sihir.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT*{box-sizing:border-box}body{margin:0;width:1090px;padding:30px;background:#e9f0f7;font-family:Inter}h1{font:800 40px Outfit;color:#1f4468;margin:0 0 20px}.g{display:grid;grid-template-columns:1fr 1fr;gap:20px}.k{position:relative;background:#1f4468;border-radius:28px;padding:20px 20px 24px;text-align:center;color:#fff}.k i{position:absolute;left:20px;top:20px;width:54px;height:54px;border-radius:50%;background:#ffd062;color:#1f4468;font:800 28px/54px Outfit}.k svg{width:92%;display:block;margin:0 auto 6px}.k b{font:800 30px Outfit}.k p{margin:4px 0 0;font-size:19px;color:#cfdeee}</style><h1>Şapkalı susamuru: hangisi olsun?</h1><div class="g">'+kart+'</div>')
