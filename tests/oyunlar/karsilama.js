const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
  await p.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await p.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); return p;}
(async()=>{
  await fetch(ROOT+'/__karsilama?v=1');
  const b=await chromium.launch();
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const yon=await uye('yonetici');
  const hazir=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading);
  const gir=async(p,u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(p); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  const acik=p=>p.evaluate(()=>!document.getElementById('welcome-view').hidden);
  // 40'tan az kelime: açılmaz ve iz bırakmaz
  await uye('erken'); let p=await page(b); await gir(p,'erken'); ok(!await acik(p)&&await p.evaluate(()=>WordStore.words.length>0&&uniqueWords(WordStore.words).length<40&&Welcome.read(AuthStore.user.id)===null),'40\'tan az kelimede açılmaz, iz bırakmaz'); await p.context().close();

  const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,400).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
  await post('admin',{action:'library_import',entries:dict},yon);
  // kimler görmez
  for(const [ad,yap] of [['yildizli',t=>post('study-list/add',{word:'abandon'},t)],['yanlisli',t=>post('words/wrong',{word:'abandon'},t)],['ilerlemis',t=>post('words',{action:'progress',items:[{word:'abandon',stage:1,interval:1,due:Date.now(),seen:Date.now(),correct:1,streak:1,base:0}]},t)],['kelimeli',t=>post('words/add',{words:[{english:'zzword',turkish:'deneme'}]},t)],['dersli',t=>post('lessons',{action:'complete',level_number:1,correct_count:10,total_questions:10,completed_words:['abandon']},t)],['seviyeli',t=>post('lessons',{action:'set_level',level_number:1},t)]]){
    const t=await uye(ad); await yap(t); const r=await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t}})).json(); ok(r.fresh_account===false,ad+' hesap yeni sayılmaz',r.fresh_account); }
  const t0=await uye('ayse'); ok((await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json()).fresh_account===true,'iz bırakmamış hesap yeni sayılır');

  p=await page(b); const G=(f,a)=>p.evaluate(f,a), yaz=()=>G(()=>document.getElementById('welcome-view').textContent.replace(/\s+/g,' ')), h1=()=>G(()=>document.querySelector('#welcome-view h1').textContent);
  await gir(p,'yonetici'); ok(!await acik(p),'yönetici görmez'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user);
  await gir(p,'ayse'); ok(await acik(p)&&/Merhaba ayse!/.test(await yaz())&&await G(()=>!document.getElementById('app-nav').getClientRects().length&&document.activeElement.tagName==='H1'),'yeni üye karşılanır, menü gizli, odak başlıkta',await yaz());
  await p.waitForFunction(()=>[...document.querySelectorAll('#welcome-view img')].every(i=>i.complete&&i.naturalWidth>0)); ok(true,'karakter çizimi yüklenir'); await p.screenshot({path:OUT+'karsilama-1.png'});
  // yerleşim: 320 px ve büyük yazı
  const yer=async ad=>{for(const [w,h,f] of [[320,568],[390,800],[1280,800],[390,800,'200%']]){await p.setViewportSize({width:w,height:h}); await G(f=>document.documentElement.style.fontSize=f||'',f); const v=await G(()=>{const e=document.getElementById('welcome-view');return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].filter(x=>x.offsetHeight<44).length,[...e.querySelectorAll('*')].filter(x=>x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!=='inline').length];}); ok(v[0]<=0&&!v[1]&&!v[2],`${ad} ${w}x${h}${f?' büyük yazı':''}: sığar`,v);} await G(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:800});};
  await yer('selam'); await p.click('#wl-next'); ok(/ne kadar vaktin/.test(await h1()),'günlük süre'); await yer('süre'); await p.screenshot({path:OUT+'karsilama-2.png'});
  await p.click('.wl-opt:nth-child(2)'); ok(/Nereden/.test(await h1())&&await G(()=>DailyGoal.goal===20),'10 dakika = 20 yeni kelime'); await yer('başlangıç'); await p.screenshot({path:OUT+'karsilama-3.png'});
  await p.click('#wl-back'); ok(await G(()=>document.querySelectorAll('.wl-opt')[1].getAttribute('aria-pressed')==='true'),'Geri: önceki seçim işaretli'); await p.click('.wl-opt:nth-child(3)'); ok(await G(()=>DailyGoal.goal===30),'seçim değişir');
  // yarıda kapanınca aynı adım
  await p.reload(); await hazir(p); ok(await acik(p)&&/Nereden/.test(await h1()),'yarıda kapanınca kaldığı adım');
  // test
  await p.click('.wl-opt:nth-child(1)'); ok(/Soru 1/.test(await h1())&&/bu bir sınav değil/.test(await yaz()),'kısa test'); await yer('soru'); await p.screenshot({path:OUT+'karsilama-4.png'});
  await G(()=>{window.LOG=0;for(const k of ['recordMistake','recordSuccess'])WordStore[k]=()=>{LOG++;}; Confused.add=()=>{LOG++;};});
  const cevap=(bil)=>G(bil=>{const q=Welcome.q; Welcome.answer(bil?q.options.findIndex(o=>o.ok):-1);},bil);
  await G(()=>{const q=Welcome.q;window.y=q.options.findIndex(o=>!o.ok);}); await p.keyboard.press(String(await G(()=>y+1))); await p.waitForTimeout(100); ok(await G(()=>document.querySelectorAll('.wl-ans.ok').length===1&&/Yanlış/.test(document.querySelector('.wl-ans.bad').textContent)&&Welcome.log.length===1&&Welcome.log[0].result==='bad'),'klavyeyle cevap; yanlışta doğrusu görünür'); await p.screenshot({path:OUT+'karsilama-5.png'});
  ok(await G(()=>/sakin\.svg$/.test(document.querySelector('.wl-say img').src)),'susamuru soruda da var, yanlışa tepki vermez');
  await p.keyboard.press('1'); ok(await G(()=>Welcome.log.length===1),'geçişte ikinci cevap sayılmaz');
  await p.reload(); await hazir(p); ok(/Soru 1/.test(await h1())&&await G(()=>Welcome.log.length===0),'testte kapanınca test baştan');
  let n=0; for(;n<13;n++){ await p.waitForFunction(n=>Welcome.step!=='test'||(Welcome.q&&Welcome.log.length===n),n); if(await G(()=>Welcome.step!=='test'))break; await cevap(await G(()=>Welcome.q.level<=2)); }
  await p.waitForFunction(()=>Welcome.step==='sonuc'); ok(n>=10&&n<=12,'10-12 soru',n); const L=await G(()=>Welcome.read(AuthStore.user.id)); ok([2,3].includes(L.level)&&L.answers.length===n&&L.done&&new RegExp('Seviye '+L.level).test(await h1())&&!/%/.test(await yaz()),'1-2 bilen 2-3. seviyeden başlar; yüzde yazmaz',L); await yer('sonuç'); await p.screenshot({path:OUT+'karsilama-6.png'});
  await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); const s=await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json(); ok(s.lesson_level===L.level&&s.level_ready&&!Object.keys(s.progress).length&&s.fresh_account===false&&await G(()=>!WordProgress.map.size&&!DailyGoal.count()),'seviye kaydedilir, kelime ilerlemesi yazılmaz',[s.lesson_level,s.progress]);
  await p.click('#wl-lesson'); await p.waitForFunction(()=>currentGameInstance&&currentGameInstance.phase==='cards'); ok(!await acik(p)&&await G(L=>currentGameInstance.level===L,L.level),'"İlk dersi başlat" o seviyenin dersini açar'); ok(await G(()=>!document.querySelector('img[src*="karakter/"]')),'susamuru derste görünmez'); await G(()=>closeGame()); await p.waitForTimeout(250);
  await p.reload(); await hazir(p); ok(!await acik(p),'bir daha çıkmaz');
  const p2=await page(b); await gir(p2,'ayse'); ok(!await acik(p2),'ikinci cihazda da çıkmaz'); await p2.context().close();
  // geç
  await uye('zeki'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'zeki'); ok(await acik(p),'aynı telefonda başka yeni üye'); await p.click('#wl-skip'); ok(!await acik(p)&&await G(()=>document.getElementById('hs-start').getClientRects().length>0&&!LessonQueue.list(AuthStore.user.id).length),'"Şimdilik geç" ana ekranı açar, seviye yazmaz'); await p.reload(); await hazir(p); ok(!await acik(p),'geçince bu cihazda bir daha çıkmaz');
  // kopma
  await uye('kopuk'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'kopuk'); await p.route(/api\/lessons/,r=>r.abort()); await p.click('#wl-next'); await p.click('.wl-opt:nth-child(1)'); await p.click('.wl-opt:nth-child(4)');
  await p.waitForFunction(()=>/bağlantı gelince/.test(document.getElementById('welcome-view').textContent)); ok(await G(()=>!document.getElementById('wl-lesson')&&LessonQueue.level(AuthStore.user.id)===3),'bağlantı yoksa seviye bekler, ders düğmesi çıkmaz'); await p.click('#wl-home'); await p.unroute(/api\/lessons/); await G(()=>window.dispatchEvent(new Event('online'))); await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); ok(await G(()=>LevelFocus.level===3),'bağlantı dönünce gider');
  // çıkış / oturum düşmesi
  await uye('giden'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'giden'); ok(await acik(p),'açık'); await G(()=>AuthStore.sessionExpired()); ok(!await acik(p)&&await G(()=>document.getElementById('gate-username').getClientRects().length>0),'oturum düşünce kapanır, giriş ekranı gelir');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
