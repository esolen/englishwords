import re,glob
R='/home/user/englishwords/'
css=open(R+'style.css').read(); css=css[css.index('/* === Ana ekran ve menü'):]
css=re.sub(r'min-width: *\d+px','min-width:9999px',css)
svg=lambda a:open(R+f'karakter/{a}.svg').read()
I={'house':'<path d="M3 10.500L12 3l9 7.500V20a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z"/>','oyun':'<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/>','kitap':'<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14"/>','grafik':'<path d="M5 20V12M12 20V4M19 20V9"/>','ben':'<circle cx="12" cy="8" r="4.500"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>'}
def nav(sec): return '<nav id="app-nav">'+''.join(f'<button {"aria-current=page" if i==sec else ""}><span class="hs-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{I[i]}</svg></span>{a}</button>' for i,a in [('house','Bugün'),('oyun','Oyunlar'),('kitap','Kelimeler'),('grafik','İstatistik'),('ben','Ben')])+'</nav>'
G=['Cum','Cmt','Paz','Pzt','Sal','Çar','Bugün']
def cubuk(v,now): 
    m=max(v) or 1
    return '<div class="hs-week">'+''.join(f'<div class="{"now" if i==now else ""}">{n}<i style="height:{max(3,round(52*n/m))}px"></i></div>' for i,n in enumerate(v))+''.join(f'<small class="{"now" if i==now else ""}">{g}</small>' for i,g in enumerate(G if now==6 else ['Bugün','Cmt','Paz','Pzt','Sal','Çar','Per']))+'</div>'
def ist(poz,cumle,gun,a,v): return f'''<div class="hs"><div class="hs-top"><h1>İstatistik</h1></div>
<div class="is-ozet">{svg(poz)}<p>{cumle}</p></div>
<h2 class="hs-h">Son 7 günde cevapladığın sorular</h2>{cubuk(v,6)}
<div class="is-uc">{''.join(f'<div><b>{n}</b><span>{t}</span></div>' for n,t in a)}</div>
<h2 class="hs-h">Hafızandaki kelimeler</h2><div class="hs-stages">{''.join(f'<div><b>{n}</b><span>{t}</span></div>' for n,t in gun)}</div>
<h2 class="hs-h">Önümüzdeki 7 günün tekrarları</h2>{cubuk([20,8,7,7,7,7,7],0)}</div>'''+nav('grafik')
BEN='''<div class="hs"><div class="hs-top"><h1>kullanıcı</h1></div><h2 class="hs-h">Çalışma</h2>
<button class="hs-row"><span><b>Seviyem: 2</b><small>Seviyemi yeniden ölç</small></span></button><div class="hs-row"><label>Günlük yeni kelime<small>Bugün 12 / 20</small></label><select><option>20</select></div><div class="hs-row"><label>Ses efektleri</label><input type="checkbox" class="hs-switch" checked></div>
<h2 class="hs-h">Hesap</h2><button class="hs-row">Şifre ve e-posta</button><button class="hs-row">Çıkış yap</button></div>'''+nav('ben')
S=[(620,31,18,8,4),(700,24,6,2,0)]; N=['Yeni','Tanıdık','Biliyor','Bağlamda','Usta']
s=[list(zip(x,N)) for x in S]
T=[('Çalışılan hafta',ist('kitap','Bu hafta 5 gün çalıştın. 46 yeni kelime gördün, 12 kelime hafızana biraz daha yerleşti.',s[0],[(5,'gün çalıştın'),(46,'yeni kelime'),(12,'kelime ilerledi')],[34,0,52,41,0,60,28])),
('Az çalışılan hafta',ist('selam','Bu hafta bir gün çalıştın. 20 kelimenin tekrar zamanı geldi, oradan devam edebilirsin.',s[1],[(1,'gün çalıştın'),(8,'yeni kelime'),(2,'kelime ilerledi')],[0,0,15,0,0,0,0])),('"Ben" sadeleşir',BEN)]
open('ist.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT'+css+'''
body{width:1090px;background:#e9f0f7;font-family:Inter;padding:26px 24px}h1.b{font:800 32px Outfit;color:#1f4468;margin:0 0 16px}.t{display:flex;gap:21px}.t>div>p{font:700 18px Inter;color:#1f4468;margin:0 0 8px}.tel{position:relative;width:333px;height:790px;background:var(--hs-zemin);border-radius:26px;overflow:hidden}.tel #app-nav{position:absolute}.tel #app-nav button{font-size:13.500px}.tel .hs{padding-bottom:0}
.is-ozet{display:flex;align-items:center;gap:12px;padding-top:6px}.is-ozet svg{flex:none;width:92px;height:auto}.is-ozet p{font-size:1.0625rem;line-height:1.4}
.is-uc{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;padding-top:16px}.is-uc b{display:block;font-size:1.375rem;font-weight:800}.is-uc span{font-size:.875rem;color:var(--hs-soluk)}
</style><h1 class="b">İstatistik bölümü (taslak, sayılar örnektir)</h1><div class="t">'''+''.join(f'<div><p>{a}</p><div class="tel">{h}</div></div>' for a,h in T)+'</div>')
