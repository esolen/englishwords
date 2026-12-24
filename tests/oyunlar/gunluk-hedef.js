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
  await post('register',{username:'bora',password:'Bora12345',email:'b@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(8000); const G=(f,a)=>p.evaluate(f,a);
  // Yardımcılar: sunucuya gönderim kapalı, ilerleme elle kurulur
  const helpers=()=>G(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,D=86400000;
    window.U=()=>uniqueWords(WordStore.getWords());
    window.clean=(goal,count)=>{P.map.clear();P.dirty.clear();const u=AuthStore.user.id;localStorage.removeItem('daily_new_v1_'+u);if(goal===undefined)localStorage.removeItem('daily_goal_v1_'+u);else localStorage.setItem('daily_goal_v1_'+u,goal);if(count)localStorage.setItem('daily_new_v1_'+u,JSON.stringify({day:P.today(),count}));};
    // list[i] görülmüş yapılır; dueIn: gün (eksi = gecikmiş)
    window.seed=(list,dueIn=5,stage=1)=>list.forEach(w=>P.map.set(P.key(w),Object.assign(P._blank(),{stage,interval:1,seen:Date.now()-2*D,due:Date.now()+dueIn*D,advDay:'2020-01-01'})));
    window.isNew=w=>!(P.get(w)&&P.get(w).seen);
    window.news=l=>l.filter(isNew).length;
  });
  await helpers();

  // 1) sayaç
  let r=await G(()=>{clean(); const [a,b2,c]=U(); const o=[DailyGoal.goal,DailyGoal.count()]; WordProgress.record(a,true,'multiple-choice'); WordProgress.record(a,false,'multiple-choice'); WordProgress.record(a,true,'flashcards','practice'); o.push(DailyGoal.count()); WordStore.recordSuccess(b2.id,'lessons','recall'); WordProgress.record(c,false,'x','guess'); o.push(DailyGoal.count()); o.push(document.getElementById('review-daily-line').textContent); return o;});
  ok(JSON.stringify(r)==='[30,0,1,3,"Bugün 3/30 yeni"]','varsayılan 30; kelime başına bir kez sayılır (Kolaydan Zora dahil); ana ekran satırı',r);
  r=await G(()=>{clean(30); const u=AuthStore.user.id,k='daily_new_v1_'+u,o=[]; localStorage.setItem(k,JSON.stringify({day:'2020-01-01',count:30})); o.push(DailyGoal.count(),DailyGoal.left()); WordProgress.record(U()[0],true,'x'); o.push(DailyGoal.count()); for(const bad of ['{bozuk','null','5','{"day":1}','{"day":"'+WordProgress.today()+'","count":"x"}']){localStorage.setItem(k,bad);o.push(DailyGoal.count());} const s=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw new Error('dolu')}; let ok2=true; try{ok2=!!WordProgress.record(U()[1],true,'x'); DailyGoal.set(10);}catch(e){ok2=false} Storage.prototype.setItem=s; o.push(ok2); const tom=new Date(); tom.setDate(tom.getDate()+1); localStorage.setItem(k,JSON.stringify({day:WordProgress.today(),count:7})); o.push(DailyGoal.count(),DailyGoal.count(tom.setHours(0,0,0,0))); return o;});
  ok(JSON.stringify(r)==='[0,30,1,0,0,0,0,0,true,7,0]','gün değişince (gece yarısı) sıfır; bozuk kayıt ve depolama hatası oyunu bozmaz',r);

  // 2) hedef dolunca yeni 0, tur dolu
  r=await G(()=>{clean(30,30); seed(U().slice(0,200)); const l=WordProgress.order(U(),{gameType:'review-center',limit:15}); return [l.length,news(l)];});
  ok(r[0]===15&&r[1]===0,'hedef dolunca yeni yok, tur dolu',r);
  r=await G(()=>{clean(30,26); seed(U().slice(0,3)); const l=WordProgress.order(U(),{gameType:'review-center',limit:15}); return [l.length,news(l)];});
  ok(r[0]===15&&r[1]===12,'görülmüş kelime yetmezse kalan hedef kadar (4), sonra ancak başka kelime kalmadığı için yeni',r);
  r=await G(()=>{clean(30,26); seed(U().slice(0,200)); const l=WordProgress.order(U(),{gameType:'review-center',limit:15}); return [l.length,news(l)];});
  ok(r[0]===15&&r[1]===4,'hedeften 4 kaldıysa en çok 4 yeni',r);
  // 3) art arda 8 tur
  for(const seeded of [0,40]){
    r=await G(seeded=>{clean(30); seed(U().slice(0,seeded),-1); let total=0,rev=0,lens=[]; for(let t=0;t<8;t++){const l=WordProgress.order(U(),{gameType:'review-center',limit:15}); lens.push(l.length); total+=news(l); rev+=l.length-news(l); l.forEach(w=>WordProgress.record(w,true,'review-center'));} return {total,rev,lens,count:DailyGoal.count()};},seeded);
    ok(r.total<=30&&r.count===r.total&&r.rev>=90&&r.lens.every(n=>n===15),'8 tur ('+seeded+' gecikmiş): yeni toplamı hedefi aşmaz, tekrarlar gelir, turlar dolu',r);
  }
  // 4) geciken > 50 iken %10
  r=await G(()=>{const f=(n,goal,lim=15)=>{clean(goal); seed(U().slice(0,n),-1); seed(U().slice(n,n+100),5); return news(WordProgress.order(U(),{gameType:'review-center',limit:lim}));}; return [f(50,30),f(51,30),f(120,30),f(120,0),f(120,30,50),f(20,30,50)];});
  ok(JSON.stringify(r)==='[6,2,2,2,5,20]','geciken 50 üstünde yeni payı %40 yerine %10',r);
  // 5) küçük havuz
  r=await G(()=>{const o=[]; clean(10,10); const s=U().slice(0,10); let l=WordProgress.order(s,{limit:15}); o.push(l.length,news(l)); clean(10,10); seed(s.slice(0,5)); l=WordProgress.order(s,{limit:8}); o.push(l.length,news(l.slice(0,5)),news(l)); o.push(WordProgress.order([],{limit:5}).length); return o;});
  ok(JSON.stringify(r)==='[10,10,8,0,3,0]','küçük havuz: tur eksik ya da boş kalmaz; görülmüşler önce',r);
  // 6) filtreler
  r=await G(()=>{const o=[]; for(const f of ['useOnlyStudyList','useOnlyDifficult']){clean(30,30); const u=U(); seed(u.slice(0,100),-1); seed(u.slice(100,160),5); WordStore[f]=true; o.push(DailyGoal.left()===Infinity,news(WordProgress.order(u,{limit:15}))); WordProgress.record(u[300],true,'x'); o.push(DailyGoal.count()); WordStore[f]=false;} return o;});
  ok(JSON.stringify(r)==='[true,6,31,true,6,31]','Özel/Zorlu filtresinde sınır yok (eski paylar), sayaç işler',r);
  // 7) sınırsız
  r=await G(()=>{clean(0,100); seed(U().slice(0,200)); const a=news(WordProgress.order(U(),{limit:15})); clean(0,100); const b2=WordProgress.order(U(),{limit:15}); DailyGoal.render(); return [a,news(b2),b2.length,document.getElementById('review-daily-line').textContent];});
  ok(r[0]===6&&r[1]===15&&r[2]===15&&r[3]==='Bugün 100 yeni','sınırsız: %40 payı geçerli, boşluk yeniyle dolar',r);
  // 8) uzun kuyruk
  for(const [limit,count] of [[300,25],[400,25],[400,30],[400,0]]){
    r=await G(([limit,count])=>{clean(30,count); seed(U().slice(0,150),5); const worst=[]; let res; for(let t=0;t<20;t++){const l=WordProgress.order(U(),{gameType:'word-bomb',limit}); const idx=l.map((w,i)=>isNew(w)?i:-1).filter(i=>i>=0); const allow=Math.min(30-count,20);   // tur payı %40 (50 kelimede 20)
 const seenAll=150; const early=idx.filter(i=>i<50).length, over=idx[allow]; res={len:l.length,early,over:over===undefined?null:over,uniq:new Set(l).size}; if(early!==allow||res.uniq!==limit||res.len!==limit||(over!==undefined&&over<seenAll+allow)) return res;} res.good=true; return res;},[limit,count]);
    ok(r.good,'limit '+limit+', kalan '+(30-count)+': izinli yeniler ilk 50 içinde, hedefi aşan yeniler görülmüşlerden sonra',r);
  }
  r=await G(()=>{clean(30,25); seed(U().slice(0,150)); const l=WordProgress.order(U(),{gameType:'matching',limit:56,size:14}); return [news(l.slice(0,14)),news(l)];});
  ok(r[0]===5&&r[1]===5,'fazladan isteyen çağıranda pay size üzerinden',r);

  // 9) oyunlar: hedef doluyken yeni kelime sorulmaz (600 görülmüş kelime var)
  await G(()=>{window.full=()=>{closeGame(); clean(30,30); seed(U().slice(0,200),-1); seed(U().slice(200,600),5);};});
  const bad=(l)=>l&&l.n>0&&l.new===0;
  r=await G(()=>{full(); launchGame('flashcards'); currentGameInstance.startDeck(); const l=currentGameInstance.queue.map(c=>c.word); return {n:l.length,new:news(l)};}); ok(bad(r),'Kelime Kartları',r);
  r=await G(()=>{full(); (launchGame('multiple-choice'),currentGameInstance.start()); const g=currentGameInstance; let l=[...g.words]; for(let i=0;i<3;i++) l.push(...g._pickNewWords(15)); return {n:l.length,new:news(l)};}); ok(bad(r)&&r.n===60,'Çoktan Seçmeli (4 test)',r);
  r=await G(()=>{full(); seed(U().slice(0,200),5); launchGame('review-center'); const g=currentGameInstance; return {n:g.words.length,new:news(g.words),plan:g.plan};}); ok(bad(r)&&r.n===20,'Günlük Tekrar',r);
  await G(()=>{full(); launchGame('fill-blanks');}); await p.click('#fb-practice-btn'); await p.waitForFunction(()=>currentGameInstance.words&&currentGameInstance.words.length);
  r=await G(()=>{const l=currentGameInstance.words; return {n:l.length,new:news(l)};}); ok(bad(r)&&r.n===15,'Boşluk Doldurma',r);
  r=await G(()=>{full(); launchGame('matching'); currentGameInstance.startGame(); let l=[]; for(let i=0;i<20;i++) l.push(...currentGameInstance._pickPairs(14).map(c=>c.word)); return {n:l.length,new:news(l)};}); ok(bad(r),'Kelime Kulesi',r);
  await G(()=>{full(); launchGame('word-bomb');}); await p.click('.bomb-duration-btn[data-duration="25"]');
  r=await G(()=>{const g=currentGameInstance; const q=[g.question.word,...g._wordQueue]; return {n:q.length,new:news(q)};}); ok(bad(r)&&r.n===300,'Kelime Bombası (300 kuyruk)',r);
  await G(()=>{full(); localStorage.setItem('time_attack_mode_v1','classic'); launchGame('time-attack');}); await p.click('.ta-dur[data-duration="60"]'); await p.waitForFunction(()=>currentGameInstance.phase==='play'&&currentGameInstance.q,null,{timeout:15000});
  r=await G(()=>{const g=currentGameInstance; const q=[g.q.word,...g.queue]; return {n:q.length,new:news(q)};}); ok(bad(r)&&r.n===400,'Zamana Karşı (400 kuyruk)',r);
  await G(()=>{full(); window._lt=NightCourierGame.loadThree; NightCourierGame.loadThree=()=>Promise.resolve(null); localStorage.setItem('time_attack_mode_v1','courier'); launchGame('time-attack');}); await p.click('.ta-dur[data-duration="60"]'); await p.waitForFunction(()=>currentGameInstance.phase==='play'&&currentGameInstance.gate,null,{timeout:20000});
  r=await G(()=>{const g=currentGameInstance; const q=[g.gate.word||g.gate.q?.word,...g.queue].filter(Boolean); return {n:q.length,new:news(q)};}); ok(bad(r)&&r.n>=399,'Gece Kuryesi (400 kuyruk)',r);
  await G(()=>{full(); launchGame('word-arena');}); await p.click('#arena-start-btn'); await p.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000});
  r=await G(()=>{const g=currentGameInstance; const l=[]; for(let i=0;i<120;i++){g.t=i*2; l.push(g.pickWord());} return {n:l.length,new:news(l)};}); ok(bad(r),'Kelime Arenası',r);
  // Arena seviye süzgeci: görülmüşler zor seviyede, kolay yeniler sonda
  r=await G(()=>{closeGame(); clean(30,30); const hard=U().filter(w=>w.ydsLevel===5).slice(0,60); seed(hard); LevelFocus.level=0; const f=Object.create(WordArenaGame.prototype); Object.assign(f,{asked:0,repeats:[],queue:[],pool:WordStore.getWords(),t:0}); const l=[]; for(let i=0;i<40;i++) l.push(f.pickWord()); return {n:l.length,new:news(l),easy:U().filter(w=>w.ydsLevel===1).length};});
  ok(bad(r)&&r.easy>0,'Arena: seviye süzgeci hedefi delmiyor',r);
  await G(()=>{closeGame(); NightCourierGame.loadThree=window._lt;});

  // 10) giriş ekranı: seçici, tahmin, 7 çubuk
  r=await G(()=>{clean(30,30); const u=U(); const d=new Date(); const at=(i,ms)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+i).getTime()+ms; const P=WordProgress;
    const dues=[Date.now()-10*864e5,at(0,0),at(1,-1),at(1,0),at(1,1000),at(2,-1),at(3,0),at(6,0),at(7,-1),at(7,0),at(40,0)];
    dues.forEach((due,i)=>P.map.set(P.key(u[i]),Object.assign(P._blank(),{stage:1,seen:Date.now()-864e5,due})));
    P.map.set(P.key(u[50]),Object.assign(P._blank(),{stage:1,seen:0,due:at(0,0)})); P.map.set(P.key(u[51]),Object.assign(P._blank(),{seen:5,due:0}));
    launchGame('review-center'); const g=currentGameInstance; const fresh=WordProgress.summary(WordStore.getWords()).fresh;
    return {counts:g._weekCounts(),dom:[...document.querySelectorAll('.dg-day b')].map(x=>+x.textContent),label:document.querySelector('.dg-week').getAttribute('aria-label'),note:document.querySelector('.dg-note').textContent,fresh,today:document.querySelector('.dg-today').textContent,done:!!document.querySelector('.dg-done'),opts:[...document.querySelectorAll('.dg-opt')].map(x=>x.textContent.trim())};});
  ok(JSON.stringify(r.counts)==='[3,3,0,1,0,0,2]'&&JSON.stringify(r.dom)===JSON.stringify(r.counts)&&/Bugün 3, Yarın 3/.test(r.label),'7 çubuk elle hesapla uyuşur (gece yarısı sınırı, gecikenler bugünde)',r);
  ok(r.note.includes('yaklaşık '+Math.ceil(r.fresh/30).toLocaleString('tr-TR')+' günde')&&r.today==='Bugün 30/30 yeni'&&r.done&&JSON.stringify(r.opts)==='["10","20","30","50","Sınırsız"]','seçici, bugünkü sayı, hedef tamam satırı ve tahmin',r);
  await p.click('.dg-opt[data-goal="50"]'); r=await G(()=>[DailyGoal.goal,document.querySelector('.dg-today').textContent,!!document.querySelector('.dg-done'),news(currentGameInstance.words),document.querySelector('.dg-note').textContent.includes(Math.ceil(WordProgress.summary(WordStore.getWords()).fresh/50).toLocaleString('tr-TR')+' günde')]);
  ok(r[0]===50&&r[1]==='Bugün 30/50 yeni'&&!r[2]&&r[3]>0&&r[4],'hedef değişince ekran ve tur yeniden hesaplanır',r);
  await p.click('.dg-opt[data-goal="0"]'); ok(await G(()=>!document.querySelector('.dg-note')&&document.querySelector('.dg-today').textContent==='Bugün 30 yeni'),'sınırsızda tahmin yok');
  r=await G(()=>{DailyGoal.set(30); WordStore.useOnlyDifficult=true; currentGameInstance.renderIntro(); const a=document.querySelector('.dg-note').textContent; WordStore.useOnlyDifficult=false; const s=WordProgress.summary; WordProgress.summary=()=>({fresh:0}); currentGameInstance.renderIntro(); const b=!!document.querySelector('.dg-note'); WordProgress.summary=s; clean(30); currentGameInstance.pool=[]; currentGameInstance.renderIntro(); return [a,b,[...document.querySelectorAll('.dg-day b')].map(x=>x.textContent).join(''),[...document.querySelectorAll('.dg-bar i')].every(i=>i.style.height==='0%')];});
  ok(/sınır koymaz/.test(r[0])&&!/günde/.test(r[0])&&!r[1]&&r[2]==='0000000'&&r[3],'filtrede tahmin yerine kısa not; yeni 0 iken tahmin yok; çubuklar hep 0 iken düzgün',r);
  await G(()=>{currentGameInstance.pool=U(); currentGameInstance.renderIntro();}); await p.click('#review-start-btn'); await p.waitForTimeout(400);
  await p.click('#review-options [data-correct="true"]'); await G(()=>closeGame()); ok(await G(()=>/^Bugün [1-9]\d*\/30 yeni$/.test(document.getElementById('review-daily-line').textContent)),'oyundan dönünce ana ekran satırı güncel',await G(()=>document.getElementById('review-daily-line').textContent));

  // 11) iki hesap
  await G(()=>{DailyGoal.set(10);}); const mine=await G(()=>DailyGoal.count());
  p.on('dialog',d=>d.accept()); await G(()=>document.getElementById('inline-logout-btn').click()); await p.waitForTimeout(800);
  await login(p,'bora','Bora12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  r=await G(()=>[DailyGoal.goal,DailyGoal.count(),document.getElementById('review-daily-line').textContent]); ok(mine>0&&JSON.stringify(r)==='[30,0,"Bugün 0/30 yeni"]','başka hesabın sayısı ve hedefi okunmaz',[mine,r]);
  await G(()=>document.getElementById('inline-logout-btn').click()); await p.waitForTimeout(800); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  r=await G(()=>[DailyGoal.goal,DailyGoal.count()]); ok(r[0]===10&&r[1]===mine,'ilk hesabın hedefi ve sayısı duruyor',r);

  // 12) telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForFunction(()=>WordStore.words.length>3000);
  await m.evaluate(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,u=uniqueWords(WordStore.getWords()); DailyGoal.set(30); localStorage.setItem('daily_new_v1_'+AuthStore.user.id,JSON.stringify({day:P.today(),count:12})); [48,17,9,22,5,0,13].forEach((n,d)=>{for(let i=0;i<n;i++){const w=u.pop();P.map.set(P.key(w),Object.assign(P._blank(),{stage:1+d%3,seen:Date.now()-864e5,due:d?Date.now()+d*864e5:Date.now()-1000}));}}); updateHeaderBadges(); document.querySelector('.game-card[data-game="review-center"]').scrollIntoView({block:'center'});});
  await m.waitForTimeout(1500); await m.screenshot({path:OUT+'hedef_ana.png'});
  ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.getElementById('review-daily-line').textContent==='Bugün 12/30 yeni'&&document.getElementById('review-daily-line').offsetHeight<24),'telefon ana ekran: tek satır, taşma yok');
  await m.evaluate(()=>launchGame('review-center')); await m.waitForTimeout(1500); await m.evaluate(()=>window.scrollTo(0,0)); await m.waitForTimeout(300); await m.screenshot({path:OUT+'hedef_giris.png',fullPage:true,clip:{x:0,y:0,width:390,height:await m.evaluate(()=>document.documentElement.scrollHeight)}});
  r=await m.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,out:[...document.querySelectorAll('.dg-opt,.dg-day,.dg-panel')].filter(e=>{const b=e.getBoundingClientRect();return b.left<0||b.right>innerWidth}).length}));
  ok(r.sw<=r.iw+1&&r.out===0,'telefon giriş ekranı: yatay taşma yok',r);
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
