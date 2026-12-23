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



  const spy=(x=p)=>x.evaluate(()=>{window.LOG=[]; const m=WordStore.recordMistake.bind(WordStore),k=WordStore.recordSuccess.bind(WordStore),r=AuthStore.recordStatToBackend.bind(AuthStore); WordStore.recordMistake=(...a)=>{LOG.push(['bad',a[0],a[2]||'']);return m(...a)}; WordStore.recordSuccess=(...a)=>{LOG.push(['ok',a[0],a[2]||'']);return k(...a)}; AuthStore.recordStatToBackend=(...a)=>{LOG.push(['stat',a[0],a[1],a[2].length]);return r(...a)};
    window.G=()=>currentGameInstance; window.step=(n,s=1/30)=>{for(let i=0;i<n&&G().phase==='play';i++)G().update(s)}; window.god=()=>{G().stats.maxHp=1e6;G().player.hp=1e6}; window.wave=()=>{const g=G(); g.pendingLevelUps=0; g.xpNeed=1e9; g.enemies=[]; g.nextWaveAt=g.t; g.update(1/60); return g.wave}; window.goPad=(right)=>{const g=G(),w=g.wave,i=w.q.options.findIndex(o=>!!o.correct===right); g.player.x=w.pads[i].x; g.player.z=w.pads[i].z; step(25); return i;}; });
  const start=async(x=p)=>{ await x.evaluate(()=>{closeGame();launchGame('word-arena');}); await x.click('#arena-start-btn'); await x.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000}); };

  await spy(); await G(()=>launchGame('word-arena')); await p.waitForTimeout(300); await p.screenshot({path:OUT+'ar_start.png'});
  const scene=async(x,pre)=>{ await start(x); await x.evaluate(()=>{god(); const g=G(); g.t=100; g.level=7; g.stats.orbit=3; g.stats.projectiles=3; g.nextWaveAt=1e9; g.nextBossAt=1e9; g.pendingLevelUps=-99; for(let i=0;i<26;i++)g.spawnEnemy(false,{x:Math.cos(i*2.4)*(4+i*.25),z:Math.sin(i*2.4)*(4+i*.25)}); g.spawnEnemy(true,{x:-6,z:-4}); step(20);}); await x.waitForTimeout(700); await x.screenshot({path:OUT+pre+'fight.png'});
    await x.evaluate(()=>{const g=G(); g.nextWaveAt=g.t; g.pendingLevelUps=0; step(1); for(let i=0;i<12;i++)g.spawnEnemy(false,{x:g.player.x+Math.cos(i*2.4)*(4+i*.4),z:g.player.z+Math.sin(i*2.4)*(4+i*.4)});}); await x.waitForTimeout(1500); await x.screenshot({path:OUT+pre+'wave.png'});
    const m=await x.evaluate(()=>({panel:G().panelPx,H:G().scene.H,bottom:Math.round(document.getElementById('arena-wrap').getBoundingClientRect().bottom),vh:innerHeight,marks:[...document.querySelectorAll('.ar3d-mark')].map(e=>e.classList.contains('edge')),low:G().scene.low,kind:G().scene.constructor.name})); console.log('INFO',pre,JSON.stringify(m)); ok(m.bottom<=m.vh,'arena ekrana sığıyor',m);
    await x.evaluate(()=>{goPad(false)}); await x.waitForTimeout(400); await x.screenshot({path:OUT+pre+'wrong.png'}); await x.evaluate(()=>{G().resume(); G().pendingLevelUps=1; step(2);}); await x.waitForTimeout(400); await x.screenshot({path:OUT+pre+'level.png'});
    await x.click('.arena-card'); await x.waitForTimeout(200); await x.evaluate(()=>{const c=[...document.querySelectorAll('.arena-opt')]; c[2].click();}); await x.waitForTimeout(300); await x.screenshot({path:OUT+pre+'quiz.png'}); };
  if(process.env.PH!=='1') await scene(p,'ar_');

  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,700));process.exit(1)});
