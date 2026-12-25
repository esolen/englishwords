R={'su':dict(k='#96694a',ka='#b08060',kk='#6d4830',t='#fbe6cb',tk='#e6c39c',pati='#7d543a',burun='#3a2520',al='#f49a86'),
   'bal':dict(k='#4a4d5a',ka='#5d6170',kk='#31333d',t='#f4efe6',tk='#cfc8ba',pati='#3b3d48',burun='#1f2026',al='#f08f86')}
def kol(c,yon,poz):
    # yon: -1 sol, 1 sağ
    X=lambda x:150+yon*x
    yol={'asagi':f'M{X(48)} 218q{yon*22} 10 {yon*14} 34','yukari':f'M{X(48)} 222q{yon*48} -4 {yon*66} -40','one':f'M{X(50)} 220q{yon*16} 22 {yon*-14} 30'}[poz]
    ux,uy={'asagi':(X(62),254),'yukari':(X(116),176),'one':(X(38),250)}[poz]
    p=f'<ellipse cx="{ux}" cy="{uy}" rx="16" ry="15" fill="{c["pati"]}"/>'
    if poz=='yukari': p+=f'<ellipse cx="{ux}" cy="{uy+2}" rx="7" ry="6" fill="{c["al"]}"/>'+''.join(f'<circle cx="{ux+a}" cy="{uy+b}" r="2.9" fill="{c["al"]}"/>' for a,b in((-8,-5),(0,-9),(8,-5)))
    else: p+=f'<path d="M{ux-5} {uy+4}v7M{ux+5} {uy+4}v7" stroke="{c["kk"]}" stroke-width="2.4" stroke-linecap="round"/>'
    return f'<path d="{yol}" fill="none" stroke="{c["kk"]}" stroke-width="30" stroke-linecap="round"/><path d="{yol}" fill="none" stroke="{c["k"]}" stroke-width="26" stroke-linecap="round"/>'+p
def gozler(poz,c,y=134,a=46):
    if poz=='kutla':
        r='#241712' if c is R['su'] else '#fff'
        return ''.join(f'<path d="M{x-14} {y+4}q14-18 28 0" fill="none" stroke="{r}" stroke-width="6.500" stroke-linecap="round"/>' for x in(150-a,150+a))
    d=4 if poz=='kitap' else 0; s=''
    for x in(150-a,150+a):
        if c is R['bal']: s+=f'<circle cx="{x}" cy="{y}" r="21.500" fill="#fff"/>'
        s+=f'<ellipse cx="{x}" cy="{y+d/2}" rx="17" ry="18.500" fill="#241712"/><path d="M{x-12} {y+7+d/2}a14 14 0 0 0 24 0a16 18 0 0 1-24 0z" fill="#7a4d33"/><circle cx="{x+6}" cy="{y-7+d}" r="6.500" fill="#fff"/><circle cx="{x-6}" cy="{y+6+d}" r="3" fill="#fff" opacity=".85"/>'
    return s
def agiz(poz,y):
    w='<path d="M150 {0}v7M150 {1}q-9 11-19 2M150 {1}q9 11 19 2" fill="none" stroke="#4a2c22" stroke-width="4" stroke-linecap="round"/>'.format(y,y+7)
    return w if poz=='kitap' else f'<path d="M136 {y+12}q14 6 28 0-1 {22 if poz=="kutla" else 16}-14 {22 if poz=="kutla" else 16}t-14-{22 if poz=="kutla" else 16}z" fill="#8c3029"/><path d="M142 {y+22}q8-5 16 0-2 7-8 7t-8-7z" fill="#f59c93"/>'+w
KITAP='<g><path d="M92 268l58 10 58-10v-46l-58 10-58-10z" fill="#ffd062"/><path d="M97 262l53 9v-40l-53-9z" fill="#fffaf0"/><path d="M203 262l-53 9v-40l53-9z" fill="#f1e7d3"/><path d="M106 233l34 6M106 242l34 6M106 251l22 4M160 239l34-6M160 248l34-6M160 257l20-3" stroke="#8fa3b8" stroke-width="3.200" stroke-linecap="round"/><path d="M150 231v47" stroke="#d9a93a" stroke-width="3"/></g>'
YILDIZ=''.join(f'<path transform="translate({x} {y}) scale({s})" d="M0-10l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="{c}"/>' for x,y,s,c in((20,112,1.1,'#ffd062'),(281,108,1.1,'#ffd062'),(38,46,.8,'#a9d3ff'),(262,42,.8,'#a9d3ff')))
def ciz(tur,poz):
    c=R[tur]; su=tur=='su'
    kollar={'selam':kol(c,-1,'asagi')+kol(c,1,'yukari'),'kitap':KITAP+kol(c,-1,'one')+kol(c,1,'one'),'kutla':kol(c,-1,'yukari')+kol(c,1,'yukari')}[poz]
    if su:
        kuyruk=f'<path d="M190 276c40 16 72 2 80-30 3-13 19-9 18 6-3 42-52 62-104 42z" fill="{c["k"]}" stroke="{c["kk"]}" stroke-width="3" stroke-linejoin="round"/>'
        kulak=''.join(f'<circle cx="{x}" cy="86" r="17" fill="{c["k"]}" stroke="{c["kk"]}" stroke-width="3"/><circle cx="{x}" cy="88" r="9" fill="{c["al"]}" opacity=".75"/>' for x in(58,242))
        kafa=f'''<path d="M150 42c62 0 104 34 104 84 0 46-42 74-104 74S46 172 46 126c0-50 42-84 104-84z" fill="{c["k"]}" stroke="{c["kk"]}" stroke-width="3"/>
<path d="M78 80c18-20 42-28 70-28" fill="none" stroke="{c["ka"]}" stroke-width="11" stroke-linecap="round"/>
<path d="M150 132c10-14 34-12 48 2 16 4 40 2 47 12-9 32-46 52-95 52s-86-20-95-52c7-10 31-8 47-12 14-14 38-16 48-2z" fill="{c["t"]}"/>
<path d="M141 42q-3-15 8-20 0 7 5 9 5-6 12-3-4 6-4 14z" fill="{c["k"]}" stroke="{c["kk"]}" stroke-width="3" stroke-linejoin="round"/>'''
        yuz=gozler(poz,c,124,50)+f'<ellipse cx="80" cy="156" rx="13" ry="8.500" fill="{c["al"]}" opacity=".6"/><ellipse cx="220" cy="156" rx="13" ry="8.500" fill="{c["al"]}" opacity=".6"/><path d="M133 140q17-11 34 0-3 15-17 15t-17-15z" fill="{c["burun"]}"/><path d="M141 141q8-4 14-1" stroke="#8d6a5c" stroke-width="3" fill="none" stroke-linecap="round"/>'+agiz(poz,155)+f'<path d="M56 160l-24-5M58 171l-22 4M244 160l24-5M242 171l22 4" stroke="#fbe6cb" stroke-width="3" stroke-linecap="round" opacity=".9"/><g fill="{c["tk"]}"><circle cx="112" cy="164" r="2.300"/><circle cx="104" cy="172" r="2.300"/><circle cx="188" cy="164" r="2.300"/><circle cx="196" cy="172" r="2.300"/></g>'
        gog=f'<path d="M150 200c26 0 36 26 36 56 0 24-14 38-36 38s-36-14-36-38c0-30 10-56 36-56z" fill="{c["t"]}"/>'
    else:
        kuyruk=f'<path d="M196 274c26 8 50-4 56-24 3-9 14-8 15 2 4 30-34 50-74 40z" fill="{c["t"]}" stroke="{c["tk"]}" stroke-width="3" stroke-linejoin="round"/>'
        kulak=''.join(f'<circle cx="{x}" cy="84" r="17" fill="{c["k"]}" stroke="#767a8a" stroke-width="3"/><circle cx="{x}" cy="86" r="9" fill="{c["al"]}" opacity=".75"/>' for x in(62,238))
        kafa=f'''<path d="M150 42c62 0 104 34 104 84 0 46-42 74-104 74S46 172 46 126c0-50 42-84 104-84z" fill="{c["k"]}" stroke="#767a8a" stroke-width="3"/>
<path d="M150 42c56 0 95 27 103 69-14-15-34-20-53-15-20 5-34 9-50 9s-30-4-50-9c-19-5-39 0-53 15 8-42 47-69 103-69z" fill="{c["t"]}"/><path d="M84 74c18-14 38-20 62-20" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
<path d="M139 43q-4-15 7-21 1 7 6 9 5-7 12-3-4 6-3 15z" fill="{c["t"]}" stroke="{c["tk"]}" stroke-width="2.500" stroke-linejoin="round"/><ellipse cx="150" cy="166" rx="40" ry="28" fill="{c["ka"]}"/>'''
        yuz=gozler(poz,c,134,48)+f'<ellipse cx="78" cy="166" rx="12" ry="8" fill="{c["al"]}" opacity=".65"/><ellipse cx="222" cy="166" rx="12" ry="8" fill="{c["al"]}" opacity=".65"/><path d="M133 148q17-11 34 0-3 15-17 15t-17-15z" fill="{c["burun"]}"/><path d="M141 149q8-4 14-1" stroke="#8b8e9c" stroke-width="3" fill="none" stroke-linecap="round"/>'+agiz(poz,163).replace('#4a2c22','#16171c')
        gog=f'<path d="M150 206c22 0 32 24 32 50 0 22-12 34-32 34s-32-12-32-34c0-26 10-50 32-50z" fill="{c["ka"]}"/><path d="M92 268c-6-30 0-56 18-68M208 268c6-30 0-56-18-68" fill="none" stroke="{c["t"]}" stroke-width="11" stroke-linecap="round"/>'
    cz='#767a8a' if not su else c['kk']
    ayak=''.join(f'<ellipse cx="{x}" cy="292" rx="25" ry="14" fill="{c["pati"]}" stroke="{cz}" stroke-width="2.500"/><path d="M{x-7} 288v8M{x+7} 288v8" stroke="{cz}" stroke-width="2.400" stroke-linecap="round"/>' for x in(116,184))
    fular='<path d="M98 194q52 24 104 0l5 16q-57 26-114 0z" fill="#ffd062"/><path d="M93 210q57 26 114 0l-1.500-5q-55 25-111 0z" fill="#dca735"/>'+('' if poz=='kitap' else '<path d="M176 216l12 28-15-4-8 13-6-31z" fill="#ffd062"/><path d="M160 220l17-5 1 8-17 5z" fill="#dca735"/>')
    if not su: kollar=kollar.replace(c['kk'],'#767a8a')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{8 if poz!="kutla" else 0} 8 {292 if poz!="kutla" else 300} 306" aria-hidden="true">{YILDIZ if poz=="kutla" else ""}<ellipse cx="150" cy="303" rx="82" ry="8" fill="#0f2b45" opacity=".45"/>{kuyruk}{ayak}<path d="M150 180c44 0 66 40 66 78 0 26-24 38-66 38s-66-12-66-38c0-38 22-78 66-78z" fill="{c["k"]}" stroke="{cz}" stroke-width="3"/>{gog}{"" if poz!="kitap" else ""}{kulak}{kafa}{yuz}{fular}{kollar}</svg>'

if __name__=='__main__':
    from yap import CSS
    P=('selam','kitap','kutla')
    def tel(t,ad): return f'<figure><div class="tel"><div class="or"><div class="may" style="width:215px">{ciz(t,"selam")}</div><h1>Merhaba!<br>Ben yol arkadaşın.</h1><p>Sana her gün birkaç kelime öğreteceğim. Unutmadan önce de tekrar soracağım.</p></div><button>Başlayalım</button></div></figure>'
    def sat(t,ad): return f'<h2 class="ad">{ad}</h2><div class="sat">{tel(t,ad)}<div class="uc">'+''.join(f'<div>{ciz(t,p)}<b>{a}</b></div>' for p,a in zip(P,('Karşılarken','Öğretirken','Kutlarken')))+'</div></div>'
    open('mm.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT'+CSS+'body{margin:0;background:#e9f0f7;width:1090px;padding:26px 34px 34px;box-sizing:border-box}figure{margin:0}.ad{font:800 34px Outfit;color:#1f4468;margin:12px 0 14px}.sat{display:flex;gap:26px;align-items:stretch;margin-bottom:26px}.uc{flex:1;background:#1f4468;border-radius:30px;display:flex;align-items:center;justify-content:space-around;padding:0 14px}.uc div{width:215px;text-align:center;color:#fff;font:700 18px Inter}.uc svg{width:100%;display:block;margin-bottom:12px}</style>'+sat('su','1. Susamuru')+sat('bal','2. Bal porsuğu'))
