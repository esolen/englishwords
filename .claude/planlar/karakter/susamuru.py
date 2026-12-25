import math
# renk: k kürk, a açık kürk, d koyu çizgi, t yüz/karın, p pati
K={'kahve':('#a5734f','#bd8a63','#6b452e','#fdebd2','#85593c'),'findik':('#b9804f','#d29a66','#7c4f2c','#fff0d8','#966238'),'cikolata':('#7d5442','#96695a','#4d3027','#f8dfc6','#64402f'),
   'krem':('#d9ab7b','#ecc598','#96693f','#fff6e6','#bb8a5b'),'gri':('#7c7f8f','#989bab','#4b4e5d','#fbf3e6','#626575'),'kizil':('#c47a4c','#de9a68','#84482a','#fff0dc','#a26039')}
def star(x,y,r,c,don=0,st=None):
    P=[f'{x+(r if k%2==0 else r*.52)*math.cos(math.radians(-90+36*k+don)):.1f} {y+(r if k%2==0 else r*.52)*math.sin(math.radians(-90+36*k+don)):.1f}' for k in range(10)]
    return f'<path d="M{"L".join(P)}z" fill="{c}" stroke="{st or c}" stroke-width="{r*.2:.1f}" stroke-linejoin="round"/>'
def otter(i,kurk='kahve',rx=100,ry=78,hy=124,eye='parlak',er=18,ex=45,ey=12,mz=1,bw=64,arms=('asagi','selam'),mouth='gul',ear=17,tuft=True,tilt=0,acc='',back='',front='',hat='',face='normal',pupil=(0,0),blush=1,tail=True,neck='',body='',water=False,whisk=True,bh=None):
    k,a,d,t,p=K[kurk]; top=hy+ry-26; bot=292
    X=lambda x,y=1:150+y*x
    S=f'stroke="{d}" stroke-width="3" stroke-linejoin="round"'
    o=[f'''<defs><radialGradient id="g{i}" cx=".4" cy=".22" r=".9"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{k}"/></radialGradient><radialGradient id="t{i}" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#fffaf1"/><stop offset="1" stop-color="{t}"/></radialGradient><radialGradient id="e{i}" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#8a5636"/><stop offset=".55" stop-color="#2b1a14"/></radialGradient></defs>''']
    if not water: o.append('<ellipse cx="156" cy="303" rx="92" ry="9" fill="#0f2b45" opacity=".4"/>')
    o.append(back)
    if tail and not water: o.append(f'<path d="M{X(bw*.55)} 268c44 26 84 8 90-32 2-14 22-12 21 6-3 50-62 76-116 50z" fill="{k}" {S}/>')
    # gövde
    o.append(f'<path d="M150 {top}c{bw*.62} 0 {bw} 40 {bw} {(bot-top)*.62} 0 {(bot-top)*.3}-{bw*.4} {(bot-top)*.38}-{bw} {(bot-top)*.38}s-{bw}-{(bot-top)*.08}-{bw}-{(bot-top)*.38}c0-{(bot-top)*.62-40} {bw*.38}-{(bot-top)*.62} {bw}-{(bot-top)*.62}z" fill="url(#g{i})" {S}/>')
    o.append(f'<ellipse cx="150" cy="{(top+bot)/2+12}" rx="{bw*.6}" ry="{(bot-top)*.36}" fill="url(#t{i})"/>'+body)
    if not water: o+= [f'<ellipse cx="{X(bw*.55,s)}" cy="291" rx="25" ry="14" fill="{p}" {S}/><path d="M{X(bw*.55,s)-7} 286v8M{X(bw*.55,s)+7} 286v8" stroke="{d}" stroke-width="2.500" stroke-linecap="round"/>' for s in(-1,1)]
    # baş
    h=[f'<circle cx="{X(rx*.86,s)}" cy="{hy-ry*.5}" r="{ear}" fill="{k}" {S}/><circle cx="{X(rx*.86,s)}" cy="{hy-ry*.47}" r="{ear*.54}" fill="#f2a592" opacity=".85"/>' for s in(-1,1)]
    h.append(f'<path d="M150 {hy-ry}c{rx*.62} 0 {rx} {ry*.42} {rx} {ry} 0 {ry*.6}-{rx*.42} {ry}-{rx} {ry}s-{rx}-{ry*.4}-{rx}-{ry}c0-{ry*.58} {rx*.38}-{ry} {rx}-{ry}z" fill="url(#g{i})" {S}/>')
    if face=='beyaz':   # deniz susamuru: bütün yüz açık
        h.append(f'<path d="M150 {hy-ry*.62}c{rx*.5}-6 {rx*.86} {ry*.3} {rx*.88} {ry*.72} 0 {ry*.5}-{rx*.4} {ry*.82}-{rx*.88} {ry*.82}s-{rx*.88}-{ry*.32}-{rx*.88}-{ry*.82}c0-{ry*.42} {rx*.38}-{ry*.78} {rx*.88}-{ry*.72}z" fill="url(#t{i})"/>')
    elif face=='yanak': # iki yuvarlak yanak
        h.append(''.join(f'<ellipse cx="{X(rx*.3,s)}" cy="{hy+ry*.5}" rx="{rx*.46}" ry="{ry*.42}" fill="{t}"/>' for s in(-1,1))+''.join(f'<ellipse cx="{X(ex,s)}" cy="{hy-ry*.26}" rx="11" ry="6" fill="{a}"/>' for s in(-1,1)))
    else:
        h.append(f'<path d="M150 {hy+ry*.1}c{rx*.1}-{ry*.2} {rx*.36}-{ry*.16} {rx*.5} {ry*.04} {rx*.16} 0 {rx*.34} 0 {rx*.44} {ry*.12}-{rx*.1} {ry*.42}-{rx*.44} {ry*.68}-{rx*.94} {ry*.68}s-{rx*.84}-{ry*.26}-{rx*.94}-{ry*.68}c{rx*.1}-{ry*.12} {rx*.28}-{ry*.12} {rx*.44}-{ry*.12} {rx*.14}-{ry*.2} {rx*.4}-{ry*.24} {rx*.5}-{ry*.04}z" fill="url(#t{i})"/>')
    if not hat: h.append(f'<path d="M{150-rx*.66} {hy-ry*.56}q{rx*.26}-{ry*.24} {rx*.6}-{ry*.27}" fill="none" stroke="#fff" opacity=".28" stroke-width="10" stroke-linecap="round"/>')
    if tuft and not hat: h.append(f'<path d="M139 {hy-ry+3}q-7-16 5-24 1 8 7 10 4-10 14-9-6 7-3 13 4-3 9-2-6 5-7 12z" fill="{k}" {S}/><path d="M141 {hy-ry+5}h26" stroke="{a}" stroke-width="6"/>')
    y=hy+ey
    for s in(-1,1):
        x=X(ex,s); dx,dy=pupil
        if eye=='gulen': h.append(f'<path d="M{x-er} {y+5}q{er}-{er*1.35} {er*2} 0" fill="none" stroke="#2b1a14" stroke-width="7" stroke-linecap="round"/>')
        elif eye=='uykulu': h.append(f'<path d="M{x-er} {y}q{er} {er*1.1} {er*2} 0" fill="none" stroke="#2b1a14" stroke-width="6.500" stroke-linecap="round"/>')
        elif eye=='nokta': h.append(f'<ellipse cx="{x}" cy="{y}" rx="{er*.62}" ry="{er*.74}" fill="#2b1a14"/><circle cx="{x+3}" cy="{y-5}" r="3.600" fill="#fff"/>')
        elif eye=='iri': h.append(f'<ellipse cx="{x}" cy="{y}" rx="{er+4}" ry="{er+6}" fill="#fff" stroke="{d}" stroke-width="2.500"/><ellipse cx="{x+dx}" cy="{y+1+dy}" rx="{er}" ry="{er*1.12}" fill="url(#e{i})"/><circle cx="{x+dx+er*.36}" cy="{y+dy-er*.42}" r="{er*.38}" fill="#fff"/><circle cx="{x+dx-er*.4}" cy="{y+dy+er*.45}" r="{er*.18}" fill="#fff"/>')
        else: h.append(f'<ellipse cx="{x}" cy="{y}" rx="{er}" ry="{er*1.1}" fill="url(#e{i})"/><circle cx="{x+dx+er*.34}" cy="{y+dy-er*.4}" r="{er*.38}" fill="#fff"/><circle cx="{x+dx-er*.36}" cy="{y+dy+er*.4}" r="{er*.2}" fill="#fff" opacity=".9"/>')
        if eye in('parlak','iri'): h.append(f'<path d="M{x-9} {y-er-12+(3 if s<0 else -1)*0}q9-6 18 0" fill="none" stroke="{d}" stroke-width="4" stroke-linecap="round" opacity=".75"/>')
        if blush: h.append(f'<ellipse cx="{X(rx*.7,s)}" cy="{y+er+13}" rx="14" ry="9" fill="#ff9a86" opacity=".55"/>')
    ny=y+er*.75+2
    h.append(f'<path d="M{150-16*mz} {ny}q{16*mz}-{10*mz} {32*mz} 0-{3*mz} {15*mz}-{16*mz} {15*mz}t-{16*mz}-{15*mz}z" fill="#3b221c"/><path d="M{150-8*mz} {ny+1}q{7*mz}-4 {13*mz}-1" stroke="#a47d6c" stroke-width="3" fill="none" stroke-linecap="round"/>')
    m=ny+15*mz; line=f'<path d="M150 {m}v6M150 {m+6}q-9 10-18 2M150 {m+6}q9 10 18 2" fill="none" stroke="#4a2c22" stroke-width="3.800" stroke-linecap="round"/>'
    if mouth=='gul': h.append(f'<path d="M138 {m+11}q12 5 24 0-1 15-12 15t-12-15z" fill="#97362f"/><path d="M143 {m+20}q7-4 14 0-2 6-7 6t-7-6z" fill="#ff9f98"/>'+line)
    elif mouth=='kahkaha': h.append(f'<path d="M132 {m+8}q18 6 36 0-1 25-18 25t-18-25z" fill="#97362f"/><path d="M139 {m+24}q11-7 22 0-3 9-11 9t-11-9z" fill="#ff9f98"/>'+line)
    elif mouth=='o': h.append(f'<path d="M150 {m}v5" stroke="#4a2c22" stroke-width="3.800"/><ellipse cx="150" cy="{m+12}" rx="6" ry="7" fill="#97362f"/>')
    else: h.append(line)
    if whisk: h.append(''.join(f'<path d="M{X(rx*.82,s)} {ny+8}l{s*28} -5M{X(rx*.8,s)} {ny+19}l{s*27} 5" stroke="{t}" stroke-width="2.800" stroke-linecap="round" opacity=".95"/>' for s in(-1,1)))
    h.append(acc)
    if hat: h.append(hat)
    # kollar
    sy=top+42; A=[]
    for s,tur in zip((-1,1),arms):
        if tur=='yok': continue
        x0=X(bw*.72,s)
        path,(ux,uy)={'asagi':(f'M{x0} {sy}q{s*24} 14 {s*12} 38',(x0+s*12,sy+38)),'selam':(f'M{x0} {sy}q{s*46} 0 {s*64}-44',(x0+s*64,sy-44)),'one':(f'M{x0} {sy}q{s*20} 24 {-s*14} 34',(x0-s*14,sy+34)),
             'karin':(f'M{x0} {sy}q{s*16} 16 {-s*26} 22',(x0-s*26,sy+22)),'cene':(f'M{x0} {sy+14}q{s*26}-6 {-s*8}-34',(x0-s*8,sy-20)),'tut':(f'M{x0} {sy}q{s*34} 14 {s*44}-14',(x0+s*44,sy-14))}[tur]
        q=f'<path d="{path}" fill="none" stroke="{d}" stroke-width="31" stroke-linecap="round"/><path d="{path}" fill="none" stroke="{k}" stroke-width="25.500" stroke-linecap="round"/><circle cx="{ux}" cy="{uy}" r="15.500" fill="{p}"/>'
        if tur=='selam': q+=f'<ellipse cx="{ux}" cy="{uy+3}" rx="7" ry="5.500" fill="#f7a893"/>'+''.join(f'<circle cx="{ux+u}" cy="{uy+v}" r="2.900" fill="#f7a893"/>' for u,v in((-8,-4),(0,-8.500),(8,-4)))
        else: q+=f'<path d="M{ux-5} {uy+5}v6M{ux+5} {uy+5}v6" stroke="{d}" stroke-width="2.400" stroke-linecap="round"/>'
        A.append(q)
    o+=[f'<g transform="rotate({tilt} 150 {hy+ry})">{"".join(h)}</g>',neck,front if arms[0] in('one','karin') else '',''.join(A),front if arms[0] not in('one','karin') else '']
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 0 316 316">{"".join(o)}</svg>'
def fular(c,c2,y=198,w=54): return f'<path d="M{150-w} {y}q{w} 24 {w*2} 0l6 16q-{w+6} 28-{w*2+12} 0z" fill="{c}" stroke="{c2}" stroke-width="2.500" stroke-linejoin="round"/><path d="M176 {y+16}l14 32-16-5-8 13-9-36z" fill="{c}" stroke="{c2}" stroke-width="2.500" stroke-linejoin="round"/>'
def kitap(y=0): return f'<g transform="translate(0 {y})"><path d="M150 284c-16-12-42-14-64-9v-52c22-5 48-3 64 9 16-12 42-14 64-9v52c-22-5-48-3-64 9z" fill="#3f9fb4" stroke="#1d5a73" stroke-width="3" stroke-linejoin="round"/><path d="M150 276c-15-10-37-12-56-8v-42c19-4 41-2 56 8 15-10 37-12 56-8v42c-19-4-41-2-56 8z" fill="#fffaf0"/><path d="M104 238q18-2 34 5M104 249q18-2 34 5M196 238q-18-2-34 5M196 249q-18-2-34 5" stroke="#9db0c4" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M150 234v44" stroke="#d8cdb8" stroke-width="2.500"/></g>'
V=[]
V.append(('Sevimli klasik','Beğendiğiniz çizimin daha ayrıntılı hâli',otter(1,neck=fular('#ffd062','#c9942a'))))
V.append(('Minik bebek','Kocaman kafa, minicik gövde, iri gözler',otter(2,'krem',rx=112,ry=94,hy=128,eye='iri',er=21,ex=48,ey=14,bw=50,mz=.85,ear=19,mouth='gul',arms=('asagi','selam'))))
g='<g fill="#d9f0ff" fill-opacity=".06" stroke="#ffd062" stroke-width="5"><circle cx="105" cy="136" r="29"/><circle cx="195" cy="136" r="29"/></g><path d="M134 133q16-8 32 0M76 131l-22-8M224 131l22-8" fill="none" stroke="#ffd062" stroke-width="5" stroke-linecap="round"/>'
V.append(('Kitap kurdu','Yuvarlak gözlüklü, elinde kitabı var',otter(3,'cikolata',eye='parlak',er=16,arms=('one','one'),mouth='sade',front=kitap(),acc=g,whisk=True,blush=1)))
kep='<g transform="rotate(-5 150 60)"><path d="M98 62v-14h104v14q-52 22-104 0z" fill="#17324d"/><path d="M150 12l92 30-92 32-92-32z" fill="#2a547c" stroke="#12283e" stroke-width="3" stroke-linejoin="round"/><path d="M150 42l74 10v30" fill="none" stroke="#ffd062" stroke-width="4" stroke-linecap="round"/><path d="M224 80l-7 22h14z" fill="#ffd062"/><circle cx="224" cy="80" r="5" fill="#e0ab35"/></g>'
V.append(('Mezun','Kepini takmış, başarmış, mutlu',otter(4,'findik',hy=134,ry=74,eye='gulen',er=17,mouth='kahkaha',arms=('selam','selam'),hat=kep)))
yel='<path d="M97 250q53 18 106 0M96 267q54 18 108 0M104 233q46 16 92 0" fill="none" stroke="#2a547c" stroke-width="7"/>'
sap='<g transform="rotate(-10 150 50)"><path d="M96 58q0-34 54-34t54 34z" fill="#fff" stroke="#9db4cb" stroke-width="3"/><path d="M88 56q62-20 124 0v14q-62-20-124 0z" fill="#2a547c" stroke="#17324d" stroke-width="3" stroke-linejoin="round"/><circle cx="150" cy="24" r="8" fill="#ff8c7a"/></g>'
yaka='<path d="M100 200q50 26 100 0l8 14q-30 18-46 16l-12 14-12-14q-16 2-46-16z" fill="#fff" stroke="#9db4cb" stroke-width="2.500" stroke-linejoin="round"/><path d="M150 232l-18-10v20zM150 232l18-10v20z" fill="#ff8c7a" stroke="#c75a4b" stroke-width="2" stroke-linejoin="round"/>'
V.append(('Denizci','Uygulamanın deniz mavisine uyan kıyafet',otter(5,'kahve',hy=130,ry=75,body=yel,hat=sap,neck=yaka,arms=('asagi','selam'))))
su='<path d="M-6 262c26-16 40 10 66-2s40-14 62 0 38 12 60 0 38-10 62 0 40 8 66-4v60H-6z" fill="#4f9ccb"/><path d="M-6 280c26-12 40 8 66-2s40-10 62 0 38 10 60 0 38-8 62 0 40 6 66-2v40H-6z" fill="#3a83b3"/><path d="M40 268q14-7 28 0M236 266q14-7 28 0" fill="none" stroke="#dff2ff" stroke-width="4" stroke-linecap="round"/>'
ay=''.join(f'<ellipse cx="{x}" cy="256" rx="19" ry="22" fill="#626575" stroke="#4b4e5d" stroke-width="3" transform="rotate({r} {x} 256)"/><ellipse cx="{x}" cy="260" rx="9" ry="8" fill="#f7a893"/>'+''.join(f'<circle cx="{x+a}" cy="{246+b}" r="3" fill="#f7a893"/>' for a,b in((-8,2),(0,-2),(8,2))) for x,r in((96,-14),(204,14)))
V.append(('Suda yüzen','Suda keyif yapıyor, yıldızını tutuyor',otter(6,'gri',hy=112,ry=74,face='beyaz',eye='parlak',er=16,ey=14,ex=42,water=True,arms=('karin','karin'),mouth='gul',front=ay+su).replace('</svg>',star(150,222,25,'#ffd062',6,'#d29a2c')+'</svg>')))
canta=''.join(f'<path d="M{150+s*30} 196c{s*18} 14 {s*22} 40 {s*16} 68" fill="none" stroke="#c4553f" stroke-width="11" stroke-linecap="round"/>' for s in(-1,1))
arka='<path d="M72 206q0-20 20-20h116q20 0 20 20v62q0 16-16 16H88q-16 0-16-16z" fill="#ef7c63" stroke="#a84433" stroke-width="3"/>'
V.append(('Küçük gezgin','Sırt çantasıyla yola çıkmaya hazır',otter(7,'kizil',rx=90,ry=72,hy=112,bw=56,ex=41,er=16,face='yanak',arms=('asagi','selam'),back=arka,body=canta,mouth='gul')))
buy='<g><path d="M232 224l22 30" stroke="#8a5a2b" stroke-width="11" stroke-linecap="round"/><circle cx="214" cy="198" r="31" fill="#cdeeff" fill-opacity=".45" stroke="#ffd062" stroke-width="8"/><path d="M196 190q6-13 19-14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></g>'
V.append(('Meraklı','Büyüteçle yeni kelime arıyor',otter(8,'findik',hy=120,eye='iri',er=16,ex=43,ey=8,pupil=(4,3),tilt=-7,mouth='o',arms=('asagi','tut'),front='').replace('</svg>','<g transform="translate(-6 -44)">'+buy+'</g></svg>')))
V.append(('Tombul ve sakin','Yusyuvarlak, sarılası; kapalı gözlü',otter(9,'gri',rx=104,ry=76,hy=122,bw=88,face='normal',eye='uykulu',er=15,ey=10,mouth='sade',arms=('karin','karin'),mz=.9,front='',neck='',tuft=True).replace('</svg>','<g transform="translate(150 236)"><path d="M0 24C-34 2-28-22-12-22-4-22 0-14 0-12 0-14 4-22 12-22 28-22 34 2 0 24z" fill="#ff8c7a" stroke="#c75a4b" stroke-width="3" stroke-linejoin="round"/><path d="M-15-10q2-6 7-6" stroke="#ffd9d1" stroke-width="4" fill="none" stroke-linecap="round"/></g></svg>')))
V.append(('Sade ve modern','Az çizgi, nokta göz; simge olarak da güzel',otter(10,'kahve',rx=104,ry=82,hy=126,eye='nokta',er=15,ex=40,ey=14,mz=.85,face='yanak',mouth='sade',whisk=False,ear=18,tuft=False,arms=('asagi','selam'),bw=62)))
if __name__=='__main__':
    kart=''.join(f'<div class="k"><i>{n}</i>{s}<b>{a}</b><p>{t}</p></div>' for n,(a,t,s) in enumerate(V,1))
    open('su10.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT*{box-sizing:border-box}svg{border-radius:20px}body{margin:0;width:1090px;padding:30px;background:#e9f0f7;font-family:Inter}h1{font:800 40px Outfit;color:#1f4468;margin:0 0 20px}.g{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px}.k{position:relative;background:#1f4468;border-radius:26px;padding:22px 16px 18px;text-align:center;color:#fff}.k i{position:absolute;left:16px;top:14px;width:46px;height:46px;border-radius:50%;background:#ffd062;color:#1f4468;font:800 24px/46px Outfit}.k svg{width:84%;display:block;margin:0 auto 6px}.k b{font:800 24px Outfit}.k p{margin:4px 0 0;font-size:16px;line-height:1.35;color:#cfdeee}.k:last-child{grid-column:2}</style><h1>10 susamuru: hangisi olsun?</h1><div class="g">'+kart+'</div>')
