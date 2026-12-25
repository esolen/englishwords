# Ayrıntılı susamuru: 400x480 tuval, orta x=200. Bütün çizim elle yazılmış SVG'dir.
import math
FUR={'kahve':('#a8744e','#c8936a','#7b5035','#553321','#fff0da','#f0d2ad'),'findik':('#bd8450','#dba472','#8e5c33','#643c1e','#fff3df','#f2d6b0'),'cikolata':('#80563f','#a0745a','#5b3a29','#3b2318','#fbe6cf','#e6c6a4'),'bal':('#d6a163','#efc48d','#a87539','#77501f','#fff7e8','#f5deb8'),'kizil':('#c67744','#e39c69','#955027','#693314','#fff0dc','#f3d0a9')}
def star(x,y,r,c,don=0,st=None):
    P=[f'{x+(r if k%2==0 else r*.52)*math.cos(math.radians(-90+36*k+don)):.1f} {y+(r if k%2==0 else r*.52)*math.sin(math.radians(-90+36*k+don)):.1f}' for k in range(10)]
    return f'<path d="M{"L".join(P)}z" fill="{c}" stroke="{st or c}" stroke-width="{r*.2:.1f}" stroke-linejoin="round"/>'
def pth(d,f,s,w=3.5,x=''): return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {x}/>'
def ln(d,s,w=3,o=1): return f'<path d="{d}" fill="none" stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" opacity="{o}"/>'
def ikiz(g): return g+f'<g transform="translate(400 0) scale(-1 1)">{g}</g>'
HEAD='M200 98C268 98 310 138 313 192q12 8 17 21-11-2-17 3 7 8 8 20-11-4-18 1C288 268 248 284 200 284S112 268 97 237q-7-5-18-1 1-12 8-20-6-5-17-3 5-13 17-21C90 138 132 98 200 98z'
BODY='M200 256c34 0 58 26 70 66 12 42-4 88-70 88s-82-46-70-88c12-40 36-66 70-66z'
def bot(c,d,l,man):   # sağ bot; ikiz ile aynalanır
    return pth('M212 384h46v34c14 4 28 12 28 26 0 8-5 11-14 11h-54q-8 0-8-9z',c,d)+pth('M210 443h75q2 14-13 14h-54q-9 0-8-14z',d,d,2)+ln('M224 398v32',l,6,.6)+ln('M258 432q12 3 17 9',l,5,.6)+pth('M206 378q30 9 58 0l3 19q-32 10-64 0z',man,d)
def pati(f): return pth('M210 396q24-10 46 0v24c18 4 30 12 30 24 0 9-7 12-16 12h-52q-12 0-11-14z',f[0],f[3])+ln('M252 442v12M268 442v12',f[3],3)
ARM={'yukari':('M256 304Q316 338 328 268',328,266,8),'bel':('M256 304Q322 334 272 356',270,357,0),'asagi':('M256 304Q298 330 292 368',292,370,0),'on':('M256 304Q300 348 236 350',236,350,-60),'yana':('M256 304Q300 334 336 312',338,310,30),'selam':('M256 304Q322 332 334 258',335,254,8)}
def kol(f,tur,sol=False,kol_c=None,man=None,eld=None,arac='',avuc=False):
    d,x,y,don=ARM[tur]; el=eld or (f[2],f[3],f[1]); pl='pathLength="100"'
    s=f'<path d="{d}" transform="translate(0 7)" fill="none" stroke="#1a0d06" stroke-width="42" stroke-linecap="round" opacity=".16"/>'
    s+=f'<path d="{d}" fill="none" stroke="{f[3]}" stroke-width="43" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{f[0]}" stroke-width="36" stroke-linecap="round"/><path d="{d}" transform="translate(-3 -7)" fill="none" stroke="{f[1]}" stroke-width="9" stroke-linecap="round" opacity=".55"/>'
    if kol_c:
        c,dc,l=kol_c; s+=f'<circle cx="256" cy="304" r="21.500" fill="{dc}"/><path d="{d}" {pl} fill="none" stroke="{dc}" stroke-width="47" stroke-dasharray="69 200"/><circle cx="256" cy="304" r="19" fill="{c}"/><path d="{d}" {pl} fill="none" stroke="{c}" stroke-width="40" stroke-dasharray="66 200"/><path d="{d}" {pl} transform="translate(-2 -8)" fill="none" stroke="{l}" stroke-width="8" stroke-dasharray="58 200" stroke-linecap="round" opacity=".6"/>'
        if man: s+=f'<path d="{d}" {pl} fill="none" stroke="{man}" stroke-width="40" stroke-dasharray="0 58 5 200"/>'
    if tur=='bel': pass
    if avuc:
        s+=pth(f'M{x-18} {y+4}c-4-18 4-28 10-26 2-10 14-11 17-2 8-4 14 4 12 13 4 18-6 28-19 28s-17-5-20-13z',el[0],el[1],3)+f'<ellipse cx="{x+1}" cy="{y+5}" rx="9" ry="7" fill="#f7a893"/>'+''.join(f'<circle cx="{x+a}" cy="{y+b}" r="3.700" fill="#f7a893"/>' for a,b in((-9,-8),(1,-13),(11,-8)))
    else:
        s+=f'<circle cx="{x}" cy="{y}" r="19" fill="{el[0]}" stroke="{el[1]}" stroke-width="3.500"/>'
        g=''.join(f'<rect x="{x-19}" y="{y-16+n*11}" width="35" height="12" rx="6" fill="{el[0]}" stroke="{el[1]}" stroke-width="2.800"/>' for n in range(3))+ln(f'M{x-12} {y-11}h12',el[2],3,.7)
        if arac or tur=='on': s+=(f'<g transform="translate({x} {y})">{arac}</g>' if arac else '')+f'<g transform="rotate({don} {x} {y})">{g}</g>'
        else: s+=ln(f'M{x-7} {y+6}v9M{x+5} {y+6}v9',el[1],3)
    return f'<g transform="translate(400 0) scale(-1 1)">{s}</g>' if sol else s
def goz(x,y,tur,f,bak=(0,0)):
    if tur=='gulen': return ln(f'M{x-22} {y+8}q22-32 44 0','#2a1710',8)
    if tur=='kirp': return ln(f'M{x-22} {y-2}q22 22 44 0','#2a1710',8)+ln(f'M{x+20} {y+2}l8 7M{x+12} {y+8}l5 9','#2a1710',4)
    a,b=bak
    if tur.startswith('kar'):   # yetişkin bakış: daha küçük göz, üst kapak; sondaki sayı kapağın inişi
        kp=int(tur[3:] or 8); sg=1 if x>200 else -1; n=f'{x}{kp}'; ic=f'<ellipse cx="{x+a}" cy="{y+3+b}" rx="18" ry="21" fill="#1f110b"/><path d="M{x+a-13} {y+8+b}a13.500 13.500 0 0 0 26 0q-13 8-26 0z" fill="#b56f38"/><circle cx="{x+a+6}" cy="{y-2+b}" r="6.500" fill="#fff"/><circle cx="{x+a-6}" cy="{y+10+b}" r="2.500" fill="#fff"/>'
        ky=y-24+kp; L=f'M{x-26} {ky-sg*-3}Q{x} {ky-5} {x+26} {ky-sg*3}'
        L=f'M{x-28} {ky+(1 if sg>0 else 5)}Q{x} {ky-7} {x+28} {ky+(5 if sg>0 else 1)}'
        return f'<clipPath id="g{n}"><ellipse cx="{x}" cy="{y}" rx="23" ry="24"/></clipPath><ellipse cx="{x}" cy="{y}" rx="23" ry="24" fill="#fff"/><g clip-path="url(#g{n})">{ic}<path d="{L}V{y-40}H{x-26}z" fill="{f[2]}"/></g>'+ln(L,'#2a1710',6)+f'<path d="M{x-23} {y}a23 24 0 0 0 46 0" fill="none" stroke="{f[2]}" stroke-width="2.500"/>'
    s=f'<ellipse cx="{x}" cy="{y}" rx="25" ry="29" fill="#fff"/><g transform="translate({a} {b})"><ellipse cx="{x}" cy="{y+1}" rx="22" ry="26" fill="#1f110b"/><path d="M{x-17} {y+8}a18 18 0 0 0 34 0q-17 10-34 0z" fill="#b56f38"/><path d="M{x-11} {y+16}a13 11 0 0 0 22 0q-11 5-22 0z" fill="#f0b46a"/><circle cx="{x+8}" cy="{y-10}" r="9" fill="#fff"/><circle cx="{x-9}" cy="{y+8}" r="4" fill="#fff"/><circle cx="{x-10}" cy="{y-8}" r="2.500" fill="#fff" opacity=".8"/></g>'
    return s+ln(f'M{x-26} {y-6}C{x-22} {y-36} {x+22} {y-36} {x+26} {y-6}','#2a1710',6)
def ciz(i,kurk='kahve',sol='bel',sag='yukari',arac='',arac_sol='',avuc=False,kol_c=None,man=None,eld=None,goz_=('ac','ac'),bak=(0,0),agiz='gul',kas=0,sapka='',arka='',giysi='',yaka='',ayak=None,yuz='',on='',egik=-3,kafa=1,kasli=True,pembe=.5,kulak=True,uste=''):
    f=FUR[kurk]; k,a,m,d,t,t2=f; o=[]
    o.append(f'<defs><radialGradient id="h{i}" cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="{a}"/><stop offset=".6" stop-color="{k}"/><stop offset="1" stop-color="{m}"/></radialGradient><linearGradient id="b{i}" x1="0" x2="1"><stop offset="0" stop-color="{a}"/><stop offset=".45" stop-color="{k}"/><stop offset="1" stop-color="{m}"/></linearGradient><radialGradient id="c{i}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#fffdf8"/><stop offset=".6" stop-color="{t}"/><stop offset="1" stop-color="{t2}"/></radialGradient><clipPath id="p{i}"><path d="{HEAD}"/></clipPath><clipPath id="q{i}"><path d="{BODY}"/></clipPath></defs>')
    o.append('<ellipse cx="206" cy="456" rx="118" ry="13" fill="#0b2137" opacity=".5"/>'+arka)
    o.append(pth('M240 392c52 30 104 6 112-54 3-24 30-20 29 4-3 74-72 122-146 88z',f'url(#b{i})',d)+ln('M262 414c44 12 84-10 96-62',a,7,.5)+ln('M300 430l-6-14M326 416l-9-12M346 394l-12-8',d,3,.35))
    o.append(ikiz(ayak or pati(f)))
    o.append(pth(BODY,f'url(#b{i})',d)+f'<g clip-path="url(#q{i})"><ellipse cx="200" cy="352" rx="46" ry="62" fill="url(#c{i})"/>'+ln('M186 330l5 9M200 336v10M214 330l-5 9M192 356l4 8M208 356l-4 8',t2,3)+f'<ellipse cx="200" cy="276" rx="92" ry="26" fill="#1a0d06" opacity=".2"/>{giysi}</g>'+f'<path d="{BODY}" fill="none" stroke="{d}" stroke-width="3.500"/>'+yaka)
    h=[]
    if kulak: h.append(ikiz(f'<circle cx="298" cy="132" r="25" fill="{k}" stroke="{d}" stroke-width="3.500"/><circle cx="299" cy="134" r="14" fill="#e99a86"/><path d="M288 142q8-12 18-10" fill="none" stroke="{a}" stroke-width="4" stroke-linecap="round"/>'))
    h.append(pth(HEAD,f'url(#h{i})',d)+f'<g clip-path="url(#p{i})">')
    h.append(f'<path d="M200 202c10-26 44-34 74-18 26 4 40 14 62 18-8 58-66 92-136 92S72 260 64 202c22-4 36-14 62-18 30-16 64-8 74 18z" fill="url(#c{i})"/>'+f'<path d="M80 236c26 34 76 44 120 44s94-10 120-44v60H80z" fill="{t2}" opacity=".6"/>')
    h.append(ln('M150 116l5 12M168 108l3 12M246 112l-4 12M118 150l9 7M282 150l-9 7',m,3.5,.45)+ln('M122 140c14-20 36-30 62-32',a,9,.6))
    if pembe: h.append('<ellipse cx="116" cy="236" rx="20" ry="12" fill="#ff8f7c" opacity=".5"/><ellipse cx="284" cy="236" rx="20" ry="12" fill="#ff8f7c" opacity=".5"/>'+ln('M108 238l5-6M118 239l5-6M276 238l5-6M286 239l5-6','#e8705e',2.5,.6))
    if sapka: h.append(f'<path d="M70 90h260v62q-130 30-260 0z" fill="#1a0d06" opacity=".22"/>')
    h.append('</g>')
    h.append(goz(148,194,goz_[0],f,bak)+goz(252,194,goz_[1],f,bak)+(ln(f'M{130} {158+kas}q16-12 34-3',d,6)+ln(f'M{270} {158-kas}q-16-12-34-3',d,6) if kasli else ''))
    h.append(f'<ellipse cx="180" cy="240" rx="24" ry="18" fill="#fffdf8"/><ellipse cx="220" cy="240" rx="24" ry="18" fill="#fffdf8"/>')
    M={'gul':'<path d="M180 249q20 9 40 0-1 26-20 26t-20-26z" fill="#8c2f2b" stroke="#4a2418" stroke-width="3" stroke-linejoin="round"/><path d="M187 266q13-10 26 0-4 9-13 9t-13-9z" fill="#ff9d97"/><path d="M193 251.500h14v4.500q-7 3-14 0z" fill="#fff"/>','kahkaha':'<path d="M173 246q27 11 54 0-1 36-27 36t-27-36z" fill="#8c2f2b" stroke="#4a2418" stroke-width="3" stroke-linejoin="round"/><path d="M183 269q17-13 34 0-5 12-17 12t-17-12z" fill="#ff9d97"/><path d="M190 250.500h20v5q-10 3-20 0z" fill="#fff"/>','yan':'','o':'<ellipse cx="200" cy="262" rx="8" ry="9" fill="#8c2f2b" stroke="#4a2418" stroke-width="3"/>'}[agiz]
    h.append(M+ln('M200 236v9M200 245q-12 13-26 1M200 245q12 13 26 1' if agiz!='yan' else 'M200 236v9M200 245q-10 11-22 3M200 245q16 16 36-3q3-2 2-6','#4a2418',4.5))
    h.append('<path d="M178 222q22-13 44 0-4 20-22 20t-22-20z" fill="#33201a" stroke="#1d100b" stroke-width="2"/>'+ln('M189 222q9-5 18-1','#b48d7c',4)+''.join(f'<circle cx="{x}" cy="{y}" r="2.300" fill="#c9a27e"/>' for x,y in((170,240),(163,247),(230,240),(237,247)))+ln('M104 246l-42-8M106 256l-40 4M296 246l42-8M294 256l40 4','#fff6e6',3,.95))
    h.append(yuz+sapka)
    if not sapka: pass
    o.append(f'<g transform="translate(200 284) scale({kafa}) rotate({egik}) translate(-200 -284)">{"".join(h)}</g>'+uste)
    o.append(kol(f,sol,True,kol_c,man,eld,arac_sol)+kol(f,sag,False,kol_c,man,eld,arac,avuc)+on)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -44 420 516">{"".join(o)}</svg>'
# ---- şapkalar (kafa üstü ≈ y 98; kenar ≈ y 122)
def tuylu(c,l,d,bant,tuy,td,tl):
    f=pth('M250 92c14-62 62-104 124-92-14 3-20 9-23 16 12-1 19 3 24 9-15 1-24 8-29 17 10-1 16 2 20 6-14 1-23 6-29 14 8 0 12 2 15 5-28 6-54 22-102 25z',tuy,td)+ln('M254 90c18-42 52-70 96-80M272 62l6-26M290 42l10-24M282 66l26-8M302 48l28-8',td,3,.75)+ln('M262 66c12-28 34-48 62-56',tl,6,.8)
    return pth('M128 112c-4-56 14-92 42-92 14 0 18 10 32 10s22-12 36-8c24 8 34 40 36 88z',c,d)+ln('M146 74c2-20 10-34 22-38',l,9,.8)+ln('M202 32c-3 14-3 26 0 38',d,3,.4)+pth('M127 92q74 26 147-4v24q-72 26-147 2z',bant,d)+f+pth('M74 92c-8 40 48 58 126 56 84-2 142-30 134-78-30 32-78 44-134 44-54 0-100-6-126-22z',c,d)+ln('M92 116c26 14 62 19 104 19 34 0 62-4 84-12',l,7,.7)+'<circle cx="252" cy="100" r="13" fill="#ffd062" stroke="#a9762a" stroke-width="3.500"/><circle cx="248" cy="96" r="4" fill="#fff4cf"/>'
def sivri(c,l,d,bant):
    return pth('M122 112C136 60 158 18 200-14c20-18 58-22 72 0-20-4-32 2-36 14 22 32 36 64 44 106z',c,d)+ln('M150 80c10-28 26-52 44-68',l,9,.7)+ln('M236 0c-8 4-16 6-22 5M170 40q22 10 50 2',d,3,.45)+star(180,62,13,'#ffd062',-10)+star(226,40,8,'#ffd062',12)+star(238,74,10,'#ffd062',6)+pth('M121 90q80 26 157-4l4 24q-82 28-164 4z',bant,d)+pth('M184 94h32v28h-32z','#ffe9a8','#a9762a',3.5)+pth('M193 102h14v12h-14z',bant,'#a9762a',2.5)+pth('M62 98c-2 38 60 52 138 50 80-2 140-22 138-62-34 26-84 34-138 34s-104-6-138-22z',c,d)+ln('M84 122c30 10 68 14 112 14',l,7,.6)+star(276,-2,15,'#ffd062',12,'#c9942a')
def kaptan(c,l,d):
    return pth('M104 84c-14-44 44-66 96-66s110 22 96 66q-96 34-192 0z','#fffdf8','#8ea6bf')+ln('M122 66c14-20 40-30 70-31','#fff',9)+ln('M130 88q70 16 140 0','#c9d8e6',5)+pth('M106 80q94 34 188 0l4 34q-98 32-196 0z',c,d)+ln('M112 102q88 28 176 0','#ffd062',5)+pth('M112 116q88 30 176 0c10 14 6 26-4 32-50-16-118-16-168 0-10-6-14-18-4-32z','#1c2c40','#0c1826')+ln('M128 132q70-16 134-2','#5d7893',6,.8)+'<circle cx="200" cy="94" r="21" fill="#ffd062" stroke="#a9762a" stroke-width="3.500"/>'+ln('M200 82v24M192 88h16M188 98c2 10 22 10 24 0','#1f4468',4)
def kasket(c,l,d):
    return pth('M92 118C80 64 138 30 206 32c68 2 112 34 104 82-66 24-154 26-218 4z',c,d)+''.join(ln(q,d,3,.45) for q in('M200 36c-30 20-42 52-42 88','M200 36c30 20 44 50 46 86','M196 36c-50 12-78 40-86 78','M206 36c48 10 76 36 86 74'))+ln('M116 84c12-20 32-32 58-38',l,9,.7)+f'<circle cx="202" cy="34" r="9" fill="{c}" stroke="{d}" stroke-width="3.500"/>'+pth('M104 116c60 20 136 20 196-2 16 20 0 34-24 32-44-12-104-12-148 0-26 2-40-12-24-30z',l,d)+ln('M128 134q70-14 140 0',c,5,.8)
def kasif(c,l,d,bant):
    return pth('M126 110c-6-60 24-86 74-86s82 26 76 86z',c,d)+ln('M146 70c6-20 20-30 38-33',l,9,.8)+ln('M200 26v40M170 34q30 10 60 0',d,3,.35)+pth('M125 86q76 22 151 0v24q-76 22-151 0z',bant,d)+pth('M52 118c30-22 56-24 74-20 48 16 100 16 148 0 18-4 44-2 74 20-14 30-80 40-148 40S66 148 52 118z',c,d)+ln('M78 122c30 18 74 24 118 24',l,7,.7)
def kep(c,l,d): return pth('M116 84v36q84 34 168 0V84z',c,d)+pth('M200 8l146 50-146 54L54 58z',l,d)+ln('M84 58l114-38',"#fff",5,.35)+ln('M200 58l108 18v34','#ffd062',6)+pth('M308 104l-11 34h22z','#ffd062','#a9762a',3)+'<circle cx="308" cy="104" r="8" fill="#ffe9a8" stroke="#a9762a" stroke-width="3"/><ellipse cx="200" cy="58" rx="9" ry="5" fill="#ffd062"/>'
# ---- giysiler
def pelerin(c,l,d): return pth('M140 270C92 320 62 380 52 440q40 14 74 0 34 14 74 2 40 12 74-2 34 14 74 0C338 380 308 320 260 270z',c,d)+ln('M118 320c-14 34-24 70-28 112M282 320c14 34 24 70 28 112',l,7,.6)+ln('M126 440q6-40 14-66M274 440q-6-40-14-66',d,4,.4)
def yaka(c,l,d,tok=True): return pth('M132 276q68 40 136 0l12 24q-80 52-160 0z',c,d)+ln('M138 290q24 16 52 19',l,6,.7)+('<circle cx="200" cy="314" r="14" fill="#ffd062" stroke="#a9762a" stroke-width="3.500"/><circle cx="195" cy="309" r="4.500" fill="#fff4cf"/>' if tok else '')
def kemer(c,d,y=372): return pth(f'M100 {y}q100 26 200 0v20q-100 26-200 0z',c,d)+pth(f'M182 {y+7}h36v27h-36z','#ffd062','#a9762a')+pth(f'M191 {y+15}h18v11h-18z',c,'#a9762a',2.5)
def yelek(c,l,d): return pth('M110 250h66c-4 50 0 100 14 134l-14 40h-76z',c,d)+pth('M290 250h-66c4 50 0 100-14 134l14 40h76z',c,d)+ln('M146 300c-6 30-6 60 0 90',l,7,.6)+'<circle cx="180" cy="342" r="5" fill="#ffd062"/><circle cx="184" cy="364" r="5" fill="#ffd062"/>'
def ceket(c,l,d): return pth('M100 250h200v170H100z',c,d)+pth('M174 250h52l-14 70h-24z','#fffdf8','#a9b8c8')+ln('M200 320v100',d,4)+pth('M166 262l34 58-14 14-36-46z',l,d)+pth('M234 262l-34 58 14 14 36-46z',l,d)+''.join(f'<circle cx="{x}" cy="{y}" r="5.500" fill="#ffd062" stroke="#a9762a" stroke-width="2"/>' for x in(182,218) for y in(350,372))+ln('M142 300c-8 30-8 60-2 90',l,7,.7)
def atki(c,l,d,serit): return pth('M128 274q72 44 144 0l10 26q-82 52-164 0z',c,d)+ln('M146 288l-6 20M170 298l-3 20M230 298l3 20M254 288l6 20',serit,9)+pth('M222 306l40-8 18 70-18-5-8 10-12-7-10 9z',c,d)+ln('M232 328l36-9M237 348l36-9',serit,8)
def canta(c,l,d,xy=(96,352)): x,y=xy; return ln('M158 274C190 320 158 350 128 362','#4b2d18',13)+ln('M158 274C190 320 158 350 128 362','#8a5a34',8)+pth(f'M{x-22} {y}h62q8 0 8 8v40q0 12-12 12h-54q-12 0-12-12v-40q0-8 8-8z',c,d)+pth(f'M{x-30} {y}h78v18q-39 24-78 0z',l,d)+f'<circle cx="{x+9}" cy="{y+27}" r="6" fill="#ffd062" stroke="#a9762a" stroke-width="2.500"/>'
def papyon(c,d): return pth('M200 306l-34-18q-8 18 0 38zM200 306l34-18q8 18 0 38z',c,d)+pth('M191 297h18v18h-18z',c,d)
# ---- eldeki araçlar (0,0 = elin ortası)
DEGNEK='<g transform="rotate(14)"><circle cy="-112" r="42" fill="#ffd062" opacity=".13"/><circle cy="-112" r="28" fill="#ffd062" opacity=".22"/>'+pth('M-7 36l3-134h8l3 134q-7 8-14 0z','#8f5c34','#48290f')+ln('M-1-88v100','#c98f58',2.5,.8)+ln('M-8 24h16M-7 14h14M-5-50h10','#ffd062',5)+star(0,-114,20,'#ffd062',-10,'#c9942a')+star(-3,-119,7,'#fff4cf')+star(-36,-132,7,'#fff0b8')+star(34,-140,5,'#fff0b8')+star(38,-96,6,'#fff0b8')+'</g>'
CETVEL='<g transform="rotate(14)">'+pth('M-13-124h26v164h-26z','#ffd062','#a9762a')+ln('M7-118v150','#fff0b8',4,.8)+''.join(ln(f'M-12 {y}h{12 if n%2==0 else 7}','#7b5320',2.8) for n,y in enumerate(range(-112,30,11)))+'</g>'
BUYUTEC='<g transform="rotate(10)">'+pth('M-7-30h14v72q-7 8-14 0z','#8f5c34','#48290f')+'<circle cy="-72" r="42" fill="#d6f0ff" fill-opacity=".32" stroke="#a9762a" stroke-width="15"/><circle cy="-72" r="42" fill="none" stroke="#ffd062" stroke-width="9"/>'+ln('M-26-80q6-20 24-24','#fff',6)+'<text x="0" y="-55" text-anchor="middle" font-family="Outfit" font-weight="800" font-size="46" fill="#fff">A</text></g>'
DURBUN='<g transform="rotate(24) scale(.92)">'+pth('M-12 40h24v-60h-24z','#c9942a','#6f4a12')+pth('M-15-20h30v-46h-30z','#2f6ea0','#12283e')+pth('M-19-66h38v-44h-38z','#ffd062','#8a5f14')+ln('M-6-104v32','#fff4cf',5,.9)+'<ellipse cx="0" cy="-110" rx="19" ry="6" fill="#d6f0ff" stroke="#8a5f14" stroke-width="3"/></g>'
FENER=ln('M0-6v26','#6f4a12',6)+'<circle cy="64" r="62" fill="#ffd062" opacity=".13"/><circle cy="64" r="44" fill="#ffd062" opacity=".2"/>'+pth('M-20 34h40l8 12h-56z','#c9942a','#6f4a12')+pth('M-24 46h48v42h-48z','#fff3c4','#6f4a12')+star(0,67,15,'#ffb52e',0,'#e08a12')+pth('M-28 88h56v12h-56z','#c9942a','#6f4a12')+ln('M-14 34q14-26 28 0','#6f4a12',4)
def kitapk(c,l,d): return f'<g transform="rotate(-8)">'+pth('M-34-44h62q8 0 8 8v72q0 8-8 8h-62z',c,d)+pth('M-34 32h66v12h-66z','#fffdf8',d,3)+ln('M-26-40v68',l,6,.7)+star(6,-12,15,'#ffd062',0,'#c9942a')+'</g>'
HARITA='<g transform="rotate(6)">'+pth('M-52-34l30-10 34 10 34-10v70l-34 10-34-10-30 10z','#fff0cf','#a9854a')+ln('M-22-44v70M12-34v70','#d9bd86',3)+ln('M-42 14q14-26 32-12t30-18','#e2674f',4.5)+ln('M26-24l10 10M36-24l-10 10','#e2674f',5)+'</g>'
MEKTUP='<g transform="rotate(-10) translate(0 -26)">'+pth('M-42-28h84v56h-84z','#fffdf8','#8ea6bf')+ln('M-40-26L0 6l40-32','#8ea6bf',4)+'<circle cy="4" r="10" fill="#e2674f" stroke="#9c3a28" stroke-width="2.500"/></g>'
def kukuleta(c,l,d):
    kul=ikiz(f'<circle cx="294" cy="92" r="27" fill="{c}" stroke="{d}" stroke-width="3.500"/><circle cx="296" cy="95" r="14" fill="{l}"/>')
    return kul+pth('M206 40C300 48 344 130 334 218c-4 44-38 72-72 80H138c-34-8-68-36-72-80C56 130 104 60 206 40zM200 116c-62 0-98 36-98 86 0 44 42 72 98 72s98-28 98-72c0-50-36-86-98-86z',c,d,3.5,'fill-rule="evenodd"')+ln('M92 196C88 140 120 92 178 74',l,10,.75)+ln('M112 250c-10-14-16-32-16-48 0-52 40-92 104-92s104 40 104 92c0 16-6 34-16 48',d,3,.35)+ln('M206 42c10 12 14 28 14 44',d,3,.4)
gozluk='<g fill="#dff2ff" fill-opacity=".1" stroke="#7a4b12" stroke-width="10"><circle cx="148" cy="196" r="36"/><circle cx="252" cy="196" r="36"/></g>'+ln('M184 192q16-9 32 0M112 190l-18-6M288 190l18-6','#7a4b12',10)+'<g fill="none" stroke="#ffd062" stroke-width="5.500"><circle cx="148" cy="196" r="36"/><circle cx="252" cy="196" r="36"/></g>'+ln('M184 192q16-9 32 0M112 190l-18-6M288 190l18-6','#ffd062',5.5)
T=('#2f93a8','#6fcbdc','#134c5a'); Kz=('#dd6450','#ff9a86','#842c1d'); Mo=('#7b62bd','#b09be6','#3a2968'); Lc=('#2d5f92','#6fa3d6','#12283e'); Ye=('#4d8f62','#86c497','#204a2f'); Sa=('#eeb53f','#ffdc85','#8a5f14'); Dr=('#8f5c34','#c08a58','#48290f')
B=lambda c,m: bot(c[0],c[2],c[1],m)
V=[
('Yıldız Kaptan','Tüylü şapka, pelerin, çizme ve sihirli değnek',ciz(1,'kahve',sol='bel',sag='yukari',arac=DEGNEK,sapka=tuylu(*T,T[2],'#ffd062','#a9762a','#fff0b8'),arka=pelerin(*T),giysi=kemer('#6b4226','#3a2110'),yaka=yaka(*T),ayak=B(Dr,'#c08a58'))),
('Küçük Büyücü','Yıldızlı sivri şapka, sihir kitabı, değnek',ciz(2,'cikolata',sol='on',sag='yukari',arac=DEGNEK,arac_sol='<g transform="translate(6 6) scale(-1 1)">'+kitapk(*Kz)+'</g>',goz_=('ac','ac'),agiz='kahkaha',sapka=sivri(*Mo,'#ffd062'),arka=pelerin(*Mo),yaka=yaka(*Mo),ayak=B(Mo,'#ffd062'))),
('Kelime Dedektifi','Kasket, atkı ve harfleri bulan büyüteç',ciz(3,'findik',sol='bel',sag='yana',arac=BUYUTEC,bak=(4,3),agiz='yan',kas=4,sapka=kasket('#9a7a55','#c4a47c','#4f3a22'),giysi=yelek('#6d5a45','#9c866c','#3a2e20'),yaka=atki(*Kz,'#fff0da'),kol_c=None,ayak=B(('#6b4a30','#a07a58','#352112'),'#a07a58'))),
('Bilgin Öğretmen','Kep, gözlük, papyon ve yol gösteren cetvel',ciz(4,'bal',sol='bel',sag='yukari',arac=CETVEL,sapka=kep('#1e4a78','#3672ab','#0e2238'),yuz=gozluk,giysi=yelek(*Lc),yaka=papyon(*Kz[::2]),ayak=B(('#7a4b2b','#b07c55','#3a2110'),'#5b3820'))),
('Deniz Kaptanı','Kaptan şapkası, lacivert ceket, dürbün',ciz(5,'kahve',sol='bel',sag='yana',arac=DURBUN,goz_=('ac','kirp'),agiz='gul',sapka=kaptan(*Lc),giysi=ceket(*Lc),kol_c=(Lc[0],Lc[2],Lc[1]),man='#ffd062',ayak=B(('#34475c','#7590aa','#14202d'),'#52697f'))),
('Kâşif','Geniş şapka, çanta, elinde hazine haritası',ciz(6,'kizil',sol='selam',sag='on',arac='<g transform="translate(-26 4)">'+HARITA+'</g>',agiz='kahkaha',sapka=kasif('#d9b277','#f3d6a4','#7a5526','#7d4a2a'),arka='',yaka=canta(*Dr,xy=(96,360))+yaka('#4d8f62','#86c497','#204a2f',False),ayak=B(Dr,'#c08a58'),egik=4)),
('Kelime Postacısı','Her gün yeni kelime getiren mektupçu',ciz(7,'findik',sol='selam',sag='yukari',arac=MEKTUP,goz_=('gulen','gulen'),agiz='kahkaha',sapka=kasket(*Sa[:2],Sa[2]),giysi=yelek(*Sa),yaka=canta(*Kz,xy=(100,362))+yaka(*Lc,False),ayak=B(Lc,'#ffd062'))),
('Fener Taşıyan','Kukuletalı pelerin, yolu aydınlatan fener',ciz(8,'bal',sol='on',sag='yana',arac=FENER,kulak=False,sapka='',arka=pelerin(*Kz),yaka=yaka(*Kz),yuz=kukuleta(*Kz),ayak=B(Dr,'#c08a58'),egik=0))]
if __name__=='__main__':
    kart=''.join(f'<div class="k"><i>{n}</i>{s}<b>{a}</b><p>{t}</p></div>' for n,(a,t,s) in enumerate(V,1))
    open('o2.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT*{box-sizing:border-box}body{margin:0;width:1090px;padding:30px;background:#e9f0f7;font-family:Inter}h1{font:800 40px Outfit;color:#1f4468;margin:0 0 20px}.g{display:grid;grid-template-columns:1fr 1fr;gap:20px}.k{position:relative;background:#1f4468;border-radius:28px;padding:18px 20px 24px;text-align:center;color:#fff}.k i{position:absolute;left:20px;top:20px;width:54px;height:54px;border-radius:50%;background:#ffd062;color:#1f4468;font:800 28px/54px Outfit}.k svg{width:82%;display:block;margin:0 auto 6px}.k b{font:800 30px Outfit}.k p{margin:4px 0 0;font-size:19px;color:#cfdeee}</style><h1>8 yeni susamuru: hangisi olsun?</h1><div class="g">'+kart+'</div>')
