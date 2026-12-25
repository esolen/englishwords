import re
R='/home/user/englishwords/'
css=open(R+'style.css').read(); css=css[css.index('/* === Ana ekran ve menü'):]
css=re.sub(r'min-width: *\d+px','min-width:9999px',css)
svg=lambda a:open(R+f'karakter/{a}.svg').read().replace('<svg ','<svg class="im" ',1)
def E(n,poz,baslik,sec,isaret=None,ust='',big=0,alt=''):
    bar=f'<div class="wl-bar"><i style="width:{round(100*n/7)}%"></i></div>' if n else ''
    ops='<div class="wl-opts">'+''.join(f'<button class="wl-opt" aria-pressed="{str(i==isaret).lower()}"><b>{a}</b>'+(f'<small>{b}</small>' if b else '')+'</button>' for i,(a,b) in enumerate(sec))+'</div>' if sec else ''
    return f'''<div class="tel"><div class="wl"><div class="wl-top">{'<button class="wl-link">Geri</button>' if n else '<span></span>'}{'' if big==2 else '<button class="wl-link">Şimdilik geç</button>'}</div>{bar}<div class="wl-say {'big' if big else ''}">{svg(poz)}<h1>{baslik}</h1></div>{ust}{ops}{alt}</div></div>'''
W=lambda *w:'<div class="kl">'+''.join(f'<span>{x}</span>' for x in w)+'</div>'
K=[('Hiçbirini',''),('Birkaçını',''),('Çoğunu',''),('Hepsini','')]
L=[('Karşılama',E(0,'selam','Merhaba!',[],big=1,ust='<p class="wl-text">Ben yol arkadaşın susamuru. Seni tanımak için 7 kısa sorum var. Doğru ya da yanlış cevap yok.</p>',alt='<button class="wl-go">Başlayalım</button>')),
('1. Günlük süre',E(1,'merak','Günde ne kadar vaktin var?',[('5 dakika','Günde 10 yeni kelime'),('10 dakika','Günde 20 yeni kelime'),('20 dakika','Günde 30 yeni kelime')],1)),
('2. Kendi görüşü',E(2,'merak','Kendini hangi seviyede görüyorsun?',[('Yeni başlıyorum','Birkaç kelime biliyorum'),('Temel','Basit cümleleri anlıyorum'),('Orta','Günlük konuları anlıyorum'),('İyi','Uzun yazıları okuyabiliyorum'),('İleri','Zor metinlerde de rahatım')],2)),
('3. Kısa yazı',E(3,'kitap','Kısa bir İngilizce mesajı okuyunca ne olur?',[('Çoğunu anlamam',''),('Konuyu çıkarırım',''),('Neredeyse hepsini anlarım',''),('Hiç zorlanmam','')],2)),
('4. Uzun yazı',E(4,'kitap','Peki İngilizce bir haberi okurken?',[('Hemen bırakırım',''),('Ana fikri anlarım',''),('Birkaç kelimeye takılırım',''),('Rahatça okurum','')],1)),
('5. Kelime listesi (orta)',E(5,'sakin','Bunlardan kaçının anlamını biliyorsun?',K,2,W('improve','decision','avoid','journey','support','reduce'))),
('6. Bir üst liste',E(6,'sakin','Peki bunlardan?',K,1,W('reluctant','sustain','abundant','derive','inevitable','assess'))),
('7. Son liste',E(7,'sakin','Son olarak bunlardan?',K,2,W('require','purpose','encourage','damage','achieve','request'))),
('Sonuç',E(7,'kutla','Sana uygun başlangıç: <span class="wl-level">Seviye 3</span>',[],big=2,ust='<p class="wl-text">Bunu cevaplarına göre seçtim. Buradan sonrası sende, bol şans!</p>',alt='<div class="ayar"><button>Daha kolay</button><button>Daha zor</button></div><button class="wl-go">İlk dersi başlat</button>'))]
open('soru.html','w').write('<!DOCTYPE html><meta charset="utf-8"><style>FONT'+css+'''
body{width:1090px;background:#e9f0f7;font-family:Inter;padding:26px 24px}h1.b{font:800 32px Outfit;color:#1f4468;margin:0 0 16px}.g{display:grid;grid-template-columns:repeat(3,333px);gap:24px 21px}.g p.a{font:700 18px Inter;color:#1f4468;margin:0 0 8px}
.tel{position:relative;width:333px;height:680px;background:var(--hs-zemin);border-radius:26px;overflow:hidden;color:#fff}.tel .wl{min-height:0;height:100%;box-sizing:border-box;padding:10px 20px 20px;display:flex;flex-direction:column}
.tel button{color:inherit;background:none;font-family:inherit}.im{flex:none;width:92px;height:auto}.big .im{width:200px}.tel .wl-say h1{font-size:1.4rem;margin:0}.tel .wl-say.big h1{font-size:1.8rem}.wl-text{margin:0}.wl-link{border:0;font-size:1rem}.wl-go{border:0;flex:none}
.kl{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;margin:0 0 18px;padding:16px;border-radius:14px;background:var(--hs-yuzey);font-size:1.1875rem;font-weight:700}.ayar{display:flex;gap:10px;margin-bottom:14px}.ayar button{flex:1;min-height:50px;border:2px solid var(--hs-kenar);border-radius:14px;font-size:1rem;font-weight:700}
</style><h1 class="b">Seviye soruları: 7 kısa sayfa (taslak)</h1><div class="g">'''+''.join(f'<div><p class="a">{a}</p>{h}</div>' for a,h in L)+'</div>')
