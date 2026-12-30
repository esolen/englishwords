// Sıfırdan üye olan kişinin ilk dakikaları: kayıt uyarıları, şifreyi göster, karşılamadaki e-posta notu, ilk cevaptan sonra Bugün
const {chromium,devices}=require('playwright'); const ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>(await fetch(ROOT+'/api/'+p,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(t||'')},body:JSON.stringify(b)})).json();
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,200).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
(async()=>{
  await fetch(ROOT+'/__karsilama?v=1'); const b=await chromium.launch();
  await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'}); const y=await post('auth/login',{username:'yonetici',password:'Yonetim2026'}); await post('admin',{action:'library_import',entries:dict},y.token);
  const p=await (await b.newContext({...devices['Pixel 5'],viewport:{width:320,height:568},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.setDefaultTimeout(8000);
  let istek=0; p.on('request',r=>{if(/api\/auth/.test(r.url())&&r.postData()!=='{"action":"wake"}')istek++;   /* uyandırma form gönderimi değildir */});
  await p.goto(ROOT+'/'); const G=(f,a)=>p.evaluate(f,a), git=()=>p.click('#gate-auth-submit-btn');
  const durum=()=>G(()=>{const e=document.getElementById('gate-auth-error'), i=document.activeElement, r=e.getBoundingClientRect(), k=(i.closest('.gate-pw')||i).getBoundingClientRect(); return {t:e.textContent,ac:!e.classList.contains('hidden'),kutu:i.id,isaret:i.getAttribute('aria-invalid'),altinda:r.top>=k.bottom&&r.top-k.bottom<20,sig:document.documentElement.scrollWidth<=innerWidth};});
  const bekle=async(kutu,re,ad)=>{await git(); const d=await durum(); ok(d.ac&&d.kutu===kutu&&d.isaret==='true'&&d.altinda&&d.sig&&re.test(d.t),ad,d);};
  await bekle('gate-username',/yazın/,'boş girişte Türkçe uyarı kutunun altında');
  await p.click('#gate-toggle-mode-btn'); ok(!(await durum()).ac&&await G(()=>!document.querySelector('.gate [aria-invalid]')),'kayda geçince uyarı kalkar');
  await p.fill('#gate-username','Ayşe Kaya'); await p.fill('#gate-email','ayse@x'); await p.fill('#gate-password','ayse123');
  await bekle('gate-username',/boşluk/,'önce kullanıcı adı söylenir'); await p.fill('#gate-username','ayşe'); ok(!(await durum()).ac,'düzeltmeye başlayınca uyarı kalkar'); await bekle('gate-username',/ş/,'Türkçe harf uyarısı');
  await p.fill('#gate-username','Ayse'); await bekle('gate-email',/eksik/,'eksik e-posta'); await p.fill('#gate-email','ayse@x.com'); await bekle('gate-password',/8 karakter/,'kısa şifre'); await p.fill('#gate-password','sifresifre'); await bekle('gate-password',/rakam/,'rakamsız şifre');
  ok(istek===0,'hatalı form sunucuya gitmez',istek);
  await p.click('#gate-eye'); ok(await G(()=>document.getElementById('gate-password').type==='text'&&document.getElementById('gate-eye').textContent==='Gizle'),'Göster şifreyi açar');
  await p.fill('#gate-password','ayse12345'); await git(); await p.waitForSelector('.ys-kutu'); await p.waitForTimeout(500);
  const w=await G(()=>({not:/Doğrulama bağlantısını ayse@x\.com adresine gönderdik/.test(document.getElementById('mq').textContent),bildirim:document.getElementById('toast-container').textContent.trim(),tip:document.getElementById('gate-password').type}));
  ok(w.not&&!w.bildirim,'e-posta notu sayfada yazar, karşılamayı bildirim örtmez',w); ok(w.tip==='password','girişten sonra şifre yeniden gizli',w);
  ok(await G(()=>/Nasıl çalışmak istersiniz/.test(document.querySelector('.ys h1').textContent)&&document.querySelectorAll('.ys-kutu').length===2),'yeni üye önce çalışma düzenini seçer'); await p.screenshot({path:require('path').join(__dirname,'../.cikti/ilk-gun-duzen.png')});
  await G(()=>{closeGame(); YdsTab.choose('durak',{size:50}); WordStore.recordMistake(WordStore.getAllWords()[0].id,'multiple-choice');});
  const f=await G(()=>{const g=()=>({...Object.values(JSON.parse(localStorage.getItem('study_days_v1_'+AuthStore.user.id)).mine)[0]}); const a=g(); WordStore.recordSuccess(WordStore.getAllWords()[5].id,'lessons','known'); return [a,g(),DailyGoal.count()];});
  ok(f[0].fresh===1&&f[1].fresh===1&&f[1].answers===2&&f[2]===1,'zaten bilinen kelime cevap sayılır, yeni kelime sayılmaz',f);
  // Şifre yenileme penceresi: Göster iki kutuyu açar; bitmiş bağlantıda kaydet düğmesinin yerini "Yeni bağlantı iste" alır
  { const r=await (await b.newContext({...devices['Pixel 5'],viewport:{width:320,height:640},serviceWorkers:'block'})).newPage(); r.setDefaultTimeout(8000); r.on('pageerror',e=>errs.push(e.message)); const R=(f)=>r.evaluate(f), $=(x)=>`document.getElementById('${x}')`;
    await r.goto(ROOT+'/?reset=bitmisbitmisbitmisbitmis'); await r.waitForSelector('#rs-new'); await r.waitForTimeout(450); await r.fill('#rs-new','Yeni1234'); await r.fill('#rs-new2','Yeni1235'); await r.click('#rs-eye');
    const a=await R(()=>{const n=document.getElementById('rs-new'), e=document.getElementById('rs-eye'), k=n.getBoundingClientRect(), g=e.getBoundingClientRect(); return [n.type,document.getElementById('rs-new2').type,e.textContent,g.top>=k.top&&g.bottom<=k.bottom&&g.right<=k.right&&g.height>=44,parseFloat(getComputedStyle(n).paddingRight)>=g.width+8].join();}); ok(a==='text,text,Gizle,true,true','yeni şifre: Göster iki kutuyu açar, düğme kutunun içinde',a);
    await r.screenshot({path:require('path').join(__dirname,'../.cikti/sifre-1.png')}); await r.click('#rs-submit'); await r.waitForSelector('#rs-msg:not([hidden])'); ok(await R(()=>/aynı değil/.test(document.getElementById('rs-msg').textContent)&&document.getElementById('rs-again').hidden),'yazım hatasında bağlantı düğmesi çıkmaz');
    await r.click('#rs-eye'); await r.fill('#rs-new2','Yeni1234'); await r.click('#rs-submit'); await r.waitForSelector('#rs-again:not([hidden])'); ok(await R(()=>document.getElementById('rs-submit').getClientRects().length===0&&document.getElementById('rs-new').type==='password'),'bitmiş bağlantıda kaydet düğmesi kalkar'); await r.screenshot({path:require('path').join(__dirname,'../.cikti/sifre-2.png')});
    await r.click('#rs-again'); await r.waitForSelector('#fg-id'); await r.waitForTimeout(600); ok(await R(()=>!document.getElementById('reset-modal')&&document.getElementById('forgot-modal').open),'Yeni bağlantı iste, Şifremi unuttum penceresini açar ve pencere açık kalır'); await r.goBack(); await r.waitForTimeout(500); ok(await R(()=>!document.querySelector('dialog[open]')&&!!document.querySelector('.gate')),'geri tuşu pencereyi kapatır'); }
  ok(!errs.length,'sayfa hatası yok',errs); console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,900));process.exit(1)});
