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
  let p=await page(b,{viewport:{width:1100,height:900},serviceWorkers:'block'}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(8000); const G=(f,a)=>p.evaluate(f,a);

  // Uydurma cümle bankası: cevap = kelimenin kendisi, 3 çeldirici sözlükten
  const helpers=()=>{
    window.U=()=>uniqueWords(WordStore.getWords());
    window.bank=(n)=>{const u=U().filter(w=>/^[a-z]+$/.test(w.en)); const pick=u.slice(0,n); SentenceBank.map=new Map(pick.map((w,i)=>[w.en,[['The tall lamp beside the _ door was painted '+(i+1)+' times.','Kapının yanındaki uzun lamba '+(i+1)+' kez boyandı.',[u[n+3*i].en,u[n+3*i+1].en,u[n+3*i+2].en]]]])); SentenceBank.loading=null; window.PICK=pick;};
    window.fresh=()=>{closeGame();WordProgress.map.clear();WordProgress.dirty.clear();WordStore.getDistractorPool().forEach(w=>w.wrongCount=0);localStorage.removeItem('progress_pending_v1_'+(AuthStore.user&&AuthStore.user.id));};
    window.LOG=[];window.STATS=[];window.CONF=[];
    const R=WordProgress.record; WordProgress.record=function(w,c,g,s,n){LOG.push([w.en,c,g,s]); return R.call(this,w,c,g,s,n);};
    const S=AuthStore.recordStatToBackend; AuthStore.recordStatToBackend=function(g,s,w){STATS.push([g,s,w.length]); return S.call(this,g,s,w);};
    const A=Confused.add; Confused.add=function(a,c,n){CONF.push(1); return A.call(this,a,c,n);};
    const N=Date.now; window.OFF=0; Date.now=()=>N()+OFF;
    window.key=(k,o)=>window.dispatchEvent(new KeyboardEvent('keydown',Object.assign({key:k,cancelable:true},o)));
    window.gor=w=>{const k=WordProgress.key(w);if(!WordProgress.map.has(k))WordProgress.map.set(k,Object.assign(WordProgress._blank(),{seen:1}));}; window.choose=(right)=>{const g=currentGameInstance,q=g.questions[g.index]; if(!right) gor(q.word); const i=q.options.findIndex(o=>(o===q.answer)===right); document.querySelector('#me-options [data-index="'+i+'"]').click(); return q.word.en;};
  };
  await G(helpers);
  // Mini Deneme'nin ekranı kaldırıldı; sınıf Deneme'nin temelidir: seçim, süre, çıkışta sorma ve tek kez yazma burada sınanır
  const mini=(timed)=>{launchGame('fill-blanks'); currentGameInstance.destroy(); currentGameInstance=new MiniExamGame(timed); currentGameInstance.init();};
  const exam=async(timed=true)=>{await G(mini,timed); await p.waitForFunction(()=>currentGameInstance.phase==='exam'); await p.waitForTimeout(450);};
  const logs=()=>G(()=>({log:LOG.splice(0),stats:STATS.splice(0)}));

  // 1) Boşluk Doldurma seçim ekranı olmadan açılır
  await G(()=>{fresh(); bank(60); launchGame('fill-blanks');}); await p.waitForSelector('#blank-options-container .mq-opt'); let r=await G(()=>[currentGameInstance.queue.length,currentGameInstance.phase,/deneme/i.test(document.getElementById('game-stage').textContent)]);
  ok(JSON.stringify(r)==='[15,"play",false]','Boşluk doğrudan açılır, Mini Deneme seçimi yok',r);
  await G(()=>currentGameInstance._restart(null)); await p.waitForSelector('#blank-options-container .mq-opt'); ok(await G(()=>currentGameInstance.phase==='play'),'Yeni Tur hemen başlar');
  await G(()=>{currentGameInstance.destroy(); currentGameInstance=new FillBlanksGame(U().slice(0,2)); currentGameInstance.init();}); await p.waitForSelector('#blank-options-container .mq-opt'); ok(await G(()=>currentGameInstance.queue.length===2),'belirli kelimelerle açılış seçim sormaz');
  await G(()=>{closeGame(); SynonymMode.on=true; launchGame('fill-blanks');}); await p.waitForSelector('#blank-options-container .mq-opt'); ok(await G(()=>currentGameInstance.q.kind==='syn'),'eş anlamlı modunda doğrudan açılır'); await G(()=>{closeGame(); SynonymMode.on=false; LOG.length=0; STATS.length=0;});

  // 2) sorular
  await G(()=>fresh()); await exam();
  r=await G(()=>{const g=currentGameInstance,bad=[]; g.questions.forEach(q=>{if(q.options.length!==4||new Set(q.options).size!==4||q.options.filter(o=>o===q.answer).length!==1) bad.push(q.word.en);}); return {n:g.questions.length,uniq:new Set(g.questions.map(q=>q.word.en)).size,bank:g.questions.every(q=>PICK.includes(q.word)),bad,left:g.endTime-g.startTime};});
  ok(r.n===20&&r.uniq===20&&r.bank&&!r.bad.length&&r.left===20*60000,'20 farklı cümleli kelime, 4 farklı şık, 1 doğru, 20 dk',r);
  r=await G(()=>{const st=document.getElementById('game-stage'); return {html:/data-correct|correct|wrong|dim|learned-hard|fb-hint|fb-listen|fb-tr|ls-tr/.test(st.innerHTML),tr:/boyandı/.test(st.textContent),score:getComputedStyle(document.getElementById('game-score-container')).display,attrs:[...st.querySelectorAll('#me-options button')].map(b=>b.getAttributeNames().sort().join()+'|'+b.className)};});
  ok(!r.html&&!r.tr&&r.score==='none'&&new Set(r.attrs).size===1,'DOM\'da cevap sızıntısı, çeviri, ipucu, skor yok',r);
  // seç / değiştir / boşalt
  r=await G(()=>{const g=currentGameInstance,q=g.questions[0],b=[...document.querySelectorAll('#me-options button')],slot=()=>document.getElementById('me-slot').textContent; const out=[]; b[0].click(); out.push(q.choice,slot()===q.options[0],g.index); b[1].click(); out.push(q.choice,slot()===q.options[1],b[0].getAttribute('aria-pressed'),b[1].getAttribute('aria-pressed')); b[1].click(); out.push(q.choice,slot().trim()); return out;});
  ok(JSON.stringify(r)==='[0,true,0,1,true,"false","true",null,""]','seç, değiştir, aynı şıkla boşalt; soru kendiliğinden geçmez',r);
  // gezinince sabit
  r=await G(()=>{const snap=()=>document.getElementById('me-sentence').textContent+'|'+[...document.querySelectorAll('#me-options span')].map(x=>x.textContent).join(); const prev=document.getElementById('me-prev'); const out={p0:prev.disabled}; choose(true); const s0=snap(); document.getElementById('me-next').click(); const s1=snap(); choose(false); document.getElementById('me-next').click(); document.getElementById('me-prev').click(); document.getElementById('me-prev').click(); out.s0=snap()===s0; document.getElementById('me-next').click(); out.s1=snap()!==s0; out.picked=document.querySelector('#me-options .me-picked')?.dataset.index; out.c=currentGameInstance.questions[1].choice; currentGameInstance._go(19); const nx=document.getElementById('me-next'); out.last=nx.textContent; nx.click(); out.ask=!document.getElementById('me-confirm').hidden&&[...document.getElementById('mq').children].every(e=>e.id==='me-confirm'||e.inert); document.getElementById('me-cancel').click(); out.back=[...document.getElementById('mq').children].every(e=>!e.inert); return out;});
  ok(r.p0&&r.s0&&r.s1&&String(r.c)===r.picked&&r.last==='Denemeyi bitir'&&r.ask&&r.back,'ileri/geri sabit; son soruda Denemeyi bitir onayı açar, alttakiler inert',r);
  // işaret ve harita
  r=await G(()=>{const g=currentGameInstance; g._go(2); document.getElementById('me-flag').click(); g._go(1); document.getElementById('me-flag').click(); g._go(4); const m=[...document.querySelectorAll('#me-map button')]; const o={n:m.length,cls:m.slice(0,5).map(b=>b.className),l2:m[1].getAttribute('aria-label'),l3:m[2].getAttribute('aria-label'),cur:m[4].getAttribute('aria-current'),style:[0,3].map(i=>getComputedStyle(m[i]).backgroundColor==='rgba(0, 0, 0, 0)'), flag:[1,0].map(i=>getComputedStyle(m[i].querySelector('svg')).display)}; m[2].click(); o.jump=g.index; o.pressed=document.getElementById('me-flag').getAttribute('aria-pressed'); return o;});
  ok(r.n===20&&JSON.stringify(r.cls)==='["done","done flag","flag","","now"]'&&r.l2==='Soru 2: cevaplandı, sonra bak'&&r.l3==='Soru 3: boş, sonra bak'&&r.cur==='step'&&!r.style[0]&&r.style[1]&&r.flag[0]!=='none'&&r.flag[1]==='none'&&r.jump===2&&r.pressed==='true','harita: dolu/boş/işaretli/şu anki (şekil + aria), numaraya atlar',r);
  // klavye
  r=await G(()=>{const g=currentGameInstance; g._go(5); const q=g.questions[5]; const o=[]; key('3'); o.push(q.choice); key('1',{ctrlKey:true}); key('1',{metaKey:true}); key('1',{altKey:true}); key('1',{repeat:true}); o.push(q.choice); key('ArrowRight'); o.push(g.index); key('ArrowRight',{repeat:true}); o.push(g.index); key('ArrowLeft'); o.push(g.index); key('m'); o.push(q.flag); key('M'); o.push(q.flag); key('3'); o.push(q.choice); return o;});
  ok(JSON.stringify(r)==='[2,2,6,6,5,true,false,null]','klavye: 1-4, oklar, M; Ctrl/Cmd/Alt ve basılı tuş yok sayılır',r);
  r=await G(()=>{const g=currentGameInstance; g._go(7); const q=g.questions[7]; key('d'); const a=q.choice; key('d'); return [a,q.choice];}); ok(JSON.stringify(r)==='[3,null]','A-D tuşları da seçer',r);
  // onay metni
  await p.click('#me-finish');
  r=await G(()=>{const g=currentGameInstance,t=document.getElementById('me-confirm-text').textContent; const i=g.index; key('1'); key('ArrowRight'); const still=g.index===i&&g.questions[i].choice===null; key('Escape'); return [t,still,document.getElementById('me-confirm').hidden];});
  ok(r[0]==='18 boş, 2 işaretli sorunuz var. Bitirilsin mi?'&&r[1]&&r[2],'onay: boş ve işaretli sayısı; açıkken seçim yok, Esc kapatır',r);
  await G(()=>{const g=currentGameInstance; g.questions.forEach(q=>q.flag=false);}); await p.click('#me-finish'); ok(await G(()=>document.getElementById('me-confirm-text').textContent==='18 boş sorunuz var. Bitirilsin mi?'),'onay: yalnız boş');
  await p.waitForTimeout(450); await p.click('#me-cancel'); ok(await G(()=>currentGameInstance.phase==='exam'&&document.getElementById('me-confirm').hidden&&!LOG.length),'Vazgeç: deneme sürer, kayıt yok');
  await G(()=>{currentGameInstance.questions.forEach(q=>{if(q.choice===null)q.choice=0;});}); await p.click('#me-finish'); ok(await G(()=>document.getElementById('me-confirm-text').textContent==='Bütün soruları cevapladınız. Bitirilsin mi?'),'onay: boş ve işaret yoksa kısa onay');
  await G(()=>{closeGame(); LOG.length=0; STATS.length=0;});

  // 3) bitiş: kayıtlar ve sonuç
  await G(()=>fresh()); await exam();
  const words=await G(()=>{const g=currentGameInstance,o={ok:[],bad:[]}; for(let i=0;i<5;i++){g._go(i); o.ok.push(choose(true));} for(let i=5;i<8;i++){g._go(i); o.bad.push(choose(false));} o.blank=g.questions.slice(8).map(q=>q.word.en); window.CHOSEN=g.questions[5].options[g.questions[5].choice]; OFF+=125000-(Date.now()-g.startTime); return o;});
  ok(!(await logs()).log.length,'bitirmeden hiçbir kayıt yok');
  // süre ölçümü kaymasın diye bekleme yok: element.click çift dokunuş korumasına takılmaz
  await p.click('#me-finish'); await G(()=>document.getElementById('me-yes').click()); await p.waitForSelector('#me-again-btn');
  let l=await logs();
  const want=words.ok.map(w=>[w,true,'fill-blanks','context']).concat(words.bad.map(w=>[w,false,'fill-blanks','context']));
  ok(JSON.stringify(l.log)===JSON.stringify(want),'doğru recordSuccess, yanlış recordMistake (context), boş kayıtsız',l.log);
  ok(JSON.stringify(l.stats.filter(s=>!s[2]))==='[["fill-blanks",75,0]]'&&l.stats.filter(s=>s[2]).length===3&&await G(()=>!CONF.length),'skor bir kez; Confused yazılmaz',l.stats);
  await p.waitForTimeout(1200);
  r=await G(()=>{const st=document.getElementById('game-stage'),li=[...st.querySelectorAll('.me-res')]; const at=i=>st.querySelector('.me-res[data-q="'+i+'"]'); const byEn=new Map(WordStore.getAllWords().map(w=>[WordProgress.key(w),w]));
    return {score:document.getElementById('me-score').textContent,sum:document.getElementById('me-sum').textContent,order:li.map(x=>+x.dataset.q).join(),kinds:li.map(x=>x.classList[1]).join(),head:at(5).querySelector('.me-res-head').textContent.trim(),
      sent:at(0).querySelector('.me-res-sent').textContent.includes(currentGameInstance.questions[0].answer)&&!at(0).textContent.includes('_'),tr:li.every(x=>/boyandı/.test(x.querySelector('.me-res-tr').textContent)),mean:li.every(x=>{const w=currentGameInstance.questions[+x.dataset.q].word; return x.querySelector('.me-res-mean').textContent===w.en+' = '+w.tr;}),mine:at(5).querySelector('.me-res-mine').textContent==='Seçtiğiniz: '+CHOSEN+' = '+byEn.get(CHOSEN).tr,nomine:!at(0).querySelector('.me-res-mine')&&!at(10).querySelector('.me-res-mine'),study:document.getElementById('me-study-btn').textContent,home:!!document.getElementById('me-home-btn'),syn:li.some(x=>[...x.children].some(c=>!/^me-res-(head|sent|tr|mean|mine)$/.test(c.className))),sc:document.getElementById('game-score-display').textContent,yds:/YDS puan/i.test(st.textContent)};});
  const sira=[...Array(15)].map((_,i)=>i+5).concat([0,1,2,3,4]).join();
  ok(r.score==='5/20'&&r.sum==='3 yanlış · 12 boş · 2:05'&&r.order===sira&&r.kinds===['bad,bad,bad',...Array(12).fill('blank'),...Array(5).fill('ok')].join()&&r.head==='YanlışSoru 6','sonuç: sayılar, süre, önce yanlış ve boşlar, soru numarası yazılı',r);
  ok(r.sent&&r.tr&&r.mean&&r.mine&&r.nomine&&!r.syn&&!r.yds&&r.sc==='75'&&r.home&&r.study==='Kaçırdıklarımı çalış','sonuç: dolu cümle, çeviri, tüm anlamlar, seçtiğin şık',r);
  await p.screenshot({path:OUT+'deneme_sonuc_genis.png'});
  { const yer=()=>G(()=>[...document.querySelectorAll('#game-stage .mq-page')].pop().scrollTop); await G(()=>{document.querySelector('#game-stage .mq-page').scrollTop=0;}); await p.mouse.move(40,450); await p.mouse.wheel(0,200); await p.waitForTimeout(150); const a=await yer(); await p.keyboard.press('PageDown'); await p.waitForTimeout(100); const c=await yer(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(100); const d=await yer(); await p.mouse.move(550,450); await p.mouse.wheel(0,-100); await p.waitForTimeout(200); const e=await yer();
    ok(a===200&&c>a+100&&d===c-60&&e===d-100,'sonuç listesi yan boşluktan ve tuşlarla da kayar, sütunun üstünde iki kat kaymaz',[a,c,d,e]); }
  await G(()=>{currentGameInstance._finish(); currentGameInstance._commit(); window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));});
  await p.waitForTimeout(450); await p.click('#me-study-btn'); await p.waitForSelector('#blank-options-container .mq-opt');
  r=await G((want)=>{const g=currentGameInstance; return [g.constructor.name,g.queue.length,g.queue.every(e=>want.includes(e.word.en)),LOG.length];},words.bad.concat(words.blank));
  ok(JSON.stringify(r)==='["FillBlanksGame",15,true,0]','Kaçırdıklarımı Çalış: yanlış + boş ile alıştırma; çift kayıt yok',r);
  await G(()=>{closeGame(); LOG.length=0; STATS.length=0;});
  // sunucuya ulaştı
  r=await G(async(w)=>{await WordProgress.flush(); await new Promise(x=>setTimeout(x,300)); const j=await (await apiFetch('/api/words?progress=1')).json(); return [j.progress[w.ok[0]].correct,j.progress[w.bad[0]].wrong,!!j.progress[w.blank[0]]];},words);
  ok(JSON.stringify(r)==='[1,1,false]','sunucuda: doğru 1, yanlış 1, boş yok',r);
  // Yeni Deneme aynı süre seçimiyle
  await exam(false); await p.click('#me-finish'); await p.waitForTimeout(450); await p.click('#me-yes'); await p.waitForTimeout(450); await p.click('#me-again-btn'); await p.waitForFunction(()=>currentGameInstance.phase==='exam');
  ok(await G(()=>currentGameInstance.timed===false&&currentGameInstance.endTime===0&&document.getElementById('me-timer').textContent===''&&document.getElementById('me-warn').hidden),'süresiz: sayaç yok; Yeni Deneme aynı seçimle');
  r=await G(()=>{const g=currentGameInstance; OFF+=3*3600000; g._tick(); const a=g.phase; g._finish(); return [a,g.usedMs>=3*3600000];});
  ok(r[0]==='exam'&&r[1],'süresiz deneme süreden bitmez, geçen süre tutulur',r);
  await G(()=>{closeGame(); LOG.length=0; STATS.length=0;});

  // 4) süre
  await G(()=>fresh()); await exam();
  await G(()=>{OFF+=20*60000-59000; currentGameInstance._tick();});
  ok(await G(()=>!document.getElementById('me-warn').hidden&&/Son 1 dakika/.test(document.getElementById('me-warn').textContent)&&/^0:5\d$/.test(document.getElementById('me-timer').textContent)&&document.getElementById('me-timer').classList.contains('low')&&document.getElementById('mq-live').textContent==='Son 1 dakika'),'son 1 dakikada yazılı uyarı');
  const w1=await G(()=>choose(true)); await G(()=>document.getElementById('me-finish').click()); await G(()=>{OFF+=60000;}); await p.waitForSelector('#me-again-btn',{timeout:3000});
  r=await G(()=>({h:document.querySelector('.mq-top h1').textContent,u:currentGameInstance.usedMs,c:!!document.getElementById('me-confirm'),log:LOG.splice(0)}));
  ok(r.h==='Süre doldu'&&r.u===20*60000&&!r.c&&r.log.length===1&&r.log[0][0]===w1,'süre dolunca (onay açıkken de) biter, cevaplar kaydedilir',r);
  await G(()=>{closeGame(); STATS.length=0;}); await exam();
  r=await G(()=>{const g=currentGameInstance; Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'}); document.dispatchEvent(new Event('visibilitychange')); const e=g.endTime; OFF+=5*60000; const left=g.endTime-Date.now(); clearInterval(g.ticker); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'}); document.dispatchEvent(new Event('visibilitychange')); const a=[e===g.endTime,left<=15*60000,g.phase,document.getElementById('me-timer').textContent]; OFF+=16*60000; document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; return [...a,g.phase];});
  ok(r[0]&&r[1]&&r[2]==='exam'&&/1[45]:\d\d/.test(r[3])&&r[4]==='done','arkadayken süre akar; dönünce süre geçmişse hemen biter',r);
  // Yarım kalan deneme dün bitmeliydi, öteki cihaz aynı kelimeyi bir saat önce çalıştı: dünkü yanlış onu geri almaz
  await G(()=>{closeGame(); LOG.length=0; STATS.length=0;}); await exam();
  r=await G(async()=>{const g=currentGameInstance, D=864e5, ileri=OFF; clearInterval(g.ticker); OFF=0; const simdi=Date.now();   // gerçek saat: sunucu gelecekteki anı kabul etmez
    await WordProgress.flush();
    const kayitli=(await (await apiFetch('/api/words?progress=1')).json()).progress, q=g.questions.find(x=>!kayitli[WordProgress.key(x.word)]), k=WordProgress.key(q.word), yaz=rec=>apiFetch('/api/words',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'progress',items:[rec]})}).then(x=>x.json()), oku=async()=>(await (await apiFetch('/api/words?progress=1')).json()).progress[k];
    const temel={stage:2,interval:3,due:simdi-D,streak:1,lapses:0,correct:2,wrong:0,seen:simdi-3*D,advDay:WordProgress.today(simdi-3*D)}; WordProgress.map.set(k,{...temel});
    await yaz({word:k,base:null,...temel,stage:3,interval:7,due:simdi+7*D,streak:2,correct:3,seen:simdi-36e5,advDay:WordProgress.today(simdi-36e5)}); const once=await oku();
    q.choice=q.options.findIndex(o=>o!==q.answer); g.startTime=Date.now()-D-20*60000; g.endTime=Date.now()-D; const dun=g.endTime; document.dispatchEvent(new Event('visibilitychange')); const cihaz=WordProgress.get(q.word).seen; for(let i=0;i<40&&(i<2||WordProgress.dirty.size||WordProgress.sending.size);i++){ await WordProgress.flush(); await new Promise(z=>setTimeout(z,100)); } const son=await oku(); OFF=ileri;
    return {bitti:g.phase,once:once&&once.stage,son:son&&[son.stage,son.interval,son.streak],vade:son&&once&&son.due===once.due,an:cihaz===dun};});
  ok(r.bitti==='done'&&r.once===3&&String(r.son)==='3,7,2'&&r.vade&&r.an,'yarım kalan denemenin eski yanlışı öteki cihazdaki sonraki çalışmayı geri almaz',r);
  await G(()=>{closeGame(); LOG.length=0; STATS.length=0;}); await exam();
  r=await G(()=>{const g=currentGameInstance; clearInterval(g.ticker); OFF+=21*60000; document.querySelector('#me-options button').click(); return [g.phase,g.questions.filter(q=>q.choice!==null).length,LOG.length];});
  ok(JSON.stringify(r)==='["done",0,0]','süre geçtikten sonraki dokunuş işlenmez',r);

  // 5) yarıda çıkış ve sayfa kapanması
  await G(()=>{fresh(); LOG.length=0; STATS.length=0;}); await exam();
  r=await G(()=>{const a=choose(true); currentGameInstance._go(1); const b2=choose(false); document.getElementById('exit-game-btn').click(); return [[a,true],[b2,false]];});
  l=await logs();
  ok(JSON.stringify(l.log.map(x=>x.slice(0,2)))===JSON.stringify(r)&&!l.stats.some(s=>!s[2])&&await G(()=>getComputedStyle(document.getElementById('game-score-container')).display!=='none'&&!currentGameInstance),'yarıda çıkış: cevaplananlar bir kez, skor yazılmaz',l);
  await G(()=>{key('1'); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));}); ok(!(await logs()).log.length,'çıktıktan sonra olaylar etkisiz');
  await exam(); await G(()=>{choose(true); window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));});
  ok(!(await logs()).log.length,'pagehide (geri dönülebilir): kayıt yok');
  await G(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))); ok((await logs()).log.length===1,'pagehide: cevaplanan kaydedilir');
  await G(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})); currentGameInstance._finish(); closeGame();}); ok(!(await logs()).log.length,'sonra bitiş/çıkışta ikinci kayıt yok');
  // launchGame ile başka oyuna geçiş
  // çıkış oku: cevap yoksa hemen çıkar, varsa sorar; Vazgeç denemede bırakır, çıkınca cevap kaydedilir
  await exam(); await p.click('#mq-exit'); ok(await G(()=>!currentGameInstance),'cevap yokken çıkış oku sormaz'); await p.waitForTimeout(450);
  await exam(); r=await G(()=>{const a=new Set(currentGameInstance.questions.map(q=>q.word.id)); choose(true); document.getElementById('mq-exit').click(); const t=[document.getElementById('me-confirm-text').textContent,document.getElementById('me-yes').textContent]; document.getElementById('me-cancel').click(); const stay=currentGameInstance.phase==='exam'&&!currentGameInstance.confirming; document.getElementById('me-finish').click(); const t2=document.getElementById('me-yes').textContent; document.getElementById('me-cancel').click(); window.ESKI=a; document.getElementById('mq-exit').click(); return [...t,stay,t2];});
  ok(/Denemeden çıkılsın mı/.test(r[0])&&r[1]==='Evet, çık'&&r[2]&&r[3]==='Evet, bitir','çıkış oku sorar, Vazgeç denemede bırakır',r); await p.waitForTimeout(450); await p.click('#me-yes'); ok(await G(()=>!currentGameInstance)&&(await logs()).log.length===1,'onaylanınca çıkar, cevap kaydedilir'); await G(()=>{LOG.length=0;STATS.length=0;}); await p.waitForTimeout(450);
  await exam(); ok(await G(()=>MiniExamGame.pool().length<40||currentGameInstance.questions.every(q=>!ESKI.has(q.word.id))),'art arda iki denemede aynı kelime gelmez'); await G(()=>closeGame()); await p.waitForTimeout(300);
  await exam(); await G(()=>{choose(true); launchGame('multiple-choice');}); ok((await logs()).log.length===1&&await G(()=>currentGameInstance.constructor.name==='MultipleChoiceGame'),'başka oyuna geçişte de kaydedilir'); await G(()=>closeGame());
  // gerçek yeniden yükleme
  await G(()=>fresh()); await exam(); const kept=await G(()=>choose(true));
  // Kelime önceki adımlarda da cevaplanmış olabilir: sunucudaki sayı neyse ona göre bakılır
  const once=await G(async w=>{const q=(await (await apiFetch('/api/words?progress=1')).json()).progress||{}; const x=q[w.toLowerCase()]||{}; return {c:Math.max(1,x.correct||0),seen:x.seen||0};},kept); await p.reload(); await css(p); await p.waitForFunction(()=>AuthStore.user&&WordStore.words.length>3000);
  await p.waitForFunction(([w,o])=>{const x=WordProgress.get({en:w}); return x&&x.correct===o.c&&x.seen>o.seen;},[kept,once]); ok(true,'sekme yenilenince cevap kaybolmaz, bir kez sayılır'); await G(helpers);

  // 6) filtre ve havuz büyüklüğü
  await G(()=>{fresh(); bank(60); window.L0=window.launchGame; const all=WordStore.getAllWords(), words=PICK.slice(30,38); window.SEC=new Set(words.map(w=>w.id)); launchGame=(id,o)=>L0(id,{...o,scope:{words,all}});});
  await exam(); ok(await G(()=>currentGameInstance.questions.length===8&&currentGameInstance.questions.every(q=>SEC.has(q.word.id))),'belirli kelimelerle açılınca yalnızca onlar (8 kelime → 8 soru)');
  await G(()=>{closeGame(); launchGame=L0; bank(12);});
  await exam(); ok(await G(()=>currentGameInstance.questions.length===12&&currentGameInstance.endTime-currentGameInstance.startTime===12*60000),'12 soruluk deneme'); await G(()=>closeGame());
  await G(()=>{closeGame(); bank(4);}); await G(mini,true); await p.waitForSelector('#me-home-btn'); ok(await G(()=>/yeterli cümleli kelime yok/.test(document.getElementById('game-stage').textContent)),'4 cümleli havuzda açılmaz, nedeni yazılı'); await G(()=>closeGame());
  // geç gelen yanıt
  r=await G(async()=>{closeGame(); SentenceBank.map=null; SentenceBank.loading=new Promise(x=>window.REL=x); const g=new MiniExamGame(); currentGameInstance=g; g.init(); closeGame(); launchGame('multiple-choice'); REL(new Map()); await new Promise(x=>setTimeout(x,100)); const o=[g.phase,!!document.querySelector('.me')]; closeGame(); SentenceBank.loading=null; return o;});
  ok(JSON.stringify(r)==='["destroyed",false]','geç gelen cümle yanıtı başka oyunun üstüne yazmaz',r);
  await p.route('**/sentences.json',x=>x.abort()); await G(()=>{SentenceBank.map=null;SentenceBank.loading=null; launchGame('fill-blanks');}); await p.waitForSelector('#blank-options-container .mq-opt'); ok(true,'cümle dosyası inmezse Boşluk yine açılır'); await p.unroute('**/sentences.json');

  // 6b) deneme ortasında "Çıkış": cevap oturum kapanmadan yazılır ve sunucuya ulaşır
  await G(()=>{fresh(); bank(60); LOG.length=0;}); await exam(); const last=await G(()=>choose(true)); const sent=[]; p.on('request',q=>{if(q.method()==='POST'&&/api\/words$/.test(q.url())&&/"progress"/.test(q.postData()||''))sent.push(q.postData());});
  await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user);
  r=await G(()=>({log:LOG.length,game:!!currentGameInstance,map:WordProgress.map.size}));
  ok(r.log===1&&!r.game&&!r.map&&sent.some(x=>x.includes(JSON.stringify(last))),'deneme ortasında çıkış: cevap kaydedilir ve gönderilir, bellekte iz kalmaz',[r,sent.length]);
  await p.fill('#gate-username','ayse'); await p.fill('#gate-password','Ayse12345'); await p.click('#gate-auth-submit-btn'); await p.waitForFunction(()=>AuthStore.user&&WordStore.words.length>3000);

  // 7) oturum düşmesi / hesap değişimi
  await G(()=>{fresh(); bank(60); LOG.length=0;}); await exam();
  const uid=await G(()=>AuthStore.user.id);
  r=await G((uid)=>{choose(true); const snap=()=>localStorage.getItem('progress_pending_v1_'+uid); const before=snap(); const me=AuthStore.user; AuthStore.user=Object.assign({},me,{id:me.id+999}); closeGame(); AuthStore.user=me; return [LOG.length,snap()===before,WordProgress.map.size];},uid);
  ok(JSON.stringify(r)==='[0,true,0]','başka hesap girdiyse hiçbir şey yazılmaz',r);
  await exam(); await G(()=>{choose(true); const me=AuthStore.user; window.ME=me; AuthStore.user=null;}); await p.waitForFunction(()=>!currentGameInstance); ok(await G(()=>{AuthStore.user=ME; return !LOG.length;}),'oturum kapanınca (süre sayacı) deneme kapanır, kayıt yok');
  await exam();
  r=await G((uid)=>{choose(true); const before=localStorage.getItem('progress_pending_v1_'+uid); AuthStore.sessionExpired(); return [LOG.length,localStorage.getItem('progress_pending_v1_'+uid)===before,WordProgress.map.size,!currentGameInstance];},uid);
  ok(JSON.stringify(r)==='[0,true,0,true]','401 (sessionExpired): kayıt yok, belleğe de düşmez',r);
  await p.fill('#gate-username','bora'); await p.fill('#gate-password','Bora12345'); await p.click('#gate-auth-submit-btn'); await p.waitForFunction(()=>AuthStore.user&&WordStore.words.length>3000);
  ok(await G(()=>!LOG.length&&WordProgress.map.size===0&&!localStorage.getItem('progress_pending_v1_'+AuthStore.user.id)),'ikinci hesaba hiçbir cevap geçmez');
  ok(p.errs.length===0,'sayfa hatası yok',p.errs);

  // 8) telefon
  const m=await page(b,{...devices['iPhone 13'],serviceWorkers:'block'}); await login(m,'ayse','Ayse12345'); await m.waitForFunction(()=>WordStore.words.length>3000); m.setDefaultTimeout(8000); await m.evaluate(helpers);
  const wide=()=>m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#game-stage *')].filter(e=>!e.closest('.me-map button')).every(e=>{const r=e.getBoundingClientRect(); return !r.width||r.right<=innerWidth+1;}));
  await m.evaluate(()=>bank(60)); await m.evaluate(mini,true); await m.waitForFunction(()=>currentGameInstance.phase==='exam'); await m.waitForTimeout(450);
  // çift dokunuş koruması hızlı gezinmeyi engellemez
  for(let i=0;i<3;i++) await m.tap('#me-next'); ok(await m.evaluate(()=>currentGameInstance.index===3),'Sonraki\'ye art arda dokunmak her seferinde ilerler');
  await m.evaluate(()=>{const g=currentGameInstance; const q=g.questions[2]; q.before='Although the committee had postponed the meeting twice, nobody managed to '; q.after=' the final report before Friday.'; g.questions[0].choice=1; g.questions[1].flag=true; g._go(2); choose(false); g.questions[2].flag=true; g._marks(); window.scrollTo(0,0);}); await m.waitForTimeout(900); await m.screenshot({path:OUT+'deneme_soru.png'});
  r=await m.evaluate(()=>({nav:Math.round(document.querySelector('.me-nav').getBoundingClientRect().bottom),opt:Math.round([...document.querySelectorAll('#me-options button')].pop().getBoundingClientRect().bottom),h:innerHeight,y:scrollY}));
  ok(r.nav<=r.h&&r.opt<=r.h&&r.y===0&&await wide(),'telefonda soru + 4 şık + ileri/geri kaydırmadan görünür, taşma yok',r);
  const fin=await m.evaluate(()=>{const r=document.getElementById('me-finish').getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2];});
  await m.touchscreen.tap(...fin); await m.waitForTimeout(100);
  const yes=await m.evaluate(()=>{const r=document.getElementById('me-yes').getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2];});
  await m.touchscreen.tap(...yes); ok(await m.evaluate(()=>currentGameInstance.phase==='exam'),'onay açılır açılmaz gelen dokunuş bitirmez');
  await m.waitForTimeout(450); await m.screenshot({path:OUT+'deneme_onay.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('me-yes').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight&&document.elementFromPoint(r.left+5,r.top+5).id==='me-yes';}),'telefonda onay penceresi ekranda');
  await m.tap('#me-yes'); await m.waitForSelector('#me-again-btn'); await m.waitForTimeout(500); await m.screenshot({path:OUT+'deneme_sonuc.png'});
  ok(await wide()&&await m.evaluate(()=>[...document.querySelectorAll('.me-res p')].every(e=>e.scrollWidth<=e.clientWidth+1)),'telefonda sonuç: taşma ve kesilme yok');

  // yerleşim ölçümü: yatay taşma, kesilme, üst üste binme, 44px'ten küçük ya da ekran dışındaki sabit düğme
  const olc=pg=>pg.evaluate(()=>{const out=[],root=document.getElementById('mq'); const conf=document.getElementById('me-confirm'),scope=conf&&!conf.hidden?conf:root;
    const vis=e=>{const r=e.getBoundingClientRect(); return r.width&&r.height&&getComputedStyle(e).visibility!=='hidden';};
    for(const e of scope.querySelectorAll('*')){ if(!vis(e)||e.closest('svg,.me-map')) continue; const r=e.getBoundingClientRect(),n=(e.id||e.className||e.tagName);
      if(r.right>innerWidth+1||r.left<-1) out.push('taşma '+n);
      // yuvarlak düğme satır sonunda bilerek 10px dışarı taşar (.mq-ask, .mq-line)
      if(!/^(SPAN|B|EM|I)$/.test(e.tagName)&&!e.matches('.mq-ask,.mq-line')&&e.clientWidth&&e.scrollWidth>e.clientWidth+1) out.push('kesilme '+n);
      if(e.tagName==='BUTTON'&&(r.width<43.5||r.height<43.5)) out.push('küçük '+n+' '+Math.round(r.width)+'x'+Math.round(r.height)); }
    for(const e of document.querySelectorAll('#me-map button')){const r=e.getBoundingClientRect(); if(r.width<43.5||r.height<43.5) out.push('küçük harita');}
    const fixed=[...scope.querySelectorAll('button')].filter(b=>vis(b)&&!b.closest('.mq-page,.mq-word,.mq-why,.mq-opts,.me-map'));
    for(const b of fixed){const r=b.getBoundingClientRect(); if(r.top<-1||r.bottom>innerHeight+1) out.push('ekran dışı '+(b.id||b.textContent));}
    const box=[...fixed,...[...scope.querySelectorAll('.mq-word,.mq-why,.mq-opts,.mq-page,.me-map,.me-top,.me-legend,.me-nav,.ls-foot')].filter(vis)];
    box.forEach((a,i)=>box.slice(i+1).forEach(c=>{ if(a.contains(c)||c.contains(a)) return; const x=a.getBoundingClientRect(),y=c.getBoundingClientRect(); if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1) out.push('üst üste '+(a.id||a.className)+' / '+(c.id||c.className)); }));
    return out;});
  const BOYUT=[[320,568,0],[360,640,0],[390,780,0],[320,568,21],[390,780,21]];
  const boyutla=async(pg,[w,h,f])=>{await pg.setViewportSize({width:w,height:h}); await pg.evaluate(f=>{document.documentElement.style.fontSize=f?f+'px':''; const g=currentGameInstance; if(g&&g.root){const l=document.getElementById('me-options'); if(l) g._fitQuestion(); else g.fit();}},f); await pg.waitForTimeout(350);};
  // boyutlar: ilk / orta / son soru, son 1 dakika, onay, sonuç
  for(const s of BOYUT){ const ad=s.join('x');
    await m.evaluate(()=>{closeGame(); bank(60);}); await m.evaluate(mini,true); await m.waitForFunction(()=>currentGameInstance.phase==='exam'); await boyutla(m,s);
   
    for(const i of [0,9,19]){ await m.evaluate(i=>{const g=currentGameInstance; g.questions[i].before='Although the committee had postponed the meeting twice, nobody managed to '; g.questions[i].after=' the final report before Friday, so the members agreed to meet again.'; g.questions[i].choice=1; g.questions[i].flag=true; g._go(i);},i);
      const r=await olc(m); const v=await m.evaluate(()=>{const a=document.querySelector('#me-map .now').getBoundingClientRect(),b=document.getElementById('me-map').getBoundingClientRect(),f=document.getElementById('me-finish').getBoundingClientRect(); return [a.left>=b.left-1&&a.right<=b.right+1,f.right<=innerWidth&&f.top>=0];});
      ok(!r.length&&v[0]&&v[1],ad+' soru '+(i+1)+': düzgün, geçerli soru haritada görünür, Bitir görünür',[r,v]); }
    await m.screenshot({path:OUT+'deneme_'+ad+'.png'});
    await m.evaluate(()=>{const g=currentGameInstance; g.endTime=Date.now()+59000; g._tick();}); let r=await olc(m); ok(!r.length,ad+' son 1 dakika',r);
    await m.evaluate(()=>currentGameInstance._ask()); r=await olc(m); ok(!r.length,ad+' onay',r);
    await m.evaluate(()=>currentGameInstance._finish()); r=await olc(m); ok(!r.length,ad+' sonuç',r); }
  ok(m.errs.length===0,'telefonda sayfa hatası yok',m.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
