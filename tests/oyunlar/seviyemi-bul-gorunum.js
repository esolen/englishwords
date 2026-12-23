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
  const tour=async(o,t,H)=>{const x=await page(b,o); await login(x,'ayse','Ayse12345'); await x.waitForTimeout(1200); const sh=n=>x.screenshot({path:OUT+t+n+'.png'}); const bot=()=>x.evaluate(()=>Math.round([...document.querySelectorAll('#game-stage .ls3d *')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0)));
    await x.evaluate(()=>document.getElementById('level-test-btn').scrollIntoView({block:'center'})); await x.waitForTimeout(400); await sh('dash');
    await x.evaluate(()=>launchGame('step-by-step-lessons')); await x.waitForFunction(()=>currentGameInstance.phase==='map'&&currentGameInstance.scene3d,null,{timeout:9000}); await x.waitForTimeout(2500); await sh('map'); const m=await bot();
    await x.evaluate(()=>launchGame('level-test')); await x.waitForFunction(()=>currentGameInstance.scene3d,null,{timeout:9000}); await x.waitForTimeout(2000); await sh('intro'); const i=await bot();
    await x.evaluate(()=>{window.g=()=>currentGameInstance;g().startTest();for(let i=0;i<9;i++){const q=g().q;g().answer(q.level<4?q.options.findIndex(o=>o.ok):-1);g()._clearTimers();g()._question();}}); await x.waitForTimeout(2200); await sh('q'); const q=await bot(); let worst=0; for(let k=0;k<30;k++){await x.evaluate(()=>g()._question()); worst=Math.max(worst,await bot());}
    await x.evaluate(()=>{const j=g().q.options.findIndex(o=>!o.ok);g().answer(j);g()._clearTimers();}); await x.waitForTimeout(700); await sh('bad');
    await x.evaluate(async()=>{for(let n=0;n<40&&!LevelEstimator.done(g().log);n++){g()._question();const q=g().q;g().answer(q.level<3||(q.level===3&&Math.random()<.5)?q.options.findIndex(o=>o.ok):-1);g()._clearTimers();}await g()._verdict();}); await x.waitForTimeout(2200); await sh('end'); const e=await x.evaluate(()=>Math.round(document.getElementById('lt-go').getBoundingClientRect().bottom));
    console.log(`INFO ${t} ekran ${H}: harita ${m}, giriş ${i}, soru ${q}, 30 soruda en uzun ${worst}, sonuç düğmesi ${e}`); ok(await x.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,'yatay taşma yok'); ok(!x.errs.length,'hata yok',x.errs); await x.context().close();};
  await Promise.all([tour({viewport:{width:1100,height:900},deviceScaleFactor:2},'lt_','900'),tour({...devices['iPhone 13'],viewport:{width:390,height:664}},'ltp_','664')]);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
