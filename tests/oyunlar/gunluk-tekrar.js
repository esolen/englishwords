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

  // motor: Biliyor kelimenin aralığı uzar
  const iv=await G(()=>{const P=WordProgress,D=86400000,w={en:'__t'},t=Date.now()-300*D; const o=[]; P.record(w,true,'x','recognition',t); P.record(w,true,'x','recognition',t+D); let n=t+D; for(let i=0;i<6;i++){n=P.get(w).due+1000; P.record(w,true,'x',i%2?'recall':'recognition',n); o.push(P.get(w).interval);} const early=P.get(w).interval; P.record(w,true,'x','recall',n+2*D); o.push(P.get(w).interval===early); P.record(w,false,'x','recall',n+3*D); o.push(P.get(w).stage); P.map.delete('__t'); P.dirty.delete('__t'); return o;});
  ok(JSON.stringify(iv)==='[6,12,24,48,96,120,true,1]','aralık 6/12/24…120 gün uzar; erken doğru uzatmaz; yanlış düşürür',iv);
  // 40 zorlu kelime az önce görülmüş, 5 zamanı gelmiş
  const ses=await G(()=>{const P=WordProgress,ws=WordStore.getWords(),now=Date.now(); ws.slice(0,40).forEach(w=>{w.wrongCount=1; P.map.set(P.key(w),Object.assign(P._blank(),{stage:1,seen:now-60000,due:now+9e5}));});
    ws.slice(40,45).forEach(w=>P.map.set(P.key(w),Object.assign(P._blank(),{stage:2,interval:3,seen:now-4*864e5,due:now-1000,advDay:'2020-01-01'})));
    ws.slice(45,85).forEach(w=>{w.wrongCount=1;}); launchGame('review-center'); const g=currentGameInstance; return {n:g.words.length,plan:g.plan,recent:g.words.filter(w=>ws.indexOf(w)<40).length,uniq:new Set(g.words.map(w=>P.key(w))).size};});
  ok(ses.n===20&&ses.uniq===20&&ses.plan.due===5&&ses.plan.hard===6&&ses.plan.fresh===9&&ses.recent===0,'tur: 5 zamanı gelen + 6 zorlu + 9 yeni; az önce sorulan yok',ses);
  await p.waitForTimeout(300); await p.screenshot({path:OUT+'rv_intro.png'});
  await p.click('.rv3d-size[data-size="10"]'); ok(await G(()=>currentGameInstance.words.length===10&&localStorage.getItem('review_session_size_v1')==='10'),'tur uzunluğu 10 seçilir ve hatırlanır');
  await p.click('#review-start-btn'); await p.waitForTimeout(600); await p.screenshot({path:OUT+'rv_q.png'});
  ok(await G(()=>{const e=new KeyboardEvent('keydown',{key:'1',ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented&&!currentGameInstance.locked;}),'Ctrl+1 engellenmez');
  const w0=await G(()=>({w:currentGameInstance.q.word,c:currentGameInstance.q.word.wrongCount||0}));
  await p.click('#review-options [data-correct="false"]'); await p.waitForTimeout(900); await p.screenshot({path:OUT+'rv_wrong.png'});
  const bt=await p.textContent('#rv3d-back'); ok(bt.includes(w0.w.en)&&bt.includes(w0.w.tr)&&/Senin seçtiğin/.test(bt),'yanlışta tüm anlam + seçilenin anlamı',bt);
  ok(await G(()=>currentGameInstance.queue.length===11&&currentGameInstance.queue[4].repeat===1&&currentGameInstance.queue[4].word===currentGameInstance.q.word),'yanlış kelime 4 kart sonra tekrar gelir');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000); ok(await G(()=>currentGameInstance.index===1),'Enter tek kart ilerletir');
  const bx=await G(()=>({s:WordProgress.stageOf(currentGameInstance.q.word),st:[...currentGameInstance.stages]}));
  await p.click('#review-options [data-correct="true"]'); await p.waitForTimeout(700); await p.screenshot({path:OUT+'rv_right.png'}); await p.waitForTimeout(850); await p.screenshot({path:OUT+'rv_fly.png'}); await p.waitForFunction(()=>currentGameInstance.index===2);
  const real=await G(()=>JSON.stringify(currentGameInstance.stages)===JSON.stringify(WordProgress.summary(currentGameInstance.pool).stages)); ok(real,'kutu sayıları hafıza motoruyla aynı');
  await G(()=>{ReviewCenterGame.CORRECT_DELAY=20;});
  for(let i=2;i<11;i++){ if(i===4){ // tekrar kartında yine yanlış
      const c=await G(()=>currentGameInstance.q.word.wrongCount); await p.click('#review-options [data-correct="false"]'); ok(await G(()=>currentGameInstance.q.word.wrongCount)===c,'tekrar kartında ikinci yanlış yeniden sayılmaz'); await p.click('#rv3d-continue'); }
    else await p.click('#review-options [data-correct="true"]'); await p.waitForFunction(n=>currentGameInstance.index>n,i); }
  while(await G(()=>currentGameInstance.phase==='play')){ const i=await G(()=>currentGameInstance.index); const st=await G(()=>WordProgress.stageOf(currentGameInstance.q.word)); await p.click('#review-options [data-correct="true"]'); await p.waitForFunction(n=>currentGameInstance.index>n,i); }
  await p.waitForTimeout(1100); await p.screenshot({path:OUT+'rv_done.png'});
  ok(await G(()=>currentGameInstance.results.length===10&&currentGameInstance.results.filter(r=>!r.correct).length===1&&currentGameInstance.fixed.size===1),'bitiş: 10 kelime, 1 yanlış, düzeltildi');
  await p.click('#review-retry-btn'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.words.length===1&&currentGameInstance.phase==='play'),'kaçırdıklarımı tekrar et');
  await p.click('#review-options [data-correct="true"]'); await p.waitForTimeout(100); await G(()=>closeGame()); await p.waitForTimeout(900);
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1000);
  await m.evaluate(()=>launchGame('review-center')); await m.waitForTimeout(400); await m.evaluate(()=>window.scrollTo(0,0)); await m.screenshot({path:OUT+'rv_ph_intro.png'});
  await m.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>x.en.length<9&&x.tr.length<20); g.queue[0]={word:w,repeat:0};}); await m.tap('#review-start-btn'); await m.waitForTimeout(500); await m.evaluate(()=>window.scrollTo(0,0)); await m.waitForTimeout(400); await m.screenshot({path:OUT+'rv_ph.png'});
  console.log('INFO 4. şık alt',await m.evaluate(()=>Math.round([...document.querySelectorAll('.mc3d-key')].pop().getBoundingClientRect().bottom)+'/'+innerHeight));
  await m.tap('#review-options [data-correct="false"]'); await m.waitForTimeout(900); await m.screenshot({path:OUT+'rv_ph_wrong.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('rv3d-continue').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight&&document.documentElement.scrollWidth<=innerWidth+1;}),'telefonda Devam görünür, taşma yok');
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
