// Ana ekran: dört bölüm, ana menü, Bugün'ün sıradaki işi, "Hangi kelimelerle?" paneli, kelime listesi, sıralama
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
  const sonraki=()=>G(()=>[...document.querySelectorAll('#hs-next .hs-item')].filter(x=>x.getClientRects().length).map(x=>x.id).join());

  // yeni kullanıcı
  let v=await gor(); ok(yer(v,'bugun')&&v.nav,'Bugün ile açılır, menü görünür',v);
  ok(await t('hs-title')==='İlk 10 kelimenizi öğrenelim'&&await t('hs-start')==='İlk dersi başlat'&&await sonraki()==='hs-find-level'&&await t('hs-pool-note')===null,'yeni kullanıcı: ilk ders + Seviyemi bul, havuz düğmesi yok',[await t('hs-title'),await sonraki()]);
  ok(await t('hs-hello')==='Merhaba ayse','selamlama'); await p.screenshot({path:OUT+'ana-yeni.png'});
  await p.click('#hs-start'); await p.waitForFunction(()=>currentGameInstance.phase==='cards'); ok(await oyun()==='StepByStepLessonsGame'&&await G(()=>currentGameInstance.deck.length===10),'ana düğme haritaya uğramadan ilk dersi açar'); const W10=await G(()=>currentGameInstance.lessonWords.map(w=>w.en)); await G(()=>{currentGameInstance.cardIndex=3;currentGameInstance._renderCard();}); await kapat();
  // yarım kalan ders
  ok(await t('hs-title')==='Dersiniz yarım kaldı'&&await t('hs-start')==='Kaldığım yerden devam et'&&/kartlarında/.test(await t('hs-sub'))&&await sonraki()==='hs-find-level','yarım ders önerilir',[await t('hs-title'),await sonraki()]); await p.screenshot({path:OUT+'ana-yarim.png'});
  await p.click('#hs-start'); await p.waitForFunction(()=>currentGameInstance.phase==='cards'); ok(await G(W=>currentGameInstance.cardIndex===3&&currentGameInstance.lessonWords.map(w=>w.en).join()===W.join(),W10),'kaldığı karttan, aynı kelimelerle sürer');
  await G(()=>{window.LOG=[];for(const k of ['recordMistake','recordSuccess']){const f=WordStore[k].bind(WordStore);WordStore[k]=(...a)=>{LOG.push([k,a[0],a[2]]);return f(...a);};} const g=currentGameInstance; g.startQuiz(); window.ilk=g.q.word.id; g.answer(g.q.options.findIndex(o=>!o.ok)); g.next(); window.iki=g.q.word.id; g.answer(g.q.options.findIndex(o=>o.ok));}); await kapat();
  ok(/sorularda/.test(await t('hs-sub')),'testte kalınca yazı değişir',await t('hs-sub')); await p.reload(); await css(); await hazir(); ok(await t('hs-title')==='Dersiniz yarım kaldı','sayfa yenilense de durur');
  await p.click('#hs-start'); await p.waitForFunction(()=>currentGameInstance.phase==='quiz'); v=await G(()=>{const g=currentGameInstance,L=[];for(const k of ['recordMistake','recordSuccess'])WordStore[k]=(...a)=>{L.push([k,a[2]])};const once=[...g.asked];for(let i=0;i<10;i++){const w=g.q.word,eski=once.includes(WordProgress.key(w));L.length=0;g.answer(g.q.options.findIndex(o=>o.ok));if(L.length!==1||(L[0][1]==='practice')!==eski)return [i,L,eski];g.waiting=true;g.next();}return [once.length,g.missed.size,'tamam'];});
  ok(v[2]==='tamam'&&v[0]===2&&v[1]===1,'testte cevaplananlar ikinci kez kaydedilmez',v); await p.waitForFunction(()=>currentGameInstance.phase==='result'); await kapat(); ok(await G(()=>StepByStepLessonsGame.openLesson()===null)&&await t('hs-title')!=='Dersiniz yarım kaldı','ders bitince kayıt silinir',await t('hs-title'));
  await p.reload(); await css(); await hazir(); await G(async()=>{await WordProgress.flush();WordProgress.flush=async()=>{};for(const w of WordStore.getDifficultWords())WordStore.learnHardWord(w);await ListSync.flush();WordProgress.map.clear();localStorage.removeItem('daily_new_v1_'+AuthStore.user.id);localStorage.removeItem('study_days_v1_'+AuthStore.user.id);localStorage.removeItem('lesson_done_v1_'+AuthStore.user.id);HomeScreen.render();});
  v=await G(()=>{const u=AuthStore.user.id,k='lesson_open_v1_'+u,w=WordStore.words.slice(0,10).map(x=>x.id),o={at:Date.now(),level:1,filters:'00',phase:'cards',words:w,deck:w.map(i=>[i,0]),card:0,asked:[],missed:[],before:[]},d=(x)=>{localStorage.setItem(k,JSON.stringify({...o,...x}));return !!StepByStepLessonsGame.openLesson();};const s=[d({}),d({at:Date.now()-25*36e5}),d({filters:'10'}),d({words:[...w,'yok']})];localStorage.setItem(k,'{bozuk');s.push(!!StepByStepLessonsGame.openLesson());localStorage.removeItem(k);return s.join();});
  ok(v==='true,false,false,false,false','bir günden eski, başka seçimle, kelimesi silinmiş ya da bozuk ders önerilmez',v);
  await p.click('#hs-find-level'); ok(await oyun()==='LevelTestGame','Seviyemi bul satırı testi açar'); await kapat(); await G(()=>localStorage.setItem('lesson_done_v1_'+AuthStore.user.id,'1'));
  await nav('istatistik'); ok(await G(()=>document.getElementById('hs-progress').hidden&&document.getElementById('hs-past').hidden&&/Hoş geldiniz/.test(document.getElementById('hs-week-text').textContent)),'yeni kullanıcı: İstatistik\'te sayı yerine açıklama'); await nav('bugun');

  const yarimSil=()=>G(()=>{localStorage.removeItem('lesson_open_v1_'+AuthStore.user.id);HomeScreen.render();});

  // örnek ilerleme: 60 kelime, 18'inin zamanı gelmiş (sayfa yenilenince yeniden kurulur)
  const kur=()=>G(()=>{WordProgress.flush=async()=>{}; const u=uniqueWords(WordStore.words).slice(0,60), now=Date.now(); u.forEach((w,i)=>{const s=i<30?1:i<48?2:i<56?3:4; WordProgress.map.set(WordProgress.key(w),{stage:s,interval:3,due:i<18?now-1e6:now+(1+i%6)*864e5,seen:now-9e7,right:2,wrong:0,streak:1,lapses:0,correct:2,advDay:'2026-01-01'});}); updateHeaderBadges();});
  await kur();
  ok(await t('hs-title')==='18 kelime tekrar bekliyor'&&await t('hs-start')==='Tekrara başla'&&await sonraki()==='hs-lesson,hs-cards','tekrar var: sayı, düğme ve sonraki iki iş',[await t('hs-title'),await sonraki()]);
  ok(await G(()=>document.querySelector('#hs-title .hs-num').textContent==='18 kelime')&&/sıradaki 10 kelime/.test(await t('hs-lesson'))&&/Bugünkü hedef 30 yeni kelime/.test(await t('hs-cards')),'ders ve kart satırlarının yazısı',[await t('hs-lesson'),await t('hs-cards')]);
  await p.screenshot({path:OUT+'ana-bugun.png'});
  await p.click('#hs-start'); v=await G(()=>[currentGameInstance instanceof ReviewCenterGame,document.getElementById('app-nav').getClientRects().length]); ok(v[0]&&!v[1],'1 dokunuş: düğme Günlük Tekrar açar, oyunda menü gizli',v); await geri();
  ok(yer(await gor(),'bugun'),'geri tuşu Bugün\'e döner');
  await p.click('#hs-lesson'); ok(await oyun()==='StepByStepLessonsGame','1 dokunuş: sıradaki ders'); await kapat(); await yarimSil();
  await p.click('#hs-cards'); ok(await oyun()==='FlashcardsGame','1 dokunuş: Kelime Kartları'); await kapat();
  await nav('oyunlar'); await p.click('[data-game="time-attack"] .hs-tile'); ok(await oyun()==='TimeAttackGame','2 dokunuş: bir oyun'); await kapat(); await nav('bugun');

  const gunluk0=n=>G(n=>{const k='daily_new_v1_'+AuthStore.user.id; localStorage.setItem('daily_goal_v1_'+AuthStore.user.id,n?'0':'30'); if(n)localStorage.setItem(k,JSON.stringify({day:WordProgress.today(),count:n}));else{localStorage.removeItem(k);localStorage.removeItem('daily_goal_v1_'+AuthStore.user.id);} HomeScreen.render();},n);
  // tekrar bitti
  await G(()=>{window.kayit=[...WordProgress.map]; WordProgress.map.forEach(x=>x.due=Date.now()+9e8); HomeScreen.render();});
  ok(await t('hs-title')==='Bekleyen tekrarınız yok'&&await t('hs-start')==='Sıradaki derse başla'&&await sonraki()==='hs-cards,hs-quick','tekrar bitti: sıradaki ders',[await t('hs-start'),await sonraki()]);
  await p.click('#hs-start'); ok(await oyun()==='StepByStepLessonsGame','düğme dersi açar'); await kapat(); await yarimSil();
  await gunluk0(60); ok(await t('hs-title')==='İlk 60 kelimeniz tamam','bugün başlayana "tekrar bitti" denmez',await t('hs-title')); await gunluk0(0);
  await p.click('#hs-quick'); ok(await oyun()==='TimeAttackGame','Zamana Karşı satırı'); await kapat();
  const gunluk=n=>G(n=>{const k='daily_new_v1_'+AuthStore.user.id; if(n)localStorage.setItem(k,JSON.stringify({day:WordProgress.today(),count:n}));else localStorage.removeItem(k); HomeScreen.render();},n);
  await gunluk(30); ok(await t('hs-start')==='Yine de çalış'&&/hedefiniz de tamam/.test(await t('hs-sub'))&&await sonraki()==='hs-lesson,hs-quick','yeni kelime hedefi dolu',[await t('hs-start'),await t('hs-sub'),await sonraki()]);
  await p.click('#hs-start'); ok(await oyun()==='ReviewCenterGame','"Yine de çalış" tekrar ekranını açar'); await kapat(); await gunluk(0);
  // sunucu yokken ders önerilmez
  await G(()=>{AuthStore.degraded='ag';AuthStore.renderWordState();}); ok(await t('hs-start')==='Yeni kelime öğren'&&!(await sonraki()).includes('hs-lesson'),'internet yokken Bugün ders önermez',[await t('hs-start'),await sonraki()]);
  await p.click('#hs-start'); ok(await oyun()==='FlashcardsGame','düğme kartları açar'); await kapat(); await G(()=>{AuthStore.degraded=null;AuthStore.renderWordState();WordProgress.map=new Map(kayit);HomeScreen.render();});

  // bölümler ve geri tuşu
  const n0=await G(()=>history.length);
  for(const s of ['oyunlar','kelimeler','istatistik','ben']){await nav(s); v=await gor(); ok(yer(v,s),s+' açılır',v);}
  ok(await G(()=>history.length)<=n0+1,'bölümler geçmişi şişirmez'); await geri(); ok(yer(await gor(),'bugun'),'bölümden geri tuşu Bugün\'e döner');
  await nav('oyunlar'); await p.click('[data-game="flashcards"] .hs-tile'); await geri(); v=await gor(); ok(yer(v,'oyunlar')&&!v.oyun,'Oyunlar\'dan açılan oyun Oyunlar\'a döner',v);
  await p.click('[data-game="multiple-choice"] .hs-tile'); await G(()=>closeGame()); await bekle(250); v=await gor(); ok(yer(v,'oyunlar'),'düğmeyle kapatınca da',v);
  await nav('bugun'); await nav('ben'); await bekle(300); v=await gor(); ok(yer(v,'ben'),'hızlı geçişte son basılan kalır',v); await geri(); ok(yer(await gor(),'bugun'),'geri yine Bugün');
  await nav('oyunlar'); await p.reload(); await css(); await hazir(); ok(yer(await gor(),'oyunlar'),'sayfa yenilenince aynı bölüm'); await geri(); ok(yer(await gor(),'bugun'),'sonra geri tuşu');
  await kur();

  // oyun ekranı
  await nav('oyunlar'); v=await G(()=>[...document.querySelectorAll('.game-card')].map(c=>[c.dataset.game,!!c.querySelector('.hs-tile > svg')&&c.querySelector('small').textContent.length>8,!!GAMES[c.dataset.game]])); ok(v.length===7&&v.every(x=>x[1]&&x[2]),'7 oyunun hepsinde simge ve açıklama var, açılabiliyor',v);
  ok(await t('review-due-count')==='18 tekrar','Günlük Tekrar satırında bekleyen sayısı',await t('review-due-count'));
  ok(await G(()=>DEFAULT_CARD_ORDER.join()===[...document.querySelectorAll('.game-card')].map(c=>c.dataset.game).join()),'varsayılan sıra ekrandakiyle aynı');
  await p.screenshot({path:OUT+'ana-oyunlar.png',fullPage:true});
  // sıralama: bölüm içinde taşınır, bölümler arası taşınmaz, kalıcıdır
  const sira=()=>G(()=>[...document.querySelectorAll('.game-card')].map(c=>c.dataset.game));
  await p.click('#dashboard-edit-toggle'); await p.dragAndDrop('[data-game="time-attack"]','[data-game="matching"]'); v=await sira(); ok(v[5]==='time-attack','oyun kendi bölümünde sürüklenir',v);
  await p.dragAndDrop('[data-game="flashcards"]','[data-game="fill-blanks"]'); v=await sira(); ok(v.indexOf('flashcards')===1,'başka bölüme taşınmaz',v);
  await p.click('[data-game="matching"] .card-lock-btn'); ok(await G(()=>DashboardLayout.isLocked('matching')),'kilitlenir'); await p.dragAndDrop('[data-game="time-attack"]','[data-game="matching"]'); ok((await sira()).join()===v.join(),'kilitli oyunun yeri değişmez');
  ok(await G(()=>!currentGameInstance),'sıralarken oyun açılmaz'); await nav('bugun'); ok(await G(()=>!DashboardLayoutUI.editing),'bölümden çıkınca sıralama biter');
  await p.reload(); await css(); await hazir(); ok((await sira())[5]==='time-attack','sıra hatırlanır'); await G(()=>{WordProgress.flush=async()=>{};DashboardLayoutUI.resetLayout();}); ok((await sira())[5]==='matching','ilk sıraya döner');
  // kaldırılan oyun eski kayıtlı düzende kalmış olabilir: yok sayılır, kullanıcının sırası korunur
  await G(()=>{localStorage.setItem('dashboard_card_order',JSON.stringify(['word-wheel','flashcards','step-by-step-lessons','time-attack','word-wheel','matching']));localStorage.setItem('dashboard_locked_cards','["word-wheel"]');}); await p.reload(); await css(); await hazir(); v=await sira();
  ok(v.length===7&&v[0]==='flashcards'&&v[5]==='time-attack'&&!v.includes('word-wheel')&&!errs.length&&/word-wheel/.test(await G(()=>localStorage.getItem('dashboard_card_order'))),'eski düzendeki Kelime Çarkı hatasız yok sayılır, kayıt silinmez',[v,errs]);
  await G(()=>launchGame('word-wheel')); ok(await G(()=>!currentGameInstance&&!document.getElementById('dashboard-view').classList.contains('hidden')),'kaldırılan oyun açılmaz, ana ekran kalır'); await G(()=>{WordProgress.flush=async()=>{};DashboardLayoutUI.resetLayout();});

  await kur();   // sayfa yenilendiği için bellekteki örnek ilerleme gitti

  // "Hangi kelimelerle?"
  await nav('oyunlar'); await p.click('#hs-pool'); ok(await G(()=>document.getElementById('pool-sheet').open),'panel açılır'); await bekle(300); await p.screenshot({path:OUT+'ana-panel.png'});
  await p.click('label[for="custom-study-filter-toggle"]'); ok(/hiç kelime yok/.test(await t('pool-now')),'seçilmiş kelime yoksa söyler',await t('pool-now')); await p.keyboard.press('Escape');
  ok(await G(()=>!document.getElementById('pool-sheet').open)&&await t('hs-pool-text')==='Favorilerim','Esc kapatır, seçim düğmede yazar');
  await p.click('[data-game="flashcards"] .hs-tile'); v=await gor(); ok(yer(v,'kelimeler')&&!v.oyun,'seçili kelime yokken oyun yerine kelime listesi açılır',v);

  // kelimelerim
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
  await bekle(420); await p.click('#nav-difficult-btn'); ok(await G(()=>currentGameInstance instanceof DifficultWordsGame),'zorlu kelimeler açılır'); await geri();
  await p.click('[data-list="zorlu"]'); await p.screenshot({path:OUT+'ana-kelimeler.png'}); await nav('bugun'); ok(/Favorilerim/.test(await t('hs-pool-note')),'Bugün açık olan seçimi gösterir',await t('hs-pool-note'));
  await p.click('#hs-pool-note'); await p.click('#custom-study-filter-toggle'); await p.click('#pool-sheet-close'); ok(/Bütün kelimelerim/.test(await t('hs-pool-note')),'kapatınca "Bütün kelimelerim"');
  // seçimde hiç kelime yok: ana düğme paneli açar
  await G(()=>{window.S0=new Set(WordStore.studyList); WordStore.studyList.clear(); WordStore.useOnlyStudyList=true; document.getElementById('custom-study-filter-toggle').checked=true; HomeScreen.render();});
  ok(await t('hs-title')==='Bu seçimde kelime yok'&&await t('hs-start')==='Seçimi değiştir'&&await sonraki()==='','boş seçim',[await t('hs-title'),await sonraki()]);
  await p.click('#hs-start'); ok(await G(()=>document.getElementById('pool-sheet').open&&!currentGameInstance),'düğme paneli açar'); await p.click('#custom-study-filter-toggle'); await p.click('#pool-sheet-close'); await G(()=>{S0.forEach(x=>WordStore.studyList.add(x));HomeScreen.render();});
  // eş anlamlı modu Bugün'de
  await G(()=>{const e=document.getElementById('synonym-mode-toggle');e.checked=true;e.dispatchEvent(new Event('change'));}); ok(!(await sonraki()).includes('hs-lesson')&&/eş anlamlısıyla/.test(await t('hs-pool-note')),'eş anlamlı modunda ders önerilmez, düğme modu gösterir',await sonraki()); await nav('oyunlar'); await p.click('#synonym-mode-off'); ok(await G(()=>!SynonymMode.on&&document.querySelectorAll('.game-card:not(.syn-hidden)').length===7),'şeritten kapanır'); await nav('bugun'); ok((await sonraki()).includes('hs-lesson'),'ders geri gelir');

  // ben
  await nav('ben'); ok(await t('header-username-display')==='ayse'&&await t('hs-level')==='Seviyem: henüz ölçülmedi'&&await t('hs-level-sub')==='Seviyemi bul','ad ve seviye');
  await nav('istatistik'); const beklenen=await G(()=>WordProgress.week(uniqueWords(WordStore.getWords())));
  ok(await G(b=>[...document.querySelectorAll('#hs-week .hs-week>div span')].map(x=>+x.textContent).join()===b.join()&&b[0]>=18,beklenen),'7 gün çubukları İstatistik\'te',beklenen);
  ok(await G(()=>{const s=WordProgress.summary(WordStore.getAllWords()).stages; return [...document.querySelectorAll('#hs-stages strong')].map(x=>+x.textContent.replace(/\./g,'')).join()===s.join();}),'aşama sayıları'); await nav('ben');
  await p.selectOption('#hs-goal','50'); ok(await G(()=>DailyGoal.goal===50)&&/\/50 yeni/.test(await t('review-daily-line')),'günlük hedef değişir');
  ok(await G(()=>!document.querySelector('.admin-panel-btn').getClientRects().length),'yönetim düğmesi normal kullanıcıda yok'); await G(()=>LevelFocus.update(2,true)); await G(()=>HomeScreen.render()); ok(await t('hs-level')==='Seviyem: 2'&&await t('hs-level-sub')==='Seviyemi yeniden ölç','seviye bilinince'); await p.screenshot({path:OUT+'ana-ben.png'});
  await p.click('#level-test-btn'); ok(await oyun()==='LevelTestGame','Ben\'deki satır seviye testini açar'); await kapat();

  // yerleşim: taşma yok, dokunma alanları yeterli, son satır menünün altında kalmaz; son tur %200 yazı
  const olc=()=>G(()=>{const n=document.getElementById('app-nav').getBoundingClientRect(), dar=n.width>300, sayfa=document.querySelector('.hs-page:not([hidden])'), son=[...sayfa.querySelectorAll('button, select, input, li, .hs-row')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    return {tasma:document.documentElement.scrollWidth-innerWidth, alt:dar?Math.max(...son.map(e=>e.getBoundingClientRect().bottom))-n.top:0, kucuk:[...son.filter(e=>e.tagName!=='LI'),...document.querySelectorAll('#app-nav button')].filter(e=>e.tagName!=='DIV'&&(e.offsetWidth<43.5||e.offsetHeight<43.5)).map(e=>e.id||e.textContent.trim()), tasan:[...sayfa.querySelectorAll('*'),...document.querySelectorAll('#app-nav *')].filter(e=>e.getClientRects().length&&!e.closest('svg')&&!e.matches('input, .mn-x')&&getComputedStyle(e).visibility!=='hidden'&&!/auto|scroll/.test(getComputedStyle(e).overflowX)&&e.clientWidth&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.className||e.tagName)};});
  for(const [w,h,font] of [[320,568],[390,800],[1280,800],[390,800,'200%']]){ await p.setViewportSize({width:w,height:h}); await G(f=>document.documentElement.style.fontSize=f||'',font);
    for(const s of ['bugun','oyunlar','kelimeler','istatistik','ben']){ await nav(s); await G(()=>window.scrollTo(0,1e6)); await bekle(60); if(s==='kelimeler'){await bekle(240); await G(()=>window.scrollTo(0,1e6)); await bekle(60);} /* arama düğmesi 0,16 sn'de açılır, son parça o an çizilir */
      v=await olc(); ok(v.tasma<=0&&v.alt<=0&&!v.kucuk.length&&!v.tasan.length,`${w}x${h}${font?' yazı '+font:''} ${s}: yerleşim`,v); await G(()=>window.scrollTo(0,0)); await p.screenshot({path:OUT+`ana-${w}${font?'-buyuk':''}-${s}.png`}); } }
  await G(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:800});

  // kelime durumları
  await nav('bugun'); await G(()=>{window.W0=WordStore.words;WordStore.setWords([]);}); ok(await G(()=>document.getElementById('empty-library-banner').getClientRects().length>0&&!document.getElementById('hs-today').getClientRects().length),'kelime yoksa yalnızca "Tekrar dene"'); await p.screenshot({path:OUT+'ana-bos.png'});
  ok(await G(()=>!/Kelime ekle|listeni ekle/i.test(document.body.textContent)&&!document.getElementById('word-db-modal')),'kullanıcıda "Kelime ekle" yok'); await p.click('#empty-retry-btn'); await p.waitForFunction(()=>WordStore.words.length===W0.length&&!AuthStore.degraded); ok(true,'"Tekrar dene" kelimeleri getirir'); await G(()=>WordStore.setWords([]));
  await G(()=>{AuthStore.wordState='yukleniyor';AuthStore.renderWordState();}); ok(await t('words-state-text')==='Kelimeler yükleniyor…'&&await t('hs-title')===null,'yüklenirken sayı uydurulmaz'); await G(()=>{AuthStore.wordState='hazir';WordStore.setWords(W0);});

  // seviyesi ölçülmemiş, 100'den çok kelime görmüş kullanıcı: seviye kelime başına yeniden hesaplanmaz (11 bin kelimede ekran 25 sn donuyordu)
  v=await G(()=>{const m=WordProgress.map,L=LevelFocus.level,c=DailyGoal.left,r=LevelFocus.reached; let n=0; WordProgress.map=new Map(uniqueWords(WordStore.getAllWords()).slice(0,120).map(w=>[WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,interval:3,seen:Date.now()-864e5,due:Date.now()+5*864e5})]));
    LevelFocus.level=0; DailyGoal.left=()=>5; LevelFocus.reached=function(){n++; return r.call(this);}; try{ HomeScreen.go('bugun'); n=0; HomeScreen.render(); return [HomeScreen.startGame,n]; } finally{ WordProgress.map=m; LevelFocus.level=L; DailyGoal.left=c; LevelFocus.reached=r; HomeScreen.render(); }});
  ok(v[0]==='step-by-step-lessons'&&v[1]<5,'Bugün: seviye ekran başına bir kez hesaplanır',v);

  // çıkış: sonraki kullanıcı temiz ekranla başlar
  await nav('kelimeler'); await p.fill('#filter-words-input','aban'); await bekle(650); await nav('ben'); await p.click('#app-logout-btn'); await p.waitForFunction(()=>!AuthStore.user); await bekle(300);
  await login('zeki'); v=await gor(); ok(yer(v,'bugun')&&await t('hs-title')==='İlk 10 kelimenizi öğrenelim'&&await t('hs-hello')==='Merhaba zeki'&&await G(()=>HomeScreen.query===''&&document.getElementById('filter-words-input').value===''&&!/ayse/.test(document.getElementById('dashboard-view').textContent)),'başka kullanıcı: Bugün, ilk ders, önceki kullanıcıdan iz yok',v);
  ok(!errs.length,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
