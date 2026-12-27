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
  await p.fill('#gate-password','ayse12345'); await git(); await p.waitForFunction(()=>Welcome.open); await p.waitForTimeout(500);
  const w=await G(()=>({not:/doğrulama bağlantısı/.test(document.getElementById('welcome-view').textContent),bildirim:document.getElementById('toast-container').textContent.trim(),tip:document.getElementById('gate-password').type}));
  ok(w.not&&!w.bildirim,'e-posta notu sayfada yazar, karşılamayı bildirim örtmez',w); ok(w.tip==='password','girişten sonra şifre yeniden gizli',w);
  await p.click('#wl-skip'); const say=()=>G(()=>document.getElementById('hs-title').textContent);
  await G(()=>{WordStore.recordMistake(WordStore.getAllWords()[0].id,'multiple-choice'); WordProgress.map.forEach(x=>{x.due=Date.now()+864e5;}); HomeScreen.render();}); ok(await say()==='İlk kelimelerinizle tanıştınız','tek yanlıştan sonra "1 kelimeniz tamam" denmez',await say());
  // "Seviyemi bul": ilk ders bitene ya da seviye ölçülene kadar Bugün'de kalır
  const satir=()=>G(()=>{HomeScreen.render();return [...document.querySelectorAll('#hs-next .hs-item')].filter(x=>x.getClientRects().length).map(x=>x.id).join();}); let s=await satir(); ok(s==='hs-cards,hs-find-level','ilk cevaptan sonra "Seviyemi bul" kalır',s);
  await G(()=>WordProgress.map.forEach(x=>{x.due=Date.now()-1e6;})); s=await satir(); ok(s==='hs-lesson,hs-find-level','tekrar beklerken de kalır',s); await p.screenshot({path:require('path').join(__dirname,'../.cikti/ilk-gun-bugun.png')});
  await G(()=>WordProgress.map.forEach(x=>{x.due=Date.now()+864e5;})); s=await G(()=>{const u=AuthStore.user.id,o=[],h=()=>{HomeScreen.render();return !document.getElementById('hs-find-level').hidden;}; LevelFocus.level=1; o.push(h()); LevelFocus.level=0; o.push(h()); localStorage.setItem('lesson_done_v1_'+u,'1'); o.push(h()); localStorage.removeItem('lesson_done_v1_'+u); for(let i=0;i<100;i++)WordProgress.map.set(WordProgress.key(WordStore.words[i]),{stage:1,interval:1,due:9e15,seen:1,lapses:0,streak:0,correct:1,wrong:0}); o.push(h()); [...WordProgress.map.keys()].slice(1).forEach(k=>WordProgress.map.delete(k)); return o.join();}); ok(s==='false,true,false,false','seviye ölçülünce, ders bitince ya da 100 kelimeden sonra kalkar',s);
  const f=await G(()=>{const g=()=>({...Object.values(JSON.parse(localStorage.getItem('study_days_v1_'+AuthStore.user.id)).mine)[0]}); const a=g(); WordStore.recordSuccess(WordStore.getAllWords()[5].id,'lessons','known'); return [a,g(),DailyGoal.count()];});
  ok(f[0].fresh===1&&f[1].fresh===1&&f[1].answers===2&&f[2]===1,'zaten bilinen kelime cevap sayılır, yeni kelime sayılmaz',f);
  ok(!errs.length,'sayfa hatası yok',errs); console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,900));process.exit(1)});
