import re
R='/home/user/englishwords/'
css=open(R+'style.css').read(); css=css[css.index('/* === Ana ekran ve menü'):]
poz={a:open(R+f'karakter/{a}.svg').read().replace('<svg ','<svg class="im" ',1) for a in('selam','merak','kitap','sakin','kutla')}
import json
open('dene.html','w').write('<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Karşılama denemesi</title><style>FONT'+css+'''
html,body{height:100%;margin:0}body{background:#17355a;font-family:Inter,system-ui,sans-serif;display:flex;justify-content:center}
.tel{width:100%;max-width:430px;min-height:100%;background:var(--hs-zemin);color:#fff}.tel .wl{min-height:100vh;box-sizing:border-box;padding:12px 20px 24px;display:flex;flex-direction:column;max-width:none}
.tel button{color:inherit;background:none;font-family:inherit;cursor:pointer}.im{flex:none;width:84px;height:auto}.big .im{width:210px}.tel .wl-say h1{font-size:1.375rem;margin:0}.tel .wl-say.big h1{font-size:1.8rem}.wl-text{margin:0}.wl-link{border:0;font-size:1rem}.wl-go{border:0;flex:none}
.met{margin:0 0 18px;padding:18px;border-radius:14px;background:var(--hs-yuzey);font-size:1.25rem;line-height:1.5;font-weight:500}.met b{font-weight:800;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:5px}.met u{display:inline-block;width:76px;border-bottom:3px solid #fff;text-decoration:none}
.tel .wl-opt b{line-height:1.35}.wl-idk{border:0;font-size:1.0625rem}
</style><body><div class="tel" id="k"></div><script>const POZ='''+json.dumps(poz)+';'+open('motor.js').read()+open('sorular.js').read()+'''
const k=document.getElementById('k'),kar=a=>{a=a.slice();for(let i=a.length;i>1;){const j=Math.floor(Math.random()*i--);[a[i],a[j]]=[a[j],a[i]]}return a};
let gec,secim,log,adim;
const cik=(o)=>{const top=Motor.N+2,n=o.n;k.innerHTML=`<div class="wl"><div class="wl-top">${n?'<button class="wl-link" id="geri">Geri</button>':'<span></span>'}<span></span></div>${n?`<div class="wl-bar"><i style="width:${100*n/(top+1)}%"></i></div>`:''}<div class="wl-say ${o.big?'big':''}">${POZ[o.poz]}<h1>${o.h}</h1></div>${o.b}</div>`;scrollTo(0,0);if(n)document.getElementById('geri').onclick=o.geri;};
const sec=(l,f)=>k.querySelectorAll('.wl-opt').forEach((b,i)=>b.onclick=()=>f(l[i],i));
const opt=l=>'<div class="wl-opts">'+l.map(x=>`<button class="wl-opt"><b>${x[0]}</b>${x[1]?`<small>${x[1]}</small>`:''}</button>`).join('')+'</div>';
function selam(){log=[];gec=[];cik({poz:'selam',big:1,h:'Hoş geldiniz!',b:'<p class="wl-text">Ben susamuru, ilk adımlarınızda size eşlik edeceğim. Birkaç kısa metne birlikte bakalım, size en uygun başlangıcı bulayım.</p><button class="wl-go">Başlayalım</button>'});k.querySelector('.wl-go').onclick=merdiven;}
function merdiven(){log=[];gec=[];const l=CUMLE.map(c=>[`<span lang="en">${c}</span>`]);cik({n:1,poz:'merak',geri:selam,h:'Rahatça anladığınız en zor cümle hangisi?',b:opt(l)+'<button class="wl-idk">Şimdilik hiçbiri</button>'});sec(l,(x,i)=>{secim=i+1;soru()});k.querySelector('.wl-idk').onclick=()=>{secim=0;soru()};}
function soru(){if(log.length>=Motor.N)return tempo();const n=log.length,d=Motor.sonraki(secim,log);let q=gec[n];
 if(!q||q.d!==d){const kul=log.map(x=>x.s),son=n?log[n-1].s[1]:'',a=S.filter(s=>s[0]===d&&!kul.includes(s)),b=a.filter(s=>s[1]!==son),s=(b.length?b:a)[Math.floor(Math.random()*(b.length?b:a).length)];q=gec[n]={d,s,o:kar(s[4])};}
 const s=q.s,h=s[1]==='anlam'?s[3]:s[1]==='kelime'?'Altı çizili kelime burada ne demek?':'Boşluğa hangisi uygun?',l=q.o.map(x=>[s[1]==='bosluk'?`<span lang="en">${x}</span>`:x]);
 cik({n:n+2,poz:s[1]==='anlam'?'kitap':'sakin',h,geri:()=>{gec.length=n;if(n){log.pop();soru()}else merdiven()},b:`<p class="met" lang="en">${s[2].replace(/\\*(.+?)\\*/,'<b>$1</b>').replace('_','<u></u>')}</p>${opt(l)}<button class="wl-idk">Emin değilim</button>`});
 const cev=r=>{log.push({d,r,s});soru()};sec(q.o,x=>cev(x===s[4][0]?'ok':'bad'));k.querySelector('.wl-idk').onclick=()=>cev('idk');}
function tempo(){const l=[['Sakin','Günde 10 yeni kelime'],['Dengeli','Günde 20 yeni kelime'],['Yoğun','Günde 30 yeni kelime']];cik({n:Motor.N+2,poz:'merak',geri:()=>{log.pop();soru()},h:'Son olarak, size nasıl bir tempo uygun olur?',b:opt(l)});sec(l,()=>sonuc(Motor.karar(Motor.son(secim,log))));}
function sonuc(L){cik({n:Motor.N+3,poz:'kutla',big:1,geri:tempo,h:`Başlangıç noktanız: <span class="wl-level">Seviye ${L}</span>`,b:`<p class="wl-text">${SONUC[L]}</p><button class="wl-go" id="bas">İlk derse geçelim</button>${L>1?'<button class="wl-link wl-mid" id="alt">Daha kolayından başlayayım</button>':''}`});document.getElementById('bas').onclick=selam;const a=document.getElementById('alt');if(a)a.onclick=()=>sonuc(L-1);}
selam();</script></body></html>''')
