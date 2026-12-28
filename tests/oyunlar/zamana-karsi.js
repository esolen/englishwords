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


  const fresh=async(x=p)=>{await x.evaluate(()=>{closeGame(); launchGame('time-attack');}); await x.waitForTimeout(450); await x.click('.ta-dur[data-duration="60"]'); await x.click('#ta-start'); await x.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000});};
  await G(()=>launchGame('time-attack')); await p.waitForTimeout(400); await p.screenshot({path:OUT+'ta_sel.png'});
  await p.waitForTimeout(450); await p.click('.ta-dur[data-duration="60"]'); ok(await G(()=>currentGameInstance.phase==='select'&&document.querySelector('.ta-dur.on').textContent==='60'),'süreye dokununca seçilir, tur Başla ile açılır'); await p.click('#ta-start'); await p.waitForTimeout(900); await p.screenshot({path:OUT+'ta_count.png'});
  await p.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000});
  ok(await G(()=>!document.querySelector('.ta canvas')&&!!document.getElementById('ta-water')),'2D: çizim tuvali yok, süre arkadaki sudur');
  await p.waitForTimeout(1300);
  const lev=()=>p.evaluate(()=>{const r=document.getElementById('ta-water').getBoundingClientRect(); return 1-r.top/innerHeight;});
  const q=await G(()=>{const g=currentGameInstance; return {t:document.getElementById('ta-word').innerText,en:g.q.word.en,n:document.querySelectorAll('#ta-options .mq-opt').length,left:g.timeLeftMs()};}); const lv=await lev();
  ok(q.t.includes(q.en)&&q.n===4&&q.left<59500&&Math.abs(lv-q.left/60000)<.03,'soru, 4 şık; su seviyesi kalan süre kadar',[q,lv]);
  await p.screenshot({path:OUT+'ta_q.png'});
  // basılı tuş
  const rep=await G(()=>{const g=currentGameInstance; const n=String(g.q.options.findIndex(o=>o.correct)+1); window.dispatchEvent(new KeyboardEvent('keydown',{key:n,repeat:true})); const a=g.q.locked; const e=new KeyboardEvent('keydown',{key:n,ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return [a,g.q.locked,e.defaultPrevented];});
  ok(!rep[0]&&!rep[1]&&!rep[2],'basılı tuş ve Ctrl+sayı cevap vermez',rep);
  // 9 doğru → çarpan 4, +2 sn yazısı görünür kalır
  for(let k=0;k<9;k++){ const i=await G(()=>currentGameInstance.q.options.findIndex(o=>o.correct)); await p.keyboard.press(String(i+1)); await p.waitForTimeout(330); if(k===4){ await p.waitForTimeout(250); ok(await G(()=>{const e=document.getElementById('ta-delta'); return e.textContent==='+2 sn'&&e.offsetWidth>10;}),'+2 sn yazısı sonraki soruda da görünür'); } }
  await p.waitForTimeout(400); const h=await G(()=>({m:document.getElementById('ta-mult').textContent,c:currentGameInstance.combo,s:currentGameInstance.score}));
  ok(h.m==='4 kat puan'&&h.c===9&&h.s===10+10+20+20+20+30+30+30+40,'seri çarpanı ve puan',h); await p.screenshot({path:OUT+'ta_hot.png'});
  // yanlış
  const w=await G(()=>{const g=currentGameInstance; const i=g.q.options.findIndex(o=>!o.correct); const r={en:g.q.word.en,tr:g.q.word.tr,c:g.q.options[i].word.en,ctr:g.q.options[i].word.tr,l:g.timeLeftMs()}; g.answer(i); return r;});
  await p.waitForTimeout(700); await p.screenshot({path:OUT+'ta_wrong.png'}); const l1=await G(()=>currentGameInstance.timeLeftMs()); await p.waitForTimeout(1500);
  const x=await G(()=>({t:document.getElementById('mq').innerText.replace(/\s*;\s*/g,'; '),l:currentGameInstance.timeLeftMs(),a:currentGameInstance.awaitingContinue}));
  ok(x.a&&x.l===l1&&Math.abs(w.l-3000-l1)<60&&x.t.includes(w.tr)&&x.t.includes(w.c)&&x.t.includes(w.ctr),'yanlış: süre durur, −3 sn, iki kelimenin anlamı, Devam bekler',{w,x});
  // Devam beklerken sekme gizlenip dönerse süre başlamaz
  const hid=v=>G(new Function(`Object.defineProperty(document,'hidden',{value:${v},configurable:true}); document.dispatchEvent(new Event('visibilitychange'));`));
  await hid(true); await hid(false); ok(await G(()=>currentGameInstance.pausedLeft!=null),'Devam beklerken sekme değişse de süre durur');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok(await G(()=>!currentGameInstance.awaitingContinue&&currentGameInstance.pausedLeft==null&&!document.getElementById('ta-explain')&&currentGameInstance.retryQueue.length===1),'Enter ile sürer');
  // arka plan
  await hid(true); const a1=await G(()=>currentGameInstance.timeLeftMs()); await p.waitForTimeout(900); await hid(false); const a2=await G(()=>currentGameInstance.timeLeftMs());
  ok(Math.abs(a1-a2)<60&&await G(()=>currentGameInstance.pausedLeft==null),'arka planda süre durur, dönünce akar',[a1,a2]);
  // geri gelen kelime
  let back=false; for(let k=0;k<5&&!back;k++){ const s=await G(()=>({en:currentGameInstance.q.word.en,i:currentGameInstance.q.options.findIndex(o=>o.correct)})); back=s.en===w.en; await p.keyboard.press(String(s.i+1)); await p.waitForTimeout(330);}
  ok(back&&await G(()=>currentGameInstance.fixed.size===1),'kaçırılan kelime geri geldi ve düzeltildi');
  // uzun anlam: blok büyür, metin kesilmez
  const lg=await G(()=>{const g=currentGameInstance; const w=[...WordStore.getAllWords()].sort((a,b)=>b.tr.length-a.tr.length)[0]; g.q={word:w,dir:'tr-to-en',locked:false,options:g.q.options}; g.render(); const b=document.querySelector('.mq-word'); return {n:w.tr.length,full:b.textContent.includes(w.tr),over:b.scrollHeight-b.clientHeight};});
  await p.waitForTimeout(600); await p.screenshot({path:OUT+'ta_long.png'}); ok(lg.full&&lg.over<=1,'en uzun anlam ekrana sığıyor',lg);
  // çok yanlışta tur aynı birkaç kelimeye takılmaz (kullanıcı: "sürekli aynı kelimeler dönüyor")
  { const r=await G(()=>{const e=currentGameInstance, g=Object.create(e); Object.assign(g,{asked:0,tries:new Map(),retryQueue:[],queue:e._order(),last:null,wasRetry:false}); const k=[]; for(let i=0;i<40;i++){const w=g.pickWord(); g.asked++; k.push(w.en); const key=WordProgress.key(w), n=g.tries.get(key)||0; g.tries.set(key,n+1); if(n<2)g.retryQueue.push({word:w,dueAt:g.asked+(n?8:3)});} const c={}; k.forEach(x=>c[x]=(c[x]||0)+1); return {farkli:Object.keys(c).length,cok:Math.max(...Object.values(c)),ardarda:k.some((x,i)=>i&&x===k[i-1])};});
    ok(r.farkli>=18&&r.cok<=4&&!r.ardarda,'40 sorunun hepsi yanlışken de en az 18 ayrı kelime gelir',r); }
  // son 10 sn
  await G(()=>{const g=currentGameInstance; g.endTime=Date.now()+8000; g.nextQuestion();}); await p.waitForTimeout(1200); await p.screenshot({path:OUT+'ta_low.png'}); ok(await G(()=>document.getElementById('ta-sec').classList.contains('low')),'son 10 sn uyarısı');
  // son saniyede yanlış → Sonucu gör
  await G(()=>{const g=currentGameInstance; g.endTime=Date.now()+2000; g.answer(g.q.options.findIndex(o=>!o.correct));}); await p.waitForTimeout(600);
  ok(await G(()=>/Sonucu gör/.test(document.getElementById('ta-continue').textContent)),'süre bittiyse Sonucu gör'); await p.waitForTimeout(450); await p.click('#ta-continue'); await p.waitForTimeout(1300); await p.screenshot({path:OUT+'ta_end.png'});
  const e=await G(()=>({t:document.getElementById('game-stage').innerText,cv:Math.round(document.getElementById('ta-water')?document.getElementById('ta-water').getBoundingClientRect().top-innerHeight+1:0),b:JSON.parse(localStorage.getItem('time_attack_best_v1'))[60],s:currentGameInstance.score}));
  ok(/Süre doldu/.test(e.t)&&/Sonra doğru bildiniz/.test(e.t)&&e.b===e.s,'bitiş: kaçırılanlar, rekor',e);
  await p.waitForTimeout(450); ok(await G(()=>[...document.querySelectorAll('#game-stage .ls-foot button')].map(b=>b.textContent.trim()+(b.matches('.wk-main')?'*':'')).join()==='Kaçırdıklarımı çalış*,Bitir,Yeniden oyna'),'bitiş düğmeleri: sarı kaçırdıklarım, Bitir, yeniden oyna'); await p.click('#ta-replay'); await p.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000}); ok(await G(()=>currentGameInstance.score===0&&currentGameInstance.missed.size===0),'Tekrar Dene temiz tur');
  // yarıda çıkış
  const qt=await G(async()=>{localStorage.removeItem('time_attack_best_v1'); const g=currentGameInstance; g.score=55; closeGame(); launchGame('multiple-choice'); await new Promise(r=>setTimeout(r,900)); const t=document.getElementById('game-stage').innerText; closeGame(); return {b:JSON.parse(localStorage.getItem('time_attack_best_v1')||'{}')[60],o:/Süre doldu/.test(t),cv:document.querySelectorAll('.ta').length};});
  ok(qt.b===55&&!qt.o&&qt.cv===0,'yarıda çıkınca skor kaydedilir, başka oyuna yazmaz',qt);
  // kopya kelime
  ok(await G(()=>{const w=WordStore.getWords()[0]; return uniqueWords([w,{...w,id:'zz'},WordStore.getWords()[1]]).length===2;}),'iki kaydı olan kelime turda bir kez');
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1200); await fresh(m); await m.waitForTimeout(1200);
  await m.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getAllWords().find(x=>x.en==='consequently')||g.q.word; g.queue.unshift(w); g.nextQuestion();}); await m.waitForTimeout(700); await m.screenshot({path:OUT+'ta_ph.png'});
  const v=await m.evaluate(()=>({b:Math.round(Math.max(...[...document.querySelectorAll('#ta-options .mq-opt')].map(x=>x.getBoundingClientRect().bottom))),h:innerHeight,s:document.documentElement.scrollWidth-innerWidth}));
  console.log('INFO telefon son şık alt '+v.b+'/'+v.h); ok(await m.evaluate(()=>{const w=document.getElementById('ta-water'); w.style.pointerEvents='auto'; const r=document.getElementById('ta-word').getBoundingClientRect(); const e=document.elementFromPoint(r.left+20,r.top+r.height/2); w.style.pointerEvents=''; return e.id==='ta-word';}),'telefonda yazılar suyun önünde'); ok(v.b<=v.h&&v.s<=1,'telefonda kaydırmadan sığar',v);
  await m.evaluate(()=>{const g=currentGameInstance; g.answer(g.q.options.findIndex(o=>!o.correct));}); await m.waitForTimeout(900); await m.screenshot({path:OUT+'ta_ph_wrong.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('ta-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight;}),'telefonda Devam görünür');
  // küçük telefon + en uzun şıklar: hiçbir yazı kesilmez, düğmeler ekranda
  const k=await page(b,{viewport:{width:320,height:568},hasTouch:true,isMobile:true}); await login(k,'ayse','Ayse12345'); await k.waitForTimeout(1000); await k.evaluate(()=>{launchGame('time-attack');}); await k.screenshot({path:OUT+'ta_kucuk_sec.png'});
  const kr=await k.evaluate(async()=>{const g=currentGameInstance; g._clearTimers(); g.startRound(60); const L=uniqueWords(WordStore.getAllWords()).sort((a,b)=>b.tr.length-a.tr.length).slice(0,4); const bad=[]; const see=(n)=>{const o=[...document.querySelectorAll('.mq-word,.mq-opts,.mq-why')].map(x=>x.scrollHeight-x.clientHeight); const w=document.querySelector('.mq-top'); const s=[...document.querySelectorAll('.mq-opt,.mq-main')].map(x=>x.getBoundingClientRect().bottom); if(w.scrollWidth>w.clientWidth+1||Math.max(...s)>innerHeight+1) bad.push([n,o,w.scrollWidth,s]);};
    g.score=12840; g.combo=9; for(const dir of ['en-to-tr','tr-to-en']){ g.q={word:L[0],dir,locked:false,options:L.map((w,i)=>({text:dir==='en-to-tr'?askTr(w):w.en,correct:!i,word:w}))}; g.render(); see(dir); } g.answer(1); await new Promise(f=>setTimeout(f,700)); see('aciklama'); return bad;});
  await k.screenshot({path:OUT+'ta_kucuk_y.png'}); ok(!kr.length,'küçük telefonda en uzun kelimelerle düğmeler ekranda',kr);
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
