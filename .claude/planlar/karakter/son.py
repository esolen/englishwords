import sys; sys.dont_write_bytecode=True
import minnos as m, ilkpdf as I
from genc import pth,ln
c=I.c; K,KK,P=c['k'],c['kk'],c['pati']
def kol(yol,ux,uy,parmak='',ic=''):
    return f'<path d="{yol}" fill="none" stroke="{KK}" stroke-width="30" stroke-linecap="round"/><path d="{yol}" fill="none" stroke="{K}" stroke-width="26" stroke-linecap="round"/>{parmak}<ellipse cx="{ux}" cy="{uy}" rx="16" ry="15" fill="{P}"/>{ic}'
CIZ=lambda x,y:f'<path d="M{x-5} {y+4}v7M{x+5} {y+4}v7" stroke="{KK}" stroke-width="2.4" stroke-linecap="round"/>'
CENE=kol('M198 222q26 18 2 -14',192,196,ic=f'<path d="M182 191h12M182 198h12" stroke="{KK}" stroke-width="2.4" stroke-linecap="round"/>')
ISARET=kol('M198 222q48 -4 64 -38',266,176,f'<path d="M268 168l5 -26" stroke="{KK}" stroke-width="15" stroke-linecap="round"/><path d="M268 168l5 -26" stroke="{P}" stroke-width="11" stroke-linecap="round"/>',f'<path d="M258 174h13M258 181h13" stroke="{KK}" stroke-width="2.4" stroke-linecap="round"/>')
KULAK=kol('M198 222q62 -8 58 -84',256,112,ic=f'<path d="M250 99v8M258 97v8" stroke="{KK}" stroke-width="2.4" stroke-linecap="round"/>')
IKI=m.kol(c,-1,'one')+m.kol(c,1,'one')
YIL='<path transform="translate(150 246) scale(3.500)" d="M0-10l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#ffd062" stroke="#c9942a" stroke-width="1" stroke-linejoin="round"/>'+ln('M133 238l10-3','#fff4cf',4,.9)
SAAT='<g stroke="#17355a" stroke-width="3.500"><path d="M131 222l-10-10M169 222l10-10M136 272l-8 10M164 272l8 10" stroke-linecap="round" stroke-width="6"/><circle cx="128" cy="219" r="9" fill="#ffd062"/><circle cx="172" cy="219" r="9" fill="#ffd062"/><circle cx="150" cy="247" r="29" fill="#5f9ad4"/><circle cx="150" cy="247" r="21" fill="#fffdf8"/><path d="M150 234v13l9 6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>'
NOTA='<g fill="none" stroke="#ffd062" stroke-width="5" stroke-linecap="round"><path d="M280 96q8 14 0 30M290 88q10 22 0 46"/></g>'
SORU='<path d="M262 36q1-14 14-14t13 13q0 9-13 14v7" fill="none" stroke="#ffd062" stroke-width="8.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="276" cy="70" r="5.500" fill="#ffd062"/>'
def F(kollar=None,**k):
    s=I.S(**k)
    if kollar:
        a=m.kol(c,-1,k.get('sol','asagi'))+m.kol(c,1,k.get('sag','yukari')); assert s.count(a)==1; s=s.replace(a,kollar)
    return s.replace('viewBox="-6 -32 322 348"','viewBox="-2 -8 304 327"')
SOL=m.kol(c,-1,'asagi')
# fular ucu kucakta duran şeyin altında kalmasın
FD=I.fular().split('<path d="M176 216')[0]
L=[('selam','Selam verirken',F()),('emin','Kendinden emin',F(g='emin',a='yan',egik=-3)),('kirp','Göz kırparken',F(g='kirp',a='yan',egik=-4)),
('merak','Merak ederken',F(sag='asagi',g='yan',a='o',on=SORU,egik=4)),('sakin','Sakin beklerken',F(sag='asagi',a='sakin')),('kutla','Kutlarken',F(sol='yukari',g='gulen',a='cok',arka=m.YILDIZ)),
('kitap','Okurken',F(sol='kitap',a='sakin',boyun=FD)),('isaret','Yol gösterirken',F(SOL+ISARET,a='yan',egik=-3)),('dusun','Düşünürken',F(SOL+CENE,g='yan',a='sakin',egik=4)),
('dinle','Dinlerken',F(SOL+KULAK,a='gul',on=NOTA,egik=3)),('odul','Ödül verirken',F(YIL+IKI,sag='asagi',g='gulen',a='cok',boyun=FD)),('saat','Hatırlatırken',F(SAAT+IKI,sag='asagi',a='gul',boyun=FD))]
if __name__=='__main__':
    open('son.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT@page{size:1090px 1500px;margin:0}*{box-sizing:border-box}body{margin:0;width:1090px;height:1500px;padding:36px 30px;background:#e9f0f7;font-family:Inter;color:#fff}h1{font:800 44px Outfit;color:#1f4468;margin:0 0 22px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.k{background:#1f4468;border-radius:26px;padding:14px 12px 18px;text-align:center}.k svg{height:275px;display:block;margin:0 auto 4px}.k b{font:800 23px Outfit}</style><h1>Susamurumuz: 12 duruş</h1><div class="g">'+''.join(f'<div class="k">{v}<b>{a}</b></div>' for _,a,v in L)+'</div>')
    for ad,_,v in L:
        if ad in('selam','merak','kitap','sakin','kutla'): open('app-'+ad+'.svg','w').write(v)
