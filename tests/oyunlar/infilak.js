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


  const bekle=ms=>p.waitForTimeout(ms), D=`g.q.options.findIndex(o=>o.correct)`, Y=`g.q.options.findIndex(o=>!o.correct)`; let r;
  const basla=(sn=20,x=p)=>x.evaluate(sn=>{closeGame(); launchGame('time-attack'); const g=window.g=currentGameInstance; g.startRound(sn); window.LOG=[]; if(!window._rm){window._rm=WordStore.recordMistake;window._rs=WordStore.recordSuccess;window._ca=Confused.add;} WordStore.recordMistake=function(...a){LOG.push(['bad',...a]);return _rm.apply(this,a);}; WordStore.recordSuccess=function(...a){LOG.push(['ok',...a]);return _rs.apply(this,a);}; Confused.add=function(...a){LOG.push(['cf']);return _ca.apply(this,a);};},sn);
  const kal=(ms)=>p.evaluate(ms=>{g.endTime=Date.now()+ms;},ms);
  const de=(e)=>G(new Function(`g.answer(${e})`));
  const oda=()=>G(()=>{const e=document.getElementById('ta-oda'),gor=s=>getComputedStyle(e.querySelector(s)).display!=='none'; return {is:e.dataset.is,p:e.dataset.p,gitti:e.classList.contains('gitti'),pat:e.classList.contains('patladi'),y1:gor('.ta-a .kisi:not(.sira) .y1'),y3:gor('.ta-a .y3'),sn:document.getElementById('ta-sec')?.textContent};});
  const gizle=v=>G(new Function(`Object.defineProperty(document,'hidden',{value:${v},configurable:true}); document.dispatchEvent(new Event('visibilitychange'));`));

  // ---------- giriş ekranı
  await G(()=>{localStorage.setItem('time_attack_mode_v1','can'); localStorage.setItem('time_attack_sec_v1','{"sure":90,"can":15}'); localStorage.setItem('time_attack_best_v1','{"60":900,"can15":80}'); launchGame('time-attack');}); await bekle(450);
  r=await G(()=>[document.querySelector('.ta-ad').textContent,[...document.querySelectorAll('.ta-dur')].map(b=>b.firstChild.textContent+b.getAttribute('aria-pressed')).join(),!!document.getElementById('ta-best')]);
  ok(r[0]==='İnfilak'&&r[1]==='Kısafalse,Ortatrue,Uzunfalse,Sürprizfalse'&&!r[2],'giriş: dört fitil, eski kayıtlarla da Orta seçili, eski puan rekoru karışmaz',r);
  await p.click('.ta-dur[data-duration="0"]'); await p.click('.ta-dur[data-duration="30"]'); await p.click('.ta-dur[data-duration="12"]'); await p.screenshot({path:OUT+'inf_giris.png'});
  await G(()=>{closeGame(); launchGame('time-attack');}); r=await G(()=>[currentGameInstance.fuse,JSON.parse(localStorage.getItem('time_attack_sec_v1'))]); ok(r[0]===12&&r[1].sure===90&&r[1].bomba===12,'fitil hatırlanır, eski seçim silinmez',r);
  await bekle(450); await p.click('#ta-start'); ok(await G(()=>currentGameInstance.phase==='play'&&currentGameInstance.duration===12&&document.querySelectorAll('.mq-opt').length===4),'Başla beklemeden oyunu açar');

  // ---------- doğru: fitil sönmez, bomba geçer ve kaldığı yerden gelir
  await basla(20); await kal(12000); await de(D); await bekle(150); let o=await oda(); r=await G(()=>[g.pausedLeft,BombRoom.holder,getComputedStyle(document.getElementById('ta-tag')).visibility]);
  ok(o.gitti&&!o.pat&&r[1]===0&&r[0]>11500&&r[2]==='visible','doğru: bomba Defne’ye geçer, kelime yerinde kalır',[o,r]); await p.screenshot({path:OUT+'inf_gecti.png'});
  await bekle(450); o=await oda(); r=await G(()=>[g.timeLeftMs(),g.pausedLeft,g.asked,g.lives,g.correctCount,LOG.length,document.querySelectorAll('.dim,.correct').length]);
  ok(o.gitti&&r[0]>11200&&r[0]<12000&&r[1]===null&&r[2]===2&&r[3]===3&&r[4]===1&&r[5]===1&&!r[6],'yeni kelime gelir, bomba Defne’de aynı fitille yanmaya devam eder',[o,r]);
  r=[]; for(let i=0;i<5;i++){await kal(12000); await de(D); await bekle(520); r.push(await G(()=>[g.holder,BombRoom.holder,document.getElementById('ta-oda').classList.contains('gitti')].join()));} ok(r.join('|')==='1,1,true|2,2,true|,,false|0,0,true|1,1,true','bomba sırayla dolaşır: Kerem, Can, siz, Defne, Kerem',r);
  await basla(20); await G(()=>{const b=JSON.parse(localStorage.getItem('time_attack_best_v1')); delete b.bomba20; localStorage.setItem('time_attack_best_v1',JSON.stringify(b));}); await kal(12000); await de(D); await bekle(520);
  // ---------- gerilim aşamaları
  await kal(18000); await bekle(150); const o1=await oda(); await kal(9000); await bekle(150); const o2=await oda(); await kal(3500); await bekle(650); const o3=await oda();
  ok(o1.p==='1'&&o1.y1&&o1.sn==='18'&&o2.p==='2'&&!o2.y1&&o3.p==='3'&&o3.y3&&o3.sn==='3','oda üç aşamada gerilir, sayaç doğru',[o1,o2,o3]); await p.screenshot({path:OUT+'inf_gergin.png'});
  // ---------- son 4 saniyede bilmek: arkadaşta patlar, hak gitmez, yeni fitil biraz kısa
  await kal(3000); await de(D); await bekle(200); o=await oda(); r=await G(()=>[g.lives,g.blasts,document.getElementById('ta-kimde').innerText]); ok(o.gitti&&o.pat&&r[0]===3&&r[1]===1&&r[2]==='Son anda! Boşta patladı.'&&await G(()=>g.holder===1&&!document.querySelector('.ta-oda .kisi.sira')),'son anda bilince bomba boşta patlar, hak gitmez',[o,r]);
  await bekle(950); r=await G(()=>[g.duration,g.timeLeftMs(),g.lives,g.asked,g.holder===1&&BombRoom.holder===1?1:0]); ok(Math.abs(r[0]-18.4)<.01&&r[1]>17500&&r[2]===3&&r[3]===3&&r[4]===1,'yeni bomba sıradakinde (Kerem) biraz kısa fitille yanar',r);
  r=await G(()=>{const b=g.blasts; g.blasts=40; g._light(); const x=g.duration; g.blasts=b; g._light(); return x;}); ok(r===8,'fitil 8 saniyenin altına inmez',r);

  // ---------- yanlış
  r=await G(()=>{const i=g.q.options.findIndex(x=>!x.correct),w=g.q.word,c=g.q.options[i].word; window.W1=w; LOG.length=0; g.answer(i); return {en:w.en,tr:w.tr,cen:c.en,ctr:c.tr};}); await bekle(750);
  let x=await G(()=>({t:document.getElementById('mq').innerText.replace(/\s*;\s*/g,'; ').replace(/\n+/g,' '),raw:document.getElementById('mq').textContent,l:g.lives,full:document.querySelectorAll('#ta-lives .full').length,log:LOG.map(a=>a[0]).join(),a:g.awaitingContinue,kes:document.activeElement.id,is:document.getElementById('ta-oda').dataset.is})); await p.screenshot({path:OUT+'inf_yanlis.png'});
  ok(x.a&&x.raw.includes(r.en)&&x.raw.includes(r.tr)&&x.raw.includes(r.cen)&&x.raw.includes(r.ctr)&&x.l===2&&x.full===2&&x.log==='bad,cf'&&x.kes==='ta-continue'&&x.is==='patladi'&&/Kerem’de patladı\. Ekibin 2 hakkı kaldı/.test(x.t),'yanlış: bomba kimdeyse orada patlar, iki kelimenin tüm anlamları, bir hak gider',[r,x]);
  await bekle(1500); ok(await G(()=>g.awaitingContinue&&g.lives===2),'Devam beklenir, kendiliğinden geçmez'); await gizle(true); await gizle(false); ok(await G(()=>g.awaitingContinue&&g.pausedLeft!=null),'Devam beklerken uygulamadan çıkıp dönmek süreyi başlatmaz');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await bekle(100); r=await G(()=>[g.awaitingContinue,g.timeLeftMs()/1000/g.duration,g.lives,document.getElementById('ta-oda').dataset.p,g.asked]); ok(!r[0]&&r[1]>.95&&r[2]===2&&r[3]==='1'&&r[4]===4&&await G(()=>g.holder===2&&BombRoom.holder===2),'Devam: yeni bomba dolu fitille, sıradakinde (Can)',r);

  // ---------- fitil bitti
  await G(()=>{LOG.length=0; g.q.from=15000; g.endTime=Date.now()+60;}); await bekle(900); r=await G(()=>[g.lives,LOG.map(a=>a[0]).join(),document.getElementById('mq').innerText,g.awaitingContinue]); ok(r[0]===1&&r[1]==='bad'&&/Fitil bitti/.test(r[2])&&/Ekibin 1 hakkı kaldı/.test(r[2])&&r[3],'fitil bitince hak gider, karıştırma yazılmaz',r);
  await G(()=>{g.updateClock(); g.answer(0); g._timeUp();}); ok(await G(()=>g.lives===1),'aynı bomba iki kez patlamaz');
  await G(()=>{g._continue(); g.lives=3; LOG.length=0; g.q.from=5000; g.missed.delete(WordProgress.key(g.q.word)); g.endTime=Date.now()+60;}); await bekle(900); r=await G(()=>[g.lives,LOG.length,document.getElementById('mq').innerText,g.missed.has(WordProgress.key(g.q.word)),g.retryQueue.some(e=>e.word===g.q.word)]); ok(r[0]===2&&r[1]===0&&/yanlış sayılmadı/.test(r[2])&&!r[3]&&r[4],'okumaya süre yetmeyen kelime yanlış yazılmaz, yine sorulur',r);
  // ---------- kaçan kelime geri gelir, tekrar practice; ikinci yanlış yazılmaz; son hak → sonuç
  await G(()=>{g._continue(); g.queue.unshift(W1); g.retryQueue=[]; g.wasRetry=false; g.last=null; g.nextQuestion(); LOG.length=0;}); r=await G(()=>g.q.word===W1); await de(D); await bekle(500); ok(r&&await G(()=>LOG[0][3]==='practice'&&g.fixed.size===1),'kaçan kelime bilinince alıştırma sayılır');
  await G(()=>{g.queue.unshift(W1); g.retryQueue=[]; g.last=null; g.nextQuestion(); LOG.length=0; g.lives=1;}); await de(Y); await bekle(750); r=await G(()=>[LOG.length,g.lives,document.getElementById('ta-continue').textContent,document.getElementById('mq').innerText]); ok(r[0]===0&&r[1]===0&&r[2]==='Sonucu gör'&&/Üç hak da bitti/.test(r[3]),'ikinci yanlış yeniden yazılmaz, son bombada Sonucu gör',r);
  await bekle(450); await p.click('#ta-continue'); await bekle(300); await p.screenshot({path:OUT+'inf_son.png'});
  r=await G(()=>({t:document.getElementById('game-stage').innerText,b:JSON.parse(localStorage.getItem('time_attack_best_v1')),s:g.score,ph:g.phase,d:[...document.querySelectorAll('.ls-foot button')].map(b=>b.textContent.trim()+(b.matches('.wk-main')?'*':'')).join(),is:document.getElementById('ta-oda').dataset.is}));
  ok(r.ph==='over'&&r.t.includes(`${r.s} kez elden ele`)&&/İlk rekorunuz/.test(r.t)&&/Sonra doğru bildiniz/.test(r.t)&&r.b.bomba20===r.s&&r.b['60']===900&&r.b.can15===80&&r.d==='Kaçırdıklarımı çalış*,Bitir,Yeniden oyna'&&r.is==='son','bitiş: sayı, rekor (eskileri durur), kaçanlar, düğmeler',r);
  await bekle(450); await p.click('#ta-replay'); ok(await G(()=>g.phase==='play'&&g.score===0&&g.lives===3&&!g.missed.size&&!g.blasts),'Yeniden oyna temiz tur');
  // ---------- klavye, basılı tuş, çift cevap
  r=await G(()=>{const n=String(g.q.options.findIndex(o=>o.correct)+1); window.dispatchEvent(new KeyboardEvent('keydown',{key:n,repeat:true})); const a=g.q.locked; const e=new KeyboardEvent('keydown',{key:n,ctrlKey:true,cancelable:true}); window.dispatchEvent(e); const b=g.q.locked; window.dispatchEvent(new KeyboardEvent('keydown',{key:n})); g.answer(0); g.answer(1); return [a,b,g.q.locked,g.correctCount,g.lives];}); ok(!r[0]&&!r[1]&&r[2]&&r[3]===1&&r[4]===3,'basılı tuş ve Ctrl cevap vermez; geçişte ikinci cevap sayılmaz',r);
  // ---------- arka plan: oynarken ve bomba arkadaştayken
  await bekle(600); await gizle(true); r=[await G(()=>g.timeLeftMs())]; await bekle(700); r.push(await G(()=>g.timeLeftMs())); await gizle(false); r.push(await G(()=>g.pausedLeft)); ok(Math.abs(r[0]-r[1])<5&&r[2]===null,'arka planda fitil durur, dönünce akar',r);
  await de(D); await gizle(true); await bekle(700); r=[await G(()=>g.pausedLeft)]; await bekle(300); r.push(await G(()=>g.pausedLeft)); await gizle(false); r.push(await G(()=>g.pausedLeft)); ok(r[0]!=null&&r[0]===r[1]&&r[2]===null,'bomba arkadaştayken uygulamadan çıkılırsa dönünce akar',r);
  await kal(2000); await de(D); await gizle(true); await bekle(1300); r=[await G(()=>[g.pausedLeft,g.duration*1000])]; await gizle(false); r.push(await G(()=>g.pausedLeft)); ok(r[0][0]!=null&&Math.abs(r[0][0]-r[0][1])<30&&r[1]===null,'arkadaşta patlarken çıkılırsa yeni fitil dönünce yanar',r);
  // ---------- Can'dayken son anda: boşta patlar, yeni bomba sizde yanar
  await basla(20); await G(()=>{g.holder=2; g.render();}); await kal(2000); await de(D); await bekle(200); r=[await G(()=>[document.getElementById('ta-kimde').innerText,g.lives])]; await bekle(950); r.push(await G(()=>[g.holder,BombRoom.holder,g.timeLeftMs()>17000])); ok(r[0][0]==='Son anda! Boşta patladı.'&&r[0][1]===3&&r[1][0]===null&&r[1][1]===null&&r[1][2],'Can’dayken son anda bilinince boşta patlar, yeni bomba sizde',r);
  // ---------- sürpriz fitil
  await basla(0); r=await G(()=>{const a=[]; for(let i=0;i<200;i++){g._light(); a.push(g.duration);} return [Math.min(...a),Math.max(...a)];}); await kal(9000); await bekle(150); const s1=(await oda()).sn; await kal(4500); await bekle(150); const s2=(await oda()).sn; ok(r[0]>=12&&r[1]<=28&&r[1]-r[0]>10&&s1===''&&s2==='5','sürpriz: uzunluk değişir, sayı yalnızca son 5 saniyede',[r,s1,s2]);
  // ---------- 60 doğruda biter
  await basla(20); r=await G(async()=>{g.correctCount=59; g.answer(g.q.options.findIndex(o=>o.correct)); await new Promise(f=>setTimeout(f,550)); return [g.phase,document.querySelector('.ta-ad').textContent,document.querySelector('.ls-foot .wk-main').textContent];}); ok(r[0]==='over'&&r[1]==='60 kez elden ele'&&r[2]==='Bitir','60 doğruda tur güzelce biter',r);
  // ---------- hiç bilmeden bitiş
  await basla(20); r=await G(async()=>{for(let i=0;i<3;i++){g.answer(g.q.options.findIndex(o=>!o.correct)); await new Promise(f=>setTimeout(f,600)); g._continue();} return [g.phase,document.querySelector('.ta-ad').textContent,document.getElementById('mq').innerText];}); ok(r[0]==='over'&&r[1]==='Tur bitti'&&!/\b0\b/.test(r[2]),'hiç bilinmeden bitince "0" yazılmaz',r);
  // ---------- çok yanlışta tur aynı birkaç kelimeye takılmaz
  await basla(20); r=await G(()=>{const e=g, h=Object.create(e); Object.assign(h,{asked:0,tries:new Map(),retryQueue:[],queue:e._order(),last:null,wasRetry:false}); const k=[]; for(let i=0;i<40;i++){const w=h.pickWord(); h.asked++; k.push(w.en); const key=WordProgress.key(w), n=h.tries.get(key)||0; h.tries.set(key,n+1); if(n<2)h.retryQueue.push({word:w,dueAt:h.asked+(n?8:3)});} const c={}; k.forEach(x=>c[x]=(c[x]||0)+1); return {farkli:Object.keys(c).length,cok:Math.max(...Object.values(c)),ardarda:k.some((x,i)=>i&&x===k[i-1])};}); ok(r.farkli>=18&&r.cok<=4&&!r.ardarda,'hepsi yanlışken de kelimeler çeşitli',r);
  ok(await G(()=>{const w=WordStore.getWords()[0]; return uniqueWords([w,{...w,id:'zz'},WordStore.getWords()[1]]).length===2;}),'iki kaydı olan kelime turda bir kez');
  // ---------- yarıda çıkış, geçiş anında çıkış
  r=await G(async()=>{localStorage.removeItem('time_attack_best_v1'); g.correctCount=5; g.answer(g.q.options.findIndex(o=>o.correct)); closeGame(); launchGame('multiple-choice'); await new Promise(f=>setTimeout(f,1100)); const v=[JSON.parse(localStorage.getItem('time_attack_best_v1')).bomba20,document.querySelectorAll('.ta,.ta-oda').length,g.phase]; closeGame(); return v;}); ok(r[0]===6&&r[1]===0&&r[2]==='destroyed','geçiş anında çıkınca rekor yazılır, başka oyuna karışmaz',r);
  // ---------- rastgele uzun oyun: hiçbir durumda takılmaz
  r=await G(async()=>{const son=[]; for(let t=0;t<12;t++){closeGame(); launchGame('time-attack'); const g=window.g=currentGameInstance; g._later=(f)=>{g.timers.push(setTimeout(f,0));}; g.startRound([12,20,30,0][t%4]); let n=0; while(g.phase==='play'&&n++<400){const z=Math.random(); if(g.awaitingContinue)g._continue(); else if(g.q.locked)await new Promise(f=>setTimeout(f,1)); else if(z<.08){g.endTime=Date.now()-1; g.updateClock();} else if(z<.2)g.answer(g.q.options.findIndex(o=>!o.correct)); else {if(z<.4)g.endTime=Date.now()+2500; g.answer(g.q.options.findIndex(o=>o.correct));} if(g.lives<0||g.lives>3||g.duration<8||g.duration>30)son.push(['sinir',g.lives,g.duration]);} if(g.phase!=='over')son.push(['takildi',g.phase,n]);} return son;}); ok(!r.length,'12 rastgele tur takılmadan biter',r);
  // ---------- az kelimeyle
  r=await G(()=>{const e=WordStore.getWords; WordStore.getWords=()=>e.call(WordStore).slice(0,1); closeGame(); launchGame('time-attack'); const g=currentGameInstance; g.startRound(20); const a=[g.q.options.length]; g.answer(g.q.options.findIndex(o=>o.correct)); WordStore.getWords=e; return a;}); await bekle(600); ok(r[0]===4&&await G(()=>currentGameInstance.phase==='play'),'tek kelimelik seçimde de oynanır',r);

  // ---------- ekran boyları: en uzun kelimelerle hiçbir yazı kesilmez, düğmeler ekranda
  for(const [W,H] of [[320,568],[360,640],[390,844],[412,915],[768,1024],[844,390]]){
    const k=await page(b,{viewport:{width:W,height:H},hasTouch:true,isMobile:true}); await login(k,'ayse','Ayse12345'); await k.waitForTimeout(900); await basla(20,k);
    const kr=await k.evaluate(async()=>{const bad=[]; const L=uniqueWords(WordStore.getAllWords()), T=[...L].sort((a,b)=>b.tr.length-a.tr.length).slice(0,4), E=[...L].sort((a,b)=>b.en.length-a.en.length).slice(0,4); const see=(n)=>{g.updateClock(); g.fit(); const u=document.querySelector('.mq-up').getBoundingClientRect(); for(const e of document.querySelectorAll('.ta-tag,.ta-delik h1,.mq-opt span')) if(e.scrollWidth>e.clientWidth+1&&e.clientWidth||e.matches('.ta-tag')&&e.scrollHeight>e.clientHeight+1) bad.push([n,'yazi',e.textContent]); const t=document.querySelector('.ta-tag'); if(t){const r=t.getBoundingClientRect(); if(r.left<u.left||r.right>u.right||r.bottom>u.bottom+1)bad.push([n,'etiket',r.bottom,u.bottom]);} const o=document.querySelector('.mq-opts'); if(o&&o.scrollHeight>o.clientHeight+1&&innerHeight>500)bad.push([n,'sik',o.scrollHeight,o.clientHeight]); const m=[...document.querySelectorAll('.mq-main,.ls-foot button')].map(x=>x.getBoundingClientRect().bottom); if(m.length&&Math.max(...m)>innerHeight+1)bad.push([n,'dugme',m]); if(document.documentElement.scrollWidth>innerWidth+1)bad.push([n,'en']);};
      for(const l of [T,E]) for(const dir of ['en-to-tr','tr-to-en']){ g.q={word:l[0],dir,locked:false,from:20000,options:l.map((w,i)=>({text:dir==='en-to-tr'?askTr(w):w.en,correct:!i,word:w}))}; g.render(); see(dir); }
      g.answer(1); await new Promise(f=>setTimeout(f,650)); see('aciklama'); g._continue(); g.lives=0; g.awaitingContinue=true; g._continue(); see('son'); g.renderSetup(); see('giris'); return bad;});
    await k.screenshot({path:OUT+`inf_${W}.png`}); ok(!kr.length&&!k.errs.length,`${W}x${H}: en uzun kelimelerle sığar`,[kr,k.errs]); await k.context().close();
  }
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
