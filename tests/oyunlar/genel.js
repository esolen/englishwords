const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
(async()=>{
  const b=await chromium.launch(); const page=await (await b.newContext({viewport:{width:1000,height:900}})).newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await page.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.classList.add('hidden');});

  // 1) Ortak çeldirici seçici: 400 rastgele soru
  const r1=await page.evaluate(()=>{const all=WordStore.getAllWords(); let bad=[],short=0;
    for(let i=0;i<400;i++){const w=all[i%all.length]; const side=i%2?'tr':'en'; const d=pickDistractorWords(WordStore.getQuizDistractorPool(),w,3,side);
      if(d.length<3) short++; const cm=meaningSet(w.tr);
      d.forEach(x=>{ if(normEn(x.en)===normEn(w.en) || meaningsOverlap(meaningSet(x.tr),cm)) bad.push(w.en+'/'+x.en); });}
    return {bad:bad.slice(0,5),nbad:bad.length,short};});
  ok(r1.nbad===0&&r1.short===0,'çeldiriciler: ortak anlamlı / aynı kelime yok, şık eksik yok (400 soru)',r1);
  ok(await page.evaluate(()=>{const s=meaningSet('yeterli, bol; geniş (alan)');return s.size===3&&s.has('geniş')&&s.has('bol');}),'anlam ayrıştırma: virgül, noktalı virgül, parantez');

  // 2) Kelime Bombası
  await page.evaluate(()=>launchGame('word-bomb')); await page.waitForTimeout(300);
  const pool=await page.evaluate(()=>currentGameInstance.pool.map(w=>w.en));
  ok(pool.includes('consequently')&&pool.includes('carry out'),'Bomba: uzun kelimeler ve kalıplar artık havuzda');
  let bombBad=[];
  for(let i=0;i<60;i++){ const q=await page.evaluate(()=>{const q=currentGameInstance.buildQuestion(); return {en:q.word.en,tr:q.word.tr,correct:q.correct,opts:q.options.map(o=>o.text)};});
    if(q.correct!==q.tr) bombBad.push('kesik:'+q.en); if(q.opts.length!==4) bombBad.push('eksik:'+q.en);
    const amb=await page.evaluate((q)=>q.opts.filter(t=>t!==q.correct).some(t=>meaningsOverlap(meaningSet(t),meaningSet(q.tr))),q); if(amb) bombBad.push('çakışma:'+q.en);}
  ok(bombBad.length===0,'Bomba: 60 soruda tüm anlamlar tam, 4 şık, çakışma yok',bombBad);
  await page.evaluate(()=>closeGame());

  // 3) Boşluk Doldurma
  await page.evaluate(()=>launchGame('fill-blanks')); await page.click('#fb-practice-btn'); await page.waitForTimeout(300);
  const fb=await page.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>!SentenceBank.get(x)); if(!w) return null; g.queue[0]={word:w,repeat:0}; g.render(); return {tr:w.tr,en:w.en,txt:document.getElementById('game-stage').innerText,opts:g.q.options.map(o=>o.text),slot:document.getElementById('blank-placeholder').textContent.trim()};});
  ok(fb&&fb.txt.includes(fb.tr)&&fb.opts.length===4&&fb.opts.includes(fb.en)&&fb.slot==='','Boşluk Doldurma: cümlesi olmayan kelime tüm anlamıyla sorulur, boşluk ipucu vermez',fb);
  await page.screenshot({path:OUT+'g_fill.png'});
  await page.evaluate(()=>closeGame());

  // 4) Eşleştirme: 30 turda ortak anlamlı çift yok
  let mBad=0;
  for(let i=0;i<30;i++){ mBad+=await page.evaluate(()=>{launchGame('matching'); const g=currentGameInstance; const ws=g._pickPairs(14).map(c=>c.word); let bad=0;
      for(let a=0;a<ws.length;a++)for(let c=a+1;c<ws.length;c++){ if(normEn(ws[a].en)===normEn(ws[c].en)||meaningsOverlap(meaningSet(ws[a].tr),meaningSet(ws[c].tr))) bad++; } closeGame(); return bad;}); }
  ok(mBad===0,'Eşleştirme: 30 turda ortak anlamlı/aynı kelime çifti yok');

  // 5) Zamana Karşı
  const cards=await page.evaluate(()=>[...document.querySelectorAll('.game-card[data-game]')].map(c=>c.dataset.game));
  ok(cards.length===11&&cards.includes('time-attack')&&cards.includes('word-wheel'),'ana ekranda 11 oyun, Zamana Karşı geri geldi',cards);
  await page.evaluate(()=>launchGame('time-attack')); await page.waitForTimeout(300);
  await page.click('.ta-dur[data-duration="30"]'); await page.waitForTimeout(2200);
  const ta1=await page.evaluate(()=>{const g=currentGameInstance; return {phase:g.phase, opts:g.q.options.length, left:g.timeLeftMs()};});
  ok(ta1.phase==='play'&&ta1.opts===4&&ta1.left>27000,'Zamana Karşı: 3-2-1 sonrası başladı, 4 şık',ta1);
  // yanlış cevap
  const wrong=await page.evaluate(async()=>{const g=currentGameInstance; const i=g.q.options.findIndex(o=>!o.correct); const w=g.q.word; const before=g.timeLeftMs(); const wc=w.wrongCount||0; g.answer(i); await new Promise(r=>setTimeout(r,500));
    return {en:w.en,tr:w.tr,before,after:g.timeLeftMs(),paused:g.pausedLeft!=null,fb:document.getElementById('ta-explain').textContent,wcDelta:(w.wrongCount||0)-wc};});
  ok(wrong.before-wrong.after>2500&&wrong.paused&&wrong.fb.includes(wrong.tr),'yanlış: −3 sn, sayaç duruyor, doğru cevap tüm anlamlarıyla gösterildi',wrong);
  await page.screenshot({path:OUT+'g_ta_wrong.png'});
  const pausedA=await page.evaluate(()=>currentGameInstance.timeLeftMs()); await page.waitForTimeout(700);
  ok(Math.abs(await page.evaluate(()=>currentGameInstance.timeLeftMs())-pausedA)<5,'öğrenme anında süre akmıyor');
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  // doğru cevaplar (klavye ile) ve kaçırılan kelimenin geri gelmesi
  let returned=false;
  for(let k=0;k<6;k++){ const st=await page.evaluate(()=>{const g=currentGameInstance; return {en:g.q.word.en, i:g.q.options.findIndex(o=>o.correct)};});
    if(st.en===wrong.en) returned=true; await page.keyboard.press(String(st.i+1)); await page.waitForTimeout(350);}
  ok(returned,'kaçırılan kelime aynı turda birkaç soru sonra geri geldi');
  ok(await page.evaluate(()=>currentGameInstance.correctCount)>=5,'klavye (1-4) ile cevaplama çalışıyor');
  ok(await page.evaluate(()=>currentGameInstance.combo>=5),'seri sayılıyor');
  const g5=await page.evaluate(()=>{const g=currentGameInstance; return g.multiplier();}); ok(g5>=2,'seri çarpanı arttı (x'+g5+')');
  // aynı kelimeye ikinci yanlış: tekrar kaydedilmemeli
  const dup=await page.evaluate(async()=>{const g=currentGameInstance; const w=WordStore.getAllWords().find(x=>x.en===[...g.missed.values()][0].en); const before=w.wrongCount; g.q={word:w,dir:'en-to-tr',options:[{text:'x',correct:false},{text:w.tr,correct:true}],locked:false}; g.render(); g.answer(0); return w.wrongCount-before;});
  ok(dup===0,'aynı turda aynı kelimenin ikinci yanlışı tekrar kaydedilmedi',await page.evaluate(()=>{const g=currentGameInstance; const m=[...g.missed.values()][0]; return {en:m.en,id:m.id,ayni:WordStore.getAllWords().filter(x=>x.en===m.en).map(x=>x.id)};}));
  await page.waitForTimeout(600); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await page.evaluate(()=>{const g=currentGameInstance; g.resumeClock(); g.endTime=Date.now()-1;}); await page.waitForTimeout(400);
  const end=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(/Süre Doldu/.test(end)&&end.includes(wrong.tr),'bitiş ekranı: kaçırılan kelimeler tüm anlamlarıyla');
  await page.screenshot({path:OUT+'g_ta_end.png'});
  ok(await page.evaluate(()=>!!JSON.parse(localStorage.getItem('time_attack_best_v1')||'{}')[30]),'rekor kaydedildi');
  await page.click('#ta-study'); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>currentGameInstance instanceof ReviewCenterGame && currentGameInstance.words.length===1),'"Kaçırdıklarımı Çalış" Tekrar Merkezini yalnızca kaçırılanlarla açtı');
  await page.evaluate(()=>closeGame());

  // 6) Arena: para etiketleri kesilmiyor
  await page.evaluate(()=>{});
  const arena=await page.evaluate(()=>{const all=WordStore.getAllWords(); const g=new WordArenaGame(); g.t=0;g.asked=0;g.repeats=[]; g.pickWord=()=>all.find(w=>w.tr==='sonuç olarak, bu nedenle, dolayısıyla'); return g.makeQuestion(3,false).options.map(o=>o.text);});
  ok(Array.isArray(arena)&&arena.includes('sonuç olarak, bu nedenle, dolayısıyla'),'Arena: para etiketinde anlamın tamamı',arena);

  // 7) Tüm oyunlar hatasız açılıyor
  for(const g of cards){ await page.evaluate(g=>launchGame(g),g); await page.waitForTimeout(g==='step-by-step-lessons'?1200:300); await page.evaluate(()=>closeGame()); }
  ok(errs.length===0,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close();
})();
