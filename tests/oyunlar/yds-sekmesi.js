const {chromium}=require('playwright');
const OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json().catch(()=>null)];};
const get=async(p,t)=>{const r=await fetch(ROOT+'/api/'+p,{headers:t?{Authorization:'Bearer '+t}:{}});return [r.status,await r.json().catch(()=>null)];};
const sifre='Kayip2026x', D=86400000;
// Uydurma liste: 900 kelime; kelime yazımı ve anlamlar anlamsız hecelerdir
const hece=(n,h)=>[0,1,2,3].map(i=>h[Math.floor(n/h.length**i)%h.length]).join('');
const liste=[...Array(900)].map((_,i)=>({en:'q'+hece(i,['ba','do','ki','lu','me','ro','ta','vi','zu','ne'])+'n',tr:'k'+hece(i,['ar','ol','ip','un','es','ır','ut','im','az','ek']),lv:i<400?1:i<700?2:3,syn:[],s:[`Deneme ${i} _ sonu.`,`Çeviri ${i}`,['xaa','xbb','xcc'],'q'+hece(i,['ba','do','ki','lu','me','ro','ta','vi','zu','ne'])+'n']}));
liste[0].syn=[liste[1].en]; liste[0].ant=[liste[2].en,'',7];
(async()=>{
  const b=await chromium.launch();
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const yon=await uye('yonetici'), t1=await uye('ayse'), t2=await uye('bora');
  await post('admin',{action:'library_import',entries:require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,300).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}))},yon);

  // ---------- sunucu
  ok((await get('words?yds=1'))[0]===401&&(await post('words',{action:'yds',items:[]}))[0]===401,'oturumsuz okunamaz, yazılamaz');
  ok((await post('admin',{action:'yds_list',step:'start'},t1))[0]===403,'listeyi yalnızca yönetici yükler');
  await post('words',{action:'yds',items:[['w:aaa','k',2000],['w:bbb','l',2000],['z:kötü',1,1],['w:ccc',null,5],'x']},t1);
  await post('words',{action:'yds',items:[['w:aaa','l',1000]]},t1);
  let r=await get('words?yds=1',t1); ok(r[1].items.length===2&&r[1].items.find(x=>x[0]==='w:aaa')[1]==='k','eski tarihli yazma yenisini ezmez, bozuk kayıt atlanır',r);
  ok((await get('words?yds=1',t2))[1].items.length===0,'başkasının kararı görünmez');

  // ---------- istemci
  const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800},timezoneId:'Europe/Istanbul',locale:'tr-TR',permissions:['clipboard-read','clipboard-write']}), p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.on('console',m=>{if(/YDS sekmesi:/.test(m.text()))p.errs.push(m.text())}); p.setDefaultTimeout(8000);
  await p.route(/fonts\.|jsdelivr/,x=>x.fulfill({body:''}));
  const T0=new Date(); T0.setUTCHours(7,0,0,0); let now=T0.getTime();
  await p.clock.install({time:now});
  const G=(f,a)=>p.evaluate(f,a), hazir=()=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading), yds=()=>p.waitForFunction(()=>YdsTab.ready), bas=()=>G(()=>document.querySelector('#yds-page .hs-big')?.textContent.trim());
  const plan=()=>G(()=>{const q=YdsTab.plan(); return {step:q.step,n:q.n,goal:q.goal,rev:q.reviews.length,checks:q.checks.length,learn:q.learn.length,und:q.undecided.length,pk:q.pk.keys.length,no:q.no,hold:q.hold,next:q.next,cards:q.cards.length,quiz:q.quiz.length,learned:q.learned};});
  const ileri=async(gun)=>{now+=gun*D; await G(()=>Promise.all([WordProgress.flush(),YdsTab.Store.push()])); await p.clock.setSystemTime(now); await p.reload(); await hazir(); if(await G(()=>YdsTab.on)) await yds();};
  const gir=async(u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  await gir('bora');
  ok(await p.isHidden('#yds-tab')&&await p.isHidden('#yds-exam')&&await G(()=>HomeScreen.PAGES.length===5),'başlangıçta kapalı: sekme de kart da görünmez');
  await G(()=>HomeScreen.go('ben')); await p.click('#yds-toggle'); await yds();
  ok(await G(()=>!!document.getElementById('yds-tab')&&HomeScreen.PAGES.includes('yds')),'ayardan açılınca sekme gelir');
  // liste yüklenmeden: uygulamanın kelimeleri
  let q=await plan(); ok(q.pk===100&&q.step==='eleme','yüklenmemişken uygulamanın kelimeleriyle çalışır',q);
  // panelden liste
  await post('admin',{action:'yds_list',step:'start'},yon); await post('admin',{action:'yds_list',step:'add',from:0,words:liste.slice(0,400)},yon);
  ok((await post('admin',{action:'yds_list',step:'finish',total:900},yon))[0]===400&&(await get('words?yds=liste',t1))[1].words.length===0,'yarım liste yayına girmez');
  await post('admin',{action:'yds_list',step:'add',from:400,words:liste.slice(400,800)},yon); await post('admin',{action:'yds_list',step:'add',from:800,words:liste.slice(800)},yon);
  ok((await post('admin',{action:'yds_list',step:'add',from:900,words:[{en:'x',tr:'',lv:1}]},yon))[0]===400,'eksik kayıt reddedilir');
  r=await post('admin',{action:'yds_list',step:'finish',total:900},yon); ok(r[0]===200&&r[1].total===900,'liste yayınlanır',r);
  await p.reload(); await hazir(); await p.waitForFunction(()=>YdsTab.ready&&YdsTab.list&&YdsTab.list.words.length===900); await p.click('#yds-tab');
  await G(()=>YdsTab.load()); q=await plan(); ok(q.pk===100&&q.und===100&&await G(()=>YdsTab.packet().keys[0]===YdsTab.list.words[0].en),'yeni liste gelince paket ondan kurulur',q);
  // cihazdaki liste sunucu beklenmeden açılır; yenisi oyunun ortasında değil, oyun kapanınca uygulanır
  { let ac; const kapi=new Promise(r=>ac=r); await p.route(/api\/words\?yds=/,async x=>{await kapi;await x.continue().catch(()=>{});}); await p.reload(); await p.waitForFunction(()=>YdsTab.ready&&YdsTab.list&&YdsTab.list.words.length===900,null,{timeout:4000});
    ok(await G(()=>!YdsTab.Store.pulled||YdsTab.asking),'sunucu yanıt vermeden liste hazır'); ac(); await p.unroute(/api\/words\?yds=/); await p.waitForFunction(()=>!YdsTab.asking&&!YdsTab.loading&&!AuthStore._loading);
    ok(await G(async()=>{const o=YdsTab.list; YdsTab.download=async()=>({version:o.version+1,words:o.words}); launchGame('flashcards'); await YdsTab.load(o.version+1); const a=YdsTab.list===o&&!!YdsTab.next; closeGame(); HomeScreen.render(); const b=YdsTab.list!==o&&!YdsTab.next; delete YdsTab.download; return a&&b;}),'yeni liste oyun bitince uygulanır');
    await p.reload(); await hazir(); await yds(); await p.click('#yds-tab'); await p.waitForFunction(()=>!YdsTab.asking&&!YdsTab.loading); }

  // ---------- 1. gün: eleme
  ok(await bas()==='1. gün','kaçıncı gün olduğu yazar',await bas());
  const adim=()=>G(()=>[...document.querySelectorAll('.yds-steps li')].map(l=>l.className.trim()+':'+l.querySelector('h2').textContent)), sari=()=>G(()=>document.querySelectorAll('#yds-page .hs-go').length);
  let ad=await adim(); ok(ad.length===3&&ad[0]==='n:Bildiklerinizi ayırın'&&ad[2]===':Eskileri hatırlayın'&&await sari()===1,'ilk gün: sırası gelen adım ayırma, hatırlama yarın başlar, tek sarı düğme',ad); await p.screenshot({path:OUT+'yds-1-ilk.png',fullPage:true});
  await p.click('[data-yds=go]'); await p.waitForSelector('#yds-en'); await p.waitForTimeout(450); await p.screenshot({path:OUT+'yds-2-eleme.png'});
  await p.click('#yds-evet'); await p.waitForTimeout(220); await p.click('#yds-geri'); await p.waitForTimeout(220); q=await plan(); ok(q.und===100&&q.n.e===0,'"Geri al" kararı siler',q);
  const ele=async(n,bil)=>{for(let i=0;i<n;i++){await G(()=>{currentGameInstance.at=0;}); await p.keyboard.press(bil(i)?'ArrowRight':'ArrowLeft');}};
  await ele(40,i=>i%5===0); await p.reload(); await hazir(); await yds(); q=await plan(); ok(q.und===60&&q.n.e===40&&q.learn===32,'yarıda yenileyince karar kaybolmaz',q);
  await G(()=>HomeScreen.go('yds')); await p.reload(); await hazir(); await yds(); ok(await G(()=>HomeScreen.page)==='yds','sekmedeyken yenileyince aynı sekme');
  await p.click('[data-yds=go]'); await p.waitForSelector('#yds-en'); await ele(60,i=>i%5!==1&&i%5!==2); await p.waitForTimeout(300); await p.screenshot({path:OUT+'yds-3-eleme-bitti.png'});
  ok(/^56 kelime öğrenme listenize girdi\. 44 kelimeyi/.test(await G(()=>document.querySelector('.mq-page').innerText.replace(/\s+/g,' ').trim())),'yarıda bırakılan ayırmanın özeti günün tamamını sayar',await G(()=>document.querySelector('.mq-page').innerText));
  q=await plan(); ok(q.n.e===100&&q.learn===56,'ayrılanlar öğrenme sırasına girer',q);
  await G(()=>closeGame()); await p.waitForTimeout(450); ad=await adim(); ok(/44 bildiğiniz, 56 yeni/.test(await G(()=>document.getElementById('yds-page').textContent))&&ad[0]==='d:Bildiklerinizi ayırdınız'&&ad[1]==='n:Yenilerini öğrenin'&&await sari()===1,'ayırma bitince sıra öğrenmede',ad); await p.screenshot({path:OUT+'yds-4-kart.png',fullPage:true});
  // kartlar → sorular
  await p.click('[data-yds=go]'); await p.waitForSelector('#wk'); ok(await G(()=>currentGameInstance.constructor.name==='YdsCardsGame'&&currentGameInstance.queue.length===10),'10 öğrenme kartı'); await p.waitForTimeout(700); await p.screenshot({path:OUT+'yds-5-kart.png'});
  // hiç çevrilmeyen deste: ne olacağı yazar, sorulara geçilmez
  await G(async()=>{const g=currentGameInstance; for(let i=0;i<60&&g.card;i++){g.busy=false; g.next(); await new Promise(r=>setTimeout(r,450));}}); await p.waitForSelector('#yds-next'); ok(await G(()=>/^Çevirmediğiniz 10 kelime/.test(document.getElementById('yds-skip').textContent)&&document.getElementById('yds-next').textContent==='Devam et'),'çevrilmeyen kartlar için not çıkar'); await p.screenshot({path:OUT+'yds-6b-cevrilmeyen.png'}); await p.waitForTimeout(450); await p.click('#yds-next'); await p.waitForTimeout(500);
  await p.click('[data-yds=go]'); await p.waitForSelector('#wk'); await p.waitForTimeout(500);
  await G(async()=>{const g=currentGameInstance; for(let i=0;i<60&&g.card;i++){g.busy=false; if(!g.isFlipped)g.turn(); g.pendingTurn&&g.pendingTurn(); g.busy=false; g.next(); await new Promise(r=>setTimeout(r,650));}});
  await p.waitForSelector('#yds-next'); await p.waitForTimeout(450); await p.screenshot({path:OUT+'yds-6-deste.png'}); q=await plan(); ok(q.step==='soru'&&q.n.o===0,'kart görmek öğrenmek sayılmaz',q);
  await p.click('#yds-next'); await p.waitForFunction(()=>currentGameInstance&&currentGameInstance.constructor.name==='YdsReviewGame'&&currentGameInstance.phase!=='intro'); await p.waitForTimeout(500); await p.screenshot({path:OUT+'yds-7-soru.png'});
  ok(await G(()=>currentGameInstance.queue.length===10&&WordStore.getWords().length===10),'soruda yalnızca o 10 kelime');
  // Soruları oyunun kendi kaydıyla yanıtla
  const say=async(n)=>G((n)=>{const l=YdsTab.plan().quiz.slice(0,n); l.forEach(w=>WordStore.recordSuccess(w.id,'review-center','recognition')); return l.length;},n);
  await p.keyboard.press('1'); await p.waitForTimeout(200); ok(await G(()=>currentGameInstance.results.length===1),'soru klavyeyle yanıtlanır'); await G(()=>closeGame());
  ok(await G(()=>WordStore.scope===null&&WordStore.getWords().length>=300),'oyun kapanınca uygulamanın kelimeleri geri gelir');
  // kapsam: öğrenilmiş kelimede uygulamadaki id'siz kayıt
  const ogren=async(n)=>G((n)=>{let k=0; while(k<n){const q=YdsTab.plan(); const l=[...q.met,...q.fresh].slice(0,n-k); if(!l.length)break; WordStore.setScope(YdsTab.scope(l)); l.forEach(w=>{WordStore.recordSuccess(w.id,'flashcards','card'); WordStore.recordSuccess(w.id,'review-center','recognition');}); WordStore.setScope(null); k+=l.length;} HomeScreen.render(); return k;},n);
  let once=(await plan()).n.o; await ogren(20); q=await plan(); ok(q.n.o===once+20,'doğru bilinen kelime öğrenilmiş sayılır',q);
  // ---------- bitmeyen paket
  let kalan=q.learn; await ileri(1); q=await plan(); ok(q.no===2&&q.pk===100&&q.und===100&&q.learn===kalan&&q.n.o===0,'ertesi gün 2. gün: 100 kelimesi eksilmez, kalanlar ayrıca durur',{q,kalan});
  ok(await G(()=>YdsTab.packet().keys.every((k,i)=>k===YdsTab.list.words[100+i].en)),'2. gün listenin ikinci yüzlüğü, dosya sırasıyla');
  ok(q.step==='tekrar'&&q.rev>0,'gün tekrarla başlar',q); await G(()=>HomeScreen.go('yds')); ad=await adim(); ok(ad[0]==='n:Eskileri hatırlayın'&&ad.length===3,'ikinci gün hatırlama ilk adımdır',ad); await p.screenshot({path:OUT+'yds-8-ikinci-gun.png',fullPage:true});
  // ---------- kaçırılan günler
  await ileri(3); q=await plan(); ok(q.no===2&&q.pk===100&&q.und===100&&q.learn===kalan,'3 gün kaçınca birikmez, 2. günden devam eder',q); ok(!/kaçır|geciken|borç/i.test(await G(()=>document.getElementById('yds-page').textContent)),'borç yazılmaz');
  const tekrarla=async(bil)=>G((oran)=>{let i=0; for(let t=0;t<20;t++){const l=YdsTab.plan().reviews; if(!l.length)break; WordStore.setScope(YdsTab.scope(l)); l.forEach(w=>{(i++%100)/100<oran?WordStore.recordSuccess(w.id,'review-center','recognition'):WordStore.recordMistake(w.id,'review-center','recognition');}); WordStore.setScope(null);} HomeScreen.render(); return i;},bil);
  let n=await tekrarla(1); q=await plan(); ok(q.rev===0&&q.n.t===n&&q.n.d===n,'tekrarlar sayılır ve biter',{q,n});
  // ---------- 60 hedefi
  await G(()=>{YdsTab.plan().undecided.forEach(w=>{YdsTab.decide(w,'l');YdsTab.count('e');});}); await ogren(59); q=await plan(); ok(q.step!=='tamam'&&q.n.o===59,'59\'da gün bitmez',q); await ogren(1); q=await plan(); ok(q.step==='tamam','60\'ta "Bugünlük tamam"',q);
  await G(()=>HomeScreen.go('yds')); await p.waitForTimeout(450); ok(/Bugünlük tamam/.test(await bas())&&/YDS için bugün başka/.test(await G(()=>document.getElementById('yds-page').textContent)),'yazısı görünür'); await p.screenshot({path:OUT+'yds-9-tamam.png',fullPage:true});
  ad=await adim(); ok(ad.every(x=>x.startsWith('d:'))&&await sari()===0,'üç adım da bitti görünür, zorunlu iş kalmadı',ad);
  await p.click('[data-yds=go]'); q=await plan(); ok(q.step==='kart','isteyen devam eder',q);
  // gün gün plan
  await p.waitForTimeout(450); await p.click('[data-yds=days]'); await p.waitForTimeout(450); await p.screenshot({path:OUT+'yds-9e-plan.png'});
  let pl=await G(()=>[...document.querySelectorAll('.yds-days button')].map(b=>b.className+'|'+b.querySelector('small').textContent)); ok(pl.length===9&&/^d\|\d+ bildiğiniz, \d+ yeni kelime$/.test(pl[0])&&/^n\|Bugün, \d+ kelime öğrenilecek$/.test(pl[1])&&pl[2]==='|100 kelime'&&await G(()=>!document.querySelector('#yds-sheet h3')),'plan: biten, bugünkü ve bekleyen günler; bilinmeyen listede bölüm başlığı yok',pl);
  await p.click('.yds-days [data-day="3"]'); await p.waitForTimeout(450); ok(await G(()=>{const b=[...document.querySelectorAll('.yds-words b')].map(x=>x.textContent);return b.length===100&&b.every((x,i)=>x===YdsTab.list.words[200+i].en)&&!!document.querySelector('[data-yds=day]');}),'günün 100 kelimesi sırayla görünür');
  await p.click('#yds-sheet [data-view=days]'); await p.waitForTimeout(450); await p.click('.yds-days [data-day="1"]'); await p.waitForTimeout(450); await p.screenshot({path:OUT+'yds-9f-gun.png'});
  { const d=()=>G(()=>{const b=document.querySelector('[data-yds=fix]');return [b.textContent,YdsTab.state(YdsTab.byKey.get(b.dataset.word)),document.getElementById('yds-day-sum').textContent];}); const a=await d(); await p.click('[data-yds=fix]'); const b=await d(); await p.click('[data-yds=fix]'); const c=await d(); ok(a[0]==='Biliyorsunuz'&&b[0]==='Öğrenilecek'&&b[1]==='l'&&b[2]!==a[2]&&c.join()===a.join(),'yanlış "Biliyorum" plandan düzeltilir, yeniden dokununca geri döner',[a,b,c]); }
  await p.click('[data-yds=day]'); await p.waitForTimeout(450); await p.click('[data-yds=play][data-game=flashcards]'); await p.waitForSelector('#wk'); ok(await G(()=>{const g=new Set(YdsTab.dayWords(1).map(w=>w.id));return WordStore.getWords().length===56&&WordStore.getWords().every(w=>g.has(w.id));}),'plandaki bir gün yalnızca kendi kelimeleriyle çalışılır'); await G(()=>closeGame()); await p.waitForTimeout(450);
  // istediğim günler: 1, 3, 4, 5 ve 9
  await p.click('[data-yds=choose]'); await p.waitForTimeout(450); await p.click('[data-yds=unpick]'); ok(await p.isDisabled('[data-yds=picked]'),'gün seçilmeden başlanmaz'); for(const d of [1,9,3,4,5]) await p.click(`[data-yds=pick][data-day="${d}"]`); await p.waitForTimeout(100); await p.screenshot({path:OUT+'yds-9g-gun-sec.png'});
  ok(await p.textContent('#yds-pick-sum')==='5 gün, 456 kelime','seçilen günler ve kelimeleri yazar',await p.textContent('#yds-pick-sum')); await p.click('#yds-all'); ok(await p.textContent('#yds-pick-sum')==='5 gün, 500 kelime','istenirse bilinenler de gelir'); await p.click('[data-yds=picked]'); await p.waitForTimeout(500); ok(await G(()=>{const r=document.querySelector('.yds-games').getBoundingClientRect();return r.top>=0&&r.top<innerHeight*.7;}),'seçimden sonra oyunlar ekrana gelir'); await p.screenshot({path:OUT+'yds-9h-gun-secili.png'});
  ok(/Seçtiğim günler: 1, 3-5, 9/.test(await p.textContent('.yds-gun'))&&await p.getAttribute('.yds-gun','aria-pressed')==='true','seçim ekranda yazar',await p.textContent('.yds-gun'));
  for(const id of ['flashcards','multiple-choice','fill-blanks','matching','time-attack','word-wheel']){ await p.click(`[data-yds=play][data-game="${id}"]`); await p.waitForTimeout(200); ok(await G(()=>WordStore.getWords().length===500&&!!currentGameInstance),id+' seçilen günlerle açılır'); await G(()=>closeGame()); await p.waitForTimeout(450); }
  { const x=await G(()=>{const ozet=()=>{const q=YdsTab.plan();return JSON.stringify([q.no,q.step,q.reviews.length,q.learn.length,q.learned,q.n,YdsTab.dayStats(9),YdsTab.dayStats(1)]);}, l=YdsTab.dayWords(9).slice(0,20), k=YdsTab.dayWords(1).filter(w=>YdsTab.state(w)==='k').slice(0,5), once=ozet(); WordStore.setScope(YdsTab.scope([...l,...k],true)); [...l,...k].forEach(w=>{WordStore.recordSuccess(w.id,'flashcards','card');WordStore.recordSuccess(w.id,'fill-blanks','context');}); l.slice(0,4).forEach(w=>WordStore.recordMistake(w.id,'multiple-choice','recognition')); WordStore.setScope(null); return [once,ozet(),l.every(w=>YdsTab.isFree(w)),k.every(w=>YdsTab.state(w)==='k')];}); ok(x[0]===x[1]&&x[2]&&x[3],'sırası gelmemiş günü çalışmak planı ve yoklamayı değiştirmez',x); }
  await p.waitForTimeout(450); await p.click('[data-yds=info]'); await p.waitForTimeout(450); ok(await G(()=>!document.getElementById('yds-sheet').classList.contains('yds-tam')),'ayar penceresi kısa açılır'); await p.screenshot({path:OUT+'yds-9b-bilgi.png'});
  for(const v of ['how','info','exam','info']){ await p.click(`#yds-sheet [data-view=${v}]`); await p.waitForTimeout(450); if(v==='how') await p.screenshot({path:OUT+'yds-9c-nasil.png'}); }
  await p.click('#yds-sheet [data-yds=copy]'); let pano=await G(()=>navigator.clipboard.readText()); ok(/^YDS özeti, .*\nAyrılan: \d+\nÖğrenilen: 60 \/ 60\nTekrar: \d+\nTekrar başarısı: %100$/.test(pano),'özet kopyalanır',pano);
  await p.waitForTimeout(100); await G(()=>document.getElementById('yds-sheet').close()); await p.waitForTimeout(450);
  const sayi=await G(()=>({b:YdsTab.playWords('bugun').length,h:YdsTab.playWords('hepsi').length,yeni:YdsTab.playWords('hepsi').some(w=>!WordProgress.get(w)||['k','b',''].includes(YdsTab.state(w))),yazan:[...document.querySelectorAll('.yds-pool:not(:has(.yds-gun)) b')].map(x=>+x.textContent),oyun:[...document.querySelectorAll('.yds-games button:not(:disabled)')].map(x=>x.dataset.game)}));
  ok(sayi.b===60&&sayi.h>60&&!sayi.yeni&&sayi.yazan.join()===[sayi.b,sayi.h].join()&&sayi.oyun.length===6,'oyunlar sekmede durur: bugünün 60 kelimesi ya da bütün öğrenilenler; görülmemiş ve bilinen kelime yok',sayi);
  await p.locator('.yds-play').screenshot({path:OUT+'yds-9d-oyunlar.png'}); await p.click('[data-yds=play][data-game=flashcards]'); await p.waitForSelector('#wk'); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(500); ok(await G(()=>!currentGameInstance&&HomeScreen.page==='yds'),'geri tuşu oyundan YDS ekranına döner'); await p.click('[data-yds=info]'); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(300); ok(await G(()=>!document.getElementById('yds-sheet').open&&HomeScreen.page==='yds'),'geri tuşu yalnızca pencereyi kapatır');
  // oyunlar yalnızca seçilen kelimelerle
  for(const havuz of ['bugun','hepsi']) for(const id of ['flashcards','multiple-choice','fill-blanks','matching','time-attack','word-wheel']){ ok(await G(async([id,havuz])=>{document.querySelector(`[data-yds=pool][data-pool=${havuz}]`).click(); const w=new Set(YdsTab.playWords(havuz).map(x=>x.id)); const b=document.querySelector(`[data-yds=play][data-game="${id}"]`); if(!b||b.disabled)return false; b.click(); await new Promise(r=>setTimeout(r,120)); const l=WordStore.getWords(); const iyi=!!currentGameInstance&&l.length===w.size&&l.every(x=>w.has(x.id)); closeGame(); return iyi&&!WordStore.scope;},[id,havuz]),`${id} (${havuz}) seçilen kelimelerle açılır`); await p.waitForTimeout(200); }
  // ---------- 7 gün sonra "Biliyorum" kontrolü
  await ileri(3); q=await plan(); ok(q.checks>40&&await G(()=>{const n=YdsTab.today(), k=YdsTab.all.filter(w=>YdsTab.state(w)==='k'&&(Date.parse(n)-Date.parse(YdsTab.today(YdsTab.Store.items['w:'+WordProgress.key(w)].at)))/864e5>=7).length, p=YdsTab.plan(); return p.checks.length===k&&p.reviews.length===Math.min(300,k+p.dueTotal);}),'"Biliyorum" denenler 7 gün sonra sorulur; yazan sayı hepsini sayar (40\'ta durmaz)',q);
  const kont=await G(()=>{const c=YdsTab.plan().checks, a=c[0], z=c[1]; WordStore.setScope(YdsTab.scope(c)); WordStore.recordSuccess(a.id,'review-center','recognition'); WordStore.recordMistake(z.id,'review-center','recognition'); WordStore.setScope(null); const again=YdsTab.plan().checks.map(w=>w.en); return [YdsTab.state(a),YdsTab.state(z),WordProgress.stageOf(a),again.includes(a.en)||again.includes(z.en)];});
  ok(kont.join()==='b,l,2,false','bilinen biter (Biliyor), bilinmeyen öğrenme listesine girer, ikisi de yeniden sorulmaz',kont);
  // ---------- öneriler
  await tekrarla(0.5); await G(()=>{const it='d:'+YdsTab.today()+':x'; YdsTab.Store.set(it,{e:0,o:0,t:400,d:200}); HomeScreen.go('yds'); HomeScreen.render();}); ok(await p.isVisible('[data-yds=goal][data-goal="30"]')&&(await plan()).goal===60,'başarı %70 altı: 30 önerilir, kendiliğinden değişmez'); await p.screenshot({path:OUT+'yds-10-oneri.png'});
  await p.waitForTimeout(450); await p.click('[data-yds=goal]'); ok((await plan()).goal===30&&!await p.$('[data-yds=goal]'),'kabul edilince 30 olur, öneri kalkar');
  await G(()=>{YdsTab.Store.set('d:'+YdsTab.today()+':x',{e:0,o:0,t:4000,d:3900}); YdsTab.Store.set('s:oneri',''); HomeScreen.render();}); ok(await p.isVisible('[data-yds=goal][data-goal="60"]'),'başarı %85 üstü ve hedef 30: 60 önerilir'); await p.click('[data-yds=info]'); await p.selectOption('#yds-goal','60'); await G(()=>document.getElementById('yds-sheet').close()); await p.waitForTimeout(200); ok((await plan()).goal===60,'hedef elle değişir');
  // ---------- öne geçme ve bekleyen sınırı
  await ogren(60); await ileri(1); await tekrarla(1); await G(()=>{YdsTab.plan().undecided.forEach(w=>{YdsTab.decide(w,'k');YdsTab.count('e');}); YdsTab.all.filter(w=>YdsTab.state(w)==='l').forEach(w=>YdsTab.decide(w,'b')); HomeScreen.go('yds'); HomeScreen.render();}); q=await plan(); const g0=q.no;
  ok(q.step==='getir'&&q.next===g0+1&&await bas()===g0+'. gün tamam'&&await sari()===1&&!await p.$('[data-yds=skip]'),'gün erken bitince sıradaki güne geçilebilir, seviye atlatılmaz',q); await p.screenshot({path:OUT+'yds-10b-one-gec.png'});
  await p.waitForTimeout(450); await p.click('[data-yds=go]'); await p.waitForSelector('#yds-en'); q=await plan(); ok(q.no===g0+1&&q.und===100&&q.step==='eleme','sıradaki gün 100 kelimesiyle açılır',q); await G(()=>closeGame());
  await G(()=>{YdsTab.plan().undecided.forEach(w=>{YdsTab.decide(w,'l');YdsTab.count('e');});}); await ileri(1); await tekrarla(1); await G(()=>HomeScreen.go('yds')); q=await plan(); ok(await bas()==='Bekleyen kelimeler'&&new RegExp(`100 kelime öğrenilmeyi bekliyor\\. Sayı 100'ün altına inince ${g0+2}\\. gün açılacak`).test(await G(()=>document.getElementById('yds-page').textContent)),'bekleme gününde eski gün numarası yazmaz',await bas()); ok(q.hold&&q.no===g0+1&&q.pk===0&&q.step==='kart','100 kelime bekliyorken yeni gün açılmaz',q); await p.screenshot({path:OUT+'yds-10c-bekleyen.png'});
  await ogren(60); await ileri(1); q=await plan(); ok(!q.hold&&q.no===g0+2&&q.pk===100&&q.learn===40,'bekleyen azalınca sıradaki gün açılır',q);
  // ---------- kapat / aç / ikinci cihaz
  q=await plan(); await G(()=>HomeScreen.go('ben')); await p.click('#yds-toggle'); ok(await p.isHidden('#yds-tab')&&await p.isHidden('#yds-exam')&&await G(()=>!HomeScreen.PAGES.includes('yds')),'kapanınca sekme ve kart kaybolur');
  await G(()=>YdsTab.Store.push()); await p.reload(); await hazir(); ok(await G(()=>!document.getElementById('yds-tab')),'yenileyince kapalı kalır'); await G(()=>HomeScreen.go('ben')); await p.click('#yds-toggle'); await yds(); let q2=await plan(); ok(q2.n.e===q.n.e&&q2.learned===q.learned&&q2.learn===q.learn&&q2.pk===q.pk,'yeniden açılınca ilerleme yerinde',{q,q2});
  await G(()=>Promise.all([WordProgress.flush(),YdsTab.Store.push()])); await p.waitForFunction(()=>!Object.keys(YdsTab.Store.dirty).length);
  await G(()=>localStorage.removeItem('yds_v1_'+YdsTab.Store.uid)); await p.reload(); await hazir(); await yds(); q2=await plan(); ok(q2.n.e===q.n.e&&q2.learn===q.learn&&q2.learned===q.learned,'cihaz kopyası silinse de hesaptan döner',{q,q2});
  // liste değişince ilerleme kalır
  const yeni=[...liste.slice(300),...liste.slice(0,150)]; await post('admin',{action:'yds_list',step:'start'},yon); for(let i=0;i<yeni.length;i+=400) await post('admin',{action:'yds_list',step:'add',from:i,words:yeni.slice(i,i+400)},yon); await post('admin',{action:'yds_list',step:'finish',total:yeni.length},yon);
  const ilk=await G(()=>Object.keys(YdsTab.Store.items).filter(k=>k.startsWith('w:')).length); await G(()=>YdsTab.refresh()); await p.waitForFunction(()=>YdsTab.list.words.length===750); ok(await G(()=>Object.keys(YdsTab.Store.items).filter(k=>k.startsWith('w:')).length)===ilk&&(await plan()).pk>0,'liste değişince kararlar durur');
  // dar ekran
  for(const w of [360,320]){ await p.setViewportSize({width:w,height:640}); await G(()=>HomeScreen.go('yds')); ok(await G(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#app-nav button')].every(b=>b.scrollWidth<=b.clientWidth+1)&&[...document.querySelectorAll('#yds-page *')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline')),w+' pikselde taşmaz',await G(()=>[innerWidth,document.documentElement.scrollWidth,...[...document.querySelectorAll('#app-nav button,#yds-page *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.tagName+'.'+e.className+' '+e.scrollWidth+'/'+e.clientWidth)])); await p.screenshot({path:OUT+`yds-${w}.png`}); }
  await p.setViewportSize({width:390,height:800});

  // ---------- Sınav Takvimi
  const E=(gun)=>G((g)=>{const X=YdsTab.Exams,t=X.target(g),n=X.nearest(g); return {t:t&&t.id,sol:t&&Math.round((Date.parse(t.sinav)-Date.parse(g))/864e5),n:n&&n.x.id,m:n&&n.a.metin,acil:!!(n&&n.a.acil)};},gun);
  let e=await E('2026-12-27'); ok(e.t==='yds-1'&&e.sol===91&&e.n==='e-yds-2','ana hedef 28 Mart; "Girmeyeceğim" öne çıkmaz',e);
  e=await E('2027-02-05'); ok(e.n==='yds-1'&&/Başvuru açık, son gün: 11 Şubat/.test(e.m)&&!e.acil,'açık başvuru',e); e=await E('2027-02-09'); ok(e.acil,'son 3 günde uyarı',e); ok(!(await E('2027-02-08')).acil,'3 günden önce uyarı yok'); e=await E('2027-02-18'); ok(/Geç başvuru günü: 18 Şubat \(bugün\)/.test(e.m),'geç başvuru günü',e);
  ok((await E('2027-03-28')).t==='yds-1'&&(await E('2027-03-29')).t==='e-yds-4'&&(await E('2027-04-25')).t==='e-yds-6'&&(await E('2027-06-27')).t==='e-yds-9'&&(await E('2027-12-19')).t===null,'geçince sıradaki yedeğe geçer');
  ok(await G(()=>YdsTab.Exams.day(Date.UTC(2027,2,27,21,30))==='2027-03-28'&&YdsTab.Exams.day(Date.UTC(2027,2,27,20,30))==='2027-03-27'),'gün Türkiye saatine göre döner');
  ok(await G(()=>!YdsTab.finalWeek('2027-03-20')&&YdsTab.finalWeek('2027-03-21')&&YdsTab.finalWeek('2027-03-27')),'21-27 Mart sınav haftası');
  await G(()=>HomeScreen.go('bugun')); await p.waitForTimeout(100); ok(/YDS – 28 Mart 2027/.test(await G(()=>document.getElementById('yds-exam').textContent)),'ana ekranda kart',await G(()=>document.getElementById('yds-exam').textContent)); await p.screenshot({path:OUT+'yds-11-kart.png',fullPage:true});
  await p.click('#yds-exam'); await p.waitForTimeout(450); ok(await G(()=>document.querySelectorAll('.yds-list li').length===10&&document.querySelectorAll('.yds-list .one').length===3),'listede 10 sınav, 3\'ü belirgin'); await p.screenshot({path:OUT+'yds-12-liste.png'});
  await p.click('[data-target="e-yds-6"]'); ok(/e-YDS\/6/.test(await G(()=>document.getElementById('yds-exam').textContent)),'hedef elle değişir'); await p.click('[data-target="yds-1"]'); await p.goBack(); await p.waitForTimeout(200); ok(await G(()=>!document.getElementById('yds-sheet').open&&HomeScreen.page==='bugun'),'geri tuşu yalnızca listeyi kapatır');
  // sınav haftası ve sonrası (sayfa o günde)
  now=Date.UTC(2027,2,22,7); await ileri(0); q=await plan(); ok(q.pk===0&&['tekrar','son'].includes(q.step)&&q.rev<=300,'sınav haftasında yeni kelime yok, tekrar en çok 300',q); await G(()=>HomeScreen.go('yds')); await p.screenshot({path:OUT+'yds-13-hafta.png'});
  now=Date.UTC(2027,3,1,7); await ileri(0); await G(()=>HomeScreen.go('bugun')); ok(/24 Nisan 2027/.test(await G(()=>document.getElementById('yds-exam').textContent)),'sınavdan sonra kart yedeğe geçer');
  await p.click('#yds-exam'); ok(await G(()=>{const l=[...document.querySelectorAll('.yds-list li')]; return l.slice(-3).every(x=>x.classList.contains('gecti'))&&!l[0].classList.contains('gecti');}),'geçmiş sınavlar altta ve soluk'); await p.screenshot({path:OUT+'yds-14-gecmis.png'}); await G(()=>document.getElementById('yds-sheet').close());
  // çıkış: başka hesap etkilenmez
  await p.waitForTimeout(300); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir('ayse'); ok(await G(()=>!document.getElementById('yds-tab')&&HomeScreen.page!=='yds'),'aynı cihazda başka hesapta kapalı');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  // yönetici yükleme kutusu
  const c2=await b.newContext({serviceWorkers:'block',viewport:{width:900,height:800}}), a=await c2.newPage(); a.setDefaultTimeout(8000); await a.route(/fonts\.|jsdelivr/,x=>x.fulfill({body:''})); await a.goto(ROOT+'/'); await a.fill('#gate-username','yonetici'); await a.fill('#gate-password',sifre); await a.click('#gate-auth-submit-btn'); await a.waitForFunction(()=>AuthStore.wordState==='hazir'); { let ac; const kapi=new Promise(r=>ac=r), geciken=async x=>{if(/library_list/.test(x.request().postData()||''))await kapi;await x.continue().catch(()=>{});}; await a.route('**/api/admin',geciken); await a.evaluate(()=>{AdminPanel.open('library');}); await a.waitForSelector('#yds-file',{state:'attached',timeout:2000}); ok(await a.evaluate(()=>!AdminPanel.libLoaded&&document.querySelectorAll('#lib-list tr[data-id]').length>5),'Kütüphane sekmesi liste inmeden açılır'); await a.click('#lib-list .lib-edit'); await a.waitForTimeout(200); ok(!await a.evaluate(()=>document.getElementById('admin-dialog')),'düzenleme tam listeyi bekler'); ac(); await a.waitForSelector('#admin-dialog'); ok(await a.evaluate(()=>AdminPanel.libLoaded&&'after_import' in AdminPanel.library[0]),'liste gelince tam kayıtla düzenlenir'); await a.evaluate(()=>{document.getElementById('admin-dialog').remove();AdminPanel.close();}); await a.unroute('**/api/admin'); await a.evaluate(()=>{AdminPanel.open(); }); }
  await a.evaluate(()=>AdminPanel.showTab?AdminPanel.showTab('library'):document.querySelector('[data-tab="library"]').click()); await a.waitForSelector('#yds-file',{state:'attached'});
  await a.setInputFiles('#yds-file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"a":1}')}); await a.waitForFunction(()=>/değil/.test(document.getElementById('yds-file-status').textContent)); await a.setInputFiles('#yds-file',{name:'y.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'yds-1',words:liste}))}); await a.waitForFunction(()=>/900 kelime yüklendi/.test(document.getElementById('yds-file-status').textContent)); ok(true,'panelden dosya yüklenir, yanlış dosya reddedilir');
  await a.waitForFunction(()=>/hazır/.test(document.getElementById('yds-file-status').textContent)); ok(await a.evaluate(()=>new Promise(r=>{const o=indexedDB.open('yds_v1',1);o.onsuccess=()=>{const g=o.result.transaction('liste').objectStore('liste').get('son');g.onsuccess=()=>r(!!g.result&&g.result.words.length===900);};})),'yüklenen liste aynı oturumda cihaza alınır');
  // kütüphaneyi listeyle değiştirme: onay, yedek, cümle ve seviye
  ok((await post('admin',{action:'yds_list',step:'replace',total:900},t1))[0]===403&&(await post('admin',{action:'yds_list',step:'replace',total:5},yon))[0]===400,'değiştirmeyi yalnızca yönetici, doğru sayıyla yapar');
  const eski=(await post('admin',{action:'library_list'},yon))[1].words.length;
  await a.click('#yds-replace'); await a.waitForSelector('#yds-confirm'); await a.fill('#yds-confirm','evet'); await a.getByRole('button',{name:'Değiştir',exact:true}).click(); await a.waitForTimeout(400);
  ok((await post('admin',{action:'library_list'},yon))[1].words.length===eski,'onay yazılmadan hiçbir kelime silinmez');
  const indir=a.waitForEvent('download'); await a.fill('#yds-confirm','DEĞİŞTİR'); await a.getByRole('button',{name:'Değiştir',exact:true}).click();
  const yedek=JSON.parse(require('fs').readFileSync(await (await indir).path(),'utf8')); ok(yedek.entries.length===eski,'eski liste yedek dosyası olarak iner',[yedek.entries.length,eski]);
  await a.waitForFunction(()=>/900 kelime geldi/.test((document.getElementById('yds-file-status')||{}).textContent||''));
  const yeniW=(await get('words',t1))[1].words.filter(w=>w.library), c1=(await get('words?sentences=1',t1))[1].sentences;
  ok(yeniW.length===900&&c1.length===liste.filter(w=>w.s).length&&yeniW.every(w=>w.yds_level===liste.find(x=>x.en===w.english).lv),'kütüphane yeni liste, cümle ve seviye geldi',[yeniW.length,c1.length]);
  const w0=yeniW.find(w=>w.english===liste[0].en); ok(w0.synonyms.join()===liste[1].en&&w0.antonyms.join()===liste[2].en,'eş ve zıt anlamlılar kütüphaneye geçer, bozuk değer atlanır',[w0.synonyms,w0.antonyms]);
  const ornek=liste.find(w=>w.s);
  ok(await a.evaluate(async([en,c])=>{await AuthStore.fetchUserWords();SentenceBank.map=null;await SentenceBank.load();const s=SentenceBank.get({en});return !!s&&s.text===c;},[ornek.en,ornek.s[0]]),'oyunlar veritabanındaki cümleyi kullanır');
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.stack.replace(/\n/g,' ~ ').slice(0,1200));process.exit(1)});
