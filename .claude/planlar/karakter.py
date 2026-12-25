O='#a8683c'   # dış çizgi
def defs(i,isik): return f'''<defs>
<radialGradient id="g{i}" cx=".42" cy=".28" r=".85"><stop offset="0" stop-color="#ffe6c0"/><stop offset=".55" stop-color="#fbcb93"/><stop offset="1" stop-color="#eda866"/></radialGradient>
<radialGradient id="b{i}" cx=".5" cy=".2" r=".95"><stop offset="0" stop-color="#fbcb93"/><stop offset="1" stop-color="#e79f5d"/></radialGradient>
<radialGradient id="c{i}" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#ffe9cc"/></radialGradient>
<linearGradient id="t{i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ad3d6"/><stop offset="1" stop-color="#3f9fb4"/></linearGradient>
<radialGradient id="e{i}" cx=".5" cy=".95" r=".95"><stop offset="0" stop-color="#5fc0cc"/><stop offset=".38" stop-color="#37638c"/><stop offset=".75" stop-color="#241b38"/></radialGradient>
<radialGradient id="p{i}"><stop offset="0" stop-color="#ff9d8c" stop-opacity=".85"/><stop offset="1" stop-color="#ff9d8c" stop-opacity="0"/></radialGradient>
<radialGradient id="l{i}"><stop offset="0" stop-color="#ffe9a0" stop-opacity="{isik}"/><stop offset="1" stop-color="#ffd062" stop-opacity="0"/></radialGradient></defs>'''
def yildiz(x,y,r,c,don=0,ek=''):
    import math
    P=[]
    for k in range(10):
        a=math.radians(-90+36*k+don); q=r if k%2==0 else r*.52
        P.append(f'{x+q*math.cos(a):.1f} {y+q*math.sin(a):.1f}')
    return f'<path d="M{"L".join(P)}z" fill="{c}" stroke="{c}" stroke-width="{r*.38:.1f}" stroke-linejoin="round" {ek}/>'
def goz(i,poz):
    s=''
    for y,x in((-1,103),(1,197)):
        if poz=='kutla': s+=f'<path d="M{x-20} 158q20-27 40 0" fill="none" stroke="#33223a" stroke-width="7.500" stroke-linecap="round"/><path d="M{x+y*20} 156l{y*8}-4" stroke="#33223a" stroke-width="5" stroke-linecap="round"/>'; continue
        dx,dy={'selam':(0,0),'kitap':(0,5),'merak':(4,-5)}[poz]
        s+=f'''<ellipse cx="{x}" cy="152" rx="24" ry="27.500" fill="#fff"/><ellipse cx="{x+dx*.6}" cy="{153+dy*.5}" rx="22" ry="25.500" fill="url(#e{i})"/><ellipse cx="{x+dx}" cy="{152+dy}" rx="11" ry="13.500" fill="#170f26" opacity=".75"/>
<circle cx="{x+8+dx}" cy="{141+dy}" r="8" fill="#fff"/><circle cx="{x-8+dx}" cy="{163+dy}" r="4" fill="#fff" opacity=".9"/>{yildiz(x+5+dx,168+dy*.6,2.6,'#d8f7f7')}
<path d="M{x-25} 146q7-24 27-23 18 1 23 20" fill="none" stroke="#33223a" stroke-width="5.500" stroke-linecap="round"/><path d="M{x+y*23} 137l{y*8}-6M{x+y*17} 129l{y*6}-7" stroke="#33223a" stroke-width="3.600" stroke-linecap="round"/>'''
    return s
def agiz(poz):
    d='<path d="M150 178v5M150 183q-9 11-19 3M150 183q9 11 19 3" fill="none" stroke="#7a3f33" stroke-width="4" stroke-linecap="round"/>'
    if poz=='merak': return '<ellipse cx="150" cy="190" rx="6.500" ry="7.500" fill="#a8433f"/><path d="M150 177v4" stroke="#7a3f33" stroke-width="4" stroke-linecap="round"/>'
    if poz=='kitap': return d
    h=24 if poz=='kutla' else 17
    return f'<path d="M134 187q16 7 32 0-1 {h}-16 {h}t-16-{h}z" fill="#a8433f"/><path d="M141 {183+h*.62:.0f}q9-6 18 0-2 {h*.34:.0f}-9 {h*.34:.0f}t-9-{h*.34:.0f}z" fill="#ff9f98"/>'+d
def kol(i,yon,tur):
    X=lambda x:150+yon*x
    d,(ux,uy)={'asagi':(f'M{X(47)} 238q{yon*20} 10 {yon*12} 32',(X(60),272)),'yukari':(f'M{X(46)} 240q{yon*48} 2 {yon*72} -40',(X(122),194)),'one':(f'M{X(50)} 238q{yon*14} 20 {yon*-10} 28',(X(42),266)),'cene':(f'M{X(46)} 246q{yon*30} -2 {yon*4} -32',(X(50),212))}[tur]
    s=f'<path d="{d}" fill="none" stroke="{O}" stroke-width="33" stroke-linecap="round"/><path d="{d}" fill="none" stroke="#f3b87c" stroke-width="28" stroke-linecap="round"/><circle cx="{ux}" cy="{uy}" r="17" fill="#fff3df" stroke="{O}" stroke-width="2.600"/>'
    if tur=='yukari': s+=f'<ellipse cx="{ux}" cy="{uy+4}" rx="7.500" ry="6" fill="#ff9d94"/>'+''.join(f'<circle cx="{ux+a}" cy="{uy+b}" r="3.100" fill="#ff9d94"/>' for a,b in((-8.5,-4),(0,-8.5),(8.5,-4)))
    else: s+=f'<path d="M{ux-5} {uy+6}v6M{ux+5} {uy+6}v6" stroke="{O}" stroke-width="2.400" stroke-linecap="round"/>'
    return s
def kitap(): return '''<g><path d="M150 252c-16-12-40-14-62-9v56c22-5 46-3 62 9 16-12 40-14 62-9v-56c-22-5-46-3-62 9z" fill="#2f86a0" stroke="#1d5a73" stroke-width="3" stroke-linejoin="round"/><path d="M150 250c-14-11-35-13-55-9v50c20-4 41-2 55 9z" fill="#fffaf0"/><path d="M150 250c14-11 35-13 55-9v50c-20-4-41-2-55 9z" fill="#f6ecd9"/><path d="M106 254q18-2 33 6M106 264q18-2 33 6M106 274q12-1 22 3M194 254q-18-2-33 6M194 264q-18-2-33 6" fill="none" stroke="#8fb0c4" stroke-width="3.400" stroke-linecap="round"/><path d="M150 250v50" stroke="#d8c9ac" stroke-width="2.600"/>'''+yildiz(184,277,6,'#ffd062')+'</g>'
def ciz(poz,i=None):
    i=i or poz[:2]; isik={'selam':.75,'kitap':.85,'merak':.18,'kutla':1}[poz]
    r={'selam':-3,'kitap':0,'merak':7,'kutla':0}[poz]
    kuyruk=f'''<path d="M196 292c40 14 92-2 96-48 2-26-17-42-36-35-15 6-15 25-3 30-5 16-28 21-55 12z" fill="url(#b{i})" stroke="{O}" stroke-width="3" stroke-linejoin="round"/><path d="M291 236c-2-21-19-33-35-27-15 6-15 25-3 30l7-9 9 9 9-10z" fill="url(#t{i})" stroke="{O}" stroke-width="3" stroke-linejoin="round"/>'''
    ayak=''.join(f'<g transform="rotate({a} {x} 302)"><ellipse cx="{x}" cy="302" rx="27" ry="21" fill="#fff3df" stroke="{O}" stroke-width="2.800"/><ellipse cx="{x}" cy="307" rx="10.500" ry="8" fill="#ff9d94"/>'+''.join(f'<circle cx="{x+q}" cy="{293-(q==0)*3}" r="4.200" fill="#ff9d94"/>' for q in(-12,0,12))+'</g>' for x,a in((108,-14),(192,14)))
    govde=f'<path d="M150 196c42 0 66 38 66 74 0 30-26 44-66 44s-66-14-66-44c0-36 24-74 66-74z" fill="url(#b{i})" stroke="{O}" stroke-width="3"/><path d="M150 214c26 0 40 26 40 52 0 26-16 40-40 40s-40-14-40-40c0-26 14-52 40-52z" fill="url(#c{i})"/>'
    kulak=''.join(f'''<g transform="{'translate(300 0) scale(-1 1)' if s else ''}"><path d="M66 104C36 92 14 62 20 34c30-6 66 14 80 40z" fill="url(#g{i})" stroke="{O}" stroke-width="3" stroke-linejoin="round"/><path d="M20 34c14-3 30 0 44 7l-6 12-11-3-3 12-13 0C22 51 18 42 20 34z" fill="url(#t{i})"/><path d="M70 92C54 86 46 77 44 68c14 0 30 2 42 10z" fill="#ffb3a2" opacity=".8"/><path d="M66 104C36 92 14 62 20 34c30-6 66 14 80 40" fill="none" stroke="{O}" stroke-width="3" stroke-linejoin="round"/></g>''' for s in(0,1))
    kafa=f'''<path d="M150 60c64 0 110 34 110 88 0 9 4 13 9 17-7 2-11 5-13 9 4 3 6 6 7 11-8-1-13 1-17 5-20 20-54 30-96 30s-76-10-96-30c-4-4-9-6-17-5 1-5 3-8 7-11-2-4-6-7-13-9 5-4 9-8 9-17 0-54 46-88 110-88z" fill="url(#g{i})" stroke="{O}" stroke-width="3" stroke-linejoin="round"/>
<path d="M150 150c10-10 27-8 38 4 14 14 38 8 53 18-4 14-14 25-29 33-17 7-38 10-62 10s-45-3-62-10c-15-8-25-19-29-33 15-10 39-4 53-18 11-12 28-14 38-4z" fill="url(#c{i})"/>
<path d="M84 96c14-14 32-20 52-22" fill="none" stroke="#fff4dc" stroke-width="9" stroke-linecap="round" opacity=".8"/>
<path d="M88 116q12-9 24-4M212 116q-12-9-24-4" fill="none" stroke="#b9773f" stroke-width="5" stroke-linecap="round" {'transform="translate(0 -6)"' if poz in('merak','kutla') else ''}/>'''
    anten=f'''<circle cx="176" cy="14" r="46" fill="url(#l{i})"/><path d="M151 62c-3-20 4-36 20-42" fill="none" stroke="{O}" stroke-width="8" stroke-linecap="round"/><path d="M151 62c-3-20 4-36 20-42" fill="none" stroke="#f3b87c" stroke-width="3.600" stroke-linecap="round"/>{yildiz(177,14,13,'#ffd062' if poz!='merak' else '#e2c98d',12)}{yildiz(176,13,5,'#fff6d0',12) if poz!='merak' else ''}
<path d="M126 66c-6-14 0-24 10-27-1 7 2 11 6 12 1-9 8-15 17-14-3 5-2 10 1 13 6-5 13-5 18 0-8 2-11 8-12 16z" fill="url(#g{i})" stroke="{O}" stroke-width="3" stroke-linejoin="round"/><path d="M130 68h36" stroke="#fbd3a0" stroke-width="7"/>'''
    yuz=f'<ellipse cx="72" cy="182" rx="22" ry="15" fill="url(#p{i})"/><ellipse cx="228" cy="182" rx="22" ry="15" fill="url(#p{i})"/>{goz(i,poz)}<path d="M137 167q13-8 26 0-2 12-13 12t-13-12z" fill="#7a3f33"/><path d="M144 168q6-3 11-1" stroke="#c98a78" stroke-width="3" fill="none" stroke-linecap="round"/>{agiz(poz)}<g fill="#e2ab78"><circle cx="118" cy="190" r="2.300"/><circle cx="110" cy="198" r="2.300"/><circle cx="182" cy="190" r="2.300"/><circle cx="190" cy="198" r="2.300"/></g>'
    fular=f'<path d="M100 212q50 26 100 0l7 15q-57 31-114 0z" fill="url(#t{i})" stroke="#2c7a8c" stroke-width="2.600" stroke-linejoin="round"/>'+('' if poz=='kitap' else f'<path d="M138 236l-13 30 16-5 9 13 7-35z" fill="url(#t{i})" stroke="#2c7a8c" stroke-width="2.600" stroke-linejoin="round"/><circle cx="147" cy="236" r="8" fill="#ffd062" stroke="#c98f25" stroke-width="2.400"/>')
    k={'selam':kol(i,-1,'asagi')+kol(i,1,'yukari'),'kitap':kitap()+kol(i,-1,'one')+kol(i,1,'one'),'merak':kol(i,-1,'asagi')+kol(i,1,'cene'),'kutla':kol(i,-1,'yukari')+kol(i,1,'yukari')}[poz]
    sus={'kutla':yildiz(12,130,8,'#ffd062',10)+yildiz(292,118,8,'#ffd062',-8)+yildiz(-6,74,5,'#a9d3ff')+yildiz(306,66,5,'#a9d3ff')+'<circle cx="60" cy="16" r="4" fill="#ff9d94"/><circle cx="250" cy="14" r="4" fill="#7ad3d6"/>','merak':'<text x="2" y="98" font-family="Outfit" font-weight="800" font-size="46" fill="#a9d3ff" transform="rotate(-12 2 98)">?</text>'}.get(poz,'')
    kafaTum=f'<g transform="rotate({r} 150 215)">{kulak}{anten if poz!="x" else ""}{kafa}{yuz}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -34 340 366" aria-hidden="true">{defs(i,isik)}<ellipse cx="156" cy="320" rx="100" ry="9" fill="#0f2b45" opacity=".45"/>{sus}{kuyruk}{govde}{ayak}{kafaTum}{fular}{k}</svg>'
if __name__=='__main__':
    raise SystemExit("ciz(poz) kullanin")
