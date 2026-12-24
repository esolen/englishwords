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

  await spy(); await start(); ok(await G(()=>window.G().scene.constructor.name==='ArenaScene3D'),'3D ada açıldı');
  // Kural denetimi: her madde bir zamanlar gerçekten olan bir mantık hatasıdır
  let r=await G(()=>{const g=window.G(); g.nextWaveAt=1e9; g.enemies=[]; g.stats.fireRate=1e-4; g.player.grace=0; let korumali=0; for(let i=0;i<12;i++){g.togglePause(); g.togglePause(); for(let k=0;k<15;k++){g.enemies=[]; g.xpNeed=1e9; g.update(1/30); if(g.player.grace>0)korumali++;}} return korumali/180;}); ok(r<0.5,'art arda duraklatmak ölümsüz yapmaz',r);
  r=await G(()=>{const g=window.G(); g.nextWaveAt=1e9; g.player.grace=0; const w=wave(); g.player.hp=3; g.stats.maxHp=100; g.answerWave(w.q.options.findIndex(o=>!o.correct)); const h=g.player.hp; g.resume(); return h;}); ok(r===3,'yanlış cevap can kazandırmaz',r);
  r=await G(()=>{god(); const g=window.G(); g.enemies=[]; wave(); g.pendingLevelUps=1; g.levelAt=0; g.enemies=[]; goPad(true); g.nextWaveAt=1e9; const a=g.phase, n=!document.getElementById('arena-notice').classList.contains('hidden'); step(50); return [a,n,g.phase];}); ok(r[0]==='play'&&r[1]&&r[2]==='level','doğru cevabın anlamı okunmadan güç ekranı açılmaz',r);
  r=await G(()=>{const g=window.G(); document.querySelector('.arena-card').click(); g.pendingLevelUps=0; g.nextWaveAt=g.t-1; g.resume(); g.enemies=[]; step(3); const a=!!g.wave; step(100); return [a,!!g.wave];}); ok(!r[0]&&r[1],'güç sorusundan hemen sonra ikinci soru gelmez, az sonra gelir',r);
  r=await G(()=>{const g=window.G(); if(g.wave)g.closeWave(); const [X,Y]=uniqueWords(WordStore.getAllWords()).slice(0,2).map(w=>Object.assign({},w,{ydsLevel:5})); g.t=1; g.repeats=[]; g.lastKey=WordProgress.key(X); g.queue=[X,Y]; const a=g.pickWord()===Y; g.repeats=[{word:X,at:0}]; g.pickWord(); g.queue=[X,Y]; return [a,g.pickWord()===Y];}); ok(r[0]&&r[1],'aynı kelime arka arkaya sorulmaz',r);
  r=await G(()=>{const g=window.G(),R=WordArenaGame.R; g.player.x=R-.8; g.player.z=0; const e={x:R,z:0,r:.5,kind:'slime'}; g.push(e,2.5); return Math.hypot(e.x,e.z)-R;}); ok(r<=0.01,'itilen düşman adanın dışına düşmez',r);
  r=await G(()=>{const g=window.G(); g.gems=Array.from({length:230},()=>({x:9,z:9,v:1})); g.enemies=[]; g.spawnEnemy(true,{x:WordArenaGame.R,z:0}); const e=g.enemies[0]; e.hp=1; g.hurtEnemy(e,5); const top=g.gems.reduce((a,b)=>a+b.v,0); g.gems=[]; g.enemies=[]; g.spawnEnemy(true,{x:WordArenaGame.R,z:0}); g.killEnemy(g.enemies[0]); return [top,Math.max(...g.gems.map(q=>Math.hypot(q.x,q.z)))];}); ok(r[0]===254&&r[1]<16.31,'kalabalıkta kristal kaybolmaz, erişilmez yere düşmez',r);
  r=await G(()=>{const g=window.G(),[A,B]=uniqueWords(WordStore.getAllWords()).slice(5,7); g.seen=new Set(); g.missed=new Map(); g.collected=[]; g._right({word:A,skill:''}); g._right({word:B,skill:''}); g._wrong({word:A,skill:''}); g.phase='dying'; g._save(); g.renderOver(); const t=document.getElementById('game-stage').textContent; return [(t.match(/%(\d+)/)||[])[1],/Bildiğin kelimeler \(1\)/.test(t),/Kaçırdığın kelimeler \(1\)/.test(t)];}); ok(r[0]==='50'&&r[1]&&r[2],'bitişte her kelime bir kez sayılır',r);

  // "Animasyonları azalt" hatırlanır, oyunun hızını değiştirmez
  await G(()=>{closeGame();launchGame('word-arena');}); await p.check('#arena-calm'); await start(); r=await G(()=>{const g=window.G(),x=g.player.x; g.keys.d=true; step(30); g.keys={}; return [g.reducedMotion,document.getElementById('arena-wrap').classList.contains('mc3d-still'),+(g.player.x-x).toFixed(2)];}); ok(r[0]&&r[1]&&r[2]===6.4,'animasyonları azalt: hatırlanır, hız aynı',r);
  await p.keyboard.press('p'); await p.uncheck('#arena-calm'); r=await G(()=>[window.G().reducedMotion,localStorage.arena_calm_v1]); ok(!r[0]&&r[1]==='0','duraklatma ekranından kapatılır',r);
  // Dururken yeniden çizilmez
  r=await G(async()=>{const g=window.G(); await new Promise(q=>setTimeout(q,500)); let n=0; const f=g.scene.render.bind(g.scene); g.scene.render=(...a)=>{n++;f(...a)}; await new Promise(q=>setTimeout(q,400)); const a=n; g.resume(); await new Promise(q=>setTimeout(q,600)); return [a,n];}); ok(r[0]===0&&r[1]>0,'dururken çizim yapılmaz (pil), devamda sürer',r);
  // 3D belleği giderse: oyun durur, sahne yeniden kurulur, ilerleme aynı kalır
  r=await G(async()=>{const g=window.G(); g.gold=7; const eski=g.scene, tt=g.t; if(g.scene.constructor.name!=='ArenaScene3D')return 'yok'; eski.renderer.forceContextLoss(); await new Promise(q=>setTimeout(q,2500)); return [g.phase,g.scene!==eski,g.scene.constructor.name,g.gold,g.t>=tt,document.querySelectorAll('.ar3d-canvas').length,g.canvasOff.length];}); ok(r[0]==='pause'&&r[1]&&r[2]==='ArenaScene3D'&&r[3]===7&&r[4]&&r[5]===1&&r[6]===4,'3D belleği gidince oyun durur, sahne yeniden kurulur',r);
  await p.keyboard.press('p'); await p.waitForTimeout(500); r=await G(()=>{const g=window.G(); closeGame(); return [document.querySelectorAll('.ar3d-canvas').length,g.canvasOff.length];}); ok(r[0]===0&&r[1]===0,'yeniden kurulan sahne de temizlenir',r);

  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,700));process.exit(1)});
