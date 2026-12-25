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
  await post('register',{username:'bora',password:'Bora12345',email:'b@x.com'});
  await post('register',{username:'bora',password:'Bora12345',email:'b@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900},serviceWorkers:'block'}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(9000); const G=(f,a)=>p.evaluate(f,a);
  await G(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,D=86400000;
    window.wipe=()=>{closeGame();P.map.clear();P.dirty.clear();localStorage.removeItem('daily_new_v1_'+AuthStore.user.id);DailyGoal.set(30);WordStore.getDistractorPool().forEach(w=>w.wrongCount=0);};
    window.seeSome=(n,step=1)=>WordStore.getWords().filter(w=>/^[a-z]{3,7}$/.test(w.en)).filter((_,i)=>i%step===0).slice(0,n).forEach(w=>P.map.set(P.key(w),Object.assign(P._blank(),{stage:1,seen:Date.now()-3*D,due:Date.now()+9*D,interval:1,advDay:'2020-01-01'})));
    window.LOG=[]; const R=P.record; P.record=function(w,c,g,s,n){LOG.push([P.key(w),c,g,this.skillFor(g,s)]); return R.call(this,w,c,g,s,n);}; });
  // Üretici: 60 bulmaca, her kural
  let r=await G(()=>{wipe(); seeSome(900); const ws=WordStore.getWords(),bad=[]; let t=0,slots=0,fresh=0; const used=new Set();
    for(let n=0;n<60;n++){const t0=performance.now(),p=WheelMaker.make(ws,n%3?used:new Set()); t+=performance.now()-t0; if(!p){bad.push('yok');continue;} slots+=p.slots.length; p.slots.forEach(s=>used.add(s.en));
      const map=new Map(p.cells.map(c=>[c.x+','+c.y,c.ch])); if(map.size!==p.cells.length)bad.push('çakışan hücre'); if(p.w>8||p.h>6||p.cells.some(c=>c.x<0||c.y<0||c.x>=p.w||c.y>=p.h))bad.push('boyut'); const have=WheelMaker.counts(p.letters.join(''));
      p.slots.forEach((s,i)=>{ if(s.cells.map(c=>c.ch).join('')!==s.en)bad.push('harf '+s.en); if(!WheelMaker.fits(WheelMaker.counts(s.en),have))bad.push('çarkta yok '+s.en); if(!p.slots.some((q,j)=>j!==i&&q.cells.some(c=>s.cells.includes(c))))bad.push('kesişmiyor'); if(!s.seen)fresh++; });
      // Tahtada yan yana duran her harf dizisi sorulan bir kelime olmalı
      const runs=[]; for(const [dx,dy] of [[1,0],[0,1]])for(const c of p.cells){ if(map.has((c.x-dx)+','+(c.y-dy)))continue; let s='',x=c.x,y=c.y; while(map.has(x+','+y)){s+=map.get(x+','+y);x+=dx;y+=dy;} if(s.length>1)runs.push(s);} if(runs.sort().join()!==p.slots.map(s=>s.en).sort().join())bad.push('fazla dizi '+runs+' / '+p.slots.map(s=>s.en)); if(new Set(p.slots.map(s=>s.en)).size!==p.slots.length||p.slots.length<3||p.slots.length>5)bad.push('sayı'); }
    return {bad:bad.slice(0,5),ms:Math.round(t/60),avg:slots/60,fresh};});
  ok(!r.bad.length&&r.avg>=4&&r.fresh<=20,'60 bulmaca: kesişim, sınır, harfler ve komşuluk doğru; kelimeler görülmüş olanlardan',r); console.log('  ',JSON.stringify(r));
  r=await G(()=>{wipe(); LevelFocus.level=2; const ws=WordStore.getWords(),lv=[],n=[]; for(let i=0;i<8;i++){const p=WheelMaker.make(ws); if(p){n.push(p.slots.filter(s=>!s.seen).length); p.slots.forEach(s=>lv.push(s.w.ydsLevel));}} const none=n.length; seeSome(120,7); const m=[]; for(let i=0;i<10;i++){const p=WheelMaker.make(ws); if(p){m.push(p.slots.filter(s=>!s.seen).length); p.slots.filter(s=>!s.seen).forEach(s=>lv.push(s.w.ydsLevel));}} localStorage.setItem('daily_new_v1_'+AuthStore.user.id,JSON.stringify({day:WordProgress.today(),count:30})); const z=[]; for(let i=0;i<8;i++){const p=WheelMaker.make(ws); if(p)z.push(p.slots.filter(s=>!s.seen).length);} LevelFocus.level=0; return {none,m,max:Math.max(0,...lv),z};});
  ok(r.none===0&&r.m.length>0&&r.m.every(x=>x<=2)&&r.max<=2&&r.z.every(x=>x===0),'yeni kelime bölüm başına en çok 2, seviyeyi ve günlük hedefi aşmaz',r);
  r=await G(()=>{wipe(); launchGame('word-wheel'); const g=currentGameInstance; return [g.phase,document.getElementById('game-stage').textContent.includes('kurulamadı'),LOG.length];});
  ok(r[0]==='empty'&&r[1]&&!r[2],'uygun kelime yoksa nedeni yazılı ekran',r);
  // Oynanış
  const start=async()=>{await G(()=>{wipe(); seeSome(900); LOG.length=0; launchGame('word-wheel');}); await p.waitForTimeout(100);};
  await start();
  const swipe=async(word)=>{const pts=await G(w=>{const g=currentGameInstance,r=document.getElementById('ww-wheel').getBoundingClientRect(),u=[]; for(const c of w){const i=g.p.letters.findIndex((l,j)=>l===c&&!u.includes(j)); u.push(i);} return u.map(i=>[r.left+g.spots[i].x,r.top+g.spots[i].y]);},word); await p.mouse.move(...pts[0]); await p.mouse.down(); for(const q of pts.slice(1)){const m=await G(()=>0); await p.mouse.move(...q);} await p.mouse.up();};
  r=await G(()=>{const g=currentGameInstance; return {en:g.slot.en,clue:document.querySelector('#ww-clue .ww-mean').textContent===askTr(g.slot.w),leak:document.getElementById('mq').textContent.toLowerCase().includes(g.slot.en),cells:document.querySelectorAll('.ww-cell').length===g.p.cells.length,empty:[...document.querySelectorAll('.ww-cell')].every(x=>!x.textContent)};});
  ok(r.clue&&!r.leak&&r.cells&&r.empty,'ipucu Türkçe anlam; cevap ekranda yok',r);
  await swipe(r.en); r=await G(e=>{const g=currentGameInstance; return {log:LOG,done:g.p.slots.find(s=>s.en===e).done,note:document.getElementById('ww-note').textContent,score:g.score,next:g.slot.en!==e,want:10+e.length*2};},r.en);
  ok(r.done&&r.log.length===1&&r.log[0][1]&&r.log[0][3]==='recall'&&r.score===r.want&&r.next&&r.note.includes('='),'parmakla kaydırma: kelime dolar, recall bir kez yazılır, anlamı görünür, sıradaki ipucu gelir',r);
  r=await G(()=>{const g=currentGameInstance,n=LOG.length,s0=g.score; const t=(w)=>{const g=currentGameInstance,u=[]; for(const c of w)u.push(g.p.letters.findIndex((l,j)=>l===c&&!u.includes(j))); g.path=u; g._submit();}; window.T=t; const L=g.p.letters.slice(0,3).join('')+g.p.letters[3]; const j=[...L].reverse().join(''); const junk=[L,j].find(x=>!g.byEn.has(x)&&!g.p.slots.some(s=>s.en===x)); t(junk); const a=[LOG.length-n,g.score-s0,document.getElementById('ww-note').textContent]; const have=WheelMaker.counts(g.p.letters.join('')); const bonus=[...g.byEn.keys()].find(k=>/^[a-z]{3,7}$/.test(k)&&WheelMaker.fits(WheelMaker.counts(k),have)&&!g.p.slots.some(s=>s.en===k)); let bo=null; if(bonus){t(bonus);t(bonus);bo=g.score-s0;} const d=g.p.slots.find(s=>s.done); t(d.en); return {a,bo,log:LOG.length-n,zaten:document.getElementById('ww-note').textContent.includes('zaten')};});
  ok(r.a[0]===0&&r.a[1]===0&&r.a[2].includes('yok')&&(r.bo===null||r.bo===5)&&r.log===0&&r.zaten,'yanlış dizilim hata sayılmaz; bonus kelime bir kez puan, kayıt yok; bulunan tekrar sayılmaz',r);
  r=await G(()=>{const g=currentGameInstance,o=g.p.slots.filter(s=>!s.done&&s!==g.slot)[0]; LOG.length=0; T(o.en); return [LOG[0]&&LOG[0][3],o.done];});
  ok(r[0]==='practice'&&r[1],'başka ipucu açıkken bulunan kelime practice',r);
  // Klavye + dokunarak
  r=await G(()=>{const g=currentGameInstance; if(g.phase!=='play')return 'bitti'; const k=(key,x)=>window.dispatchEvent(new KeyboardEvent('keydown',Object.assign({key,cancelable:true},x))); const s=g.slot; LOG.length=0; k(s.en[0]);k('Backspace');const a=g.path.length; [...s.en].forEach(c=>k(c)); const w=document.getElementById('ww-word').textContent; k('Enter'); return [a,w.startsWith(s.en.toUpperCase()),s.done,LOG[0][0]===s.en];});
  ok(r==='bitti'||(r[0]===0&&r[1]&&r[2]&&r[3]),'klavyeyle yazma, geri silme, Enter',r);
  await start();
  r=await G(async()=>{const g=currentGameInstance,s=g.slot; LOG.length=0; document.getElementById('ww-hint').click(); const o=s.cells.filter(c=>c.open).length; T(s.en); const h=[o,LOG[0][3]]; const s2=g.slot; LOG.length=0; document.getElementById('ww-show').click(); const ex=document.getElementById('ww-over').textContent; const log=JSON.stringify(LOG); await new Promise(f=>setTimeout(f,300)); const stay=g.phase; g._submit(); document.getElementById('ww-hint').click(); document.getElementById('ww-show').click(); return {h,log,want:JSON.stringify([[s2.en,false,'word-wheel','recall']]),ex:ex.includes(s2.w.en)&&ex.includes(s2.w.tr),stay,n:LOG.length,miss:g.missed.length};});
  ok(r.h[0]===1&&r.h[1]==='practice','"Harf aç" bir harf açar, kelime practice olur',r);
  ok(r.log.startsWith(r.want.slice(0,-1))&&r.ex&&r.stay==='explain'&&r.miss===1,'"Göster": bir yanlış kaydı, tüm anlamlar "Devam" denene kadar durur, art arda basılamaz',r);
  r=await G(async()=>{const g=currentGameInstance,ST=[]; const o=AuthStore.recordStatToBackend; AuthStore.recordStatToBackend=(...a)=>{if(a[1])ST.push(a[0]);}; const seen=[]; let words=0; for(let i=0;i<1500&&g.phase!=='done';i++){ const c=document.getElementById('ww-continue'); if(c)c.click(); else if(g.phase==='play'){ if(!seen.includes(g.p)){seen.push(g.p);words+=g.p.slots.length;} T(g.slot.en);} await new Promise(f=>setTimeout(f,10)); } const all=seen.flatMap(p=>p.slots.map(s=>s.en)); const x={phase:g.phase,p:seen.length,total:g.found.length+g.missed.length===words,uniq:new Set(all).size===all.length,retry:!!document.getElementById('ww-retry'),left:g.timers.size+g.listeners.length}; closeGame(); AuthStore.recordStatToBackend=o; x.st=ST.join(); return x;});
  ok(r.phase==='done'&&r.p===3&&r.total&&r.uniq&&r.retry&&r.left===0&&r.st==='word-wheel','3 bölüm, tekrarsız kelimeler; puan bir kez; bitişte temizlik',r);
  await start(); r=await G(()=>{const x=[!document.querySelector('#game-stage canvas'),!!document.querySelector('.mq.ww')]; const g=currentGameInstance; closeGame(); launchGame('multiple-choice'); x.push(!document.querySelector('.ww')); closeGame(); x.push(g.phase,JSON.stringify([...document.querySelectorAll('.game-card[data-game]')].map(c=>c.dataset.game))===JSON.stringify(DEFAULT_CARD_ORDER)); return x;});
  ok(r[0]&&r[1]&&r[2]&&r[3]==='destroyed'&&r[4],'2D: tuval yok; çerçeve başka oyuna kalmaz; kart sırası varsayılanla aynı',r);
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  // Telefon
  p=await page(b,Object.assign({},devices['iPhone 13'],{serviceWorkers:'block'})); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  await p.evaluate(()=>{WordProgress.flush=async()=>{}; WordStore.getWords().slice(0,2500).forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,seen:1,due:9e15}))); launchGame('word-wheel');});
 await p.waitForTimeout(1200); await p.screenshot({path:OUT+'cark-1.png'});
  r=await p.evaluate(()=>{const f=id=>document.getElementById(id).getBoundingClientRect(),w=f('ww-wheel'),g=currentGameInstance,c=[...document.querySelectorAll('.ww-cell')].map(x=>x.getBoundingClientRect()); const t=[...document.querySelectorAll('.ww-tool')].map(x=>x.getBoundingClientRect()); const L=[...document.querySelectorAll('.ww-letter')].map(x=>x.getBoundingClientRect()); const hit=t.some(a=>L.some(q=>a.left<q.right&&a.right>q.left&&a.top<q.bottom&&a.bottom>q.top)); return {y:scrollY,bottom:Math.round(w.bottom),h:innerHeight,cell:Math.round(c[0].width),low:Math.round(Math.max(...c.map(x=>x.bottom))),note:Math.round(f('ww-note').top),wt:Math.round(w.top),hit,coin:Math.round(g.coin)};});
  ok(r.y===0&&r.bottom<=r.h&&r.cell>=24&&r.low<=r.wt&&!r.hit&&r.coin>=40,'telefon: tahta + çark kaydırmadan sığar, düğmeler harflerin üstüne binmez',r); console.log('  ',JSON.stringify(r));
  r=await p.evaluate(()=>{const g=currentGameInstance; g._note('uzun anlam, '.repeat(16)); const n=document.getElementById('ww-note').getBoundingClientRect(),L=Math.min(...[...document.querySelectorAll('.ww-letter')].map(x=>x.getBoundingClientRect().top)); document.getElementById('ww-note').click(); return [n.bottom<=L,document.getElementById('ww-note').textContent];});
  ok(r[0]&&r[1]==='','uzun not harfleri kapatmaz, dokununca kapanır',r);
  // En uzun ipucu ve en geniş tahtalarla, iki telefon boyu: hiçbir şey üst üste binmez, çark yerinden oynamaz
  for(const [w,h] of [[390,664],[320,568],[360,740]]){ await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(150);
    r=await p.evaluate(()=>{const g=currentGameInstance,B=e=>e.getBoundingClientRect(),bad=[]; let min=99,umin=99; const tops=new Set(),keep=[g.p,g.slot];
      const one=(tag)=>{const c=[...document.querySelectorAll('.ww-cell')].map(B),w=B(document.getElementById('ww-wheel')),q=B(document.getElementById('ww-clue')),L=[...document.querySelectorAll('.ww-letter')].map(B),T=[...document.querySelectorAll('.ww-tool')].map(B),n=B(document.getElementById('ww-word')); tops.add(Math.round(w.top)); if(/uzun/.test(tag))umin=Math.min(umin,c[0].width);else min=Math.min(min,c[0].width);
        if(Math.min(...c.map(x=>x.top))<q.bottom-1)bad.push(tag+' ipucu'); if(Math.max(...c.map(x=>x.bottom))>w.top-44)bad.push(tag+' yazı yeri'); if(c.some(x=>x.left<0||x.right>innerWidth))bad.push(tag+' en'); if(w.bottom>innerHeight)bad.push(tag+' çark');
        if(T.some(a=>a.left<0||a.right>innerWidth||a.bottom>innerHeight||L.some(q=>a.left<q.right&&a.right>q.left&&a.top<q.bottom&&a.bottom>q.top)))bad.push(tag+' düğme');};
      for(let i=0;i<30;i++){const x=WheelMaker.make(g.words,new Set()); if(!x)continue; g.p=x; g._puzzle(); one(i);
        const o=g.slot.w.tr; g.slot.w.tr='bir durumu bütün yönleriyle ele almak, enine boyuna incelemek; soruşturmak, araştırmak, üzerinde uzun uzun düşünmek, tartmak'; g._select(g.slot); one(i+' uzun'); g.slot.w.tr=o;}
      return {bad:bad.slice(0,6),n:bad.length,min,umin,tops:Math.max(...tops)-Math.min(...tops)};});
    ok(!r.n&&r.min>=17&&r.umin>=13&&r.tops<=1,`${w}x${h}: 30 bulmaca, uzun ipucuyla da üst üste binme yok, çark sabit`,r); console.log('INFO',w,JSON.stringify(r)); await p.evaluate(()=>{const g=currentGameInstance; g.slot.w.tr+=''; g._path();}); await p.screenshot({path:OUT+'cark-'+w+'.png'}); }
  await p.setViewportSize({width:390,height:664}); await p.waitForTimeout(150);
  await p.evaluate(()=>{const g=currentGameInstance; const t=(w,go)=>{const u=[]; for(const c of w)u.push(g.p.letters.findIndex((l,j)=>l===c&&!u.includes(j))); g.path=u; if(go)g._submit();else{g.tap=true;g._path();}}; t(g.slot.en,1); window.t2=()=>t(g.slot.en,0); window.t3=()=>{while(g.phase==='play')t(g.slot.en,1);};}); await p.waitForTimeout(1200); await p.evaluate(()=>t2()); await p.waitForTimeout(500); await p.screenshot({path:OUT+'cark-2.png'});
  await p.evaluate(()=>t3()); await p.waitForTimeout(700); await p.screenshot({path:OUT+'cark-3.png'}); await p.waitForSelector('#ww-continue'); await p.waitForTimeout(400); await p.screenshot({path:OUT+'cark-4.png'});
  ok(!p.errs.length,'telefonda sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?fails+' HATA':'TAMAM'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
