const {chromium,devices}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
async function setup(b,opts){const ctx=await b.newContext(opts); const page=await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await page.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.classList.add('hidden');});
  return {page,errs};}
const W=(p)=>p.evaluate(()=>{const g=currentGameInstance; const e=g.queue[g.currentIndex]; return {idx:g.currentIndex, len:g.queue.length, en:e&&e.word.en, id:e&&String(e.word.id), dir:e&&e.dir, rep:e&&e.repeat, known:g.knownCount, flipped:g.isFlipped};});
const swipe=async(p,box,dx)=>{await p.mouse.move(box.x+box.width*0.5, box.y+box.height*0.5); await p.mouse.down(); await p.mouse.move(box.x+box.width*0.5+dx, box.y+box.height*0.5,{steps:8}); await p.mouse.up(); await p.waitForTimeout(700);};
(async()=>{
  const b=await chromium.launch();
  const {page,errs}=await setup(b,{viewport:{width:1000,height:950}});
  await page.evaluate(()=>localStorage.removeItem('flashcards_settings_v1'));
  await page.evaluate(()=>launchGame('flashcards')); await page.waitForTimeout(500);
  ok(await page.$('.fc-setup')&&!(await page.$('#fc3d-card')),'açılışta ayar ekranı');
  await page.screenshot({path:OUT+'fc_setup.png'});
  await page.click('.fc-opt[data-group="size"][data-value="10"]'); await page.click('#fc-auto-speak');
  ok(await page.evaluate(()=>{const o=JSON.parse(localStorage.getItem('flashcards_settings_v1')); return o.size===10&&o.autoSpeak===true&&o.dir==='en-tr';}),'ayarlar kaydediliyor');
  await page.evaluate(()=>{window.__spoken=[]; const o=AudioService.speak; AudioService.speak=function(t){window.__spoken.push(t); };});
  await page.click('#fc-start'); await page.waitForTimeout(900);
  let s=await W(page);
  const s0=await page.evaluate(()=>({card:!!document.getElementById('fc3d-card'), ghosts:document.querySelectorAll('.fc3d-ghost').length, layers:document.querySelectorAll('.fc3d-layer').length, front:document.querySelector('.fc3d-front .fc3d-word').textContent, back:document.querySelector('.fc3d-back .fc3d-meaning').textContent, tr:currentGameInstance.queue[0].word.tr, pos:/Fiil|İsim|Sıfat|Zarf|Bağlaç|Edat/.test(document.querySelector('.fc3d-front').innerText), yds:/YDS \d/.test(document.querySelector('.fc3d-front').innerText)}));
  ok(s.len===10,'deste 10 kart',s);
  ok(await page.evaluate(()=>{const e=currentGameInstance.queue.map(x=>x.word.en.toLowerCase()); return new Set(e).size===e.length;}),'destede aynı kelime iki kez yok');
  ok(s0.card&&s0.ghosts===2&&s0.layers===5,'3D kart + deste',s0);
  ok(s0.front===s.en&&s0.back===s0.tr,'EN→TR: ön İngilizce, arka TÜM anlamlar',s0);
  ok(!s0.pos&&s0.yds,'kelime türü etiketi YOK, YDS rozeti var',s0);
  ok(await page.evaluate(()=>window.__spoken.length===1),'otomatik seslendirme');
  const box=await page.locator('#fc3d-card').boundingBox();
  await page.mouse.click(box.x+box.width*0.5, box.y+box.height*0.5); await page.waitForTimeout(900);
  ok((await W(page)).flipped,'dokunma çeviriyor');
  await page.mouse.move(box.x+box.width*0.5, box.y+box.height+80); await page.waitForTimeout(500);
  await page.screenshot({path:OUT+'fc_back.png'});
  // sağa = Biliyorum
  await swipe(page,box,200); s=await W(page);
  ok(s.idx===1&&s.known===1&&!s.flipped,'sağa kaydırma = Biliyorum',s);
  // sola = Zorlandım → 4 kart sonra tekrar
  await page.evaluate(()=>{window.__rm=0; window.__rs=[]; const o=WordStore.recordMistake; WordStore.recordMistake=function(){window.__rm++; return o.apply(this,arguments)}; const p=WordStore.recordSuccess; WordStore.recordSuccess=function(id,g,sk){window.__rs.push(sk||''); return p.apply(this,arguments)};});
  const hardId=s.id;
  await swipe(page,box,-200); s=await W(page);
  const rq=await page.evaluate((id)=>currentGameInstance.queue.map((e,i)=>String(e.word.id)===id?i+':'+e.repeat:null).filter(Boolean),hardId);
  ok(s.idx===2&&s.len===11&&rq.join(',')==='1:0,6:1','zorlandım: kart 4 kart sonra tekrar kuyruğa girer',{s,rq});
  // geri + tekrar zorlandım → çift tekrar yok, çift kayıt yok
  await page.keyboard.press('b'); await page.waitForTimeout(400); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(700);
  s=await W(page); ok(s.len===11&&await page.evaluate(()=>window.__rm===1),'geri + tekrar zorlandım: kayıt 1 kez, tekrar 1 kez',s);
  // 3 kart biliyorum → tekrar kartı gelir
  for(let i=0;i<4;i++){ await page.keyboard.press('ArrowRight'); await page.waitForTimeout(650); }
  s=await W(page);
  ok(s.id===hardId&&s.rep===1&&/Tekrar/.test(await page.textContent('.fc3d-front')),'tekrar kartı geldi (🔁 Tekrar rozeti)',s);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(650);
  ok(await page.evaluate(()=>window.__rs[window.__rs.length-1]==='practice' && currentGameInstance.learned.size===1),'tekrarda bilmek hafıza motorunu ilerletmez (practice), öğrenildi işaretlenir');
  // geri dönüp ilk kartı 'known' yapınca bekleyen tekrar silinir
  // bitir
  await page.evaluate(async()=>{const g=currentGameInstance; while(g.currentIndex<g.queue.length-1){ g.busy=false; g.answer(g.queue[g.currentIndex].repeat?'known':'hard'); await new Promise(r=>setTimeout(r,420)); } g.busy=false; g.answer('known'); await new Promise(r=>setTimeout(r,450));});
  const end=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(/Deste Bitti/.test(end)&&/Aşama atlayan/.test(end)&&/Yarına kadar/.test(end),'bitiş: ilerleme özeti',end.slice(0,400));
  ok(/tekrarda bildin/.test(end),'bitiş: tekrarda öğrenilenler',end.slice(0,300));
  await page.screenshot({path:OUT+'fc_end.png',fullPage:false});
  // TR→EN
  await page.click('#fc-settings'); await page.waitForTimeout(400);
  ok(!!(await page.$('.fc-setup')),'Ayarlar → ayar ekranı');
  await page.click('.fc-opt[data-group="dir"][data-value="tr-en"]'); await page.click('#fc-start'); await page.waitForTimeout(800);
  const t=await page.evaluate(()=>({front:document.querySelector('.fc3d-front .fc3d-meaning')&&document.querySelector('.fc3d-front .fc3d-meaning').textContent, back:document.querySelector('.fc3d-back .fc3d-word')&&document.querySelector('.fc3d-back .fc3d-word').textContent, w:currentGameInstance.queue[0].word, sp:window.__spoken.length}));
  ok(t.front===t.w.tr&&t.back===t.w.en,'TR→EN: ön Türkçe, arka İngilizce',t);
  await page.keyboard.press(' '); await page.waitForTimeout(600);
  ok(await page.evaluate((n)=>window.__spoken.length===n+1,t.sp),'TR→EN: çevirince İngilizceyi seslendirir');
  await page.screenshot({path:OUT+'fc_tren.png'});
  // eş anlamlılar: sentetik
  await page.evaluate(()=>{const g=currentGameInstance; const w=g.queue[g.currentIndex].word; w.synonyms=['profuse','copious',''+w.en]; g.meaningOf.set('profuse','bol; çok'); g.render(false);});
  const syn=await page.evaluate(()=>{const w=currentGameInstance.queue[currentGameInstance.currentIndex].word; const el=document.querySelector('.fc3d-back .fc3d-syn'); const c=document.querySelector('.fc3d-back .fc3d-syn-chip[data-en="profuse"]'); return {txt:el&&el.innerText, tr:c&&c.dataset.tr, self:w.en};});
  ok(syn.txt&&/profuse/.test(syn.txt)&&syn.tr==='bol; çok'&&/copious/.test(syn.txt)&&!syn.txt.split('\n').includes(syn.self),'arka yüzde eş anlamlılar (dokununca Türkçesi)',syn);
  await page.screenshot({path:OUT+'fc_syn.png'});
  // karışık
  await page.evaluate(()=>{FlashcardSettings.dir='mixed'; FlashcardSettings.size=50; FlashcardSettings.save(); currentGameInstance.restart(null,{skipSetup:true});}); await page.waitForTimeout(500);
  const dirs=await page.evaluate(()=>new Set(currentGameInstance.queue.map(e=>e.dir)).size);
  ok(dirs===2,'karışık: iki yön de var');
  await page.evaluate(()=>closeGame()); await page.keyboard.press('ArrowRight');
  ok(errs.length===0,'sayfa hatası yok',errs);
  // telefon
  const m=await setup(b,{...devices['iPhone 13']});
  await m.page.evaluate(()=>{FlashcardSettings.load(); FlashcardSettings.dir='en-tr'; FlashcardSettings.save(); launchGame('flashcards');}); await m.page.waitForTimeout(500);
  await m.page.screenshot({path:OUT+'fc_phone_setup.png'});
  await m.page.click('#fc-start'); await m.page.waitForTimeout(800);
  await m.page.evaluate(()=>{window.scrollTo(0, document.getElementById('game-stage').getBoundingClientRect().top+window.scrollY-60); document.body.scrollLeft=0;}); await m.page.waitForTimeout(300);
  await m.page.screenshot({path:OUT+'fc_phone.png'});
  const vis=await m.page.evaluate(()=>{const b=document.getElementById('mark-known-btn').getBoundingClientRect(); const c=document.getElementById('fc3d-card').getBoundingClientRect(); return {fit:b.bottom<=innerHeight && c.top>=0};});
  ok(vis.fit,'telefonda kart + butonlar tek ekranda',vis);
  const cb=await m.page.locator('#fc3d-card').boundingBox();
  const cdp=await m.page.context().newCDPSession(m.page);
  const tp=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const y=cb.y+cb.height/2, x=cb.x+cb.width/2;
  await tp('touchStart',x,y); for(let i=1;i<=8;i++){await tp('touchMove',x+i*25,y+i);} await tp('touchEnd'); await m.page.waitForTimeout(700);
  ok(await m.page.evaluate(()=>currentGameInstance.currentIndex===1&&currentGameInstance.knownCount===1),'telefonda parmakla kaydırma');
  ok(m.errs.length===0,'telefonda sayfa hatası yok',m.errs);
  await b.close();
  console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
