import sys,math,json; sys.dont_write_bytecode=True
from dedektif import *
def kare(t):
    s=lambda a,b:(lambda x:x*x*(3-2*x))(min(1,max(0,(t-a)/(b-a))))
    u=s(.14,.32)-s(.74,.92); L=lambda a,b:a+(b-a)*u; f=FUR['findik']; hx,hy=L(330,306),L(268,272); o.ARM['kare']=(f'M256 304Q{L(318,336):.1f} {L(338,336):.1f} {hx:.1f} {hy:.1f}',hx,hy,L(8,-28))
    cx,cy,r=L(16,-58),L(-86,-82)-14*math.sin(math.pi*u),L(45,52); v=max(0,(u-.55)/.45); kir=.46<t<.51
    g=goz(0,0,'gulen' if kir else 'ac',f,(4*math.sin((t-.32)*18) if .34<t<.72 else 0,0))
    ic=f'<clipPath id="lk"><circle cx="{cx}" cy="{cy}" r="{r-1}"/></clipPath><g clip-path="url(#lk)" opacity="{v:.2f}"><rect x="{cx-60}" y="{cy-60}" width="120" height="120" fill="{f[4]}"/><path d="M{cx-60} {cy-60}h120v44q-56-22-120 14z" fill="{f[0]}"/><g transform="translate({cx} {cy+6}) scale(1.42)">{g}</g></g>' if v>0 else ''
    return klasik('z',sol='bel',sag='kare',arac=lens(cx,cy,r,ic,0,0),goz_=('gulen' if kir else 'ac','ac'),agiz='gul' if t<.3 or t>.6 else 'o',egik=-3-3*u,kas=-4*u)
if __name__=='__main__':
    N=44; json.dump([kare(n/N) for n in range(N)],open('kareler.json','w'))
    tam=klasik('n1',sag='goz',arac=G('n1','findik')); bas=tam.replace('viewBox="0 -44 420 516"','viewBox="64 -8 280 306"')
    kut=lambda s,w,y:f'<div style="width:220px;text-align:center"><div style="height:240px;display:flex;align-items:center;justify-content:center"><div style="width:{w}px">{s}</div></div><p>{y}</p></div>'
    open('kucuk.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT body{margin:0;width:1090px;background:#1f4468;color:#fff;font-family:Inter;padding:26px;box-sizing:border-box}h2{font:800 28px Outfit;margin:0 0 6px}p{margin:0;font-size:17px;color:#cfdeee}.r{display:flex;justify-content:space-around;margin-bottom:26px}svg{display:block;width:100%}</style><h2>Bütün gövde</h2><div class="r">'+kut(tam,200,'Karşılama ekranı')+kut(tam,104,'Soru yanında')+kut(tam,56,'Küçük simge')+'</div><h2>Yalnızca yüz</h2><div class="r">'+kut(bas,200,'Karşılama ekranı')+kut(bas,104,'Soru yanında')+kut(bas,56,'Küçük simge')+'</div>')
