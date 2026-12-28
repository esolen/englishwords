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


  const start=(sec=15,x=p)=>x.evaluate(async sec=>{closeGame(); localStorage.setItem('time_attack_mode_v1','can'); launchGame('time-attack'); document.querySelector(`.ta-dur[data-duration="${sec}"]`).click(); const g=currentGameInstance; g._clearTimers(); g.startRound(sec); window.g=g; window.LOG=[]; if(!window._rm){window._rm=WordStore.recordMistake;window._rs=WordStore.recordSuccess;} WordStore.recordMistake=function(...a){LOG.push(['bad',...a]);return _rm.apply(this,a);}; WordStore.recordSuccess=function(...a){LOG.push(['ok',...a]);return _rs.apply(this,a);};},sec);
  const wait=ms=>p.waitForTimeout(ms); let r;
  // seçim ekranı
  await G(()=>{localStorage.setItem('time_attack_mode_v1','courier'); launchGame('time-attack');}); r=await G(()=>[[...document.querySelectorAll('.ta-mode')].map(b=>b.firstChild.textContent+b.getAttribute('aria-pressed')).join(),[...document.querySelectorAll('.ta-dur')].map(b=>b.dataset.duration).join()]);
  ok(r[0]==='Süreyletrue,3 canlafalse'&&r[1]==='30,60,90,120','eski kayıtlı seçim (Gece Kuryesi) süreli türle açılır',r);
  await p.waitForTimeout(450); await p.click('.ta-mode[data-mode="can"]'); await wait(200); r=await G(()=>[document.querySelector('.ta-mode[aria-pressed="true"]').firstChild.textContent,[...document.querySelectorAll('.ta-dur')].map(b=>b.dataset.duration).join(),document.activeElement.dataset.mode]);
  ok(r[0]==='3 canla'&&r[1]==='10,15,20,25'&&r[2]==='can','3 canla: soru başına 10/15/20/25 sn',r); await p.screenshot({path:OUT+'can_sec.png'});
  await G(()=>{closeGame(); launchGame('time-attack');}); ok(await G(()=>currentGameInstance.can),'seçim hatırlanır');
  // doğru: can gitmez, süre yeniden dolar, +2 sn yok
  await start(); r=await G(async()=>{const o={h:document.getElementById('ta-lives').getAttribute('aria-label')}; for(let i=0;i<5;i++){g.endTime=Date.now()+6000; g.answer(g.q.options.findIndex(x=>x.correct)); o.p=g.pausedLeft!=null; await new Promise(f=>setTimeout(f,330));} return {...o,left:g.timeLeftMs(),lives:g.lives,b:document.getElementById('ta-delta').textContent,s:g.score,n:LOG.length};});
  ok(r.h==='Kalan can: 3'&&r.p&&r.left>14000&&r.left<=15000&&r.lives===3&&r.b===''&&r.s===80&&r.n===5,'doğruda süre her soruda baştan başlar, can ve puan doğru',r);
  await p.screenshot({path:OUT+'can_q.png'});
  // yanlış: −1 can, Devam beklenir, süre kesilmez
  r=await G(async()=>{const w=g.q.word; window.W1=w; LOG.length=0; const i=g.q.options.findIndex(x=>!x.correct),c=g.q.options[i].word; g.answer(i); await new Promise(f=>setTimeout(f,600)); const a=g.pausedLeft; await new Promise(f=>setTimeout(f,500)); const t=document.getElementById('mq').innerText.replace(/\s*;\s*/g,'; '); return {l:g.lives,h:document.querySelectorAll('#ta-lives .full').length,same:a===g.pausedLeft&&a>13000,t,full:t.includes(w.tr)&&t.includes(c.tr),n:LOG.length};});
  ok(r.l===2&&r.h===2&&r.same&&r.full&&/Yanlış. Seçtiğiniz:[\s\S]*2 canınız kaldı/.test(r.t)&&r.n===1,'yanlış: bir can gider, süre durur, anlamların tamamı',r); await p.screenshot({path:OUT+'can_yanlis.png'});
  await p.keyboard.press('Enter'); await wait(150); ok(await G(()=>g.timeLeftMs()>14000&&g.pausedLeft==null&&g.lives===2),'Devam: yeni soru dolu süreyle');
  // süre dolunca
  r=await G(async()=>{LOG.length=0; window.CF=0; const o=Confused.add; Confused.add=()=>{CF++;}; g.endTime=Date.now()+50; await new Promise(f=>setTimeout(f,350)); window.MK=document.querySelectorAll('#ta-options .correct').length+'-'+document.querySelectorAll('#ta-options .wrong').length; await new Promise(f=>setTimeout(f,650)); Confused.add=o; const t=document.getElementById('mq').innerText; const x={l:g.lives,t,n:LOG.length,cf:CF,mark:MK,ph:g.phase}; g.updateClock(); g.answer(0); x.l2=g.lives; return x;});
  ok(r.l===1&&r.l2===1&&/Süre doldu\.[\s\S]*1 canınız kaldı/.test(r.t)&&r.n===1&&r.cf===0&&r.mark==='1-0'&&r.ph==='play','süre dolunca bir can gider, karıştırma yazılmaz, iki kez sayılmaz',r);
  // aynı kelime tekrar: ikinci yanlış kaydedilmez; son can → sonuç
  r=await G(async()=>{g._continue(); LOG.length=0; const w=W1; g.queue.unshift(w); g.retryQueue=[]; g.nextQuestion(); g.answer(g.q.options.findIndex(x=>!x.correct)); await new Promise(f=>setTimeout(f,600)); const x={l:g.lives,n:LOG.length,b:document.getElementById('ta-continue').textContent,t:document.getElementById('mq').innerText}; g._continue(); await new Promise(f=>setTimeout(f,150)); return {...x,ph:g.phase,end:document.getElementById('game-stage').innerText,best:JSON.parse(localStorage.getItem('time_attack_best_v1')),cv:0,iv:0};});
  ok(r.l===0&&r.n===0&&/Sonucu gör/.test(r.b)&&/Canınız bitti/.test(r.t)&&r.ph==='over'&&/Tur bitti[\s\S]*5 doğru/.test(r.end)&&!/Süre doldu/.test(r.end)&&r.best.can15===80&&r.cv===0,'üçüncü canda tur biter; rekor ayrı tutulur',r); await wait(300); await p.screenshot({path:OUT+'can_son.png'});
  await p.waitForTimeout(450); await p.click('#ta-replay'); await p.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000}); ok(await G(()=>currentGameInstance.lives===3&&currentGameInstance.can),'Tekrar Dene: aynı tür, üç can');
  // arka plan
  await start(10); r=await G(async()=>{const hid=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true}); document.dispatchEvent(new Event('visibilitychange'));}; hid(true); const a=g.timeLeftMs(); await new Promise(f=>setTimeout(f,700)); const b=g.timeLeftMs(); g.nextQuestion(); const c=g.pausedLeft; await new Promise(f=>setTimeout(f,300)); hid(false); return [a===b,c>9900,g.timeLeftMs()>9800,g.pausedLeft==null,g.lives];});
  ok(r[0]&&r[1]&&r[2]&&r[3]&&r[4]===3,'arka planda süre akmaz, can gitmez',r);
  // yarıda çıkış
  r=await G(()=>{localStorage.removeItem('time_attack_best_v1'); g.score=40; closeGame(); return [JSON.parse(localStorage.getItem('time_attack_best_v1')).can10,g.phase];}); ok(r[0]===40&&r[1]==='destroyed','yarıda çıkınca rekor kaydedilir',r);
  // süreli tür etkilenmez
  r=await G(()=>{localStorage.setItem('time_attack_mode_v1','sure'); launchGame('time-attack'); const g=currentGameInstance; g._clearTimers(); g.startRound(60); const l=g.timeLeftMs(); g.answer(g.q.options.findIndex(x=>!x.correct)); const o=[document.getElementById('ta-lives'),Math.round((l-g.timeLeftMs())/1000)]; closeGame(); return o;}); ok(r[0]===null&&r[1]===3,'süreli tür eskisi gibi: can yok, yanlışta −3 sn',r);
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1000); await m.evaluate(()=>{localStorage.setItem('time_attack_mode_v1','can'); launchGame('time-attack');}); await m.waitForTimeout(400); await m.screenshot({path:OUT+'can_tel_sec.png'}); await start(15,m); await m.waitForTimeout(1200); await m.screenshot({path:OUT+'can_tel.png'});
  r=await m.evaluate(()=>[Math.max(...[...document.querySelectorAll('#ta-options .mq-opt')].map(x=>x.getBoundingClientRect().bottom))<=innerHeight,document.documentElement.scrollWidth-innerWidth]); ok(r[0]&&r[1]<=1,'telefonda kaydırmadan sığar',r);
  ok(!p.errs.length&&!m.errs.length,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
