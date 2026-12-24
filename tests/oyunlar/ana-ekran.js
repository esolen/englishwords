// Ana ekran: dört bölüm, ana menü, gökyüzü, "Hangi kelimelerle?" paneli, kelime listesi, sıralama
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
  await post('words/add',{words:[{english:'<img src=x onerror=window.kotu=1>',turkish:'"tırnak" & <b>etiket</b>',pronunciation:''}]},A.token);
  const p=await (await b.newContext({viewport:{width:390,height:800},serviceWorkers:'block'})).newPage(); p.setDefaultTimeout(6000);
  const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)}); p.on('dialog',d=>d.accept());
  await p.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await p.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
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

  // yeni kullanıcı
  let v=await gor(); ok(yer(v,'bugun')&&v.nav,'Bugün ile açılır, menü görünür',v);
  ok(await t('hs-title')==='Gökyüzün seni bekliyor'&&await t('hs-start')==='İlk kelimelerini öğren'&&await G(()=>document.getElementById('hs-week-box').hidden&&!document.getElementById('hs-find-level').hidden),'yeni kullanıcı: davet yazısı, 7 gün gizli, "Seviyemi bul" var');
  ok(await t('hs-avatar')==='A','hesap düğmesinde baş harf'); await p.screenshot({path:OUT+'ana-yeni.png'});

  // ilerleme
  await G(()=>{window.dolu=()=>{WordProgress.flush=async()=>{}; const u=uniqueWords(WordStore.words).slice(0,60), now=Date.now(); u.forEach((w,i)=>{const s=i<30?1:i<48?2:i<56?3:4; WordProgress.map.set(WordProgress.key(w),{stage:s,interval:3,due:i<18?now-1e6:now+(1+i%6)*864e5,seen:now-9e7,right:2,wrong:0,streak:1,lapses:0,correct:2,advDay:'2026-01-01'});}); updateHeaderBadges();}; dolu();});
  const beklenen=await G(()=>WordProgress.week(uniqueWords(WordStore.getWords())));
  ok(await t('hs-title')==='18 kelime seni bekliyor'&&/60 yıldız/.test(await t('hs-sub'))&&await t('hs-start')==='Tekrara başla','bekleyen tekrar ve yıldız sayısı',await t('hs-title'));
  ok(await G(b=>[...document.querySelectorAll('#hs-week div div span, #hs-week .hs-week>div span')].map(x=>+x.textContent).slice(0,7).join()===b.join()&&b[0]===18,beklenen),'7 gün çubukları',beklenen);
  const gok=()=>G(()=>document.getElementById('hs-sky').innerHTML); const g1=await gok(); await G(()=>{HomeScreen._sky='';HomeScreen.renderSky();}); ok(g1.length>500&&g1===await gok(),'gökyüzü her çizimde aynı');
  ok(await G(()=>!/NaN|undefined/.test(document.getElementById('hs-sky').innerHTML)),'yıldız koordinatları sayı');
  await G(()=>{const e=[...WordProgress.map]; const now=Date.now(); uniqueWords(WordStore.words).forEach(w=>WordProgress.map.set(WordProgress.key(w),{stage:4,interval:3,due:now+9e8,seen:now,streak:1,lapses:0})); HomeScreen.render(); window.cok=[document.querySelectorAll('#hs-sky path').length,document.getElementById('hs-title').textContent,document.getElementById('hs-start').textContent]; WordProgress.map=new Map(e); HomeScreen.render();});
  v=await G(()=>cok); ok(v[0]>150&&v[0]<=320&&v[1]==='Bekleyen tekrar yok','yüzlerce yıldızda sınır; bekleyen yoksa öyle yazar',v);
  await p.screenshot({path:OUT+'ana-bugun.png'});
  await p.click('#hs-start'); v=await G(()=>[currentGameInstance instanceof ReviewCenterGame,document.getElementById('app-nav').getClientRects().length]); ok(v[0]&&!v[1],'düğme Günlük Tekrar açar, oyunda menü gizli',v); await geri();
  ok(yer(await gor(),'bugun'),'geri tuşu Bugün\'e döner');

  // bölümler ve geri tuşu
  const n0=await G(()=>history.length);
  for(const s of ['oyunlar','kelimeler','ben']){await nav(s); v=await gor(); ok(yer(v,s),s+' açılır',v);}
  ok(await G(()=>history.length)<=n0+1,'bölümler geçmişi şişirmez'); await geri(); ok(yer(await gor(),'bugun'),'bölümden geri tuşu Bugün\'e döner');
  await nav('oyunlar'); await p.click('[data-game="flashcards"] .hs-tile'); await geri(); v=await gor(); ok(yer(v,'oyunlar')&&!v.oyun,'Oyunlar\'dan açılan oyun Oyunlar\'a döner',v);
  await p.click('[data-game="multiple-choice"] .hs-tile'); await G(()=>closeGame()); await bekle(250); v=await gor(); ok(yer(v,'oyunlar'),'düğmeyle kapatınca da',v);
  await nav('bugun'); await nav('ben'); await bekle(300); v=await gor(); ok(yer(v,'ben'),'hızlı geçişte son basılan kalır',v); await geri(); ok(yer(await gor(),'bugun'),'geri yine Bugün');
  await nav('oyunlar'); await p.reload(); await css(); await hazir(); ok(yer(await gor(),'oyunlar'),'sayfa yenilenince aynı bölüm'); await geri(); ok(yer(await gor(),'bugun'),'sonra geri tuşu');
  await G(()=>{WordProgress.flush=async()=>{};});

  // oyun ekranı
  await nav('oyunlar'); v=await G(()=>[...document.querySelectorAll('.game-card')].map(c=>[c.dataset.game,!!c.querySelector('.hs-glyph svg'),!!GAMES[c.dataset.game]])); ok(v.length===11&&v.every(x=>x[1]&&x[2]),'11 oyunun hepsinde işaret var ve açılabiliyor',v);
  ok(await G(()=>DEFAULT_CARD_ORDER.join()===[...document.querySelectorAll('.game-card')].map(c=>c.dataset.game).join()),'varsayılan sıra ekrandakiyle aynı');
  await p.screenshot({path:OUT+'ana-oyunlar.png',fullPage:true});
  // sıralama: bölüm içinde taşınır, bölümler arası taşınmaz, kalıcıdır
  const sira=()=>G(()=>[...document.querySelectorAll('.game-card')].map(c=>c.dataset.game));
  await p.click('#dashboard-edit-toggle'); await p.dragAndDrop('[data-game="word-arena"]','[data-game="matching"]'); v=await sira(); ok(v[6]==='word-arena','oyun kendi bölümünde sürüklenir',v);
  await p.dragAndDrop('[data-game="flashcards"]','[data-game="fill-blanks"]'); v=await sira(); ok(v.indexOf('flashcards')===1,'başka bölüme taşınmaz',v);
  await p.click('[data-game="matching"] .card-lock-btn'); ok(await G(()=>DashboardLayout.isLocked('matching')),'kilitlenir'); await p.dragAndDrop('[data-game="word-wheel"]','[data-game="matching"]'); ok((await sira()).join()===v.join(),'kilitli oyunun yeri değişmez');
  ok(await G(()=>!currentGameInstance),'sıralarken oyun açılmaz'); await nav('bugun'); ok(await G(()=>!DashboardLayoutUI.editing),'bölümden çıkınca sıralama biter');
  await p.reload(); await css(); await hazir(); ok((await sira())[6]==='word-arena','sıra hatırlanır'); await G(()=>{WordProgress.flush=async()=>{};DashboardLayoutUI.resetLayout();}); ok((await sira())[6]==='matching','ilk sıraya döner');

  // "Hangi kelimelerle?"
  await nav('oyunlar'); await p.click('#hs-pool'); ok(await G(()=>document.getElementById('pool-sheet').open),'panel açılır'); await bekle(300); await p.screenshot({path:OUT+'ana-panel.png'});
  await p.click('label[for="custom-study-filter-toggle"]'); ok(/hiç kelime yok/.test(await t('pool-now')),'seçilmiş kelime yoksa söyler',await t('pool-now')); await p.keyboard.press('Escape');
  ok(await G(()=>!document.getElementById('pool-sheet').open)&&await t('hs-pool-text')==='Seçtiğim kelimeler','Esc kapatır, seçim düğmede yazar');
  await p.click('[data-game="flashcards"] .hs-tile'); v=await gor(); ok(yer(v,'kelimeler')&&!v.oyun,'seçili kelime yokken oyun yerine kelime listesi açılır',v);

  // kelimelerim
  ok(await G(()=>document.querySelectorAll('#words-list li').length===60&&!document.getElementById('words-more').hidden),'60 kelime + "Daha fazla göster"'); await p.click('#words-more'); ok(await G(()=>document.querySelectorAll('#words-list li').length===160),'100 kelime daha');
  ok(await G(()=>!window.kotu&&!document.querySelector('#words-list img')),'kelimedeki HTML çalışmaz');
  await p.fill('#filter-words-input','aban'); await bekle(350); v=await G(()=>[...document.querySelectorAll('#words-list b')].map(x=>x.textContent)); ok(v.includes('abandon')&&v.length<10,'arama',v);
  ok(await G(()=>document.querySelector('[data-en="abandon"] span').textContent===WordStore.words.find(w=>w.en==='abandon').tr),'anlam tam');
  await p.click('[data-en="abandon"] [data-do="yildiz"]'); ok(await G(()=>WordStore.isInStudyList('abandon')&&document.querySelector('[data-en="abandon"] [data-do="yildiz"]').getAttribute('aria-pressed')==='true'&&document.activeElement.dataset.do==='yildiz'),'yıldız seçer, odak düğmede kalır');
  await p.fill('#filter-words-input','zzqx'); await bekle(350); ok(/bulunamadı/.test(await t('words-list')),'sonuç yoksa söyler'); await p.fill('#filter-words-input',''); await bekle(350);
  await p.click('[data-list="secilen"]'); ok(await G(()=>document.querySelectorAll('#words-list [data-en]').length===1),'Seçtiklerim'); await p.click('[data-list="zorlu"]'); ok(/Zorlu kelimen yok/.test(await t('words-list')),'zorlu yoksa söyler');
  await G(()=>{WordStore.recordMistake(WordStore.words.find(w=>w.en==='delay').id,'multiple-choice'); HomeScreen.render();}); ok(await G(()=>document.querySelector('#words-list [data-en]').dataset.en==='delay')&&await t('nav-difficult-btn')!==null,'zorlu kelime ve çalışma düğmesi');
  await p.click('#nav-difficult-btn'); ok(await G(()=>currentGameInstance instanceof DifficultWordsGame),'zorlu kelimeler açılır'); await geri();
  await p.click('[data-list="hepsi"]'); await p.screenshot({path:OUT+'ana-kelimeler.png'}); await nav('bugun'); ok(/Seçtiğim kelimeler/.test(await t('hs-pool-note')),'Bugün açık olan seçimi hatırlatır');
  await p.click('#hs-pool-note'); await p.click('#custom-study-filter-toggle'); await p.click('#pool-sheet-close'); ok(await t('hs-pool-note')===null,'kapatınca yazı kalkar');
  // eş anlamlı modu Bugün'de
  await G(()=>{const e=document.getElementById('synonym-mode-toggle');e.checked=true;e.dispatchEvent(new Event('change'));}); ok(await G(()=>document.getElementById('hs-lesson-box').hidden),'eş anlamlı modunda ders gizli'); await G(()=>document.getElementById('synonym-mode-off').click()); ok(await G(()=>!SynonymMode.on&&!document.getElementById('hs-lesson-box').hidden),'şeritten kapanır');

  // ben
  await nav('ben'); ok(await t('header-username-display')==='ayse'&&await t('hs-level')==='Henüz ölçülmedi'&&await t('level-test-btn')==='Seviyemi bul','ad ve seviye');
  await p.selectOption('#hs-goal','50'); ok(await G(()=>DailyGoal.goal===50)&&/\/50 yeni/.test(await t('review-daily-line')),'günlük hedef değişir'); await p.click('label[for="sfx-toggle"]'); ok(await G(()=>AudioService.sfxEnabled===false),'ses kapanır');
  ok(await G(()=>!document.querySelector('.admin-panel-btn').getClientRects().length),'yönetim düğmesi normal kullanıcıda yok'); await G(()=>LevelFocus.update(2,true)); await G(()=>HomeScreen.render()); ok(await t('hs-level')==='Seviye 2'&&await t('level-test-btn')==='Seviyemi yeniden ölç','seviye bilinince'); await p.screenshot({path:OUT+'ana-ben.png'});

  // yerleşim: taşma yok, dokunma alanları yeterli, son satır menünün altında kalmaz
  for(const [w,h] of [[320,568],[390,800],[1280,800]]){ await p.setViewportSize({width:w,height:h});
    for(const s of ['bugun','oyunlar','kelimeler','ben']){ await nav(s); await G(()=>window.scrollTo(0,1e6)); await bekle(60);
      v=await G(()=>{const n=document.getElementById('app-nav').getBoundingClientRect(), dar=n.width>300, son=[...document.querySelectorAll('.hs-page:not([hidden]) button, .hs-page:not([hidden]) li')].filter(e=>e.getClientRects().length);
        return {tasma:document.documentElement.scrollWidth-innerWidth, alt:dar?Math.max(...son.map(e=>e.getBoundingClientRect().bottom))-n.top:0, kucuk:son.filter(e=>e.tagName==='BUTTON'&&(e.offsetWidth<43.5||e.offsetHeight<43.5)).map(e=>e.id||e.textContent.trim()), tasan:[...document.querySelectorAll('.hs-page:not([hidden]) *')].filter(e=>e.getClientRects().length&&!e.closest('svg')&&!e.closest('.hs-sky')&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.className||e.tagName)};});
      ok(v.tasma<=0&&v.alt<=0&&!v.kucuk.length&&!v.tasan.length,`${w}x${h} ${s}: yerleşim`,v); await G(()=>window.scrollTo(0,0)); await p.screenshot({path:OUT+`ana-${w}-${s}.png`}); } }
  await p.setViewportSize({width:390,height:800});

  // kelime durumları
  await nav('bugun'); await G(()=>{window.W0=WordStore.words;WordStore.setWords([]);}); ok(await G(()=>document.getElementById('empty-library-banner').getClientRects().length>0&&!document.getElementById('hs-today').getClientRects().length),'kelime yoksa yalnızca "Kelime ekle"'); await p.screenshot({path:OUT+'ana-bos.png'});
  await p.click('#empty-banner-import-btn'); ok(await G(()=>!document.getElementById('word-db-modal').classList.contains('hidden')),'kelime ekleme penceresi'); await p.click('#close-db-modal-btn');
  await G(()=>{AuthStore.wordState='yukleniyor';AuthStore.renderWordState();}); ok(await t('words-state-text')==='Kelimeler yükleniyor…'&&await t('hs-title')===null,'yüklenirken sayı uydurulmaz'); await G(()=>{AuthStore.wordState='hazir';WordStore.setWords(W0);});

  // çıkış: sonraki kullanıcı temiz ekranla başlar
  await nav('kelimeler'); await p.fill('#filter-words-input','aban'); await bekle(350); await nav('ben'); await p.click('#app-logout-btn'); await p.waitForFunction(()=>!AuthStore.user); await bekle(300);
  await login('zeki'); v=await gor(); ok(yer(v,'bugun')&&await t('hs-title')==='Gökyüzün seni bekliyor'&&await t('hs-avatar')==='Z'&&await G(()=>HomeScreen.query===''&&document.getElementById('filter-words-input').value===''&&!/ayse/.test(document.getElementById('dashboard-view').textContent)),'başka kullanıcı: Bugün, boş gökyüzü, önceki kullanıcıdan iz yok',v);
  ok(!errs.length,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
