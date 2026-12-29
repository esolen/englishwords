const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); return p;}
(async()=>{
  await fetch(ROOT+'/__karsilama?v=1');
  const b=await chromium.launch();
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const yon=await uye('yonetici');
  const hazir=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading);
  const gir=async(p,u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(p); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  const soru=p=>p.evaluate(()=>!!document.querySelector('.ys-kutu'));
  // yeni üye: Kendi hızımda → düzeyini kendisi seçer
  const sece=async p=>{await p.waitForSelector('[data-id="durak"]'); await p.waitForTimeout(450); await p.click('[data-id="durak"]'); await p.click('[data-do="soru"]'); await p.waitForFunction(()=>Welcome.open); await p.waitForTimeout(350);};
  const acik=p=>p.evaluate(()=>!document.getElementById('welcome-view').hidden);
  // 40'tan az kelime: açılmaz ve iz bırakmaz
  await uye('erken'); let p=await page(b); await gir(p,'erken'); ok(!await acik(p)&&!await soru(p)&&await p.evaluate(()=>WordStore.words.length>0&&uniqueWords(WordStore.words).length<40&&!Welcome.open),'40\'tan az kelimede açılmaz, iz bırakmaz'); await p.context().close();

  const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,400).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
  await post('admin',{action:'library_import',entries:dict},yon);
  const t0=await uye('ayse'); ok(!('fresh_account' in await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json()),'sunucu artık yeni hesap sorgusu yapmaz');
  p=await page(b); const G=(f,a)=>p.evaluate(f,a), yaz=()=>G(()=>document.getElementById('welcome-view').textContent.replace(/\s+/g,' ')), h1=()=>G(()=>document.querySelector('#welcome-view h1').textContent);
  const cik=async()=>{await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user);};
  await gir(p,'yonetici'); await p.waitForTimeout(600); ok(!await acik(p)&&!await soru(p),'yönetici görmez'); await cik();
  await gir(p,'ayse'); await sece(p); ok(/Nereden başlayalım\?/.test(await h1())&&await G(()=>document.querySelectorAll('.wl-opt').length===5&&!document.getElementById('app-nav').getClientRects().length&&document.activeElement.tagName==='H1'),'beş düzey, menü gizli, odak başlıkta',await yaz());
  ok(await G(()=>!document.querySelector('#welcome-view [lang=en]')&&!/\d|%|Seviye/.test(document.getElementById('welcome-view').textContent)),'soru, İngilizce cümle, sayı yok',await yaz());
  await p.waitForFunction(()=>[...document.querySelectorAll('#welcome-view img')].every(i=>i.complete&&i.naturalWidth>0)); ok(true,'karakter çizimi yüklenir'); await p.screenshot({path:OUT+'karsilama-1.png'});
  const yer=async ad=>{for(const [w,h,f] of [[320,568],[390,800],[1280,800],[390,800,'200%']]){await p.setViewportSize({width:w,height:h}); await G(f=>document.documentElement.style.fontSize=f||'',f); const v=await G(()=>{const e=document.getElementById('welcome-view');return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].filter(x=>x.offsetHeight<44||x.offsetWidth<44).length,[...e.querySelectorAll('*')].filter(x=>x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!=='inline').length];}); ok(v[0]<=0&&!v[1]&&!v[2],`${ad} ${w}x${h}${f?' büyük yazı':''}: sığar`,v);} await G(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:800});};
  await yer('düzeyler');
  // seçmeden kapatan: hiçbir şey yazılmaz, sonraki açılışta yeniden sorulur
  await p.reload(); await hazir(p); await p.waitForSelector('.ys-kutu'); ok(await G(()=>!YdsTab.Store.get('s:duzen')&&!LevelFocus.level),'seçmeden kapanınca yeniden sorulur'); await sece(p);
  await p.click('#wl-back'); await p.waitForSelector('.ys-kutu'); ok(!await acik(p)&&await G(()=>!YdsTab.Store.get('s:duzen')),'Geri: ilk soruya döner'); await sece(p);
  await G(()=>{window.LOG=0;for(const k of ['recordMistake','recordSuccess'])WordStore[k]=()=>{LOG++;};});
  await G(()=>{Welcome.choose();document.querySelector('.wl-opt').click();}); ok(await G(()=>Welcome.step==='sec'),'hemen ardından gelen dokunuş sayılmaz');
  await p.waitForTimeout(320); await p.keyboard.press('3'); ok(/Orta düzeyden/.test(await h1())&&!/\d/.test(await yaz())&&await G(()=>YdsTab.level===3&&YdsTab.easy.length===1),'klavyeyle 3: orta düzey',await yaz()); await yer('sonuç'); await p.screenshot({path:OUT+'karsilama-2.png'});
  await p.waitForTimeout(320); await p.click('#wl-back'); await p.waitForTimeout(320); await p.click('.wl-opt:nth-child(2)'); ok(/Temel düzeyden/.test(await h1()),'Geri dönüp başka düzey seçilir');
  await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); const s=await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json(); ok(s.lesson_level===2&&s.level_ready&&!Object.keys(s.progress).length&&await G(()=>!LOG&&!WordProgress.map.size&&!DailyGoal.count()),'seviye kaydedilir, kelime ilerlemesi yazılmaz',[s.lesson_level,s.progress]);
  await p.waitForTimeout(320); await p.click('#wl-home'); await p.waitForSelector('#hs-start'); ok(!await acik(p)&&await G(()=>YdsTab.level===2&&YdsTab.mode==='durak'),'"Başlayalım" Ana Menü\'yü o seviyeyle açar'); ok(await G(()=>![...document.querySelectorAll('img[src*="karakter/"]')].some(e=>e.getClientRects().length)),'susamuru ana ekranda görünmez'); await G(()=>YdsTab.Store.push()); await p.waitForTimeout(250);
  await p.reload(); await hazir(p); await p.waitForTimeout(600); ok(!await acik(p)&&!await soru(p),'bir daha çıkmaz');
  const p2=await page(b); await gir(p2,'ayse'); await p2.waitForTimeout(600); ok(!await acik(p2)&&!await soru(p2),'ikinci cihazda da çıkmaz'); await p2.context().close();
  // Ben → Seviyem: kendisi değiştirir ya da ölçer
  await p.click('#app-nav [data-page="ben"]'); ok(await G(()=>document.getElementById('hs-level').textContent)==='Seviyem: 2','Ben\'de seviye'); await p.click('#level-test-btn'); await p.waitForSelector('[data-do="duzey"]'); ok(await G(()=>document.querySelectorAll('.ys-kutu').length===5&&document.querySelector('.ys-kutu[aria-checked=true]').dataset.id==='2'),'şimdiki düzey işaretli'); await p.waitForTimeout(450); await p.screenshot({path:OUT+'karsilama-3-ben.png',fullPage:true});
  await p.click('.ys-kutu[data-id="4"]'); await p.click('[data-do="duzey"]'); await p.waitForFunction(()=>!currentGameInstance); ok(await G(()=>document.getElementById('hs-level').textContent==='Seviyem: 4'&&YdsTab.level===4),'elle seçilen düzey kaydedilir');
  await G(()=>YdsTab.setEasy(3)); await G(()=>HomeScreen.render()); ok(await G(()=>document.getElementById('hs-level').textContent)==='Seviyem: 3','bölüm sonunda düşürülen düzey Ben\'de aynı yazar');
  await p.click('#level-test-btn'); await p.waitForTimeout(450); await p.click('[data-do="olc"]'); ok(await G(()=>currentGameInstance instanceof LevelTestGame),'isteyen sorularla ölçer'); await G(()=>closeGame());
  // kopma: seçim cihazda bekler, bağlantı dönünce gider
  await uye('kopuk'); await cik(); await gir(p,'kopuk'); await sece(p); await p.route(/api\/lessons/,r=>r.abort()); await p.click('.wl-opt:nth-child(1)'); ok(/En baştan/.test(await h1())&&await G(()=>LessonQueue.level(AuthStore.user.id)===1&&!YdsTab.easyWords().length),'bağlantı yoksa seviye bekler; en baştan başlayanda ayrılan kelime yok'); await p.waitForTimeout(320); await p.click('#wl-home'); await p.unroute(/api\/lessons/); await G(()=>window.dispatchEvent(new Event('online'))); await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); ok(await G(()=>LevelFocus.level===1),'bağlantı dönünce gider');
  await uye('sinavli'); await cik(); await gir(p,'sinavli'); await p.waitForSelector('[data-id="gun"]'); await p.waitForTimeout(450); await p.click('[data-id="gun"]'); await p.click('[data-do="soru"]'); await p.waitForFunction(()=>Welcome.open); await p.waitForTimeout(350); await p.click('.wl-opt:nth-child(3)'); ok(await G(()=>YdsTab.level===3&&!YdsTab.Store.get('s:duzen')&&document.getElementById('wl-home').textContent==='Sınavımı seçeyim'),'sınava hazırlanan da düzeyini seçer; düzen sınavdan sonra yazılır'); await p.waitForTimeout(350); await p.click('#wl-home'); await p.waitForSelector('[data-do="exam"]'); await p.waitForTimeout(450); await p.click('[data-do="exam"]'); await p.waitForTimeout(450); await p.click('[data-do="plan"]'); await p.waitForSelector('#hs-start'); ok(await G(()=>YdsTab.mode==='gun'&&YdsTab.level===3),'plan başlar, düzey kalır');
  await uye('giden'); await cik(); await gir(p,'giden'); await sece(p); await G(()=>AuthStore.sessionExpired()); ok(!await acik(p)&&await G(()=>document.getElementById('gate-username').getClientRects().length>0),'oturum düşünce kapanır, giriş ekranı gelir');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
