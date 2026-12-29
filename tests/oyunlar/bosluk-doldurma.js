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
  for(let i=0;i<dict.length;i+=400) await fetch('http://localhost:'+process.env.PORT+'/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict.slice(i,i+400)})});
  await post('register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForTimeout(1500);
  p.setDefaultTimeout(6000); const G=f=>p.evaluate(f);

  // yeni ekranda çift dokunuş koruması: gerçek tıklama 400 ms bekler
  await G(()=>launchGame('fill-blanks')); await p.waitForTimeout(450); await p.click('#fb-practice-btn'); await p.waitForTimeout(900);
  // DOM'da doğru şık işareti yoktur: test doğrusunu oyunun kendi verisinden bulur
  const pick=(ok,pg=p)=>pg.evaluate(ok=>document.querySelector('#blank-options-container [data-i="'+currentGameInstance.q.options.findIndex(o=>!!o.correct===ok)+'"]').click(),ok);
  const a=await G(()=>{const g=currentGameInstance; return {n:g.queue.length,phase:g.phase,sent:g.words.filter(w=>SentenceBank.get(w)).length,cov:WordStore.getWords().filter(w=>SentenceBank.get(w)).length,bank:SentenceBank.map.size};});
  ok(a.n===15&&a.sent===15&&a.phase==='play'&&a.cov>=570,'15 soru, hepsi cümleli; kütüphanede karşılık',a);
  // tüm cümleler: soru üretimi
  const all=await G(()=>{const g=currentGameInstance,bad=[]; for(const w of WordStore.getWords()){ if(!SentenceBank.get(w)) continue; const q=g._buildQuestion({word:w,repeat:0}); const h=g._sentenceHtml(q);
    if(q.options.length!==4||new Set(q.options.map(o=>o.text)).size!==4||q.options.filter(o=>o.correct).length!==1||!(h.includes('ls-gap'))) bad.push(w.en); if(h.toLowerCase().includes('>'+q.answer.toLowerCase()+'<')) bad.push('sızıntı '+w.en);} return bad;});
  ok(all.length===0,'577 cümlenin hepsi: 4 farklı şık, 1 doğru, cevap sızmıyor',all);
  ok(await G(()=>!document.querySelector('#game-stage [data-correct], #game-stage .correct, #game-stage .ls-tr')&&new Set([...document.querySelectorAll('#blank-options-container button')].map(b=>b.getAttributeNames().sort().join()+'|'+b.className)).size===1),'cevaptan önce DOM\'da cevap izi yok');
  const fix=(en)=>p.evaluate(en=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>x.en===en); g.queue[g.index]={word:w,repeat:0}; g.render();},en);
  // aşama: Biliyor → Bağlamda
  await G(()=>{WordProgress.map.set('delay',Object.assign(WordProgress._blank(),{stage:2,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'}));});
  await fix('delay'); await p.waitForTimeout(500); await p.screenshot({path:OUT+'fb_q.png'});
  ok(await G(()=>{const e=new KeyboardEvent('keydown',{key:'1',ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented&&!currentGameInstance.locked;}),'Ctrl+1 engellenmez');
  await pick(true); await p.waitForTimeout(600); await p.screenshot({path:OUT+'fb_right.png'});
  ok(await G(()=>WordProgress.get({en:'delay'}).stage===3&&document.querySelector('.mq-word h1 b').textContent==='delay'&&/geciktirebilir/.test(document.querySelector('.ls-tr').textContent)&&/Bağlamda/.test(document.getElementById('fb-ask').textContent)&&!!document.getElementById('fb-continue')),'cümlede doğru → Bağlamda aşaması + çeviri + Devam');
  ok(await G(()=>{const n=document.querySelector('#fb-page h1 .fb-note'),c=document.querySelector('.fb-card'),i=String(currentGameInstance.q.options.findIndex(o=>o.correct)),bg=e=>getComputedStyle(e).backgroundImage+getComputedStyle(e).backgroundColor; return n.dataset.not===i&&c.dataset.not===i&&!document.querySelector('.ls-gap,.mq-opt')&&!n.getAnimations().length&&c.querySelector('.mn').textContent===currentGameInstance.q.word.tr&&getComputedStyle(document.querySelector('.ls-tr p')).fontSize===getComputedStyle(document.querySelector('#fb-page h1')).fontSize&&!document.querySelector('.fb').textContent.includes('Seviye');}),'doğru not hemen boşlukta, büyük notta anlamların tamamı, iki cümle aynı boyda');
  await p.waitForTimeout(1500); ok(await G(()=>currentGameInstance.index===0),'cümle sorusunda Devam beklenir');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.index===1),'Enter tek soru ilerletir');
  // başlangıç düzeyi: tanınmayan kelimede Türkçesi kendiliğinden açık; seviye 3 ve üstünde kapalı
  { const help=async(L)=>{await p.evaluate(L=>{LevelFocus.level=L;WordProgress.map.delete('escape')},L); await fix('escape'); await p.waitForTimeout(100); return G(()=>!document.getElementById('fb-hint')&&/tünel/.test(document.getElementById('fb-help').textContent));};
    const h1=await help(1), h3=await help(3); ok(h1&&!h3,'cümlenin Türkçesi yalnızca başlangıç düzeyinde kendiliğinden görünür',[h1,h3]); await G(()=>{LevelFocus.level=0}); }
  // ipucu → context sayılmaz
  await G(()=>{WordProgress.map.set('escape',Object.assign(WordProgress._blank(),{stage:2,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'}));});
  await fix('escape'); await p.keyboard.press('h'); await p.waitForTimeout(150); ok(await G(()=>/tünel kazarak/.test(document.getElementById('fb-help').textContent)&&!document.getElementById('fb-hint')),'H ile ipucu: cümlenin Türkçesi'); await p.screenshot({path:OUT+'fb_hint.png'});
  await pick(true); await p.waitForTimeout(700); ok(await G(()=>WordProgress.get({en:'escape'}).stage===2),'ipucuyla doğru Bağlamda sayılmaz'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  // cümle başı boşluk + yanlış
  await G(()=>WordStore.recordSuccess(WordStore.getWords().find(x=>x.en==='apart from').id,'fill-blanks','practice')); await fix('apart from'); await p.waitForTimeout(450); const len=await G(()=>currentGameInstance.queue.length);
  await pick(false); await p.waitForTimeout(300); await p.screenshot({path:OUT+'fb_wrong1.png'}); await p.waitForSelector('#fb-why'); await p.waitForTimeout(500); await p.screenshot({path:OUT+'fb_wrong.png'});
  ok(await p.evaluate(len=>{const g=currentGameInstance,t=document.getElementById('fb-why').textContent; return document.querySelector('#fb-page h1 .fb-note').textContent==='Apart from'&&document.querySelector('.fb-word b').textContent==='apart from'&&document.querySelector('.fb-card .mn').textContent===g.q.word.tr&&/Yanlış\. Seçtiğiniz/.test(t)&&/Bu turda bir daha sorulacak/.test(document.getElementById('fb-ask').textContent)&&g.queue.length===len+1&&g.queue[g.index+4].repeat===1&&g.q.word.wrongCount===1;},len),'yanlış: doğrusu, cümle büyük harfle, seçilen, 4 soru sonra tekrar');
  await p.keyboard.press('Enter');
  while(await G(()=>currentGameInstance.phase==='play')){ const i=await G(()=>currentGameInstance.index); await pick(true); await p.waitForFunction(()=>currentGameInstance.awaitingContinue); await p.keyboard.press('Enter'); await p.waitForFunction(n=>currentGameInstance.index>n,i); }
  await p.waitForTimeout(900); await p.screenshot({path:OUT+'fb_done.png'});
  ok(await G(()=>currentGameInstance.results.length===15&&currentGameInstance.fixed.size===1),'bitiş: 15 kelime, 1 düzeltildi');
  ok(await G(()=>document.querySelectorAll('.fb-board .bos').length===1&&document.querySelectorAll('.fb-board [data-not]').length===14&&document.getElementById('fb-score').textContent==='14/15'&&/İlk seferde bildiğiniz/.test(document.getElementById('fb-score').nextElementSibling.textContent)&&!!document.getElementById('fb-home-btn')&&!!document.getElementById('blank-new-btn')),'sonuç ekranı: 14/15 ve üç düğme');
  await p.waitForTimeout(450); await p.click('#blank-retry-btn'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.queue.length===1&&currentGameInstance.q.word.en==='apart from'),'kaçırdıklarımı tekrar et');
  // açıklama beklenirken çıkış
  await pick(false); await p.waitForTimeout(80); await G(()=>{closeGame(); launchGame('matching');}); await p.waitForTimeout(1200);
  ok(await G(()=>!document.querySelector('.fb, #fb-why')),'açıklama beklerken çıkınca başka oyunun üstüne yazmaz'); await G(()=>closeGame());
  // cümle dosyası yüklenemezse
  const n=await page(b,{viewport:{width:1000,height:900},serviceWorkers:'block'}); await n.route('**/sentences.json',r=>r.abort()); await login(n,'ayse','Ayse12345'); await n.waitForTimeout(1000); await n.evaluate(()=>launchGame('fill-blanks')); await n.waitForTimeout(450); await n.click('#fb-practice-btn'); await n.waitForTimeout(600);
  ok(await n.evaluate(()=>currentGameInstance.q&&currentGameInstance.q.kind==='meaning'&&currentGameInstance.queue.length===15),'cümleler yüklenemezse anlamdan sorar'); await n.screenshot({path:OUT+'fb_mean.png'});
  { const yer=()=>n.evaluate(()=>[...document.querySelectorAll('.mq-opt')].map(b=>b.offsetTop+','+b.offsetHeight).join()), y0=await yer(); await pick(true,n); await n.waitForTimeout(100);
    ok(await n.evaluate(()=>document.querySelector('.fb-row .fb-note').textContent===currentGameInstance.q.word.en&&!document.querySelector('.ls-gap'))&&y0===await yer(),'anlam sorusu: not boşluğa yapışır, öteki notlar yerinden oynamaz'); await n.waitForFunction(()=>currentGameInstance.index===1); } await n.close();
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1000);
  await m.evaluate(()=>launchGame('fill-blanks')); await m.waitForTimeout(450); await m.setViewportSize({width:360,height:640}); await m.click('[data-size="60"]'); await m.screenshot({path:OUT+'fb-soru-sayisi.png'});
  ok(await m.evaluate(()=>{const s=document.querySelector('[data-size="60"]'),t=document.querySelector('[data-timed="1"]');return s.getAttribute('aria-pressed')==='true'&&t.getAttribute('aria-pressed')==='true'&&document.documentElement.scrollWidth<=innerWidth;}),'soru sayısı seçilir, süre seçimi bozulmaz'); await m.click('#fb-practice-btn'); await m.waitForSelector('#blank-options-container');
  ok(await m.evaluate(()=>currentGameInstance.queue.length===60&&new Set(currentGameInstance.queue.map(e=>e.word.id)).size===60),'60 soruluk alıştırma, hepsi ayrı kelime'); await m.evaluate(()=>{closeGame();localStorage.removeItem('fb_size_v1');}); await m.waitForTimeout(500); await m.setViewportSize({width:390,height:664});
  await m.evaluate(()=>launchGame('fill-blanks')); await m.waitForTimeout(450); await m.click('#fb-practice-btn'); await m.waitForTimeout(800);
  await m.evaluate(()=>{const g=currentGameInstance; g.queue[0]={word:WordStore.getWords().find(x=>x.en==='moderate'),repeat:0}; g.render(); window.scrollTo(0,0);}); await m.waitForTimeout(700); await m.screenshot({path:OUT+'fb_ph.png'});
  const bt=await m.evaluate(()=>Math.round([...document.querySelectorAll('#blank-options-container button')].pop().getBoundingClientRect().bottom)); ok(bt<=664,'telefonda uzun cümle + 4 şık sığar',bt);
  // çift dokunuş: şıkka art arda dokunmak açıklamayı atlatmaz
  const mid=s=>m.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2];},s);
  const wrongI=await m.evaluate(()=>currentGameInstance.q.options.findIndex(o=>!o.correct)); const at=await mid(`#blank-options-container [data-i="${wrongI}"]`);
  await m.waitForTimeout(450); await m.touchscreen.tap(...at); await m.waitForTimeout(150); await m.touchscreen.tap(...at); await m.waitForSelector('#fb-why'); await m.touchscreen.tap(...(await mid('#fb-continue'))); await m.waitForTimeout(200); await m.screenshot({path:OUT+'fb_ph_wrong.png'});
  ok(await m.evaluate(()=>currentGameInstance.index===0&&!!document.getElementById('fb-why')),'çift dokunuş açıklamayı atlatmaz');
  ok(await m.evaluate(()=>{const r=document.getElementById('fb-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight&&document.documentElement.scrollWidth<=innerWidth+1;}),'telefonda Devam görünür, taşma yok');
  await m.waitForTimeout(450); const go=await mid('#fb-continue'); await m.touchscreen.tap(...go); await m.waitForTimeout(150); await m.touchscreen.tap(...go); await m.waitForTimeout(200);
  ok(await m.evaluate(()=>currentGameInstance.index===1&&!currentGameInstance.locked),'Devam\'a çift dokunuş sonraki soruyu cevaplamaz');
  ok(await m.evaluate(()=>{const g=currentGameInstance; window.dispatchEvent(new KeyboardEvent('keydown',{key:'1',repeat:true,cancelable:true})); return !g.locked;}),'basılı tutulan tuş cevap sayılmaz');

  // yerleşim ölçümü: yatay taşma, kesilme, üst üste binme, 44px'ten küçük ya da ekran dışındaki sabit düğme
  const olc=pg=>pg.evaluate(()=>{const out=[],root=document.getElementById('mq'); const conf=document.getElementById('me-confirm'),scope=conf&&!conf.hidden?conf:root;
    const vis=e=>{const r=e.getBoundingClientRect(); return r.width&&r.height&&getComputedStyle(e).visibility!=='hidden';};
    for(const e of scope.querySelectorAll('*')){ if(!vis(e)||e.closest('svg,.me-map')) continue; const r=e.getBoundingClientRect(),n=(e.id||e.className||e.tagName);
      if(r.right>innerWidth+1||r.left<-1) out.push('taşma '+n);
      // yuvarlak düğme satır sonunda bilerek 10px dışarı taşar (.mq-ask, .mq-line)
      if(!/^(SPAN|B|EM|I)$/.test(e.tagName)&&!e.matches('.mq-ask,.mq-line')&&e.clientWidth&&e.scrollWidth>e.clientWidth+1) out.push('kesilme '+n);
      if(e.tagName==='BUTTON'&&(r.width<43.5||r.height<43.5)) out.push('küçük '+n+' '+Math.round(r.width)+'x'+Math.round(r.height)); }
    for(const e of document.querySelectorAll('#me-map button')){const r=e.getBoundingClientRect(); if(r.width<43.5||r.height<43.5) out.push('küçük harita');}
    const fixed=[...scope.querySelectorAll('button')].filter(b=>vis(b)&&!b.closest('.mq-page,.mq-word,.mq-why,.mq-opts,.me-map'));
    for(const b of fixed){const r=b.getBoundingClientRect(); if(r.top<-1||r.bottom>innerHeight+1) out.push('ekran dışı '+(b.id||b.textContent));}
    const box=[...fixed,...[...scope.querySelectorAll('.mq-word,.mq-why,.mq-opts,.mq-page,.me-map,.me-top,.me-legend,.me-nav,.ls-foot')].filter(vis)];
    box.forEach((a,i)=>box.slice(i+1).forEach(c=>{ if(a.contains(c)||c.contains(a)) return; const x=a.getBoundingClientRect(),y=c.getBoundingClientRect(); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1) out.push('üst üste '+(a.id||a.className)+' / '+(c.id||c.className)); }));
    return out;});
  const BOYUT=[[320,568,0],[360,640,0],[390,780,0],[320,568,21],[390,780,21]];
  const boyutla=async(pg,[w,h,f])=>{await pg.setViewportSize({width:w,height:h}); await pg.evaluate(f=>{document.documentElement.style.fontSize=f?f+'px':''; const g=currentGameInstance; if(g&&g.root){const l=document.getElementById('me-options'); if(l) g._fitQuestion(); else g.fit();}},f); await pg.waitForTimeout(350);};
  // boyutlar: soru (uzun cümle), ipucu, doğru, yanlış, seçim, sonuç
  for(const s of BOYUT){ const ad=s.join('x');
    const soru=()=>m.evaluate(()=>{const g=currentGameInstance; g._clearTimers(); g.phase='play'; g.index=0; g.queue[0]={word:WordStore.getWords().find(x=>x.en==='moderate'),repeat:0}; g.render();});
    await soru(); await boyutla(m,s); let r=await olc(m); ok(!r.length,ad+' soru',r); await m.screenshot({path:OUT+'fb_'+ad+'.png'});
    await m.evaluate(()=>currentGameInstance._hint()); r=await olc(m); ok(!r.length,ad+' ipuçlu soru',r);
    await pick(true,m); await m.waitForTimeout(400); r=await olc(m); ok(!r.length,ad+' doğru',r);
    await soru(); await pick(false,m); await m.waitForSelector('#fb-why'); await m.waitForTimeout(400); r=await olc(m); ok(!r.length,ad+' yanlış',r);
    await m.evaluate(()=>currentGameInstance.renderComplete()); r=await olc(m); ok(!r.length,ad+' alıştırma sonucu',r);
    await m.evaluate(()=>{closeGame(); launchGame('fill-blanks');}); await m.waitForSelector('#fb-exam-btn:not([disabled])'); await boyutla(m,s); r=await olc(m); ok(!r.length,ad+' seçim ekranı',r);
    await m.evaluate(()=>document.getElementById('fb-practice-btn').click()); await m.waitForSelector('#blank-options-container'); }
  // telefon döndürülünce yazılar yeniden sığdırılır (cevaptan önce ve sonra); oyun kapanınca dinlenmez
  { await m.evaluate(()=>{document.documentElement.style.fontSize='';}); const dondu=[];
    for(const an of ['soru','yanlış']){ await m.setViewportSize({width:390,height:780}); await m.evaluate(()=>{const g=currentGameInstance; g._clearTimers(); g.phase='play'; g.index=0; g.queue[0]={word:WordStore.getWords().find(x=>x.en==='moderate'),repeat:0}; g.render();});
      if(an==='yanlış'){ await pick(false,m); await m.waitForSelector('#fb-why'); }
      const boy=()=>m.evaluate(()=>{const e=document.getElementById('fb-page'),o=document.querySelector('.mq-opts'); return [e.style.getPropertyValue('--s'),e.scrollHeight-e.clientHeight>1,o?o.style.getPropertyValue('--h')+o.style.getPropertyValue('--w'):''].join();}), a=await boy();
      await m.setViewportSize({width:780,height:390}); await m.waitForTimeout(200); const y=await boy(), y2=await m.evaluate(()=>{const g=currentGameInstance; g.size=g.high=0; g.fit();}).then(boy);
      await m.setViewportSize({width:390,height:780}); await m.waitForTimeout(200); const c=await boy(); dondu.push([an,a,y,y2,c]); }
    ok(dondu.every(([,a,y,y2,c])=>y===y2&&y!==a&&!a.includes('true')&&!c.includes('true')),'telefon döndürülünce yazı yeniden sığdırılır',dondu); }
  // çeviride satır sonuna gelen boyalı sözcük (3 px dışarı taşar) yazıyı boşuna küçültmez
  ok(await m.evaluate(()=>{const g=currentGameInstance; g.phase='play'; g.queue[0]={word:WordStore.getWords().find(x=>x.en==='delay'),repeat:0}; g.render(); g._answerPage('Doğru'); const e=document.getElementById('fb-page'),t=document.querySelector('.ls-tr p'); g.size=24; e.style.setProperty('--s','24px');
    t.innerHTML='<b>geciktirebilir</b>'; const r=document.createRange(); r.selectNodeContents(t.firstChild.firstChild); t.style.width=Math.ceil(r.getBoundingClientRect().width)+'px'; const over=t.scrollWidth-t.clientWidth; g.fit(); return over>1&&over<=4&&e.style.getPropertyValue('--s')==='24px';}),'satır sonundaki boyalı sözcük yazıyı küçültmez');
  // zorlu kelimede doğrudan sonra düğme gelir: yeri baştan ayrıldığı için notlar oynamaz (küçük ekran, uzayan anlamlar)
  { await m.setViewportSize({width:320,height:568}); const oynadi=await m.evaluate(()=>{const g=currentGameInstance,out=[],get=SentenceBank.get,w=WordStore.getWords()[0],tr=w.tr,wc=w.wrongCount; g._later=()=>{}; SentenceBank.get=()=>null; w.wrongCount=3;
      const yer=()=>{const o=document.querySelector('.mq-opts'); o.classList.remove('mq-enter'); return Math.round(o.getBoundingClientRect().top)+' '+[...o.children].map(b=>b.offsetTop+','+b.offsetHeight).join('|');};
      for(let n=1;n<=14;n++){ w.tr=Array(n).fill('anlam deneme').join(', '); g.phase='play'; g.index=0; g.queue[0]={word:w,repeat:0}; g.render(); const a=yer(); g._right('Doğru · Biliyor aşamasına geçti'); const z=yer(); if(a!==z||!document.querySelector('#fb-hard .learned-hard-btn')) out.push([n,a,z]); }
      w.tr=tr; w.wrongCount=wc; SentenceBank.get=get; delete g._later; return out;}); ok(!oynadi.length,'zorlu kelimede düğme gelince notlar oynamaz',oynadi); }
  // boşluk en uzun şık kadardır, not aynı yere oturur: cevaplanınca cümle satır değiştirmez
  { const kaydi=await m.evaluate(async()=>{ await document.fonts.load('700 26px Literata'); const g=currentGameInstance, get=SentenceBank.get, w=WordStore.getWords()[0], out=[]; g._later=()=>{};
      const yer=()=>[...document.querySelectorAll('.fb-page h1 span[lang=en]')].flatMap(e=>[...e.childNodes].filter(n=>n.nodeType===3).flatMap(n=>{const r=document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()].map(c=>Math.round(c.left/3)+','+Math.round(c.width/3));})).join('|');
      for(const [cevap,...yan] of [['aim','responsibility','go','sun'],['responsibility','aim','go','sun'],['take part in','go','sun','aim']]) for(const t of ['We should _ if we want to finish this work before the end of the year.','_ was the first thing they thought about.']){
        SentenceBank.get=()=>({no:0,text:t,tr:'Deneme cümlesi.',distractors:yan,answer:cevap}); g.phase='play'; g.index=0; g.queue[0]={word:w,repeat:0}; g.render(); const a=yer(), s=document.querySelector('.fb-page').style.getPropertyValue('--s'), b=document.querySelector('.fb-page .ls-gap'); if(!b){out.push('boşluk yok');continue;} g._right('Doğru'); if(s===document.querySelector('.fb-page').style.getPropertyValue('--s')&&a!==yer())out.push([cevap,t,a,yer()]); }
      SentenceBank.get=get; delete g._later; return out;}); ok(!kaydi.length,'cevaplanınca cümle yerinden oynamaz',kaydi); }
  await m.evaluate(()=>{window.FB=currentGameInstance; window.FITS=0; FB.fit=()=>{FITS++;}; closeGame(); window.dispatchEvent(new Event('resize'));}); ok(await m.evaluate(()=>FITS===0),'oyun kapanınca ekran boyu dinlenmez');
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
