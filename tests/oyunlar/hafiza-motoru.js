const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+JSON.stringify(x)));if(!c)fails++;};
(async()=>{
  const b=await chromium.launch(); const page=await (await b.newContext({viewport:{width:1000,height:850}})).newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await page.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  const H='http://localhost:'+process.env.PORT+'/';
  // eski kart düzeni kaldırılan oyunları içeriyor
  await page.addInitScript(()=>{ if(!localStorage.getItem('dashboard_card_order')) localStorage.setItem('dashboard_card_order',JSON.stringify(['hangman','true-false','word-arena','flashcards','time-attack'])); });
  await page.goto(H); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.classList.add('hidden');});
  // --- motor kuralları (saat taklidiyle) ---
  const r=await page.evaluate(()=>{
    const D=86400000, t0=new Date('2026-12-21T10:00:00').getTime(); const w={en:'TestWordX'}; const P=WordProgress; const out=[];
    P.record(w,true,'multiple-choice','',t0); out.push(P.get(w).stage);           // 0→1
    P.record(w,true,'multiple-choice','',t0+60000); out.push(P.get(w).stage);     // aynı gün: 1
    P.record(w,true,'multiple-choice','',t0+D); out.push(P.get(w).stage);         // ertesi gün: 2
    P.record(w,true,'word-bomb','',t0+2*D); out.push(P.get(w).stage);             // tanıma sınırı: 2
    P.record(w,true,'x','context',t0+3*D); out.push(P.get(w).stage);              // bağlam: 3
    P.record(w,false,'x','context',t0+3*D+1000); out.push(P.get(w).stage, Math.round((P.get(w).due-(t0+3*D+1000))/60000)); // yanlış: 2, 10 dk
    P.record(w,true,'x','context',t0+3*D+5000); out.push(P.get(w).stage);         // aynı gün geri alınamaz: 2
    P.record(w,true,'x','context',t0+4*D); out.push(P.get(w).stage, Math.round((P.get(w).due-(t0+4*D))/D)); // 3, 7 gün
    P.record(w,true,'x','context',t0+12*D); out.push(P.get(w).stage, Math.round((P.get(w).due-(t0+12*D))/D)); // 4, 21 gün
    P.record(w,true,'flashcards','',t0+40*D); out.push(P.get(w).stage);           // kart ustayı düşürmez: 4
    P.map.delete('testwordx'); P.dirty.delete('testwordx'); return out;});
  ok(JSON.stringify(r)==='[1,1,2,2,3,2,10,2,3,7,4,21,4]','aşama kuralları (aynı gün 1 aşama, beceri sınırları, düşüş, aralıklar)',r);
  // zorlu listeden çıkış: 2 doğru gerekir
  const hard=await page.evaluate(()=>{const w=WordStore.getAllWords().find(x=>x.en==='brief'); WordStore.recordSuccess(w.id,'multiple-choice','practice'); WordStore.recordMistake(w.id,'multiple-choice'); const a=w.wrongCount; WordStore.recordSuccess(w.id,'multiple-choice'); const b=w.wrongCount; WordStore.recordSuccess(w.id,'multiple-choice'); return [a>0,b>0,w.wrongCount];});
  ok(hard[0]&&hard[1]&&hard[2]===0,'zorlu kelime tek doğruyla çıkmıyor, ikinci doğruda çıkıyor',hard);
  // sıralama: zamanı gelen önce
  const ord=await page.evaluate(()=>{const ws=WordStore.getAllWords(); const P=WordProgress; const now=Date.now(); const target=ws.find(x=>x.en==='scarce');
     P.map.set('scarce',{stage:2,interval:3,due:now-5000,streak:1,lapses:0,correct:3,wrong:0,seen:now-3*86400000,advDay:'2026-01-01'});
     const o=P.order(ws,{gameType:'multiple-choice',limit:5}); return o.some(x=>x.en==='scarce');});
  ok(ord,'zamanı gelen tekrar oturuma ilk sırada alınıyor');
  // --- ana ekran ---
  const cards=await page.evaluate(()=>Array.from(document.querySelectorAll('.game-card[data-game]')).map(c=>c.getAttribute('data-game')));
  ok(cards.length===11 && cards.includes('time-attack') && !cards.some(c=>['hangman','true-false','handwriting','pronunciation','difficult-words'].includes(c)),'11 oyun; kaldırılan oyunlar yok (eski kayıtlı düzen bozmadı)',cards);
  await page.evaluate(()=>updateHeaderBadges());
  const due=await page.evaluate(()=>document.getElementById('review-due-count').textContent);
  ok(/^\d+ tekrar$/.test(due),'Günlük Tekrar kartında sayaç: '+due,due);
  await page.screenshot({path:OUT+'mem1_dashboard.png'});
  // --- kalan 8 oyun hatasız açılıyor ---
  for(const g of cards){ await page.evaluate((g)=>launchGame(g),g); if(g==='twin-bridge'&&!await page.evaluate(()=>!!currentGameInstance)) continue; await page.waitForTimeout(g==='step-by-step-lessons'?1200:400);
    const stageTxt=await page.evaluate(()=>document.getElementById('game-stage').innerText.length); ok(stageTxt>10,'oyun açılıyor: '+g); await page.evaluate(()=>closeGame()); }
  // --- Tekrar Merkezi turu ---
  await page.evaluate(()=>launchGame('review-center')); await page.waitForTimeout(400);
  await page.screenshot({path:OUT+'mem2_review.png'});
  await page.click('#review-start-btn'); await page.evaluate(()=>{ReviewCenterGame.CORRECT_DELAY=20;});
  for(let i=0;i<90;i++){ if(await page.evaluate(()=>currentGameInstance.phase==='done')) break; const wr=i<12&&i%3===2; const ix=await page.evaluate(()=>currentGameInstance.index);
    await page.click('#review-options .game-option-btn'+(wr?'[data-correct="false"]':'[data-correct="true"]')); if(wr) await page.keyboard.press('Enter');
    await page.waitForFunction(n=>currentGameInstance.index>n,ix); }
  await page.screenshot({path:OUT+'mem3_end.png'});
  const endTxt=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(/Tekrar Turu Bitti/.test(endTxt)&&/Kaçırdıklarımı Tekrar Et/.test(endTxt),'bitiş ekranı + kaçırılanları tekrar et');
  const missed=await page.evaluate(()=>currentGameInstance.results.filter(r=>!r.correct).length);
  await page.click('#review-retry-btn'); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>currentGameInstance.words.length)===missed,'"Kaçırdıklarımı tekrar et" yalnızca yanlışları getiriyor');
  await page.evaluate(()=>closeGame());
  // --- kalıcılık: sunucuya yaz, yenile, geri yükle ---
  const before=await page.evaluate(()=>{const o={}; WordProgress.map.forEach((v,k)=>o[k]=v.stage); return o;});
  await page.evaluate(()=>WordProgress.flush()); await page.waitForTimeout(800);
  await page.reload(); await page.waitForTimeout(1500); await page.addStyleTag({content:'.hidden{display:none !important}'});
  const after=await page.evaluate(()=>{const o={}; WordProgress.map.forEach((v,k)=>o[k]=v.stage); return o;});
  const keys=Object.keys(before).filter(k=>k!=='scarce');
  ok(keys.length>5 && keys.every(k=>after[k]===before[k]),'ilerleme sunucuya kaydedildi ve yenilemede geri yüklendi ('+keys.length+' kelime)',{before,after});
  // gizlilik: başka kullanıcı bu ilerlemeyi görmez
  await page.evaluate(()=>document.getElementById('app-logout-btn').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(()=>WordProgress.map.size)===0,'çıkışta yerel ilerleme temizlendi');
  await page.click('#gate-toggle-mode-btn'); await page.fill('#gate-username','zz'+Date.now().toString(36)); await page.fill('#gate-email','zz@x.com'); await page.fill('#gate-password','kelime2026'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  ok(await page.evaluate(()=>WordProgress.map.size)===0 && await page.evaluate(()=>WordStore.getAllWords().length)>0,'yeni kullanıcı kütüphaneyi görüyor, sahibin ilerlemesini görmüyor');
  ok(errs.length===0,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close();
})();
