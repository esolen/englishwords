// Çift dokunuş koruması: ekranın dokunulan bölümü değişince 400 ms içindeki dokunuş sayılmaz (gerçek dokunuşla denenir)
const {chromium}=require('playwright');
const OUT=require('path').join(__dirname,'../.cikti/');
const URL0='http://localhost:'+process.env.PORT+'/';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
const post=async(u,b,t)=>(await fetch(URL0+u,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)})).json();
(async()=>{
  await post('api/auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const L=await post('api/auth/login',{username:'yonetici',password:'Yonetim2026'});
  for(let i=0;i<dict.length;i+=400) await post('api/admin',{action:'library_import',entries:dict.slice(i,i+400)},L.token);
  await post('api/auth/register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'}), p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await p.goto(URL0); await p.waitForTimeout(600); await p.addStyleTag({content:'.hidden{display:none !important}'});
  await p.fill('#gate-username','ayse'); await p.fill('#gate-password','Ayse12345'); await p.click('#gate-auth-submit-btn');
  await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(9000);
  const G=(f,a)=>p.evaluate(f,a), wait=(ms)=>p.waitForTimeout(ms);
  await G(()=>{const m=document.getElementById('email-prompt-modal'); if(m) m.remove();
    WordProgress.flush=async()=>{}; SentenceBank.load=async()=>{}; window.g=()=>currentGameInstance;
    window.LOG=[]; const R=WordProgress.record; WordProgress.record=function(w,c){LOG.push(c); return R.apply(this,arguments);};
    WordStore.getWords().slice(0,2500).forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,seen:1,due:9e15})));});
  const open=async(id)=>{await G(i=>{closeGame(); LOG.length=0; launchGame(i);},id); await wait(500);};
  // Öğenin ortasındaki nokta (dokunuş koordinatla yapılır: düğme değişse de aynı yere basılır)
  const mid=async(sel)=>{const r=await p.locator(sel).first().boundingBox(); return [r.x+r.width/2,r.y+r.height/2];};
  const tap=(xy)=>p.touchscreen.tap(xy[0],xy[1]);
  const twice=async(xy,gap,xy2)=>{await tap(xy); await wait(gap); await tap(xy2||xy);};

  // Bir bölümün yarıda kalması öbür oyunların denenmesini engellemez
  const bolum=async(ad,fn)=>{try{await fn();}catch(e){ok(false,ad+': bölüm yarıda kaldı',String(e.message).split('\n')[0]);}};

  // ---- Bugün'deki ana düğme → oyun: ikinci dokunuş seçim / soru ekranına geçmez
  await bolum('ana düğme',async()=>{
  await G(()=>{HomeScreen.go('bugun'); const h=HomeScreen; h.startGame='time-attack'; h.startOpts=undefined;});
  await wait(100);
  let xy=await mid('#hs-start');
  await tap(xy); await wait(100);
  const at=await G(([x,y])=>{const e=document.elementFromPoint(x,y).closest('button'); if(!e)return null; window.__n=0; e.addEventListener('click',()=>__n++); return e.id||e.className;},xy);
  await tap(xy); await wait(100);
  ok(await G(()=>!!g()&&!window.__n),'ana düğme → oyun: altına gelen düğmeye ikinci dokunuş sayılmaz',at);
  });

  // ---- Kelime Kartları
  await bolum('kartlar',async()=>{
  const flashStart=async()=>{await open('flashcards'); await G(()=>{const s=g().settings; s.autoSpeak=false;}); await tap(await mid('#fc-start')); await wait(600);};
  const st=()=>G(()=>({i:g().currentIndex,f:g().isFlipped,n:LOG.length}));
  await flashStart();
  const flipXY=await mid('#flip-card-btn');
  const knowXY=[360*0.75,flipXY[1]];
  await twice(flipXY,200,knowXY); await wait(700);
  let s=await st(); ok(s.f&&s.i===0&&s.n===0,'kartlar: "Cevabı gör" + 200 ms sonra "Biliyorum" yeri: yalnızca kart açılır, kayıt yok',s);
  ok(await G(()=>!document.activeElement||document.activeElement.id!=='mark-known-btn'),'sayılmayan dokunuş düğmede odak bırakmaz');
  await flashStart();
  await twice(flipXY,600,knowXY); await wait(700);
  s=await st(); ok(s.i===1&&s.n===1,'kartlar: 600 ms arayla iki dokunuş iki işlem',s);
  // karar düğmesine çift dokunuş yeni kartı açmaz; kart geldikten sonra ise bekletilmez (kart zaten 0,48 sn uçar)
  await flashStart(); await tap(flipXY); await wait(600); await twice(knowXY,250); await wait(700);
  s=await st(); ok(s.i===1&&!s.f&&s.n===1,'kartlar: karar düğmesine çift dokunuş yeni kartı açmaz',s);
  for(const [ad,hedef] of [['"Cevabı gör"',null],['kartın kendisi','card']]){
    await flashStart(); await tap(flipXY); await wait(600);
    await tap(knowXY); await G(()=>new Promise(r=>{const t=setInterval(()=>{if(g().currentIndex===1&&!g().busy){clearInterval(t);r();}},10);}));
    const c=hedef?await mid('#wk-card'):flipXY;
    await tap(c); await wait(300); s=await st(); ok(s.i===1&&s.f&&s.n===1,'kartlar: yeni kart gelince '+ad+' bekletmez',s);
  }
  // geri düğmesi
  await wait(300); await tap(await mid('#mark-known-btn')); await wait(1100); await tap(flipXY); await wait(600);
  const undo=await mid('#prev-card-btn'), i0=(await st()).i;
  await twice(undo,200); await wait(500); s=await st(); ok(s.i===i0-1&&!s.f,'kartlar: geri düğmesine çift dokunuş tek adım, yeni kart açılmaz',s);
  // klavye beklemez; kaydırma etkilenmez
  await flashStart(); await p.keyboard.press(' '); await p.keyboard.press('ArrowRight'); await wait(700);
  s=await st(); ok(s.i===1&&s.n===1,'kartlar: klavye hemen çalışır',s);
  await wait(300);   // yeni kartın koruması geçsin
  await tap(flipXY); await wait(50);
  const sc=await p.locator('#wk-scene').boundingBox(), y=sc.y+sc.height/2;
  await p.mouse.move(100,y); await p.mouse.down(); await p.mouse.move(320,y,{steps:4}); await p.mouse.up(); await wait(700);
  s=await st(); ok(s.i===2&&s.n===2,'kartlar: çevirdikten hemen sonra kaydırma çalışır',s);
  await p.keyboard.press(' '); await wait(50); await G(()=>document.getElementById('mark-known-btn').click()); await wait(700);
  s=await st(); ok(s.i===3,'ekran okuyucu tıklaması (detail 0) beklemez',s);
  });

  // ---- Çoktan Seçmeli
  await bolum('çoktan seçmeli',async()=>{
  const mcStart=async()=>{await open('multiple-choice'); await tap(await mid('#quiz-start')); await wait(600);};
  const mc=()=>G(()=>({i:g().currentIndex,a:!!g().answered,n:LOG.length,why:!!document.getElementById('mc3d-continue')}));
  await open('multiple-choice'); let go=await mid('#quiz-start'); await tap(go); await wait(100);
  const low=await mid('.mq-opt:last-child'); await tap(low); await wait(300); s=await mc();
  ok(!s.a&&s.n===0,'çoktan seçmeli: "Başla"dan hemen sonra şık dokunuşu sayılmaz',s);
  const wrong=async()=>{const i=await G(()=>g().currentQuestion.options.findIndex(o=>!o.isCorrect)); await tap(await mid(`.mq-opt[data-index="${i}"]`)); await p.waitForSelector('#mc3d-continue'); await wait(600);};
  await mcStart(); await wrong();
  const cont=await mid('#mc3d-continue'); await twice(cont,200); await wait(500); s=await mc();
  ok(s.i===1&&!s.a&&s.n===1,'çoktan seçmeli: "Devam"a çift dokunuş sıradaki soruyu cevaplamaz',s);
  await mcStart(); await wrong(); await tap(await mid('#mc3d-continue')); await wait(600); await tap(low); await wait(200); s=await mc();
  ok(s.i===1&&s.a&&s.n===2,'çoktan seçmeli: 600 ms arayla iki dokunuş iki işlem',s);
  await mcStart(); await p.keyboard.press('1'); s=await mc(); ok(s.a,'çoktan seçmeli: klavye hemen çalışır',s);
  await G(()=>{closeGame(); launchGame('multiple-choice'); g().start();}); await p.keyboard.press('2'); s=await mc(); ok(s.a,'çoktan seçmeli: yeni soruda 1-4 beklemez',s);
  // çıkış düğmesi yeri değişmediği için beklemez
  await open('multiple-choice'); await tap(await mid('#quiz-start')); await wait(50); await tap(await mid('#mq-exit')); await wait(200);
  ok(await G(()=>!g()),'çıkış düğmesi hemen çalışır');
  });

  // ---- Zamana Karşı
  await bolum('zamana karşı',async()=>{
  await open('time-attack');
  await tap(await mid('.ta-mode[data-mode="sure"]')); await wait(80); await tap(await mid('.ta-dur[data-duration="90"]')); await wait(100);
  ok(await G(()=>g().secs.sure===90),'zamana karşı: seçim ekranında art arda iki seçim yapılır');
  const taStart=async()=>{await open('time-attack'); await tap(await mid('#ta-start')); await p.waitForSelector('#ta-options',{timeout:6000}); await wait(600);};
  const ta=()=>G(()=>({n:LOG.length,asked:g().asked,locked:!!(g().q&&g().q.locked),why:!!g().awaitingContinue}));
  const right=async()=>mid(`.mq-opt[data-i="${await G(()=>g().q.options.findIndex(o=>o.correct))}"]`);
  await taStart(); xy=await right(); await twice(xy,350); await wait(300); s=await ta();
  ok(s.n===1&&s.asked===2&&!s.locked,'zamana karşı: yeni soru gelir gelmez aynı yere dokunuş sayılmaz',s);
  await taStart(); await tap(await right()); await wait(800); await tap(await right()); await wait(100); s=await ta();
  ok(s.n===2,'zamana karşı: 800 ms arayla iki cevap iki işlem',s);
  await taStart(); await tap(await mid(`.mq-opt[data-i="${await G(()=>g().q.options.findIndex(o=>!o.correct))}"]`)); await p.waitForSelector('#ta-continue'); await wait(600);
  await twice(await mid('#ta-continue'),200); await wait(500); s=await ta();
  ok(s.n===1&&s.asked===2&&!s.locked,'zamana karşı: "Devam"a çift dokunuş sıradaki soruyu cevaplamaz',s);
  await p.keyboard.press('1'); s=await ta(); ok(s.n===2,'zamana karşı: klavye hemen çalışır',s);
  });

  // ---- Kelime Kulesi
  await bolum('kule',async()=>{
  const mtStart=async()=>{await open('matching'); await tap(await mid('#mt-start')); await wait(600);};
  const pair=(k,dogru)=>G(([k,dogru])=>{const b=g().board, i=b.en.findIndex((x,n)=>x&&!x.gone&&n>=k), j=b.tr.findIndex(x=>x&&!x.gone&&(x===b.en[i])===dogru); return [i,j];},[k,dogru]);
  const card=(side,i)=>mid(`.mt-slot[data-side="${side}"][data-i="${i}"] .mt-card`);
  const mt=()=>G(()=>({n:LOG.length,m:g().matched,phase:g().phase,sel:!!g().selected}));
  await open('matching'); await tap(await mid('#mt-start')); await wait(100); await tap(await card('en',0)); await wait(100); s=await mt();
  ok(!s.sel,'kule: "Başla"dan hemen sonra kart dokunuşu sayılmaz',s);
  await mtStart(); let [i,j]=await pair(0,true); await twice(await card('en',i),100,await card('tr',j)); await wait(100); s=await mt();
  ok(s.m===1&&s.n===1,'kule: iki kartı 100 ms arayla seçmek çalışır',s);
  await mtStart(); [i,j]=await pair(0,false); await twice(await card('en',i),100,await card('tr',j)); await p.waitForSelector('#mt-continue'); await wait(100);
  await tap(await mid('#mt-continue')); await wait(100); s=await mt(); ok(s.phase==='explain','kule: açıklama açılır açılmaz "Devam" sayılmaz',s);
  await wait(500); const cxy=await mid('#mt-continue'); await tap(cxy); await wait(100); await tap(await card('en',i)); await wait(100); s=await mt();
  ok(s.phase==='play'&&!s.sel&&s.n===1,'kule: "Devam"ın ardından hemen gelen dokunuş kart seçmez',s);
  await wait(400); await tap(await card('en',i)); s=await mt(); ok(s.sel,'kule: kısa süre sonra kart seçilir',s);
  });

  // ---- Kelime Çarkı
  await bolum('çark',async()=>{
  const wwStart=async()=>{await open('word-wheel'); await p.waitForSelector('.ww-letter');};
  const ww=()=>G(()=>({n:LOG.length,phase:g().phase,path:g().path.length,hint:g().p.slots.filter(s=>s.hinted).length}));
  await open('word-wheel'); await p.waitForSelector('.ww-letter');
  await wwStart(); xy=await mid('#ww-show'); await twice(xy,200); await wait(300); s=await ww();
  ok(s.phase==='explain'&&s.n===1,'çark: "Göster"e çift dokunuş açıklamayı atlatmaz',s);
  const wc=await mid('#ww-continue'); await tap(wc); await wait(150);
  const tool=await mid('#ww-show'); const before=(await ww()).n; await tap(tool); await wait(150); s=await ww();
  ok(s.phase==='play'&&s.n===before,'çark: "Devam"ın ardından hemen "Göster"e dokunuş sayılmaz',s);
  await wait(500); await twice(await mid('#ww-hint'),600); await wait(100); s=await ww();
  ok(s.hint>=1,'çark: kısa süre sonra düğmeler çalışır',s);
  // harf sürükleme ve dokunma korumadan etkilenmez
  await wwStart(); xy=await G(()=>{const r=document.getElementById('ww-wheel').getBoundingClientRect(), s=g().spots[0]; return [r.left+s.x,r.top+s.y];});
  await G(()=>TapGuard.arm(document.getElementById('mq'))); await tap(xy); await wait(50); s=await ww();
  ok(s.path===1,'çark: harfe dokunmak korumadan etkilenmez',s);
  });

  await p.screenshot({path:OUT+'cift-dokunus.png'});
  ok(!errs.length,'sayfa hatası yok',errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
