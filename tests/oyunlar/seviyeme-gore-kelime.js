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

  const [,A]=await post('login',{username:'ayse',password:'Ayse12345'}); const U='http://localhost:'+process.env.PORT+'/api/', H={'Content-Type':'application/json',Authorization:'Bearer '+A.token};
  const W=async()=>(await fetch(U+'words',{headers:H})).json(), put=async b=>(await fetch(U+'lessons',{method:'POST',headers:H,body:JSON.stringify(b)})).json(), ov=async()=>(await fetch(U+'lessons?overview=1',{headers:H})).json();
  // sunucu
  ok((await W()).level_ready===false,'yeni kullanıcıda seviye bilinmiyor'); ok((await ov()).level_ready===false,'harita da öyle; açınca bilinir sayılmaz'); ok((await W()).level_ready===false,'harita açılınca da değişmez');
  let p=await page(b,{viewport:{width:1100,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(6000); const G=(f,a)=>p.evaluate(f,a);
  await G(()=>{window.dist=(l)=>[1,2,3,4,5].map(n=>Math.round(100*l.filter(w=>w.ydsLevel===n).length/l.length));window.avg=(fn,n=60)=>{let a=[];for(let i=0;i<n;i++)a.push(...fn());return dist(a)};window.ord=(o={})=>WordProgress.order(WordStore.getWords(),{gameType:'multiple-choice',limit:15,...o})});
  const all=await G(()=>dist(WordStore.words)); console.log('INFO havuz %'+all);
  // hiç ölçülmemiş yeni kullanıcı: ilk kelimeler kolaydan; seviye biliniyor sayılmaz; 100 kelimeden sonra eski düzen
  const y=await G(()=>({d:avg(ord),c:LevelFocus.current(),n:LevelFocus.newcomer()})); ok(y.d[0]+y.d[1]>=90&&y.d[3]+y.d[4]===0&&y.c===0&&y.n,'yeni kullanıcının ilk kelimeleri 1-2. seviyeden',y);
  ok(await G(()=>{WordStore.useOnlyDifficult=true;const n=LevelFocus.newcomer();WordStore.useOnlyDifficult=false;return !n}),'kelimesini kendi seçene karışılmaz');
  await G(()=>{for(let i=0;i<100;i++)WordProgress.map.set('gorulmus-'+i,{stage:1,due:9e15,seen:1})});
  let d=await G(()=>avg(ord)); console.log('INFO seviye yok %'+d); ok(d.every((x,i)=>Math.abs(x-all[i])<=6)&&await G(()=>document.getElementById('level-focus-box').classList.contains('hidden')),'seviye bilinmiyorsa eski düzen, anahtar gizli',d);
  // testi çöz -> 1. seviye bile olsa çalışır
  let r=await put({action:'set_level',level_number:1}); ok(r.level_ready===true&&(await W()).level_ready===true&&(await ov()).level_ready===true,'testle 1. seviye çıkan da bilinir'); await put({action:'reset'}); ok((await W()).level_ready===false&&(await ov()).level_ready===false,'sıfırlayınca bilinmez');
  await put({action:'set_level',level_number:3}); r=await put({action:'complete',level_number:1,correct_count:1,total_questions:10,completed_words:[]}); ok((await ov()).level_ready===true&&(await ov()).user_level===3,'ders sonucu işareti silmez');
  await p.reload(); await css(p); await p.waitForFunction(()=>WordStore.words.length>3000&&LevelFocus.level===3); await G(()=>{window.dist=(l)=>[1,2,3,4,5].map(n=>Math.round(100*l.filter(w=>w.ydsLevel===n).length/l.length));window.avg=(fn,n=60)=>{let a=[];for(let i=0;i<n;i++)a.push(...fn());return dist(a)};window.ord=(o={})=>WordProgress.order(WordStore.getWords(),{gameType:'multiple-choice',limit:15,...o})});
  ok(await G(()=>!document.getElementById('level-focus-box').classList.contains('hidden')&&document.getElementById('level-focus-toggle').checked&&document.getElementById('level-focus-badge').textContent==='Seviye 3'),'anahtar göründü, açık');
  d=await G(()=>avg(ord)); console.log('INFO seviye 3 %'+d); ok(d[2]>62&&d[2]<78&&d[3]>13&&d[3]<27&&d[1]>5&&d[1]<16&&!d[0]&&!d[4],'%70 kendi, %20 üst, %10 alt',d);
  for(const L of [1,5]){ d=await G(L=>{LevelFocus.level=L;const x=avg(ord);LevelFocus.level=3;return x},L); ok(L===1?d[0]===100:d[4]>=70&&d[3]>0,'uçta: seviye '+L+(L===1?' (yolun başında üst seviye gelmez)':''),d); }
  // kademe: 1. seviye bittikçe üst seviyenin payı artar; seviye içinde de en kolaydan başlanır; başlangıçta oyun önce öğretileni sorar
  d=await G(()=>{const m=WordProgress.map,l=WordStore.words.filter(w=>w.ydsLevel===1);WordProgress.map=new Map(l.slice(0,l.length>>1).map(w=>[WordProgress.key(w),{stage:2,due:9e15,seen:1}]));LevelFocus.level=1;const x=avg(()=>LevelFocus.arrange(WordStore.words.filter(w=>!WordProgress.get(w))).slice(0,20));WordProgress.map=m;LevelFocus.level=3;return x}); ok(d[1]>=8&&d[1]<=22&&Math.abs(d[0]+d[1]-100)<=1&&d[2]+d[3]+d[4]===0,'1. seviyenin yarısı bitince üst seviyenin payı ~%15',d);
  r=await G(()=>{const l=WordStore.words.filter(w=>w.ydsLevel===3);l.forEach((w,i)=>{w._e=w.ease;w.ease=i});const o=LevelFocus.arrange(shuffleArray(l.slice())).slice(0,30).map(w=>w.ease);l.forEach(w=>{w.ease=w._e});return Math.max(...o)}); ok(r<30+25,'seviye içinde en kolay 30 kelime önce gelir (küçük oynamayla)',r);
  r=await G(()=>{const m=WordProgress.map,l=WordStore.words.filter(w=>w.ydsLevel===1).slice(0,12);WordProgress.map=new Map(l.map(w=>[WordProgress.key(w),{stage:1,due:9e15,seen:Date.now()-1000}]));LevelFocus.level=1;const f=(g,L)=>{LevelFocus.level=L;return WordProgress.order(WordStore.words,{gameType:g,limit:10}).filter(w=>!WordProgress.get(w)).length};const o=[f('multiple-choice',1),f('time-attack',2),f('flashcards',1),f('multiple-choice',3)];WordProgress.map=m;LevelFocus.level=3;return o}); ok(!r[0]&&!r[1]&&r[2]>0&&r[3]>0,'başlangıç düzeyinde sorulan oyun öğretilmiş kelimelerle başlar; kart yeni verir',r);
  r=await G(()=>{const S=x=>JSON.stringify(StepByStepLessonsGame.step(x));return [S({done:0,total:2093}),S({done:100,total:2093}),S({done:2093,total:2093}),S({done:3,total:40})]}); { const q=await G(async()=>{await SentenceBank.load();const m=WordProgress.map,ws=WordStore.words.filter(w=>w.ydsLevel===1).slice(0,10);SentenceBank.get=()=>({text:'A _ b.',tr:'t',answer:'x',distractors:['a','b','c']});const f=(L,n)=>{LevelFocus.level=L;WordProgress.map=new Map(Array.from({length:n},(_,i)=>['k'+i,{stage:1,seen:1,due:9e15}]));const g=new StepByStepLessonsGame();g.lessonWords=ws;g.level=L;g._ask=g._saveOpen=()=>{};g.startQuiz();return [g.rung,g.queue.filter(x=>x.kind==='sentence').length,g.queue.filter(x=>x.kind==='en-tr').length]};const o=[f(1,0),f(1,150),f(3,0)];WordProgress.map=m;LevelFocus.level=3;return o}); ok(q[0][0]===1&&q[0][1]===0&&q[0][2]>=6&&q[1][0]===2&&q[1][1]===10&&q[2][0]===3&&q[2][1]===10,'soru kademesi: ilk 100 kelimede cümle yok, sonra Türkçesiyle, seviye 3te desteksiz',q); }
  ok(r[0]==='{"n":1,"of":21,"done":0,"size":100}'&&r[1]==='{"n":2,"of":21,"done":0,"size":100}'&&r[2]==='{"n":21,"of":21,"done":93,"size":93}'&&r[3]==='{"n":1,"of":1,"done":3,"size":40}','100 kelimelik basamaklar',r);
  ok(await G(()=>{const o=WordProgress.order(WordStore.words,{limit:99999});return o.length===WordStore.words.length&&new Set(o).size===o.length}),'hiçbir kelime havuzdan çıkmaz');
  ok(await G(()=>{const l=LevelFocus.arrange(WordStore.words.slice());return l.length===WordStore.words.length&&new Set(l).size===l.length&&l[l.length-1].ydsLevel===1||l[l.length-1].ydsLevel}),'dizi eksiksiz');
  ok(await G(()=>{const t=performance.now();for(let i=0;i<20;i++)WordProgress.order(WordStore.words,{limit:400});return (performance.now()-t)/20<60}),'hızlı');
  // tekrar zamanı gelenler korunur (seviyesi ne olursa olsun)
  ok(await G(()=>{const five=WordStore.words.filter(w=>w.ydsLevel===5).slice(0,30);five.forEach(w=>WordProgress.map.set(WordProgress.key(w),{stage:1,due:Date.now()-1e6,seen:Date.now()-9e8,right:1,wrong:0,streak:1,interval:1}));const o=ord({limit:20});const n=o.filter(w=>five.includes(w)).length;five.forEach(w=>WordProgress.map.delete(WordProgress.key(w)));return n>=12}),'tekrar zamanı gelen 5. seviye kelimeler yine gelir');
  // oyunların içinde
  const first={flashcards:'g=>g.queue.map(c=>c.word)','multiple-choice':'g=>[g.currentQuestion?.word||g.current?.word||g.q?.word]','time-attack':'g=>g.queue'};
  d=await G(()=>avg(()=>{launchGame('flashcards');currentGameInstance.startDeck();const q=currentGameInstance.queue.map(c=>c.word);closeGame();return q},15)); ok(d[2]>58,'Kelime Kartları destesi',d);
  // filtreler
  ok(await G(()=>{WordStore.useOnlyDifficult=true;const a=LevelFocus.current();WordStore.useOnlyDifficult=false;WordStore.useOnlyStudyList=true;const b=LevelFocus.current();WordStore.useOnlyStudyList=false;return a===0&&b===0&&LevelFocus.current()===3}),'Özel/Zorlu filtresi açıkken karışmaz');
  // anahtar
  await G(()=>HomeScreen.openPool()); await p.click('label[for="level-focus-toggle"]'); await G(()=>HomeScreen.closePool()); ok(await G(()=>!LevelFocus.on&&!document.getElementById('level-focus-toggle').checked),'kapatılır'); d=await G(()=>avg(ord)); ok(d.every((x,i)=>Math.abs(x-all[i])<=6),'kapalıyken eski düzen',d);
  await p.waitForFunction(()=>!BackButton.own);   // pencere kapanınca history.back() gecikmeli çalışır; yenilemeyi yarıda keserdi
  await p.reload(); await css(p); await p.waitForFunction(()=>LevelFocus.level===3); ok(await G(()=>!LevelFocus.on&&!document.getElementById('level-focus-toggle').checked),'kapalı kalması hatırlanır'); await G(()=>HomeScreen.openPool()); await p.click('label[for="level-focus-toggle"]'); await G(()=>HomeScreen.closePool());
  // başka kullanıcı
  await post('register',{username:'zeki',password:'Zeki12345',email:'z@x.com'}); p.on('dialog',d=>d.accept()); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForTimeout(800); ok(await G(()=>LevelFocus.level===0&&document.getElementById('level-focus-box').classList.contains('hidden')),'çıkışta temizlenir');
  await login(p,'zeki','Zeki12345'); await p.waitForFunction(()=>WordStore.words.length>3000); ok(await G(()=>LevelFocus.current()===0),'diğer kullanıcıya geçmez');
  // test bitince anında açılır
  await G(async()=>{launchGame('level-test');const G=currentGameInstance;G.startTest();for(let n=0;n<40&&G.phase==='test';n++){const later=G._later;let f;G._later=x=>{f=x};G.answer(G.q.level<=1?G.q.options.findIndex(o=>o.ok):-1);G._later=later;f();}for(let n=0;n<100&&G.phase!=='verdict';n++)await new Promise(r=>setTimeout(r,50));});
  ok(await G(()=>LevelFocus.current()===currentGameInstance.found.level&&!document.getElementById('level-focus-box').classList.contains('hidden')&&/yeni kelimelerin çoğu artık/.test(document.getElementById('game-stage').textContent)),'test bitince sayfa yenilemeden devreye girer',await G(()=>[LevelFocus.level,currentGameInstance.found]));
  await G(()=>closeGame()); await p.waitForTimeout(500); await p.evaluate(()=>window.scrollTo(0,0)); await p.screenshot({path:OUT+'lf-pc.png'}); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(500); await G(()=>HomeScreen.openPool()); await p.screenshot({path:OUT+'lf-tel.png'}); ok(await G(()=>document.documentElement.scrollWidth<=391),'telefonda taşma yok');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
