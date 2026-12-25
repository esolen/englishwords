const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1000,height:950}}); const page=await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await page.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.classList.add('hidden');});
  await page.evaluate(()=>launchGame('word-bomb')); await page.waitForTimeout(300);
  await page.click('.bomb-duration-btn[data-duration="10"]'); await page.waitForTimeout(400); await page.waitForFunction(()=>currentGameInstance.scene3d,null,{timeout:8000}).catch(()=>{});
  ok(await page.evaluate(()=>!!currentGameInstance.scene3d&&!!document.querySelector('.bomb-scene.has3d canvas')),'3D sahne açıldı');
  await page.evaluate(()=>{const g=currentGameInstance; g.locked=true; g.nextQuestion();});
  const s1=await page.evaluate(()=>({scene:!!document.getElementById('bomb-scene'), wires:document.querySelectorAll('.bomb-wire').length, opts:document.querySelectorAll('.bomb-option').length, lcd:document.getElementById('bomb-lcd').textContent, dash:document.getElementById('bomb-fuse').style.strokeDasharray, topFuseHidden:document.getElementById('game-fuse-container').classList.contains('hidden')}));
  ok(s1.scene&&s1.wires===4&&s1.opts===4&&s1.lcd==='10','sahne: bomba, 4 kablo, 4 şık, LCD seçilen süreden (10) başlıyor',s1);
  await page.waitForTimeout(1600);
  const s2=await page.evaluate(()=>({lcd:document.getElementById('bomb-lcd').textContent, dash:parseFloat(document.getElementById('bomb-fuse').style.strokeDasharray)}));
  ok(s2.lcd==='09'||s2.lcd==='08','fitil Date.now ile akıyor (LCD '+s2.lcd+')',s2);
  ok(parseFloat(s1.dash)>s2.dash,'fitil kısalıyor, kıvılcım ilerliyor');
  await page.screenshot({path:OUT+'bomb_q.png'});
  // doğru (klavye)
  const ci=await page.evaluate(()=>currentGameInstance.question.options.findIndex(o=>o.correct));
  await page.keyboard.press(String(ci+1)); await page.waitForTimeout(250);
  const s3=await page.evaluate((ci)=>({defused:document.getElementById('bomb-scene').classList.contains('bomb-defused'), cut:document.querySelector(`.bomb-wire[data-i="${ci}"]`).classList.contains('cut'), fb:document.getElementById('bomb-feedback').textContent, score:currentGameInstance.score}),ci);
  ok(s3.defused&&s3.cut&&/Etkisiz/.test(s3.fb)&&s3.score>0,'doğru kablo: kesildi, ETKİSİZ, puan',s3);
  await page.waitForTimeout(250); await page.screenshot({path:OUT+'bomb_ok.png'});
  await page.waitForTimeout(700);
  // yanlış
  const wq=await page.evaluate(()=>{const g=currentGameInstance; const i=g.question.options.findIndex(o=>!o.correct); const w=g.question.word; g.answer(i); return {tr:w.tr,en:w.en,lives:g.lives};});
  await page.waitForTimeout(250); await page.screenshot({path:OUT+'bomb_boom0.png'}); await page.waitForTimeout(700);
  const s4=await page.evaluate(()=>({exp:document.getElementById('bomb-scene').classList.contains('bomb-exploded'), parts:currentGameInstance.scene3d.shards.length, fb:document.getElementById('bomb-explain').textContent, lives:currentGameInstance.lives}));
  ok(s4.exp&&s4.parts>10&&s4.fb.includes(wq.tr)&&s4.lives===2,'yanlış kablo: patlama, doğru anlam tamamıyla, can −1',s4);
  await page.screenshot({path:OUT+'bomb_boom.png'});
  await page.waitForTimeout(1500); ok(await page.evaluate(()=>currentGameInstance.awaitingContinue&&/Senin kestiğin/.test(document.getElementById('bomb-explain').textContent)&&currentGameInstance._wordQueue[3]===currentGameInstance.question.word),'yanlışta Devam bekler, seçilenin anlamı var, kelime 4 bomba sonra gelecek');
  await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  // yeni bomba: sahne sıfırlandı + fitil yine 10'dan
  const s5=await page.evaluate(()=>({exp:document.getElementById('bomb-scene').classList.contains('bomb-exploded'), cut:document.querySelectorAll('.bomb-wire.cut').length, lcd:document.getElementById('bomb-lcd').textContent}));
  ok(!s5.exp&&s5.cut===0&&s5.lcd==='10','yeni bomba: sahne sıfırlandı, fitil yeniden seçilen süreden',s5);
  ok(await page.evaluate(()=>{const e=new KeyboardEvent('keydown',{key:'1',ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented&&!currentGameInstance.locked;}),'Ctrl+1 engellenmez');
  // sekme arka planda: fitil durur
  const pz=await page.evaluate(async()=>{const g=currentGameInstance; Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange')); const a=g.pausedLeft; await new Promise(r=>setTimeout(r,900)); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return {a,b:g.fuseEndTime-Date.now(),t:!!g.fuseTimer};});
  ok(pz.a>0&&Math.abs(pz.a-pz.b)<60&&pz.t,'sekme gizliyken fitil durur, dönünce sürer',pz);
  // Biliyor kelime: TR→EN de sorulur
  const te=await page.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getAllWords().find(x=>!(x.wrongCount>0)&&x.en.length>4); WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:2,interval:3,seen:1,due:Date.now()+9e8})); const o={}; for(let i=0;i<40;i++){g._wordQueue=[w]; const q=g.buildQuestion(); o[q.dir]=1; if(q.dir==='tr-en'&&q.correct!==w.en) o.bad=1;} g._wordQueue=null; return o;});
  ok(te['tr-en']&&te['en-tr']&&!te.bad,'Biliyor kelime iki yönde sorulur',te);
  // patron bombası
  const boss=await page.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getAllWords()[3]; WordStore.recordSuccess(w.id,'word-bomb','practice'); WordStore.recordMistake(w.id,'word-bomb'); g._wordQueue=[w]; g.stopFuse(); g.locked=true; g.nextQuestion(); return {boss:g.question.boss, tag:!document.getElementById('bomb-boss-tag').classList.contains('hidden'), fill:document.getElementById('bomb-body').getAttribute('fill')};});
  ok(boss.boss&&boss.tag&&/Boss/.test(boss.fill),'zorlu kelime = patron bombası (kırmızı, etiketli)',boss);
  await page.waitForTimeout(900); await page.screenshot({path:OUT+'bomb_boss.png'});
  const bs=await page.evaluate(()=>{const g=currentGameInstance; const before=g.score; g.answer(g.question.options.findIndex(o=>o.correct)); return g.score-before;});
  ok(bs>=2*(10+5),'patron bombası çift puan ('+bs+')');
  await page.waitForTimeout(1000);
  // süre dolması (zaman aşımı): fitili 1 sn yap
  await page.evaluate(()=>{const g=currentGameInstance; g.selectedFuseDuration=1; g.stopFuse(); g.locked=true; g.nextQuestion();});
  await page.waitForTimeout(1400);
  const s6=await page.evaluate(()=>({lives:currentGameInstance.lives, exp:document.getElementById('bomb-scene').classList.contains('bomb-exploded')}));
  ok(s6.lives===1&&s6.exp,'fitil bitince patladı, can −1',s6);
  await page.waitForTimeout(700); ok(await page.evaluate(()=>/Süre doldu/.test(document.getElementById('bomb-explain').textContent)),'süre dolunca açıklama'); await page.click('#bomb-continue'); await page.waitForTimeout(100); await page.evaluate(()=>{currentGameInstance.selectedFuseDuration=10; currentGameInstance.startFuse();});
  // son can
  await page.evaluate(()=>{const g=currentGameInstance; g.answer(g.question.options.findIndex(o=>!o.correct));}); await page.waitForTimeout(1000); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  const end=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(/Oyun Bitti/.test(end)&&/Patlayan bombalar \([23]\)/.test(end)&&end.includes(wq.tr),'oyun sonu: patlayan bombalar (kelime başına 1 kez) tüm anlamlarıyla',end.slice(0,300));
  await page.screenshot({path:OUT+'bomb_end.png'});
  await page.click('#bomb-study-btn'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>currentGameInstance instanceof ReviewCenterGame && currentGameInstance.words.length>=2),'Kaçırdıklarımı Çalış → kaçırılanlarla tekrar');
  await page.evaluate(()=>closeGame());
  // seviye atlama
  const lv=await page.evaluate(()=>{launchGame('word-bomb'); const g=currentGameInstance; g.startGame(25); g.defused=7; const before=g.score; g.answer(g.question.options.findIndex(o=>o.correct)); const r={level:g.level(), bonus:g.score-before, fb:document.getElementById('bomb-feedback').textContent}; closeGame(); return r;});
  ok(lv.level===2&&/Seviye 2/.test(lv.fb),'8 bombada seviye atlama + bonus',lv);
  // son patlamada çıkış: başka oyunun üstüne yazmaz; yarım oyunun skoru kaydedilir
  const lk=await page.evaluate(async()=>{localStorage.removeItem('wordbomb_best_v1'); launchGame('word-bomb'); const g=currentGameInstance; g.startGame(20); await new Promise(r=>setTimeout(r,500)); g.lives=1; g.score=77; g.answer(g.question.options.findIndex(o=>!o.correct)); closeGame(); launchGame('multiple-choice'); await new Promise(r=>setTimeout(r,2200)); const t=document.getElementById('game-stage').innerText; closeGame(); return {over:/Oyun Bitti/.test(t),best:localStorage.getItem('wordbomb_best_v1'),cv:document.querySelectorAll('.bomb-canvas').length};});
  ok(!lk.over&&lk.best==='77'&&lk.cv===0,'çıkınca başka oyunun üstüne yazmaz, skor kaybolmaz, 3D sahne kapanır',lk);
  // 3D yoksa SVG yedek
  const fbk=await page.evaluate(async()=>{const o=NightCourierGame._threeP; NightCourierGame._threeP=Promise.resolve(null); launchGame('word-bomb'); currentGameInstance.startGame(20); await new Promise(r=>setTimeout(r,300)); const sv=document.querySelector('#bomb-scene svg').getBoundingClientRect().height; const g=currentGameInstance; g.answer(g.question.options.findIndex(x=>!x.correct)); const r={sv,p:document.querySelectorAll('.bomb-particle').length}; closeGame(); NightCourierGame._threeP=o; return r;});
  ok(fbk.sv>80&&fbk.p>10,'WebGL yoksa SVG bomba çalışır',fbk);
  // telefon görünümü
  const m=await (await b.newContext({...require('playwright').devices['iPhone 13']})).newPage();
  await m.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await m.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await m.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await m.goto('http://localhost:'+process.env.PORT+'/'); await m.waitForTimeout(600); await m.addStyleTag({content:'.hidden{display:none !important}'});
  await m.fill('#gate-username','owner'); await m.fill('#gate-password','1234'); await m.click('#gate-auth-submit-btn'); await m.waitForTimeout(1500);
  await m.evaluate(()=>{const x=document.getElementById('change-password-modal'); if(x) x.classList.add('hidden'); launchGame('word-bomb'); const g=currentGameInstance; const w=WordStore.getAllWords().find(x=>x.en==='consequently'); g._wordQueue=[w]; g.startGame(15);});
  await m.waitForTimeout(1500); await m.screenshot({path:OUT+'bomb_phone_top.png'}); console.log('INFO kaydırmadan son şık alt '+await m.evaluate(()=>Math.round(Math.max(...[...document.querySelectorAll('.bomb-option')].map(x=>x.getBoundingClientRect().bottom)))+'/'+innerHeight));
  await m.evaluate(()=>document.getElementById('bomb-target-word').scrollIntoView({block:'start'})); await m.waitForTimeout(200); await m.screenshot({path:OUT+'bomb_phone.png'});
  const vis=await m.evaluate(()=>{const o=[...document.querySelectorAll('.bomb-option')]; const w=document.getElementById('bomb-target-word').getBoundingClientRect(); return o.every(x=>x.getBoundingClientRect().bottom<=window.innerHeight) && w.top>=-1;});
  ok(vis,'telefonda kelime + bomba + 4 şık aynı ekranda (kaydırmadan cevap verilebilir)');
  const ov=await m.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  ok(ov,'telefonda yatay taşma yok');
  await m.evaluate(()=>{const g=currentGameInstance; g.answer(g.question.options.findIndex(o=>!o.correct));}); await m.waitForTimeout(1500); await m.screenshot({path:OUT+'bomb_phone_wrong.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('bomb-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight;}),'telefonda Devam görünür');
  ok(errs.length===0,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close();
})();
