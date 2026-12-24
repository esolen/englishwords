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
  // 1 üstünden geçmek cevap değil
  let r=await G(()=>{god(); const w=wave(),g=window.G(),i=w.q.options.findIndex(o=>!o.correct); g.player.x=w.pads[i].x; g.player.z=w.pads[i].z; step(9); g.player.x=-w.pads[i].x*.01; g.player.z=0; step(12); return [g.phase,LOG.length,g.wave===w,w.pads[i].charge];}); ok(r[0]==='play'&&r[1]===0&&r[2]&&r[3]===0,'daireden geçip gitmek cevap sayılmaz',r);
  // 2 yanlış
  r=await G(()=>{const w=window.G().wave; window.Q=w.q; const i=goPad(false); window.CH=w.q.options[i]; const t=document.getElementById('arena-overlay').textContent; return {ph:window.G().phase,log:LOG.slice(),t,a:Q.word.tr,b:CH.word.en,c:CH.word.tr};}); ok(r.ph==='explain'&&r.log.filter(x=>x[0]==='bad').length===1&&r.t.includes(r.a)&&r.t.includes(r.b)&&r.t.includes(r.c),'yanlış: 1 kayıt, iki kelimenin tüm anlamları',r);
  const t0=await G(()=>window.G().t); await p.waitForTimeout(700); ok(await G(()=>window.G().t)===t0,'açıklamada oyun durur'); await p.keyboard.press('Enter'); ok(await G(()=>window.G().phase==='play'&&window.G().player.grace>0),'Enter ile devam + kısa koruma');
  // 3 kelime 3 soru sonra tekrar, practice
  r=await G(()=>{const key=WordProgress.key(Q.word); let n=0,at=-1; LOG.length=0; for(let k=0;k<6;k++){const w=wave(); n++; const same=WordProgress.key(w.q.word)===key; goPad(true); if(same){at=n;break;}} return {at,last:LOG[LOG.length-1],first:LOG[0],ph:window.G().phase};}); ok(r.at===3&&r.last[2]==='practice'&&r.first[2]==='','yanlış kelime 3 soru sonra tekrar gelir ve alıştırma sayılır',r);
  // 4 süre dolunca
  r=await G(()=>{LOG.length=0; const w=wave(),g=window.G(); g._placePads; g.player.x=0;g.player.z=0; w.pads.forEach((d,i)=>{d.x=10+i*0;d.z=10-i*6;}); w.left=.05; step(5); return [g.phase,LOG,document.querySelector('.ar3d-top').textContent];}); ok(r[0]==='explain'&&r[1].filter(x=>x[0]==='bad').length===1&&/Süre doldu/.test(r[2]),'süre dolunca açıklama',r); await p.click('.ar3d-overlay [data-main]');
  // 5 şıkka dokun → kendisi yürür
  r=await G(()=>{const w=wave(),g=window.G(),i=w.q.options.findIndex(o=>o.correct); LOG.length=0; document.querySelectorAll('#arena-q [data-pad]')[i].click(); for(let k=0;k<120&&g.wave===w;k++){g.enemies=[];g.update(1/30);} return [g.phase,LOG,g.gold];}); ok(r[1].length===1&&r[1][0][0]==='ok','şıkka dokununca karakter daireye gidip cevaplar',r);
  // 6 dalga varken seviye sorusu açılmaz
  r=await G(()=>{wave(); const g=window.G(); g.pendingLevelUps=1; g.player.x=0;g.player.z=0; step(3); const a=g.phase; g.wave.pads.forEach(d=>{}); goPad(true); step(50); return [a,g.phase,document.querySelectorAll('.arena-card').length,/🔑/.test(document.getElementById('arena-overlay').textContent)];}); ok(r[0]==='play'&&r[1]==='level'&&r[2]===3&&!r[3],'kelime anında güç sorusu üst üste binmez; kartta kelime yok',r);
  await p.keyboard.press('2'); r=await G(()=>[window.G().phase,document.querySelectorAll('.arena-opt').length]); ok(r[0]==='quiz'&&r[1]===4,'2 tuşu güç seçer, 4 şıklı soru',r);
  r=await G(()=>{LOG.length=0; const g=window.G(); g.missed.clear(); const before=JSON.stringify(g.ups); const b=[...document.querySelectorAll('.arena-opt')]; const all=WordStore.getAllWords(); b[0].click(); const right=b[0].classList.contains('correct'); return {right,ch:before!==JSON.stringify(g.ups),log:LOG.filter(x=>x[0]!=='stat'),ex:!!document.querySelector('#arena-result [data-main]'),mark:b.filter(x=>x.classList.contains('correct')).length};}); ok(r.log.length===1&&r.mark===1&&(r.right?r.ch&&!r.ex:!r.ch&&r.ex),'güç sorusu: doğruysa güç, yanlışsa açıklama',r);
  if(!r.right) await p.keyboard.press('Enter'); else await p.waitForTimeout(1200); ok(await G(()=>window.G().phase==='play'),'sorudan sonra oyuna dönüş');
  // 7 blur / duraklat / sekme
  await p.keyboard.down('d'); r=await G(()=>{const a=!!window.G().keys.d; window.dispatchEvent(new Event('blur')); return [a,!!window.G().keys.d];}); await p.keyboard.up('d'); ok(r[0]&&!r[1],'pencere değişince tuş takılı kalmaz',r);
  await p.keyboard.press('p'); ok(await G(()=>window.G().phase==='pause'),'P duraklatır'); await p.keyboard.press('p'); ok(await G(()=>window.G().phase==='play'),'P devam ettirir');
  r=await G(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return window.G().phase;}); ok(r==='pause','sekme gizlenince duraklar'); await G(()=>window.G().resume());
  // 8 ölüm ve bitiş; hasar tavanı
  r=await G(()=>{const g=window.G(); localStorage.removeItem('word_arena_best_v1'); g._wrong({word:WordStore.getAllWords()[5],skill:''}); LOG.length=0; g.nextWaveAt=1e9; g.stats.maxHp=100; g.player.hp=100; g.player.grace=0; g.player.x=g.player.z=0; g.enemies=[]; for(let i=0;i<30;i++)g.spawnEnemy(false,{x:.1*i-1,z:.3}); g.stats.fireRate=.0001; const t=g.t; step(200); return [g.t-t,g.phase,LOG,localStorage.word_arena_best_v1];}); ok(r[0]>1.8&&r[1]==='dying'&&r[2].filter(x=>x[0]==='stat').length===1&&true&&r[3],'kalabalıkta ani ölüm yok; skor 1 kez, rekor yazıldı',r);
  await p.waitForSelector('#arena-again-btn'); await p.waitForTimeout(300); await p.screenshot({path:OUT+'ar_end.png'}); ok(await G(()=>!document.querySelector('.ar3d-canvas')&&/Yeni rekor/.test(document.getElementById('game-stage').textContent)),'bitiş ekranı, sahne temizlendi');
  await p.click('#arena-study-btn'); await p.waitForTimeout(400); ok(await G(()=>currentGameInstance instanceof ReviewCenterGame),'Kaçırdıklarımı Çalış');
  // 9 yarıda çıkış
  await start(); r=await G(()=>{LOG.length=0; god(); wave(); goPad(true); const g=window.G(); g.scene.fx('dead',g.player); closeGame(); return [LOG.filter(x=>x[0]==='stat'),document.querySelectorAll('canvas.ar3d-canvas').length,g.raf,g.listeners.length];}); ok(r[0].length===1&&r[0][0][2]>=50&&r[1]===0&&r[2]===null&&r[3]===0,'yarıda çıkış: skor yazılır, her şey temizlenir',r);
  // 10 ölürken çıkış → bitiş ekranı başka oyuna yazmaz
  await start(); await G(()=>{const g=window.G(); g.die(); closeGame(); launchGame('multiple-choice');}); await p.waitForTimeout(1700); ok(await G(()=>!document.getElementById('arena-again-btn')&&currentGameInstance instanceof MultipleChoiceGame),'bitiş ekranı başka oyunun üstüne çıkmaz');
  // 11 şık güvenliği
  r=await G(()=>{const g=new WordArenaGame(); g.t=200;g.asked=0;g.repeats=[];g.queue=[]; const bad=[]; for(let i=0;i<150;i++){const q=g.makeQuestion(4,true); if(q.options.length!==4||q.options.filter(o=>o.correct).length!==1)bad.push('sayı '+q.prompt); q.options.filter(o=>!o.correct).forEach(o=>{if(meaningsOverlap(meaningSet(o.word.tr),meaningSet(q.word.tr)))bad.push(q.word.en+'/'+o.word.en)}); if(q.kind==='en-tr'&&!q.options.some(o=>o.text===askTr(q.word)))bad.push('eksik anlam');} return bad;}); ok(!r.length,'150 soruda tek doğru, tüm anlamlar',r.slice(0,4));
  r=await G(()=>[askTr({en:'diagnosis',tr:'(çoğul: diagnoses) teşhis, tanı'}),askTr({en:'vice',tr:'yardımcı (vice president)'}),askTr({en:'accurate',tr:'doğru, kesin; tam'}),askTr({en:'result in, from',tr:'(in) x; (from) y'})]); ok(r[0]==='(çoğul: …) teşhis, tanı'&&r[1]==='yardımcı (… president)'&&r[2]==='doğru, kesin; tam'&&r[3]==='(in) x; (from) y','şıkta İngilizce kelime sızmaz, anlam aynen kalır',r);
  // 12 eş anlamlı modu
  await G(()=>{closeGame(); SynonymMode.on=true; applySynonymModeToDashboard();}); ok(await G(()=>!document.querySelector('.game-card[data-game="word-arena"]').classList.contains('syn-hidden')),'eş anlamlı modunda görünür'); await start(); r=await G(()=>{god(); const w=wave(); const q=w.q; LOG.length=0; const s=synonymsOf(q.word).map(normEn).includes(normEn(q.options.find(o=>o.correct).text)); goPad(false); return [q.kind,s,document.getElementById('arena-overlay').textContent.includes(q.word.tr),LOG.filter(x=>x[0]==='bad').length];}); ok(r[0]==='syn'&&r[1]&&r[2]&&r[3]===1,'eş anlamlı sorusu ve açıklaması',r); await G(()=>{closeGame();SynonymMode.on=false;applySynonymModeToDashboard();});
  // 13 WebGL yok
  await G(()=>{window._lt=NightCourierGame.loadThree; NightCourierGame.loadThree=()=>Promise.resolve(null);}); await start(); r=await G(()=>{god(); for(let i=0;i<8;i++)window.G().spawnEnemy(false,{x:i-4,z:-5}); wave(); return window.G().scene.constructor.name;}); await p.waitForTimeout(700); await p.screenshot({path:OUT+'ar_2d.png'}); r=[r,await G(()=>{goPad(true); return window.G().gold;})]; ok(r[0]==='ArenaScene2D'&&r[1]===1,'3D yoksa kuş bakışı çizimle oynanır',r); await G(()=>{NightCourierGame.loadThree=window._lt;closeGame();});

  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,700));process.exit(1)});
