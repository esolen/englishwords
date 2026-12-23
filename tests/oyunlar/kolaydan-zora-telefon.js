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



  const spy=(x=p)=>x.evaluate(()=>{window.LOG=[]; if(!window._sp){window._sp=1; const m=WordStore.recordMistake.bind(WordStore),k=WordStore.recordSuccess.bind(WordStore); WordStore.recordMistake=(...a)=>{LOG.push(['bad',a[0],a[2]||'']);return m(...a)}; WordStore.recordSuccess=(...a)=>{LOG.push(['ok',a[0],a[2]||'']);return k(...a)};}
    window.g=()=>currentGameInstance; window.pick=(ok)=>{const G=g(); G.answer(G.q.options.findIndex(o=>o.ok===ok));}; window.txt=()=>document.getElementById('game-stage').textContent;});
  const phase=(f,x=p)=>x.waitForFunction(f=>currentGameInstance&&currentGameInstance.phase===f,f,{timeout:9000});
  const quiz=async(wrongs,x=p)=>{ for(let n=0;n<30;n++){ const st=await x.evaluate(()=>[g().phase,g().index]); if(st[0]!=='quiz')break; await x.evaluate((ok)=>{pick(ok); g().waiting=true; g().next();}, !(st[1]<10&&wrongs.includes(st[1]))); } await phase('result',x); };
  const tour=async(x,t,size)=>{ const sh=n=>x.screenshot({path:OUT+t+n+'.png'}); const bot=()=>x.evaluate(()=>Math.round([...document.querySelectorAll('#game-stage .ls3d *')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0)));
    await x.evaluate(()=>launchGame('step-by-step-lessons')); await phase('map',x); await x.evaluate(()=>{g()._setLevels(g().levels.map((l,i)=>({...l,done:[l.total,Math.round(l.total*.6),Math.round(l.total*.2),0,0][i]})),2); g().level=2; g()._renderMap();}); await x.waitForFunction(()=>g().scene3d,null,{timeout:9000}); await x.waitForTimeout(3500); await sh('map'); const m=await bot();
    await x.evaluate(()=>g().startLesson(2)); await phase('cards',x); await x.evaluate(()=>{const i=g().deck.findIndex(d=>SentenceBank.get(d.word)); if(i>0)g().cardIndex=i; g()._renderCard(false);}); await x.waitForTimeout(500); await sh('card'); const c1=await bot(); await x.keyboard.press(' '); await x.waitForTimeout(1000); await sh('back');
    await x.evaluate(()=>{const W=WordStore.getAllWords().filter(w=>SentenceBank.get(w)); while(g().lessonWords.filter(w=>SentenceBank.get(w)).length<2) g().lessonWords[g().lessonWords.findIndex(w=>!SentenceBank.get(w))]=W[Math.floor(Math.random()*W.length)]; g().startQuiz(); g().queue.sort((a,b)=>(b.kind==='sentence')-(a.kind==='sentence')); g()._ask();}); await x.waitForTimeout(1800); await sh('q1'); const q1=await bot(); await x.evaluate(()=>pick(true)); await x.waitForTimeout(1500); await sh('ok'); await x.evaluate(()=>g().next()); await x.evaluate(()=>{pick(false)}); await x.waitForTimeout(900); await sh('bad');
    await x.evaluate(()=>{g().next(); g().queue[g().index].kind='en-tr'; g()._ask(); for(let i=0;i<4;i++)g().scene3d.climb(); }); await x.waitForTimeout(2200); await sh('q2'); const q2=await bot();
    let worst=0; for(let i=0;i<25;i++){ await x.evaluate(()=>{const ws=WordStore.getAllWords(); const w=ws[Math.floor(Math.random()*ws.length)]; g().queue[g().index]={word:w,repeat:false,kind:SentenceBank.get(w)?'sentence':Math.random()<.5?'en-tr':'tr-en'}; g()._ask();}); worst=Math.max(worst,await bot()); }
    await x.evaluate(()=>{const G=g(); G.score=9; G.total=10; G._renderResult(true,{leveled_up:true,new_level:3});}); await x.waitForTimeout(2200); await sh('end'); const e=await bot(); console.log(`INFO ${t} ekran ${size}: harita ${m}, kart ${c1}, cümle ${q1}, anlam ${q2}, 25 rastgele soruda en uzun ${worst}, sonuç ${e}`); const ov=await x.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(ov<=0,t+' yatay taşma yok',ov); await x.evaluate(()=>closeGame()); ok(!x.errs.length,t+' hata yok',x.errs); };
  const q=await page(b,{...devices['iPhone 13'],viewport:{width:390,height:664},deviceScaleFactor:2}); await login(q,'ayse','Ayse12345'); await q.waitForTimeout(1200); await spy(q); await tour(q,'lsp_','664');
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
