const {chromium,devices}=require('playwright'); const fs=require('fs');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), MAILS=OUT+'posta-'+process.env.PORT+'.jsonl';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const mails=()=>fs.existsSync(MAILS)?fs.readFileSync(MAILS,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const B='http://localhost:'+process.env.PORT+'/api/auth/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
async function page(b,opts){const ctx=await b.newContext(opts||{viewport:{width:1000,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await p.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); p.errs=errs; return p;}
const css=async p=>{await p.waitForTimeout(600); await p.addStyleTag({content:'.hidden{display:none !important}'});};
const login=async(p,u,pw)=>{await p.goto('http://localhost:'+process.env.PORT+'/'); await css(p); await p.fill('#gate-username',u); await p.fill('#gate-password',pw); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500); const m=await p.$('#email-prompt-modal'); if(m) await p.click('#ep-later').catch(()=>{});};
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
(async()=>{
  const b=await chromium.launch();
  await post('register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const [,L]=await post('login',{username:'yonetici',password:'Yonetim2026'});
  for(let i=0;i<dict.length;i+=400) await fetch('http://localhost:'+process.env.PORT+'/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict.slice(i,i+400)})});
  await post('register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForTimeout(1500);
  p.setDefaultTimeout(6000); const G=f=>p.evaluate(f);



  // Kayıtları izle
  const spy=(x=p)=>x.evaluate(()=>{window.LOG=[]; if(!window._sp){window._sp=1; const m=WordStore.recordMistake.bind(WordStore),k=WordStore.recordSuccess.bind(WordStore); WordStore.recordMistake=(...a)=>{LOG.push(['bad',a[0],a[2]||'']);return m(...a)}; WordStore.recordSuccess=(...a)=>{LOG.push(['ok',a[0],a[2]||'']);return k(...a)}; const r=AuthStore.recordStatToBackend.bind(AuthStore); AuthStore.recordStatToBackend=(...a)=>{LOG.push(['stat',a[0],a[1],a[2].length]);return r(...a)};
    window.pairs=()=>{const g=currentGameInstance,o=[];g.board.en.forEach((x,i)=>{if(x&&!x.gone){const j=g.board.tr.indexOf(x);o.push([i,j]);}});return o;}; window.tap=(s,i)=>document.querySelector(`.mt3d-slot[data-side="${s}"][data-i="${i}"] .match-card`).click(); }});
  const start=async(d,x=p)=>{await x.evaluate(()=>{closeGame();launchGame('matching');}); await x.click(`.matching-diff-btn[data-diff="${d}"]`); await x.waitForTimeout(100);};
  await spy(); await G(()=>launchGame('matching')); await p.waitForTimeout(500); await p.screenshot({path:OUT+'mt_sel.png'});
  await p.click('.matching-diff-btn[data-diff="medium"]'); await p.waitForFunction(()=>currentGameInstance.scene3d,null,{timeout:9000}).catch(()=>{}); ok(await G(()=>!!currentGameInstance.scene3d),'3D kule açıldı'); await p.waitForTimeout(700); await p.screenshot({path:OUT+'mt_start.png'});
  // 1 aynı sütun
  await G(()=>{const q=pairs(); tap('en',q[0][0]); tap('en',q[1][0]);}); ok(await G(()=>LOG.length===0&&currentGameInstance.selected.i===pairs()[1][0]&&currentGameInstance.moves===0&&document.querySelectorAll('.match-card.selected').length===1),'aynı sütunda ikinci kart: yalnızca seçim değişir, yanlış yazılmaz',await G(()=>LOG));
  await G(()=>tap('en',pairs()[1][0])); ok(await G(()=>!currentGameInstance.selected),'aynı karta tekrar basınca seçim kalkar');
  // 2 yanlış
  await G(()=>{const q=pairs(); window.A=currentGameInstance.board.en[q[0][0]]; window.Bp=currentGameInstance.board.tr[q[1][1]]; tap('en',q[0][0]); tap('tr',q[1][1]);});
  await p.waitForSelector('#mt-explain:not(.hidden)'); await p.waitForTimeout(250); await p.screenshot({path:OUT+'mt_wrong.png'});
  ok(await G(()=>JSON.stringify(LOG.filter(x=>x[0]==='bad'))===JSON.stringify([['bad',A.word.id,'']])),'yanlışta yalnızca sorulan kelime 1 kez yazılır',await G(()=>LOG));
  ok(await G(()=>{const t=document.getElementById('mt-explain').textContent;return t.includes(A.word.tr)&&t.includes(Bp.word.tr)&&t.includes(Bp.word.en);}),'açıklamada iki kelimenin tüm anlamları');
  const m1=await G(()=>currentGameInstance.ms()); await p.waitForTimeout(600); ok(await G(()=>currentGameInstance.ms())===m1&&m1>=3000,'açıklamada süre durur, +3 sn ceza',m1);
  await p.keyboard.press('Enter'); ok(await G(()=>currentGameInstance.phase==='play'&&!document.querySelector('.match-card.wrong')),'Enter ile devam');
  await G(()=>{const g=currentGameInstance; tap('en',g.board.en.indexOf(A)); tap('tr',g.board.tr.indexOf(Bp));}); await p.waitForSelector('#mt-explain:not(.hidden)'); await p.waitForTimeout(500); await p.keyboard.press(' '); await p.waitForFunction(()=>currentGameInstance.phase==='play'); ok(await G(()=>LOG.filter(x=>x[0]==='bad').length===1),'aynı kelime ikinci kez yanlış yazılmaz');
  // 3 doğru: cevabı görülen → practice; hızlı ardışık eşleme
  await G(()=>{const g=currentGameInstance; LOG=[]; tap('en',g.board.en.indexOf(A)); tap('tr',g.board.tr.indexOf(A));}); ok(await G(()=>LOG[0][2]==='practice'),'cevabı görülen kelime practice',await G(()=>LOG));
  await G(()=>{const q=pairs(); tap('tr',q[1][1]); tap('en',q[1][0]);}); ok(await G(()=>currentGameInstance.matched===2),'uçuş sürerken ikinci eşleşme yapılabilir, sağdan da başlanır'); await p.waitForTimeout(1500);
  ok(await G(()=>pairs().length===6&&currentGameInstance.queue.length===2&&document.querySelectorAll('.match-card').length===12),'2 eşleşmeden sonra 2 yeni çift geldi',await G(()=>[pairs(),currentGameInstance.queue.length]));
  await p.screenshot({path:OUT+'mt_mid.png'});
  // klavye ile bitir
  for(let i=0;i<8;i++){ const q=(await G(()=>pairs()))[0]; await p.keyboard.press(String(q[0]+1)); await p.keyboard.press('qwerty'[q[1]]); if(i===4){await p.waitForTimeout(900); await p.screenshot({path:OUT+'mt_late.png'});} else await p.waitForTimeout(520); }
  ok(await G(()=>{const o=LOG.filter(x=>x[0]==='ok');return o.length===10&&o[9][2]==='practice'&&o.slice(2,9).filter(x=>x[2]==='').length>=6;}),'klavye ile bitti; son mecburi çift practice',await G(()=>LOG));
  ok(await G(()=>LOG.filter(x=>x[0]==='stat'&&x[1]==='matching').length===1&&LOG.find(x=>x[0]==='stat')[2]>0),'skor sunucuya 1 kez gönderildi',await G(()=>LOG.filter(x=>x[0]==='stat')));
  await p.waitForSelector('#mt-final canvas',{timeout:6000}); await p.waitForTimeout(1500); await p.screenshot({path:OUT+'mt_end.png'});
  const rec=await G(()=>JSON.parse(localStorage.matching_best_times_v1).medium); ok(rec>6000,'rekor cezalı süreyle yazıldı',rec);
  await p.click('#matching-study-btn'); await p.waitForTimeout(500); ok(await G(()=>currentGameInstance instanceof ReviewCenterGame&&!document.querySelector('.mt3d-canvas')),'karıştırdıklarımı çalış → Günlük Tekrar, sahne temizlendi');
  // 4 bitişte çıkış: başka oyunun üstüne yazmasın
  await start('easy'); ok(await G(()=>pairs().length===6),'kolay: 6 çift'); await G(()=>{while(pairs().length){const q=pairs()[0]; tap('en',q[0]); tap('tr',q[1]);}}); await G(()=>{closeGame();launchGame('multiple-choice');}); await p.waitForTimeout(2300); ok(await G(()=>!/Kule tamam|Yeni rekor/.test(document.getElementById('game-stage').textContent)&&currentGameInstance instanceof MultipleChoiceGame),'bitiş ekranı başka oyunun üstüne çıkmaz');
  // 5 açıklama beklerken çıkış / zorluk
  await start('hard'); await G(()=>{const q=pairs(); tap('en',q[0][0]); tap('tr',q[1][1]);}); await p.click('#matching-diff-change-btn'); await p.waitForTimeout(700); ok(await G(()=>currentGameInstance.phase==='select'&&!!document.querySelector('.matching-diff-btn')&&!currentGameInstance.scene3d),'zorluk ekranına dönüş temiz');
  // 6 sekme gizlenince süre durur
  await start('hard'); const h=await p.evaluate(async()=>{const g=currentGameInstance; Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange')); const a=g.ms(); await new Promise(r=>setTimeout(r,400)); const b=g.ms(); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); await new Promise(r=>setTimeout(r,200)); return [a,b,g.ms()];}); ok(h[0]===h[1]&&h[2]>h[1],'sekme gizliyken süre durur',h);
  // 7 yarıda çıkış skoru kaydeder, rekor yazmaz
  await G(()=>{LOG=[]; localStorage.removeItem('matching_best_times_v1'); const q=pairs()[0]; tap('en',q[0]); tap('tr',q[1]); closeGame();}); ok(await G(()=>LOG.some(x=>x[0]==='stat'&&x[1]==='matching'&&x[2]===10)&&!localStorage.matching_best_times_v1),'yarıda çıkış: skor yazılır, rekor yazılmaz',await G(()=>LOG));
  // 8 belirsizlik: 60 tur
  const amb=await G(()=>{let bad=[],short=0; for(let r=0;r<60;r++){const g=new MatchingGame(); const ps=g._pickPairs(14); if(ps.length<14)short++; ps.forEach((a,i)=>ps.slice(0,i).forEach(b=>{if(a.key===b.key||meaningsOverlap(meaningSet(a.word.tr),meaningSet(b.word.tr))||synonymsOf(a.word).map(normEn).includes(b.key)||synonymsOf(b.word).map(normEn).includes(a.key))bad.push(a.key+'/'+b.key);}));} return {bad,short};}); ok(!amb.bad.length&&!amb.short,'60 turda iki doğru cevap doğuran çift yok',amb);
  // 9 eş anlamlı modu
  await G(()=>{closeGame(); SynonymMode.on=true; applySynonymModeToDashboard();}); ok(await G(()=>!document.querySelector('.game-card[data-game="matching"]').classList.contains('syn-hidden')),'eş anlamlı modunda kart görünür'); await start('hard'); await p.waitForTimeout(700); await p.screenshot({path:OUT+'mt_syn.png'});
  const sy=await G(()=>{let bad=[]; for(let r=0;r<40;r++){const g=new MatchingGame(); if(!g.synMode)bad.push('mod'); const ps=g._pickPairs(14); if(ps.length<14)bad.push('eksik'); ps.forEach(a=>{const S=a=>synonymsOf(a.word).map(normEn); if(!S(a).includes(normEn(a.right)))bad.push('eş değil '+a.key); ps.forEach(b=>{if(a!==b&&S(b).includes(normEn(a.right)))bad.push(a.right+' iki kelimeye uyar');});});} return bad;}); ok(!sy.length,'eş anlamlı: 40 turda her sağ kart tek kelimeye uyar',sy.slice(0,5));
  await G(()=>{const q=pairs(); tap('en',q[0][0]); tap('tr',q[1][1]);}); await p.waitForSelector('#mt-explain:not(.hidden)'); await p.waitForTimeout(200); await p.screenshot({path:OUT+'mt_syn_wrong.png'}); await G(()=>{closeGame();SynonymMode.on=false;applySynonymModeToDashboard();});
  // 10 WebGL yok
  await G(()=>{window._lt=NightCourierGame.loadThree; NightCourierGame.loadThree=()=>Promise.resolve(null);}); await start('easy'); await G(()=>{const q=pairs()[0]; tap('en',q[0]); tap('tr',q[1]);}); await p.waitForTimeout(700); ok(await G(()=>currentGameInstance.matched===1&&document.getElementById('mt-tower').classList.contains('hidden')),'3D yoksa oyun yine çalışır'); await p.screenshot({path:OUT+'mt_nogl.png'}); await G(()=>{NightCourierGame.loadThree=window._lt;closeGame();});
  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  // telefon
  const q=await page(b,{...devices['iPhone 13']}); q.setDefaultTimeout(8000); await login(q,'ayse','Ayse12345'); await q.waitForTimeout(1200); await spy(q); await q.evaluate(()=>launchGame('matching')); await q.waitForTimeout(500); await q.screenshot({path:OUT+'mt_ph_sel.png'});
  await q.click('.matching-diff-btn[data-diff="hard"]'); await q.waitForFunction(()=>currentGameInstance.scene3d).catch(()=>{});
  await q.evaluate(()=>{for(let i=0;i<4;i++){const z=pairs()[0]; tap('en',z[0]); tap('tr',z[1]);}}); await q.waitForTimeout(1700); await q.evaluate(()=>window.scrollTo(0,0)); await q.waitForTimeout(200); await q.screenshot({path:OUT+'mt_ph.png'});
  const f=await q.evaluate(()=>({bottom:Math.round(Math.max(...[...document.querySelectorAll('.match-card')].map(e=>e.getBoundingClientRect().bottom))),h:innerHeight,ov:document.documentElement.scrollWidth-innerWidth,cut:[...document.querySelectorAll('.match-card .mc3d-cap')].filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1).length})); console.log('INFO telefon',JSON.stringify(f)); ok(f.ov<=0&&f.cut===0,'telefonda taşma/kesilme yok',f);
  await q.evaluate(()=>{const z=pairs(); tap('en',z[0][0]); tap('tr',z[1][1]);}); await q.waitForSelector('#mt-explain:not(.hidden)'); await q.waitForTimeout(200); await q.screenshot({path:OUT+'mt_ph_wrong.png'}); ok(q.errs.length===0,'telefonda hata yok',q.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,500));process.exit(1)});
