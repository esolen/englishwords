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
  const opts=()=>G(()=>[...document.querySelectorAll('#quiz-options-container .mc3d-text')].map(x=>x.textContent).join('|'));
  await G(()=>launchGame('multiple-choice')); await p.waitForTimeout(700);
  ok(await G(()=>WordStore.getWords().length>3000&&currentGameInstance.words.length===15),'15 soruluk test',await G(()=>({n:WordStore.getWords().length,q:currentGameInstance&&currentGameInstance.words.length,h:document.getElementById('game-stage').innerText.slice(0,200)})));
  const o1=await opts(); await p.click('#quiz-star-btn'); await p.waitForTimeout(100);
  ok(o1===await opts()&&await G(()=>document.getElementById('quiz-star-btn').classList.contains('on')),'yıldız şıkları karıştırmaz');
  await p.click('#quiz-settings-btn'); await p.click('[data-dir="tr-to-en"]'); ok(o1===await opts(),'yön değişince mevcut soru aynı kalır');
  await p.click('#quiz-shortcuts-toggle'); ok(o1===await opts(),'kısayol ayarı şıkları karıştırmaz'); await p.click('#quiz-shortcuts-toggle'); await p.click('#quiz-settings-close');
  const pd=await G(()=>['r','c','a'].map(k=>{const e=new KeyboardEvent('keydown',{key:k,ctrlKey:true,cancelable:true,bubbles:true}); window.dispatchEvent(e); return e.defaultPrevented;}).some(Boolean));
  ok(!pd&&await G(()=>!currentGameInstance.answered),'Ctrl+R / Ctrl+C / Ctrl+A engellenmez, cevap sayılmaz');
  await p.mouse.move(10,10); await p.screenshot({path:OUT+'mc_q.png'});
  // yanlış
  await p.click('.game-option-btn[data-correct="false"]'); await p.waitForTimeout(900);
  const back=await G(()=>({t:document.getElementById('mc3d-back').innerText,w:currentGameInstance.words[0]}));
  ok(back.t.includes(back.w.en)&&back.t.includes(back.w.tr)&&/Senin seçtiğin/.test(back.t),'yanlışta tüm anlam + seçilenin anlamı',back);
  await p.screenshot({path:OUT+'mc_wrong.png'});
  await p.waitForTimeout(2500); ok(await G(()=>currentGameInstance.currentIndex===0),'yanlışta kendiliğinden geçmez');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  ok(await G(()=>currentGameInstance.currentIndex===1&&!currentGameInstance.answered),'Enter bir soru ilerletir (çift basış atlatmaz)');
  ok(await G(()=>currentGameInstance.currentDir==='tr-to-en'),'yeni yön sonraki soruda geçerli');
  await p.screenshot({path:OUT+'mc_tren.png'});
  // doğru, klavyeyle
  await G(()=>{const i=currentGameInstance.currentQuestion.options.findIndex(o=>o.isCorrect); window.dispatchEvent(new KeyboardEvent('keydown',{key:'abcd'[i],bubbles:true,cancelable:true}));});
  await p.waitForTimeout(750); await p.screenshot({path:OUT+'mc_right.png'}); await p.waitForTimeout(1300);
  ok(await G(()=>currentGameInstance.currentIndex===2&&currentGameInstance.score===10),'doğru cevap kendiliğinden ilerler');
  // fareyle gerçek Devam tıklaması
  await p.click('.game-option-btn[data-correct="false"]'); await p.waitForTimeout(800); await p.click('#mc3d-continue'); await p.waitForTimeout(600);
  ok(await G(()=>currentGameInstance.currentIndex===3),'Devam butonu tıklanabilir');
  await G(()=>{MultipleChoiceGame.CORRECT_DELAY=30;});
  for(let i=3;i<15;i++){ await p.click('.game-option-btn[data-correct="true"]'); await p.waitForFunction(n=>currentGameInstance.currentIndex>n||currentGameInstance.phase==='done',i); }
  await p.waitForTimeout(1100);
  ok(await G(()=>currentGameInstance.phase==='done'&&currentGameInstance.correctCount===13&&currentGameInstance.wrongCount===2),'bitiş: 13 doğru 2 yanlış');
  await p.screenshot({path:OUT+'mc_done.png'});
  const first=await G(()=>currentGameInstance.answers.map(a=>a.word.id));
  await p.click('#quiz-retry-btn'); await p.waitForTimeout(500); ok(await G(()=>currentGameInstance.words.length===2&&currentGameInstance.retryOnly),'yanlışları tekrarla: 2 kelime');
  await G(()=>currentGameInstance._startNewTest()); ok(await G(f=>0)===0&&(await p.evaluate(f=>currentGameInstance.words.length===15&&!currentGameInstance.words.some(w=>f.includes(w.id)),first)),'yeni test: önceki kelimeler yok');
  // küçük havuz
  ok(await G(()=>{const g=currentGameInstance; g.allWords=WordStore.getWords().slice(0,20); g.seenSessionWordIds.clear(); const a=g._pickNewWords(15),b=g._pickNewWords(15); return a.length===15&&b.length===15&&new Set(b.map(w=>w.id)).size===15;}),'küçük havuzda ikinci test de 15 kelime');
  await G(()=>closeGame());
  // oyundan yanlış ekranında çıkınca hata/dinleyici kalmaz
  await G(()=>launchGame('multiple-choice')); await p.waitForTimeout(400); await p.click('.game-option-btn[data-correct="true"]'); await G(()=>closeGame()); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  // telefon: en uzun anlamlar
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1200);
  await m.evaluate(()=>{launchGame('multiple-choice'); const g=currentGameInstance; g.direction='en-to-tr'; g.words=WordStore.getWords().slice().sort((a,b)=>b.tr.length-a.tr.length).slice(0,15); g.currentQuestion=null; g.render(); }); await m.waitForTimeout(500);
  await m.evaluate(()=>document.getElementById('mc3d-scene').scrollIntoView({block:'start'}));
  await m.screenshot({path:OUT+'mc_ph_long.png'});
  await m.tap('.game-option-btn[data-correct="false"]'); await m.waitForTimeout(900);
  const vis=await m.evaluate(()=>{const r=document.getElementById('mc3d-continue').getBoundingClientRect(), f=document.getElementById('mc3d-back'); return {top:r.top,bottom:r.bottom,h:innerHeight,clip:Math.max(...[...f.children].filter(x=>!x.matches('.mc3d-glow')).map(x=>x.offsetTop+x.offsetHeight))-f.clientHeight,wide:document.documentElement.scrollWidth-innerWidth};});
  ok(vis.clip<=1&&vis.wide<=1,'telefonda en uzun anlam kesilmez, taşma yok',vis); console.log('INFO devam',JSON.stringify(vis));
  await m.screenshot({path:OUT+'mc_ph_wrong.png'});
  await m.evaluate(()=>{closeGame(); launchGame('multiple-choice'); window.scrollTo(0,0);}); await m.waitForTimeout(600); await m.screenshot({path:OUT+'mc_ph.png'});
  console.log('INFO D şıkkı alt', await m.evaluate(()=>Math.round([...document.querySelectorAll('.mc3d-key')].pop().getBoundingClientRect().bottom)+'/'+innerHeight));
  await m.tap('.game-option-btn[data-correct="false"]'); await m.waitForTimeout(900);
  const v2=await m.evaluate(()=>{const r=document.getElementById('mc3d-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight;}); ok(v2,'telefonda Devam görünür');
  // aşağı kaydırılmışken yanlış cevap
  await m.evaluate(()=>{const g=currentGameInstance; g._advance();}); await m.waitForTimeout(600);
  await m.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await m.waitForTimeout(200);
  await m.evaluate(()=>document.querySelector('.game-option-btn[data-correct="false"]').click()); await m.waitForTimeout(1300);
  ok(await m.evaluate(()=>{const r=document.getElementById('mc3d-continue').getBoundingClientRect(); return r.top>60&&r.bottom<innerHeight;}),'kaydırılmışken de Devam görünür');
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
