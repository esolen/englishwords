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

  await G(()=>launchGame('fill-blanks')); await p.click('#fb-practice-btn'); await p.waitForTimeout(900);
  const a=await G(()=>{const g=currentGameInstance; return {n:g.queue.length,phase:g.phase,sent:g.words.filter(w=>SentenceBank.get(w)).length,cov:WordStore.getWords().filter(w=>SentenceBank.get(w)).length,bank:SentenceBank.map.size};});
  ok(a.n===15&&a.sent===15&&a.phase==='play'&&a.cov>=570,'15 soru, hepsi cümleli; kütüphanede karşılık',a);
  // tüm cümleler: soru üretimi
  const all=await G(()=>{const g=currentGameInstance,bad=[]; for(const w of WordStore.getWords()){ if(!SentenceBank.get(w)) continue; const q=g._buildQuestion({word:w,repeat:0}); const h=g._sentenceHtml(q);
    if(q.options.length!==4||new Set(q.options.map(o=>o.text)).size!==4||q.options.filter(o=>o.correct).length!==1||!h.includes('blank-placeholder')) bad.push(w.en); if(h.toLowerCase().includes('>'+q.answer.toLowerCase()+'<')) bad.push('sızıntı '+w.en);} return bad;});
  ok(all.length===0,'577 cümlenin hepsi: 4 farklı şık, 1 doğru, cevap sızmıyor',all);
  const fix=(en)=>p.evaluate(en=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>x.en===en); g.queue[g.index]={word:w,repeat:0}; g.render();},en);
  // aşama: Biliyor → Bağlamda
  await G(()=>{WordProgress.map.set('delay',Object.assign(WordProgress._blank(),{stage:2,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'}));});
  await fix('delay'); await p.waitForTimeout(500); await p.screenshot({path:OUT+'fb_q.png'});
  ok(await G(()=>{const e=new KeyboardEvent('keydown',{key:'1',ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented&&!currentGameInstance.locked;}),'Ctrl+1 engellenmez');
  await p.click('#blank-options-container [data-correct="true"]'); await p.waitForTimeout(200); await p.screenshot({path:OUT+'fb_fly.png'}); await p.waitForTimeout(800); await p.screenshot({path:OUT+'fb_right.png'});
  ok(await G(()=>WordProgress.get({en:'delay'}).stage===3&&document.getElementById('blank-placeholder').textContent==='delay'&&/geciktirebilir/.test(document.getElementById('fb3d-info').textContent)&&/Bağlamda/.test(document.getElementById('fb3d-info').textContent)),'cümlede doğru → Bağlamda aşaması + çeviri');
  await p.waitForTimeout(1500); ok(await G(()=>currentGameInstance.index===0),'cümle sorusunda Devam beklenir');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.index===1),'Enter tek soru ilerletir');
  // ipucu → context sayılmaz
  await G(()=>{WordProgress.map.set('escape',Object.assign(WordProgress._blank(),{stage:2,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'}));});
  await fix('escape'); await p.keyboard.press('h'); await p.waitForTimeout(150); ok(await G(()=>/tünel kazarak/.test(document.getElementById('fb3d-info').textContent)),'H ile ipucu: cümlenin Türkçesi'); await p.screenshot({path:OUT+'fb_hint.png'});
  await p.click('#blank-options-container [data-correct="true"]'); await p.waitForTimeout(700); ok(await G(()=>WordProgress.get({en:'escape'}).stage===2),'ipucuyla doğru Bağlamda sayılmaz'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  // cümle başı boşluk + yanlış
  await G(()=>WordStore.recordSuccess(WordStore.getWords().find(x=>x.en==='apart from').id,'fill-blanks','practice')); await fix('apart from'); await p.waitForTimeout(450); const len=await G(()=>currentGameInstance.queue.length);
  await p.click('#blank-options-container [data-correct="false"]'); await p.waitForTimeout(600); await p.screenshot({path:OUT+'fb_wrong1.png'}); await p.waitForTimeout(1200); await p.screenshot({path:OUT+'fb_wrong.png'});
  ok(await p.evaluate(len=>{const g=currentGameInstance,t=document.getElementById('fb3d-info').textContent; return document.getElementById('blank-placeholder').textContent==='Apart from'&&/Senin seçtiğin/.test(t)&&g.queue.length===len+1&&g.queue[g.index+4].repeat===1&&g.q.word.wrongCount===1;},len),'yanlış: doğru blok büyük harfle oturur, seçilenin anlamı, 4 soru sonra tekrar');
  await p.keyboard.press('Enter');
  while(await G(()=>currentGameInstance.phase==='play')){ const i=await G(()=>currentGameInstance.index); await p.click('#blank-options-container [data-correct="true"]'); await p.waitForFunction(()=>currentGameInstance.awaitingContinue); await p.keyboard.press('Enter'); await p.waitForFunction(n=>currentGameInstance.index>n,i); }
  await p.waitForTimeout(900); await p.screenshot({path:OUT+'fb_done.png'});
  ok(await G(()=>currentGameInstance.results.length===15&&currentGameInstance.fixed.size===1),'bitiş: 15 kelime, 1 düzeltildi');
  await p.click('#blank-retry-btn'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.queue.length===1&&currentGameInstance.q.word.en==='apart from'),'kaçırdıklarımı tekrar et');
  // cevap uçarken çıkış
  await p.click('#blank-options-container [data-correct="true"]'); await p.waitForTimeout(80); await G(()=>{closeGame(); launchGame('matching');}); await p.waitForTimeout(1200);
  ok(await G(()=>!document.querySelector('.fb3d,.fb3d-fly')),'uçuş sırasında çıkınca başka oyunun üstüne yazmaz'); await G(()=>closeGame());
  // cümle dosyası yüklenemezse
  const n=await page(b,{viewport:{width:1000,height:900},serviceWorkers:'block'}); await n.route('**/sentences.json',r=>r.abort()); await login(n,'ayse','Ayse12345'); await n.waitForTimeout(1000); await n.evaluate(()=>launchGame('fill-blanks')); await n.click('#fb-practice-btn'); await n.waitForTimeout(600);
  ok(await n.evaluate(()=>currentGameInstance.q&&currentGameInstance.q.kind==='meaning'&&currentGameInstance.queue.length===15),'cümleler yüklenemezse anlamdan sorar'); await n.screenshot({path:OUT+'fb_mean.png'}); await n.close();
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1000);
  await m.evaluate(()=>launchGame('fill-blanks')); await m.click('#fb-practice-btn'); await m.waitForTimeout(800);
  await m.evaluate(()=>{const g=currentGameInstance; g.queue[0]={word:WordStore.getWords().find(x=>x.en==='moderate'),repeat:0}; g.render(); window.scrollTo(0,0);}); await m.waitForTimeout(700); await m.screenshot({path:OUT+'fb_ph.png'});
  const bt=await m.evaluate(()=>Math.round([...document.querySelectorAll('.mc3d-key')].pop().getBoundingClientRect().bottom)); ok(bt<=664,'telefonda uzun cümle + 4 şık sığar',bt);
  await m.tap('#blank-options-container [data-correct="false"]'); await m.waitForTimeout(1900); await m.screenshot({path:OUT+'fb_ph_wrong.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('fb3d-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight&&document.documentElement.scrollWidth<=innerWidth+1;}),'telefonda Devam görünür, taşma yok');
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
