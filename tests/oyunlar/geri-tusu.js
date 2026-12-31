const {chromium,devices}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
async function setup(b,opts){const ctx=await b.newContext(opts); const page=await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.close();});
  await page.waitForTimeout(200);
  return {page,errs};}
// Telefonun geri tuşu: oyundan ana ekrana döner, uygulamadan çıkmaz
(async()=>{
  const b=await chromium.launch(); const {page:p,errs}=await setup(b,{...devices['iPhone 13']});
  const st=()=>p.evaluate(()=>({oyun:!!currentGameInstance, ana:!document.getElementById('dashboard-view').classList.contains('hidden'), kayit:!!(history.state&&history.state.oyun), n:history.length}));
  const geri=async()=>{await p.evaluate(()=>history.back()); await p.waitForTimeout(250);};
  const n0=(await st()).n;
  await p.evaluate(()=>{window.__ayni=1;});
  for(const id of ['flashcards','multiple-choice','time-attack','review-center','level-test','matching']){
    await p.evaluate(id=>launchGame(id),id); await p.waitForTimeout(250); const a=await st(); await geri(); const s=await st();
    ok(a.oyun&&a.kayit&&!s.oyun&&s.ana&&!s.kayit&&await p.evaluate(()=>window.__ayni===1),id+': geri tuşu ana ekrana döner',{a,s});
  }
  ok(await p.evaluate(()=>!document.getElementById('wk')),'tam ekran kart kapanınca ekranda bir şey kalmaz');
  await p.evaluate(()=>{launchGame('flashcards');}); await p.click('#wk-exit'); await p.waitForTimeout(250); let s=await st();
  ok(!s.oyun&&!s.kayit&&s.n<=n0+1,'ekrandaki düğmeyle kapanınca geçmişte fazla kayıt kalmaz',s);
  await p.evaluate(()=>{launchGame('flashcards'); closeGame(); launchGame('multiple-choice');}); await p.waitForTimeout(400); s=await st();
  ok(s.oyun&&!s.ana&&s.kayit,'kapatıp hemen yeni oyun açınca yeni oyun açık kalır',s);
  await geri(); s=await st(); ok(!s.oyun&&s.ana,'o oyunda da geri tuşu çalışır',s);
  await p.evaluate(()=>{launchGame('flashcards'); currentGameInstance.restart(null,{skipSetup:true}); launchGame('time-attack');}); await p.waitForTimeout(250); await geri(); s=await st();
  ok(!s.oyun&&s.ana&&s.n<=n0+1,'oyundan oyuna geçince tek geri yeter',s);
  // Deneme (temel sınıfı MiniExamGame): cevap verildiyse geri tuşu ekrandaki okla aynı soruyu sorar
  await p.waitForFunction(()=>HomeScreen.page&&!currentGameInstance); await p.evaluate(()=>{const u=uniqueWords(WordStore.getWords()).filter(w=>/^[a-z]+$/.test(w.en)); SentenceBank.map=new Map(u.slice(0,30).map((w,i)=>[w.en,[['The lamp near the _ was old.','Lamba eskiydi.',['maple','river','stone']]]]));});
  const deneme=async()=>{await p.evaluate(()=>{launchGame('fill-blanks'); currentGameInstance.destroy(); currentGameInstance=new MiniExamGame(); currentGameInstance.init();}); await p.waitForFunction(()=>currentGameInstance.phase==='exam'); await p.waitForTimeout(450);};
  const pn=()=>p.evaluate(()=>{const e=document.getElementById('me-confirm'); return {panel:!!(currentGameInstance&&e&&!e.hidden),faz:currentGameInstance&&currentGameInstance.phase,cevap:currentGameInstance&&currentGameInstance.questions.filter(q=>q.choice!==null).length};});
  await deneme(); await geri(); s=await st(); ok(!s.oyun&&s.ana&&!s.kayit,'deneme: cevap yokken geri doğrudan çıkar',s);
  await deneme(); await p.click('#me-options button'); await geri(); let d=await pn(); s=await st(); ok(s.oyun&&s.kayit&&d.panel&&d.faz==='exam'&&d.cevap===1,'deneme: cevap varken geri onay paneli açar, deneme sürer',{s,d});
  await geri(); d=await pn(); s=await st(); ok(s.oyun&&s.kayit&&!d.panel&&d.faz==='exam'&&d.cevap===1,'deneme: panel açıkken geri paneli kapatır',{s,d});
  await geri(); await p.waitForTimeout(450); await p.click('#me-yes'); await p.waitForTimeout(300); s=await st(); ok(!s.oyun&&s.ana&&!s.kayit&&s.n<=n0+1,'"Evet, çık" sonrası geçmiş temiz',s);
  // geri tuşuyla çıkışta verilmiş cevap kaybolmaz
  const k=await p.evaluate(()=>{launchGame('flashcards'); const g=currentGameInstance; g.startDeck(); const w=g.entry.word; g.turn(); g.pendingTurn&&g.pendingTurn(); g.next(); return WordProgress.key(w);}); await geri();
  ok(await p.evaluate(k=>WordProgress.map.has?WordProgress.map.get(k).seen>0:WordProgress.map[k].seen>0,k),'geri tuşuyla çıkınca verilen cevap durur');
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(()=>launchGame('flashcards')); await p.waitForTimeout(200); await geri(); s=await st();
  ok(!s.oyun&&s.ana,'sayfa yenilendikten sonra da çalışır',s);
  // tarayıcı uygulamanın geri adımını yapmazsa (yoğunken görüldü) kullanıcının ilk geri basışı yine çalışır
  await p.evaluate(()=>{launchGame('flashcards'); history.back=()=>{}; closeGame(); delete history.back;}); await p.waitForTimeout(3100); await p.evaluate(()=>launchGame('flashcards')); await p.waitForTimeout(200); await geri(); s=await st();
  ok(!s.oyun&&s.ana,'kaybolan geri adımından sonra ilk basış boşa gitmez',s);
  ok(!errs.length,'sayfa hatası yok',errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
