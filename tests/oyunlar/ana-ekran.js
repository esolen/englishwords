// Ana ekran: beş bölüm, menü, Ana Menü'nün paneli, geri tuşu, kelime listesi, yerleşim (Atölye'nin ayrıntısı: yds-sekmesi)
const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const ROOT='http://localhost:'+process.env.PORT, H=t=>({'Content-Type':'application/json',Authorization:'Bearer '+t});
const post=async(u,b,t='')=>(await fetch(ROOT+'/api/'+u,{method:'POST',headers:H(t),body:JSON.stringify(b)})).json();
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,700).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
(async()=>{
  const b=await chromium.launch();
  await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const L=await post('auth/login',{username:'yonetici',password:'Yonetim2026'});
  for(let i=0;i<dict.length;i+=400) await post('admin',{action:'library_import',entries:dict.slice(i,i+400)},L.token);
  for(const u of ['ayse','zeki']) await post('auth/register',{username:u,password:'Deneme12345',email:u+'@x.com'});
  const A=await post('auth/login',{username:'ayse',password:'Deneme12345'});
  const UZUN='vazgeçmek, yarıda bırakmak; terk etmek, kendi hâline bırakmak; kendini bir duyguya kaptırmak';
  await post('words/add',{words:[{english:'<img src=x onerror=window.kotu=1>',turkish:'"tırnak" & <b>etiket</b>',pronunciation:''},{english:'aa long test phrase with several words',turkish:UZUN,pronunciation:''}]},A.token);
  const p=await (await b.newContext({viewport:{width:390,height:800},serviceWorkers:'block'})).newPage(); p.setDefaultTimeout(6000);
  const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)}); p.on('dialog',d=>d.accept());
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  const G=(f,a)=>p.evaluate(f,a), css=()=>p.addStyleTag({content:'.hidden{display:none !important}'}), bekle=ms=>p.waitForTimeout(ms);
  const hazir=()=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading&&WordStore.words.length>100);
  const login=async u=>{await p.fill('#gate-username',u); await p.fill('#gate-password','Deneme12345'); await p.click('#gate-auth-submit-btn'); await hazir(); await p.click('#ep-later',{timeout:700}).catch(()=>{});};
  const gor=()=>G(()=>({sayfa:HomeScreen.page,acik:[...document.querySelectorAll('.hs-page')].filter(x=>x.getClientRects().length).map(x=>x.dataset.page).join(),menu:[...document.querySelectorAll('#app-nav [aria-current="page"]')].map(x=>x.dataset.page).join(),nav:document.getElementById('app-nav').getClientRects().length>0,oyun:!!currentGameInstance}));
  const yer=(v,s)=>v.sayfa===s&&v.acik===s&&v.menu===s;
  const t=id=>G(id=>{const e=document.getElementById(id);return e.getClientRects().length?e.textContent.trim():null},id);
  const nav=s=>p.click(`#app-nav [data-page="${s}"]`), geri=async()=>{await G(()=>history.back()); await bekle(250);};
  await p.goto(ROOT+'/'); await css(); await bekle(500); ok(await G(()=>!document.getElementById('app-nav').getClientRects().length),'giriş ekranında menü yok');
  await login('ayse');

  const oyun=()=>G(()=>currentGameInstance&&currentGameInstance.constructor.name);
  const kapat=async()=>{await G(()=>closeGame()); await bekle(250);};
  const panel=()=>G(()=>document.querySelector('#yol .yol-panel')?.innerText.replace(/\s+/g,' ').trim()||''), ust=()=>G(()=>document.querySelector('#yol .yol-yazi')?.innerText.replace(/\s+/g,' ').trim()||'');

  // yeni kullanıcı
  let v=await gor(); ok(yer(v,'bugun')&&v.nav,'Ana Menü ile açılır, menü görünür',v);
  ok(await G(()=>[...document.querySelectorAll('#app-nav button')].map(b=>b.textContent.trim()).join())==='Ana Menü,Atölye,Sözlük,İstatistik,Ben','menüde beş bölüm');
  await p.waitForSelector('#hs-start'); ok(await ust()==='1. bölüm Kıyıdan açılış'&&/^1\. durak 0 \/ 50 20 kelimeye başla Bölümün sonuna 9 durak kaldı\. Sınav planı kurun/.test(await panel()),'yeni kullanıcı: 1. durak, tek ana düğme',[await ust(),await panel()]); await p.screenshot({path:OUT+'ana-yeni.png'});
  await p.click('#hs-start'); ok(await G(()=>currentGameInstance instanceof FlashcardsGame&&currentGameInstance.sourceWords.length===20),'ana düğme 20 kartı doğrudan açar'); await kapat();
  await nav('istatistik'); ok(await G(()=>document.getElementById('hs-progress').hidden&&document.getElementById('hs-past').hidden&&/Hoş geldiniz/.test(document.getElementById('hs-week-text').textContent)),'yeni kullanıcı: İstatistik\'te sayı yerine açıklama'); await nav('bugun');

  // örnek ilerleme: 60 kelime, 18'inin zamanı gelmiş (sayfa yenilenince yeniden kurulur)
  const kur=()=>G(()=>{WordProgress.flush=async()=>{}; const u=uniqueWords(WordStore.words).slice(0,60), now=Date.now(); u.forEach((w,i)=>{const s=i<30?1:i<48?2:i<56?3:4; WordProgress.map.set(WordProgress.key(w),{stage:s,interval:3,due:i<18?now-1e6:now+(1+i%6)*864e5,seen:now-9e7,right:2,wrong:0,streak:1,lapses:0,correct:2,advDay:'2026-01-01'});}); updateHeaderBadges();});
  await kur();
  ok(/Eski kelimeleri hatırlayın 18 kelime/.test(await panel()),'bekleyen tekrar satırda yazar',await panel()); await p.screenshot({path:OUT+'ana-bugun.png'});
  await G(()=>{YdsTab.Store.set('s:atla',null);HomeScreen.render();}); ok(/18 kelimeyi hatırlayın/.test(await panel()),'yeni güne hatırlamayla başlanır',await panel()); await bekle(450); await p.click('#hs-start'); await bekle(300); v=await G(()=>[currentGameInstance instanceof ReviewCenterGame,document.getElementById('app-nav').getClientRects().length]); ok(v[0]&&!v[1],'düğme önce hatırlamayı açar, oyunda menü gizli',v); await geri();
  ok(yer(await gor(),'bugun'),'geri tuşu Ana Menü\'ye döner');

  // bölümler ve geri tuşu
  const n0=await G(()=>history.length);
  for(const s of ['yds','kelimeler','istatistik','ben']){await nav(s); v=await gor(); ok(yer(v,s),s+' açılır',v);}
  ok(await G(()=>history.length)<=n0+1,'bölümler geçmişi şişirmez'); await geri(); ok(yer(await gor(),'bugun'),'bölümden geri tuşu Bugün\'e döner');
  const oyna=async k=>{await p.click(`#yds-page [data-game="${k}"]`); await bekle(250); if(await G(()=>document.getElementById('yds-sheet').open)){await bekle(300); await p.click('#yds-sheet .hs-go');} await bekle(250);};
  await nav('yds'); await oyna('flashcards'); await geri(); v=await gor(); ok(yer(v,'yds')&&!v.oyun,'Atölye\'den açılan oyun Atölye\'ye döner',v);
  await oyna('multiple-choice'); ok(await oyun()==='MultipleChoiceGame','Şıklar açılır',await oyun()); await G(()=>closeGame()); await bekle(250); v=await gor(); ok(yer(v,'yds'),'düğmeyle kapatınca da',v);
  await nav('bugun'); await nav('ben'); await bekle(300); v=await gor(); ok(yer(v,'ben'),'hızlı geçişte son basılan kalır',v); await geri(); ok(yer(await gor(),'bugun'),'geri yine Bugün');
  await nav('yds'); await p.reload(); await css(); await hazir(); ok(yer(await gor(),'yds'),'sayfa yenilenince aynı bölüm'); await geri(); ok(yer(await gor(),'bugun'),'sonra geri tuşu');
  await kur();

  ok(await G(()=>['word-wheel','step-by-step-lessons'].every(k=>{launchGame(k);return !currentGameInstance;})),'kaldırılan oyunlar açılmaz'); ok(await G(()=>!document.getElementById('dashboard-view').classList.contains('hidden')),'ana ekran kalır');

  // kelimelerim
  await nav('kelimeler');
  ok(await G(()=>{const D=Dictionary,g=new Set(); for(const k of D.letters){D.pickLetter(k);D.parts.forEach(x=>D.paint(x));document.querySelectorAll('#words-list li').forEach(l=>g.add(l.dataset.en));} return g.size===new Set(WordStore.words.map(w=>w.en)).size;}),'harflerden bütün kelimelere ulaşılır'); await G(()=>{Dictionary.pickLetter('#');Dictionary.parts.forEach(x=>Dictionary.paint(x));});
  ok(await G(()=>!window.kotu&&!document.querySelector('#words-list img')),'kelimedeki HTML çalışmaz');
  await G(()=>Dictionary.pickLetter('A')); ok(await G(u=>[...document.querySelectorAll('#words-list li span')].some(x=>x.textContent===u&&x.scrollWidth<=x.clientWidth+1),UZUN),'uzun anlam kesilmeden görünür');
  v=await G(()=>[...document.querySelectorAll('#words-list li')].map(li=>{const s=WordProgress.stageOf(WordStore.words.find(w=>w.en===li.dataset.en)), e=li.querySelector('em'); return s?e&&e.textContent===WordProgress.STAGE_NAMES[s]:!e;})); ok(v.every(Boolean),'aşama adı kelimenin yanında; "Yeni" yazılmaz');
  await p.fill('#filter-words-input','aban'); await bekle(650); v=await G(()=>[...document.querySelectorAll('#words-list b')].map(x=>x.textContent)); ok(v.includes('abandon')&&v.length<10,'arama',v);
  ok(await G(()=>document.querySelector('[data-en="abandon"] span').textContent===WordStore.words.find(w=>w.en==='abandon').tr),'anlam tam');
  await p.click('[data-en="abandon"] [data-do="yildiz"]'); ok(await G(()=>WordStore.isInStudyList('abandon')&&document.querySelector('[data-en="abandon"] [data-do="yildiz"]').getAttribute('aria-pressed')==='true'&&document.activeElement.dataset.do==='yildiz'),'yıldız seçer, odak düğmede kalır');
  // kelime kartı
  await p.click('[data-en="abandon"] [data-do="dinle"]'); ok(await G(()=>!document.getElementById('word-sheet').open),'yıldız ve dinle kartı açmaz');
  v=await G(()=>WordProgress.map.size); await p.click('[data-en="abandon"] .sz-word b'); await bekle(700); const kart=await G(()=>{const d=document.getElementById('word-sheet'),w=WordStore.words.find(w=>w.en==='abandon');return [d.open,document.getElementById('word-sheet-en').textContent==='abandon',document.getElementById('word-sheet-tr').textContent===w.tr,document.querySelectorAll('#word-sheet-sent p').length,!!document.querySelector('#word-sheet-sent b'),d.querySelector('[data-do="yildiz"]').getAttribute('aria-pressed')].join();}); ok(kart==='true,true,true,2,true,true','satıra dokununca kelime kartı: bütün anlamlar, cümle, yıldız',kart); await p.screenshot({path:OUT+'ana-kelime-karti.png'});
  ok(await G(()=>{const o=AudioService.speak;let t='';AudioService.speak=x=>{t=x;};document.getElementById('word-sent-say').click();AudioService.speak=o;return /abandon/i.test(t)&&!t.includes('_')&&t.split(' ').length>3;}),'örnek cümle dinlenir');
  await p.click('#word-sheet [data-do="yildiz"]'); ok(await G(()=>!WordStore.isInStudyList('abandon')),'karttan yıldız kalkar'); await p.click('#word-sheet [data-do="yildiz"]'); await p.click('#word-sheet-close'); ok(await G(n=>!document.getElementById('word-sheet').open&&WordProgress.map.size===n,v),'Tamam kapatır, ilerleme değişmez');
  await G(()=>{window.SM=SentenceBank.map;SentenceBank.map=new Map();HomeScreen.openWord('abandon');}); await bekle(100); ok(await G(()=>document.getElementById('word-sheet-sent').innerHTML===''),'cümlesi yoksa bölüm çıkmaz'); await G(()=>{SentenceBank.map=SM;document.getElementById('word-sheet').close();});
  ok(await G(()=>foldTr('VAZGEÇMEK')===foldTr('vazgecmek')&&foldTr('IŞIK İLE')===foldTr('ışık ile')&&foldTr('kâr')==='kar'&&foldTr(null)===''),'Türkçe harf farkı sayılmaz');
  v=await G(()=>{const w=WordStore.words.find(x=>/[çğışöü]/.test(x.tr));return w&&[w.en,foldTr(w.tr.split(/[,;]/)[0]).trim().toUpperCase()];}); ok(!!v,'Türkçe harfli örnek var'); if(v){await p.fill('#filter-words-input',v[1]); await bekle(350); ok(await G(e=>[...document.querySelectorAll('#words-list li')].some(l=>l.dataset.en===e),v[0]),'Türkçe harfsiz aranan bulunur',v);}
  await p.fill('#filter-words-input','zzqx'); await bekle(350); ok(/bulunamadı/.test(await t('sz-note')),'sonuç yoksa söyler'); await p.fill('#filter-words-input',''); await bekle(350);
  await p.click('[data-list="secilen"]'); ok(await G(()=>document.querySelectorAll('#words-list [data-en]').length===1),'Favorilerim'); await p.click('[data-list="zorlu"]'); ok(/Zorlu kelimeniz yok/.test(await t('sz-note')),'zorlu yoksa söyler');
  await G(()=>{const d=WordStore.words.find(w=>w.en==='delay').id; WordStore.recordSuccess(d,'multiple-choice','practice'); WordStore.recordMistake(d,'multiple-choice'); HomeScreen.render();}); ok(await G(()=>document.querySelector('#words-list [data-en]').dataset.en==='delay')&&await t('nav-difficult-btn')!==null,'zorlu kelime ve çalışma düğmesi');
  await bekle(420); await p.click('#nav-difficult-btn'); ok(await G(()=>document.getElementById('yds-sheet').open&&document.querySelector('[data-pool="zorlu"]').getAttribute('aria-pressed')==='true'),'zorlu kelimeler oyun penceresinde açılır'); await p.click('#yds-sheet-close'); await bekle(500);
  await p.click('[data-list="zorlu"]'); await p.screenshot({path:OUT+'ana-kelimeler.png'});

  // ben
  await nav('ben'); ok(await t('header-username-display')==='ayse'&&await t('hs-level')==='Seviyem: henüz seçilmedi'&&await t('hs-level-sub')==='Seç ya da ölç','ad ve seviye');
  await nav('istatistik'); const beklenen=await G(()=>WordProgress.week(uniqueWords(WordStore.getWords())));
  ok(await G(b=>[...document.querySelectorAll('#hs-week .hs-week>div span')].map(x=>+x.textContent).join()===b.join()&&b[0]>=18,beklenen),'7 gün çubukları İstatistik\'te',beklenen);
  ok(await G(()=>{const s=WordProgress.summary(WordStore.getAllWords()).stages; return [...document.querySelectorAll('#hs-stages strong')].map(x=>+x.textContent.replace(/\./g,'')).join()===s.slice(1).join();}),'aşama sayıları'); await nav('ben');
  ok(await G(()=>!document.querySelector('.admin-panel-btn').getClientRects().length),'yönetim düğmesi normal kullanıcıda yok'); await G(()=>LevelFocus.update(2,true)); await G(()=>HomeScreen.render()); ok(await t('hs-level')==='Seviyem: 2'&&await t('hs-level-sub')==='Değiştir ya da yeniden ölç','seviye bilinince'); await p.screenshot({path:OUT+'ana-ben.png'});
  await p.click('#level-test-btn'); ok(await oyun()==='YdsSetupPage','Ben\'deki satır düzey seçimini açar'); await kapat();

  // yerleşim: taşma yok, dokunma alanları yeterli, son satır menünün altında kalmaz; son tur %200 yazı
  const olc=()=>G(()=>{const n=document.getElementById('app-nav').getBoundingClientRect(), dar=n.width>300, sayfa=document.querySelector('.hs-page:not([hidden])'), son=[...sayfa.querySelectorAll('button, select, input, li, .hs-row')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    return {tasma:document.documentElement.scrollWidth-innerWidth, alt:dar?Math.max(...son.map(e=>e.getBoundingClientRect().bottom))-n.top:0, kucuk:[...son.filter(e=>e.tagName!=='LI'),...document.querySelectorAll('#app-nav button')].filter(e=>e.tagName!=='DIV'&&(e.offsetWidth<43.5||e.offsetHeight<43.5)).map(e=>e.id||e.textContent.trim()), tasan:[...sayfa.querySelectorAll('*'),...document.querySelectorAll('#app-nav *')].filter(e=>e.getClientRects().length&&!e.closest('svg')&&!e.matches('input, .mn-x')&&getComputedStyle(e).visibility!=='hidden'&&!/auto|scroll/.test(getComputedStyle(e).overflowX)&&e.clientWidth&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'&&![...e.children].some(c=>getComputedStyle(c).marginRight.startsWith('-'))&&!e.querySelector('.yds-gun-sec,.duzenler,.yol')).map(e=>e.className||e.tagName)};});
  for(const [w,h,font] of [[320,568],[390,800],[1280,800],[390,800,'200%']]){ await p.setViewportSize({width:w,height:h}); await G(f=>document.documentElement.style.fontSize=f||'',font);
    for(const s of ['bugun','yds','kelimeler','istatistik','ben']){ await nav(s); await G(()=>window.scrollTo(0,1e6)); await bekle(60); if(s==='kelimeler'){await bekle(240); await G(()=>window.scrollTo(0,1e6)); await bekle(60);} /* arama düğmesi 0,16 sn'de açılır, son parça o an çizilir */
      v=await olc(); ok(v.tasma<=0&&v.alt<=0&&!v.kucuk.length&&!v.tasan.length,`${w}x${h}${font?' yazı '+font:''} ${s}: yerleşim`,v); await G(()=>window.scrollTo(0,0)); await p.screenshot({path:OUT+`ana-${w}${font?'-buyuk':''}-${s}.png`}); } }
  await G(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:800});

  // kelime durumları
  await nav('bugun'); await G(()=>{window.W0=WordStore.words;WordStore.setWords([]);}); ok(await G(()=>document.getElementById('empty-library-banner').getClientRects().length>0&&!document.getElementById('yol').offsetHeight),'kelime yoksa yalnızca "Tekrar dene"'); await p.screenshot({path:OUT+'ana-bos.png'});
  ok(await G(()=>!/Kelime ekle|listeni ekle/i.test(document.body.textContent)&&!document.getElementById('word-db-modal')),'kullanıcıda "Kelime ekle" yok'); await p.click('#empty-retry-btn'); await p.waitForFunction(()=>WordStore.words.length===W0.length&&!AuthStore.degraded); ok(true,'"Tekrar dene" kelimeleri getirir'); await G(()=>WordStore.setWords([]));
  await G(()=>{AuthStore.wordState='yukleniyor';AuthStore.renderWordState();}); ok(await t('words-state-text')==='Kelimeler yükleniyor…'&&await G(()=>!document.getElementById('yol').offsetHeight),'yüklenirken sayı uydurulmaz'); await G(()=>{AuthStore.wordState='hazir';WordStore.setWords(W0);});

  // seviyesi ölçülmemiş, 100'den çok kelime görmüş kullanıcı: seviye kelime başına yeniden hesaplanmaz (11 bin kelimede ekran 25 sn donuyordu)
  v=await G(()=>{const m=WordProgress.map,L=LevelFocus.level,c=DailyGoal.left,r=LevelFocus.reached; let n=0; WordProgress.map=new Map(uniqueWords(WordStore.getAllWords()).slice(0,120).map(w=>[WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,interval:3,seen:Date.now()-864e5,due:Date.now()+5*864e5})]));
    LevelFocus.level=0; DailyGoal.left=()=>5; LevelFocus.reached=function(){n++; return r.call(this);}; try{ HomeScreen.go('bugun'); n=0; HomeScreen.render(); return [!!document.getElementById('hs-start'),n]; } finally{ WordProgress.map=m; LevelFocus.level=L; DailyGoal.left=c; LevelFocus.reached=r; HomeScreen.render(); }});
  ok(v[0]&&v[1]<5,'Ana Menü: seviye ekran başına bir kez hesaplanır',v);

  // çıkış: sonraki kullanıcı temiz ekranla başlar
  await nav('kelimeler'); await p.fill('#filter-words-input','aban'); await bekle(650); await nav('ben'); await p.click('#app-logout-btn'); await p.waitForFunction(()=>!AuthStore.user); await bekle(300);
  await login('zeki'); v=await gor(); ok(yer(v,'bugun')&&await ust()==='1. bölüm Kıyıdan açılış'&&await G(()=>HomeScreen.query===''&&document.getElementById('filter-words-input').value===''&&!/ayse/.test(document.getElementById('dashboard-view').textContent)),'başka kullanıcı: Ana Menü, sıfırdan, önceki kullanıcıdan iz yok',v);
  ok(!errs.length,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
