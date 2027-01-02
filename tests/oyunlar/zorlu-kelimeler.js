// Zorlu Kelimeler: Sözlük'teki düğme beş oyunun penceresini açar; art arda iki doğru ya da kelime sayfasındaki bağlantı listeden çıkarır.
const {chromium,devices}=require('playwright'); const fs=require('fs');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), MAILS=OUT+'posta-'+process.env.PORT+'.jsonl';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const mails=()=>fs.existsSync(MAILS)?fs.readFileSync(MAILS,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const B='http://localhost:'+process.env.PORT+'/api/auth/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
async function page(b,opts){const ctx=await b.newContext(opts||{viewport:{width:1000,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); p.errs=errs; return p;}
const css=async p=>{await p.waitForTimeout(600); await p.addStyleTag({content:'.hidden{display:none !important}'});};
const login=async(p,u,pw)=>{await p.goto('http://localhost:'+process.env.PORT+'/'); await css(p); await p.fill('#gate-username',u); await p.fill('#gate-password',pw); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500); const m=await p.$('#email-prompt-modal'); if(m) await p.click('#ep-later').catch(()=>{});};
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
(async()=>{
  const b=await chromium.launch();
  await post('register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const [,L]=await post('login',{username:'yonetici',password:'Yonetim2026'});
  await fetch('http://localhost:'+process.env.PORT+'/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict.slice(0,400)})});
  await post('register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  const p=await page(b,Object.assign({},devices['iPhone 13'],{serviceWorkers:'block'})); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>=300); p.setDefaultTimeout(9000);
  const G=(f,a)=>p.evaluate(f,a), tik=async s=>{await p.waitForTimeout(450); await p.click(s);};
  const bekle=ms=>p.waitForTimeout(ms);
  await p.waitForFunction(()=>YdsTab.ready); await G(()=>{closeGame(); YdsTab.build(); window.hard=(n)=>{WordStore.getDistractorPool().forEach(w=>{w.wrongCount=0;}); window.H=YdsTab.all.filter(w=>/^[a-z]+$/.test(w.en)).slice(0,n); H.forEach(w=>{w.wrongCount=2; const k=WordProgress.key(w); WordProgress.map.set(k,{...WordProgress._blank(),stage:1,interval:1,due:Date.now()-1000,seen:Date.now()-864e5,wrong:2,lapses:1,advDay:'2026-01-01'});}); WordStore.notifyUpdate();}; hard(12); HomeScreen.go('kelimeler');});
  await bekle(400); ok(await p.isHidden('#nav-difficult-btn'),'düğme yalnızca Zorlu açıkken'); await p.tap('[data-list="zorlu"]'); await bekle(450); await p.tap('#nav-difficult-btn'); await bekle(500);
  const pencere=()=>G(()=>{const b=document.querySelector('#yds-sheet [data-pool=zorlu]'); return {acik:document.getElementById('yds-sheet').open,n:b&&b.querySelector('b').textContent,s:b&&b.getAttribute('aria-pressed'),tek:document.querySelectorAll('.yds-pool [aria-pressed=true]').length,not:/Art arda iki kez doğru bildiğiniz kelime bu listeden çıkar\./.test(document.getElementById('yds-sheet').textContent)};});
  let r=await pencere(); ok(r.acik&&r.n==='12'&&r.s==='true'&&r.tek===1&&r.not,'oyun penceresi Zorlu seçili açılır, nasıl çıkacağı yazar',r); await p.screenshot({path:OUT+'zorlu-pencere.png'});
  await G(()=>{YdsTab.pool='bugun';}); ok(await G(()=>!/Art arda iki kez/.test(YdsTab.gamesHtml())),'açıklama yalnızca Zorlu seçiliyken'); await G(()=>{YdsTab.pool='zorlu';});
  // Dört oyun yalnızca zorlu kelimeleri sorar; art arda iki gerçek doğru listeden çıkarır
  for(const g of ['multiple-choice','fill-blanks','time-attack','matching','flashcards']) { await tik(`#yds-sheet [data-yds=play][data-game="${g}"]`); await p.waitForFunction(()=>!!currentGameInstance); ok(await G(()=>{const w=WordStore.getWords(); return w.length===12&&w.every(x=>WordStore.isDifficultWord(x));}),g+': yalnızca zorlu kelimeler sorulur'); await G(()=>closeGame()); await bekle(500); r=await pencere(); ok(r.acik&&r.s==='true',g+': kapanınca aynı pencereye dönülür',r); }
  await tik('#yds-sheet [data-yds=play][data-game="multiple-choice"]'); await p.waitForFunction(()=>!!currentGameInstance);
  r=await G(()=>{const w=H[0],kalan=()=>{const d=YdsTab.dayStats(1);return d.free+d.wait;},once=[YdsTab.cur,kalan()].join(); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); const bir=WordStore.isDifficultWord(w); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); return {bir,iki:WordStore.isDifficultWord(w),plan:once===[YdsTab.cur,kalan()].join()};}); ok(r.bir&&!r.iki&&r.plan,'bir doğru çıkarmaz, art arda ikincisi çıkarır; gün değişmez',r);
  // Sırası gelmemiş günün kelimesi de (favorilerden oynanıp iki kez kaçırılmış) doğru bilinince çıkar
  r=await G(()=>{const w=H[1]; WordProgress.map.set(WordProgress.key(w),{...WordProgress._blank(),seen:Date.now()-864e5,wrong:2}); const yeni=YdsTab.isFree(w); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); return [yeni,WordStore.isDifficultWord(w)];}); ok(r[0]&&!r[1],'sırası gelmemiş günün zorlu kelimesi de çıkabilir',r);
  await G(()=>closeGame()); await bekle(500); r=await pencere(); ok(r.n==='10','çıkan kelimeler sayıdan düşer',r);
  await G(()=>{hard(0); YdsTab.sheet('play');}); r=await G(()=>[!!document.querySelector('#yds-sheet [data-pool=zorlu]'),YdsTab.pool]); ok(!r[0]&&r[1]==='bugun','liste boşalınca seçenek çıkmaz',r); await G(()=>{document.getElementById('yds-sheet').close();}); await bekle(400);
  // Çalışma listesinde olmayan kelime de (kişisel, sonradan eklenen) oyunda ölçülür
  r=await G(()=>{hard(0); const w={id:'kisisel1',en:'zzownword',tr:'kendi kelimem',wrongCount:2,synonyms:[],antonyms:[]}; WordStore.words.push(w); WordStore.notifyUpdate(); const var0=!YdsTab.byKey.has('zzownword')&&YdsTab.playWords('zorlu').includes(w); YdsTab.playOwn?YdsTab.playOwn('flashcards','zorlu'):YdsTab.open('flashcards',YdsTab.playWords('zorlu')); WordStore.recordMistake(w.id,'multiple-choice','recognition'); const yanlis=WordProgress.get(w).wrong; WordStore.recordSuccess(w.id,'multiple-choice','recognition'); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); closeGame(); const z=[var0,yanlis,w.wrongCount]; WordStore.words.pop(); return z;}); ok(r[0]&&r[1]===1&&r[2]===0,'çalışma listesinde olmayan zorlu kelimenin cevabı da yazılır ve listeden çıkar',r);
  // Elle çıkarma kelime sayfasında
  await G(()=>{hard(3);}); await bekle(300); await G(()=>{scrollTo(0,0);if(HomeScreen.list!=='zorlu')HomeScreen.showList('zorlu');}); await bekle(300); await p.screenshot({path:OUT+'zorlu-liste.png'}); await p.tap('#words-list li .sz-word'); await bekle(600);
  const sayfa=()=>G(()=>{const b=document.querySelector('#word-hard button'),q=b&&b.getBoundingClientRect(),h=document.getElementById('word-report').getBoundingClientRect(); return {en:document.getElementById('word-sheet-en').textContent,var:!!b&&b.style.display!=='none',boy:q&&q.height,ayri:q&&h.top>=q.bottom-1,n:WordStore.getDifficultWords().length,sonraki:document.querySelector('#word-next b').textContent};});
  r=await sayfa(); const ilk=r; ok(r.var&&r.boy>=43.5&&r.ayri&&r.n===3,'kelime sayfasında "Zorlu listesinden çıkar", "Hata bildir" ile karışmaz',r); await p.tap('#word-hard button'); await bekle(400);
  r=await G(()=>{const t=document.querySelector('.toast'),q=t&&t.getBoundingClientRect(); return {n:WordStore.getDifficultWords().length,t:t&&t.textContent,ust:q&&q.top,sol:q&&q.left,sag:q&&innerWidth-q.right};}); ok(r.n===2&&/Kelime zorlu listenizden çıkarıldı\./.test(r.t)&&!r.t.includes(ilk.en)&&r.ust>=0&&r.ust<80&&r.sol>=0&&r.sag>=0,'listeden çıkar, bildirim üstte ve kelimeyi yazmaz',r); await p.screenshot({path:OUT+'zorlu-sayfa.png'});
  await p.tap('.toast button'); await bekle(200); r=await sayfa(); ok(r.n===3&&r.var,'"Geri al" listeye döndürür',r);
  await tik('#word-hard button'); await bekle(300); await p.tap('#word-next'); await bekle(450); r=await sayfa(); ok(r.en===ilk.sonraki&&r.var&&r.n===2,'çıkardıktan sonra "sonraki" yine Zorlu listesindeki kelimedir',[ilk,r]);
  await G(()=>{const w=WordStore.words.find(x=>!WordStore.isDifficultWord(x)); HomeScreen.openWord(w.en);}); await bekle(300); ok(await G(()=>!document.getElementById('word-hard').offsetHeight),'zorlu olmayan kelimede bağlantı yok'); await G(()=>document.getElementById('word-sheet').close()); await bekle(400);
  await G(()=>{const w=H[2],d=document.createElement('div'); w.wrongCount=2; d.innerHTML=hardWordLearnButtonHtml(w); document.body.append(d); window.B=d.querySelector('button'); B.click(); window.N1=[WordStore.isDifficultWord(w),B.style.display]; document.querySelector('.toast button').click(); window.N2=[WordStore.isDifficultWord(w),B.style.display]; d.remove();});
  r=await G(()=>[N1,N2]); ok(!r[0][0]&&r[0][1]==='none'&&r[1][0]&&r[1][1]==='','oyundaki düğme de geri alınır',r);
  // Küçük telefonlar ve büyük yazı
  for(const [w,h] of [[320,568],[360,640],[390,780]]) for(const root of [0,21]) {
    await p.setViewportSize({width:w,height:h}); await G(root=>{document.documentElement.style.fontSize=root?root+'px':''; hard(12); WordStore.words.slice(0,9).forEach(x=>WordStore.studyList.add(x.en.toLowerCase())); YdsTab.pool='zorlu'; YdsTab.sheet('play');},root); await bekle(350);
    r=await G(()=>{const d=document.getElementById('yds-sheet'),out=[]; if(d.scrollWidth>d.clientWidth+1)out.push('yatay taşma'); d.querySelectorAll('button').forEach(b=>{const q=b.getBoundingClientRect(); if(q.width<43.5||q.height<43.5)out.push('küçük '+b.textContent); if(q.left<-1||q.right>innerWidth+1)out.push('dışarıda '+b.textContent); if(b.scrollWidth>b.clientWidth+1&&!/öğrendiklerim/.test(b.textContent))out.push('kesik '+b.textContent);}); d.scrollTop=9999; if(document.getElementById('yds-sheet-close').getBoundingClientRect().bottom>innerHeight+1)out.push('Tamam görünmez'); return out;});
    ok(!r.length,`${w}x${h}${root?' 21px yazı':''}: pencere sığar`,r); await G(()=>document.getElementById('yds-sheet').close()); await bekle(250);
  }
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?fails+' HATA':'TAMAM'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
