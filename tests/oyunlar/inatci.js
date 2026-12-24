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
  await post('register',{username:'bora',password:'Bora12345',email:'b@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900},serviceWorkers:'block'}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(8000); const G=(f,a)=>p.evaluate(f,a);
  await G(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,D=86400000;
    window.U=()=>uniqueWords(WordStore.getWords());
    window.clean=()=>{closeGame();P.map.clear();P.dirty.clear();localStorage.removeItem('confused_v1_'+AuthStore.user.id);WordStore.getDistractorPool().forEach(w=>w.wrongCount=0);};
    window.put=(w,o={})=>P.map.set(P.key(w),Object.assign(P._blank(),{stage:1,streak:0,lapses:4,seen:Date.now()-3*D,due:Date.now()+9*D,advDay:'2020-01-01'},o));
    // Özgün, uydurma örnek cümle
    window.bank=(words)=>{SentenceBank.map=new Map(words.map(w=>[w.en.toLowerCase(),[['The old clock near the _ window stopped again last night.','Pencerenin yanındaki eski saat dün gece yine durdu.',['a','b','c']]]]));SentenceBank.loading=null;};
    window.open10=()=>{launchGame('review-center'); document.getElementById('review-stubborn-btn').click();};
    window.teach=()=>{let n=0; while(currentGameInstance.queue[currentGameInstance.index].teach){document.getElementById('st-continue').click(); n++;} return n;};
    window.ans=(ok)=>{const g=currentGameInstance; document.querySelector(`#review-options [data-correct="${ok}"]`).click(); clearTimeout(g.timer); g.reducedMotion=true; g._advance();};
  });

  // 1) giriş/çıkış sınırları
  let r=await G(()=>{const P=WordProgress,f=o=>P.isStubborn(Object.assign(P._blank(),{lapses:4,stage:2,streak:2},o)); return [f({lapses:3}),f({}),f({stage:3}),f({stage:0}),f({streak:3}),P.isStubborn(null)];});
  ok(JSON.stringify(r)==='[false,true,false,true,false,false]','inatçı: lapses 3/4, stage 2/3, streak 2/3 sınırları',r);
  r=await G(()=>{clean(); const u=U(); put(u[0],{lapses:3}); put(u[1],{stage:3}); put(u[2],{streak:3}); launchGame('review-center'); return !!document.getElementById('review-stubborn-btn');});
  ok(!r,'inatçı yokken düğme yok',r);
  r=await G(()=>{clean(); const u=U(),syn=u.filter(w=>synonymsOf(w).length); syn.slice(0,3).forEach(w=>put(w)); launchGame('review-center'); const a=document.getElementById('review-stubborn-btn').textContent; const below=document.getElementById('review-start-btn').nextElementSibling.id; SynonymMode.on=true; launchGame('review-center'); const b2=!!document.getElementById('review-stubborn-btn'); SynonymMode.on=false; return [a,below,b2,syn.length];});
  ok(r[0]==='İnatçı kelimeler (3)'&&r[1]==='review-stubborn-btn'&&!r[2]&&r[3]>=3,'düğme "Tura Başla"nın altında; eş anlamlı modunda gizli',r);
  r=await G(()=>{clean(); const u=U(); [u[0],u[1],u[2]].forEach(w=>put(w)); const list=WordStore.studyList; WordStore.studyList=new Set([u[1].en.toLowerCase()]); const box=document.getElementById('custom-study-filter-toggle'); box.checked=true; launchGame('review-center'); const a=document.getElementById('review-stubborn-btn').textContent; box.checked=false; WordStore.useOnlyStudyList=false; WordStore.studyList=list; closeGame(); WordStore.words.push(Object.assign({},u[0],{id:'kopya'})); launchGame('review-center'); const b2=document.getElementById('review-stubborn-btn').textContent; WordStore.words.pop(); return [a,b2];});
  ok(r[0]==='İnatçı kelimeler (1)'&&r[1]==='İnatçı kelimeler (3)','filtre geçerli; aynı İngilizce kelime bir kez',r);

  // 2) en çok 10, sıra ve grup düzeni
  r=await G(()=>{clean(); const u=U().slice(0,12); u.forEach((w,i)=>put(w,{lapses:i<3?9:i<6?6:4,seen:Date.now()-(i+1)*864e5})); launchGame('review-center'); const label=document.getElementById('review-stubborn-btn').textContent; document.getElementById('review-stubborn-btn').click(); const g=currentGameInstance; const want=[2,1,0,5,4,3,11,10,9,8]; return {label,n:g.words.length,order:g.words.every((w,i)=>w===u[want[i]]),cls:g.constructor.name};});
  ok(r.label==='İnatçı kelimeler (12)'&&r.n===10&&r.order&&r.cls==='StubbornReviewGame','12 inatçıdan 10: en çok unutulan, eşitlikte en uzun süredir görülmeyen',r);
  r=await G(()=>{const g=currentGameInstance,u=U(),bad=[]; for(const n of [1,2,5,6,7,10]) for(let t=0;t<100;t++){const q=g._buildQueue(u.slice(0,n)); let i=0; const sizes=[]; while(i<q.length){let t0=[]; while(i<q.length&&q[i].teach)t0.push(q[i++].word); const a=[]; while(a.length<t0.length)a.push(q[i++]); sizes.push(t0.length); if(a.some(e=>e.teach)||new Set(a.map(e=>e.word)).size!==t0.length||!a.every(e=>t0.includes(e.word))||(t0.length>1&&a[0].word===t0[t0.length-1]))bad.push([n,t]);} const want={1:'1',2:'2',5:'5',6:'4,2',7:'5,2',10:'5,5'}[n]; if(sizes.join()!==want)bad.push([n,sizes.join()]);} return bad.slice(0,5);});
  ok(!r.length,'5\'erli grup: önce kartlar, sonra aynı grubun soruları; son kart ilk soru değil',r);

  // 3) öğretme kartı: kayıt yok; cümleli
  await G(()=>{clean(); const u=U().slice(20,27); u.forEach(w=>put(w,{stage:2,interval:3})); bank(u); window.LOG=[]; const R=WordProgress.record; window._R=R; WordProgress.record=function(w,c,g,s,n){LOG.push([w.en,c,g,s]); return R.call(this,w,c,g,s,n);}; window.SNAP=()=>JSON.stringify([[...WordProgress.map],[...WordProgress.dirty],localStorage.getItem('progress_pending_v1_'+AuthStore.user.id),localStorage.getItem('confused_v1_'+AuthStore.user.id),localStorage.getItem('daily_new_v1_'+AuthStore.user.id)]); window.S0=SNAP(); open10();});
  await p.waitForSelector('#st-card');
  r=await G(()=>{const w=currentGameInstance.queue[0].word,c=document.getElementById('st-card'); const sent=c.querySelector('.st-sentence'); const out={en:c.querySelector('.st-en').textContent===w.en,tr:c.querySelector('.st-tr').textContent===w.tr,mark:sent&&sent.querySelector('mark').textContent===w.en,full:sent&&!sent.textContent.includes('_'),trs:!!c.querySelector('.st-sentence-tr'),syn:synonymsOf(w).some(s=>c.textContent.includes(s)),mix:!!c.querySelector('.st-mix')}; const k=(key,extra)=>window.dispatchEvent(new KeyboardEvent('keydown',Object.assign({key,cancelable:true},extra))); k('1'); out.idx1=currentGameInstance.index; k('Enter',{repeat:true}); out.idx2=currentGameInstance.index; k('Enter'); out.idx3=currentGameInstance.index; out.shown=1+teach(); out.same=SNAP()===S0; return out;});
  ok(r.en&&r.tr&&r.mark&&r.full&&r.trs&&!r.mix,'öğretme kartı: kelime, tüm anlamlar, dolu cümle ve çevirisi',r);
  ok(r.idx1===0&&r.idx2===0&&r.idx3===1&&r.shown===5,'klavye: Enter bir kart ilerletir, basılı tuş ve rakam ilerletmez',r);
  ok(r.same&&await G(()=>!LOG.length),'öğretme kartları hiçbir ilerleme yazmaz',r);
  // 4) sorular: TR→EN, recall, tek yanlış, tekrar practice
  r=await G(()=>{const g=currentGameInstance,out={dir:g.q.dir,n:document.querySelectorAll('#review-options .game-option-btn').length}; const w=g.q.word; ans(true); out.right=LOG[0]; out.stage=WordProgress.get(w).stage; const bad=g.q.word; ans(false); let again=0; while(g.phase==='play'){const e=g.queue[g.index]; if(e.teach){document.getElementById('st-continue').click(); continue;} if(e.word===bad&&e.repeat){again++; ans(again<2?false:true);} else ans(true);} out.again=again; out.bad=LOG.filter(x=>x[0]===bad.en).map(x=>[x[1],x[3]].join()); out.ctx=LOG.some(x=>x[3]==='context'); out.mist=LOG.filter(x=>!x[1]).length; out.note=document.querySelector('.st-out').textContent; out.results=g.results.length; out.retry=!!document.getElementById('review-retry-btn'); return out;});
  ok(r.dir==='tr-to-en'&&r.n===4&&r.right[3]==='recall'&&r.right[2]==='review-center'&&r.stage===2&&!r.ctx,'soru TR→EN, 4 şık, beceri recall; stage 2 aşılmaz',r);
  ok(r.mist===1&&r.again===2&&JSON.stringify(r.bad)==='["false,recall","true,practice"]'&&r.results===7,'turda kelime başına tek yanlış; tekrar kartı practice',r);
  ok(/inatçı listesinden çıktı|listeden çıkan yok/.test(r.note)&&r.retry,'bitiş ekranı: çıkan sayısı tek satır',r);
  await p.click('#review-retry-btn'); ok(await G(()=>currentGameInstance.constructor===ReviewCenterGame&&currentGameInstance.words.length===1&&currentGameInstance.phase==='play'),'Kaçırdıklarımı Tekrar Et');
  await G(()=>{const u=U().slice(40,43); closeGame(); WordProgress.map.clear(); u.forEach(w=>put(w,{streak:2})); bank([]); open10();}); await p.waitForSelector('#st-card');
  r=await G(()=>{const noS=!document.querySelector('.st-sentence'); teach(); while(currentGameInstance.phase==='play')ans(true); return [noS,document.querySelector('.st-out').textContent];});
  ok(r[0]&&r[1]==='3 kelime inatçı listesinden çıktı.','cümlesiz kart çalışır; üst üste 3. doğruyla çıkar',r);
  await p.click('#review-new-btn'); ok(await G(()=>currentGameInstance.phase==='intro'&&!document.getElementById('review-stubborn-btn')),'Yeni Tur giriş ekranını açar');
  // cümle dosyası asılı / inmiyor
  await G(()=>{clean(); put(U()[50]); SentenceBank.map=null; SentenceBank.loading=new Promise(()=>{}); window.T0=Date.now(); open10();});
  ok(await G(()=>currentGameInstance.phase==='loading'),'dosya beklenirken "hazırlanıyor"'); await p.waitForSelector('#st-card',{timeout:6000});
  r=await G(()=>[Date.now()-T0,!document.querySelector('.st-sentence')]); ok(r[0]>=2800&&r[0]<4500&&r[1],'cümle dosyası asılı: ~3 sn sonra cümlesiz başlar',r);
  await p.route('**/sentences.json',x=>x.abort()); await G(()=>{SentenceBank.map=null;SentenceBank.loading=null; closeGame(); open10();}); await p.waitForSelector('#st-card'); ok(await G(()=>!document.querySelector('.st-sentence')),'cümle dosyası inmezse de çalışır'); await p.unroute('**/sentences.json');
  // tur ortasında çıkış
  r=await G(async()=>{SentenceBank.map=null;SentenceBank.loading=new Promise(res=>window.REL=res); closeGame(); open10(); const a=currentGameInstance; closeGame(); REL(new Map()); await new Promise(x=>setTimeout(x,100)); const o=[a.phase,a.index,!!document.getElementById('st-card')]; bank([]); open10(); await new Promise(x=>setTimeout(x,100)); const c=currentGameInstance; closeGame(); window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'})); o.push(c.phase,c.index); return o;});
  ok(JSON.stringify(r)==='["destroyed",0,false,"destroyed",0]','çıkınca geç gelen yanıt ve klavye etkisiz',r);

  // 5) karıştırma kaydı: oyunlarda yanlış yapınca
  await G(()=>{WordProgress.record=_R; bank([]); window.ADDS=[]; const A=Confused.add; window._A=A; Confused.add=function(a,c,n){ADDS.push([a&&a.en,c&&c.en]); return A.call(this,a,c,n);};});
  const got=()=>G(()=>{const a=ADDS.slice(); ADDS.length=0; return a;});
  const good=(a,asked,chosen)=>a.length===1&&a[0][0]===asked&&a[0][1]===chosen&&asked!==chosen;
  r=await G(()=>{clean(); (launchGame('multiple-choice'),currentGameInstance.start()); const g=currentGameInstance,q=g.currentQuestion,b=document.querySelector('#quiz-options-container [data-correct="false"]'); b.click(); return [q.word.en,q.options[+b.dataset.index].word.en];}); let a=await got(); ok(good(a,...r),'Çoktan Seçmeli yazar',[a,r]);
  r=await G(()=>{launchGame('review-center'); const g=currentGameInstance; g._start(); const b=document.querySelector('#review-options [data-correct="false"]'); b.click(); return [g.q.word.en,g.q.options[+b.dataset.index].word.en];}); a=await got(); ok(good(a,...r),'Günlük Tekrar yazar',[a,r]);
  r=await G(()=>{const g=currentGameInstance; g.index=0; g.queue[0].repeat=1; g.render(); document.querySelector('#review-options [data-correct="false"]').click(); return 1;}); a=await got(); ok(!a.length,'tekrar kartı yazmaz',a);
  await G(()=>{closeGame(); launchGame('word-bomb');}); await p.click('.bomb-duration-btn[data-duration="25"]');
  r=await G(()=>{const g=currentGameInstance,q=g.question,i=q.options.findIndex(o=>!o.correct); g.answer(i); return [q.word.en,q.options[i].word.en];}); a=await got(); ok(good(a,...r),'Kelime Bombası yazar',[a,r]);
  r=await G(()=>{const g=currentGameInstance; g.locked=false; g.nextQuestion(); g.registerMiss(); return 1;}); a=await got(); ok(!a.length,'Bomba: süre dolunca yazmaz',a);
  await G(()=>{closeGame(); localStorage.setItem('time_attack_mode_v1','classic'); launchGame('time-attack');}); await p.click('.ta-dur[data-duration="60"]'); await p.waitForFunction(()=>currentGameInstance.phase==='play'&&currentGameInstance.q,null,{timeout:15000});
  r=await G(()=>{const g=currentGameInstance,q=g.q,i=q.options.findIndex(o=>!o.correct); g.answer(i); return [q.word.en,q.options[i].word.en];}); a=await got(); ok(good(a,...r),'Zamana Karşı yazar',[a,r]);
  await G(()=>{closeGame(); window._lt=NightCourierGame.loadThree; NightCourierGame.loadThree=()=>Promise.resolve(null); localStorage.setItem('time_attack_mode_v1','courier'); launchGame('time-attack');}); await p.click('.ta-dur[data-duration="60"]'); await p.waitForFunction(()=>currentGameInstance.phase==='play'&&currentGameInstance.gate,null,{timeout:20000});
  r=await G(()=>{const g=currentGameInstance,q=g.q,i=q.options.findIndex(o=>!o.correct); g.lane=i; g.resolveGate(); return [q.word.en,q.options[i].word.en];}); a=await got(); ok(good(a,...r),'Gece Kuryesi yazar',[a,r]);
  await G(()=>{closeGame(); launchGame('word-arena');}); await p.click('#arena-start-btn'); await p.waitForFunction(()=>currentGameInstance.phase==='play',null,{timeout:15000});
  r=await G(()=>{const g=currentGameInstance; const wave=()=>{const q=g.makeQuestion(4,false); g.wave={q,pads:q.options.map((_,i)=>({x:i,z:0,charge:0}))}; return q;}; let q=wave(),i=q.options.findIndex(o=>!o.correct); g.answerWave(i); const out=[q.word.en,q.options[i].word.en,ADDS.length]; g.phase='play'; wave(); g.answerWave(-1); out.push(ADDS.length); return out;}); a=await got(); ok(good(a,r[0],r[1])&&r[2]===1&&r[3]===1,'Kelime Arenası yazar; süre dolunca yazmaz',[a,r]);
  await G(()=>{closeGame(); NightCourierGame.loadThree=window._lt; launchGame('fill-blanks');}); await p.click('#fb-practice-btn'); await p.waitForSelector('#blank-options-container .game-option-btn');
  r=await G(()=>{const g=currentGameInstance,b=document.querySelector('#blank-options-container [data-correct="false"]'); b.click(); return [g.q.word.en,g.q.options[+b.dataset.index].text,g.q.kind];}); a=await got(); ok(r[2]==='meaning'&&good(a,r[0],r[1]),'Boşluk Doldurma anlam sorusu yazar',[a,r]);
  await G(()=>{closeGame(); bank(U()); launchGame('fill-blanks');}); await p.click('#fb-practice-btn'); await p.waitForSelector('#blank-options-container .game-option-btn');
  r=await G(()=>{const k=currentGameInstance.q.kind; document.querySelector('#blank-options-container [data-correct="false"]').click(); return k;}); a=await got(); ok(r==='sentence'&&!a.length,'cümle sorusu yazmaz',[a,r]);
  r=await G(()=>{closeGame(); SynonymMode.on=true; (launchGame('multiple-choice'),currentGameInstance.start()); const q=currentGameInstance.currentQuestion; document.querySelector('#quiz-options-container [data-correct="false"]').click(); SynonymMode.on=false; return !!q.syn;}); a=await got(); ok(r&&!a.length,'eş anlamlı sorusu yazmaz',[a,r]);
  r=await G(()=>{closeGame(); launchGame('step-by-step-lessons'); const g=currentGameInstance,u=U(),run=(kind,i)=>{Object.assign(g,{phase:'quiz',locked:false,answers:[],asked:new Set(),missed:new Map(),queue:[],known:[],index:0,level:1}); g.q={word:u[i],kind,repeat:false,options:[{text:'x',ok:true,word:u[i]},{text:'y',ok:false,word:u[i+1]}]}; try{g.answer(1);}catch(e){}}; run('en-tr',60); run('sentence',62); return [u[60].en,u[61].en];}); a=await got(); ok(good(a,...r),'Kolaydan Zora testi yazar (cümle sorusu yazmaz)',[a,r]);
  await G(()=>{closeGame(); Confused.add=_A;});

  // 6) çift: 1 kezde yok, 2 kezde kartta ve şıklarda
  const pair=await G(()=>{clean(); bank([]); const u=U(),w=u[100],o=u.find((x,i)=>i>100&&isSafeDistractor(x,w,meaningSet(w.tr))); window.W=w; window.O=o; put(w);
    // gerçek oyunda yanlış: şıktaki yanlış kelime O olur
    window.miss=()=>{closeGame(); (launchGame('multiple-choice'),currentGameInstance.start()); const g=currentGameInstance; g.words[0]=W; g.currentQuestion=null; g.render(); const i=g.currentQuestion.options.findIndex(x=>!x.isCorrect); g.currentQuestion.options[i].word=O; document.querySelector(`#quiz-options-container [data-index="${i}"]`).click(); closeGame();};
    miss(); put(W); return [w.en,o.en];});
  await G(()=>open10()); await p.waitForSelector('#st-card');
  ok(await G(()=>!document.querySelector('.st-mix')&&Confused.partner(W)===null),'1 kez karıştırma gösterilmez',pair);
  await G(()=>{miss(); put(W); open10();}); await p.waitForSelector('.st-mix');
  r=await G(()=>({h:document.querySelector('.st-mix h4').textContent,t:[...document.querySelectorAll('.st-pair div')].map(d=>[d.querySelector('b').textContent,d.querySelector('span').textContent].join('|')),want:[W.en+'|'+W.tr,O.en+'|'+O.tr]}));
  ok(r.h==='Bunu şununla karıştırıyorsun'&&JSON.stringify(r.t)===JSON.stringify(r.want),'2 kezde iki kelime, tüm anlamlarıyla yan yana',r);
  r=await G(()=>{const g=currentGameInstance; let has=0,bad=0; for(let i=0;i<60;i++){const q=g._buildQuestion({word:W,repeat:0}); const en=q.options.map(x=>normEn(x.text)); if(en.includes(normEn(O.en)))has++; const wrong=q.options.filter(x=>!x.correct); if(q.options.length!==4||new Set(en).size!==4||q.options.filter(x=>x.correct).length!==1||wrong.some(x=>meaningsOverlap(meaningSet(x.word.tr),meaningSet(W.tr))))bad++;} return [has,bad];});
  ok(r[0]===60&&r[1]===0,'karıştırılan kelime şıklarda; tekrar ve ortak anlam yok',r);
  r=await G(()=>{const g=currentGameInstance,tr=O.tr; O.tr=W.tr.split(/[,;]/)[0]+', başka'; let has=0; for(let i=0;i<60;i++) if(g._buildQuestion({word:W,repeat:0}).options.some(x=>x.word===O))has++; O.tr=tr; const id=O.id,i=WordStore.words.indexOf(O); WordStore.words.splice(i,1); closeGame(); open10(); return [has,i];});
  ok(r[0]===0,'ortak Türkçe anlamı varsa şıklara girmez',r); await p.waitForSelector('#st-card');
  ok(await G(()=>{const none=!document.querySelector('.st-mix'); teach(); const n=document.querySelectorAll('#review-options .game-option-btn').length; return none&&n===4;}),'silinmiş kelime sorun çıkarmaz');
  await G(i=>{closeGame(); WordStore.words.splice(i,0,O);},r[1]);
  // 200 sınırı ve bozuk kayıt
  r=await G(()=>{const k='confused_v1_'+AuthStore.user.id,w=(e)=>({en:e}); localStorage.removeItem(k); Confused.add(w('keep'),w('me'),1); Confused.add(w('me'),w('keep'),2); for(let i=0;i<260;i++)Confused.add(w('a'+i),w('b'+i),10+i); const o=JSON.parse(localStorage.getItem(k)); const out=[Object.keys(o).length,o['["keep","me"]'].n,!!o['["a259","b259"]'],!!o['["a0","b0"]']];
    for(const bad of ['{bozuk','null','[1]','{"x":null}','{"x":{"n":5}}']){localStorage.setItem(k,bad); try{Confused.partner(W); Confused.add(w('q'),w('r')); out.push(1);}catch(e){out.push(e.message)}}
    const s=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw new Error('dolu')}; try{Confused.add(w('q'),w('z'));out.push(1);}catch(e){out.push(0)} Storage.prototype.setItem=s; return out;});
  ok(JSON.stringify(r)==='[200,2,true,false,1,1,1,1,1,1]','200 çift sınırı (en az/en eski atılır), yönsüz; bozuk kayıt ve depolama hatası zararsız',r);
  // 7) iki hesap
  await G(()=>{localStorage.removeItem('confused_v1_'+AuthStore.user.id); Confused.add(W,O); Confused.add(W,O); window.EN=[W.en,O.en];}); const EN=await G(()=>EN);
  p.on('dialog',d=>d.accept()); await G(()=>document.getElementById('inline-logout-btn').click()); await p.waitForTimeout(800);
  await login(p,'bora','Bora12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  ok(await G(e=>Confused.partner({en:e[0]})===null,EN),'başka hesabın karıştırmaları okunmaz');
  await G(()=>document.getElementById('inline-logout-btn').click()); await p.waitForTimeout(800); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  ok(await G(e=>(Confused.partner({en:e[0]})||{}).en===e[1],EN),'ilk hesabınki duruyor');

  // 8) telefon: uzun anlam, ekran görüntüleri
  const m=await page(b,{...devices['iPhone 13'],serviceWorkers:'block'}); await login(m,'ayse','Ayse12345'); await m.waitForFunction(()=>WordStore.words.length>3000);
  await m.evaluate(()=>{WordProgress.flush=async()=>{}; const P=WordProgress; P.map.clear(); const u=uniqueWords(WordStore.getWords()).filter(w=>w.en.length<12); const w=u[5],o=u.find((x,i)=>i>5&&isSafeDistractor(x,w,meaningSet(w.tr)));
    w.tr='sonuç olarak, bu nedenle, dolayısıyla, uzunbirsözcükhiçboşluksuzdevamedenanlam (bir açıklamayla birlikte), böylelikle'; o.tr='yerine getirmek, uygulamak, gerçekleştirmek, sürdürmek';
    [w,u[9],u[11]].forEach((x,i)=>P.map.set(P.key(x),Object.assign(P._blank(),{stage:1,lapses:9-i,seen:Date.now()-864e5,due:Date.now()+864e5})));
    Confused.add(w,o); Confused.add(w,o); window.W=w;
    SentenceBank.map=new Map([[w.en.toLowerCase(),[['The bus was late; _, we walked home under a purple umbrella.','Otobüs gecikti; bu yüzden eve mor bir şemsiyenin altında yürüdük.',['a','b','c']]]]]);
    launchGame('review-center');});
  const wide=()=>m.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth+1,[...document.querySelectorAll('#game-stage *:not(.mc3d-ghost):not(.mc3d-glow)')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.left<-1||b.right>innerWidth+1)}).map(e=>e.className).slice(0,4)]);
  const shot=async(n)=>{const h=await m.evaluate(()=>document.documentElement.scrollHeight); await m.screenshot({path:OUT+n,fullPage:true,clip:{x:0,y:0,width:390,height:Math.min(h,1500)}});};
  await m.waitForTimeout(1200); await m.evaluate(()=>window.scrollTo(0,0)); await m.waitForTimeout(400); await shot('inatci_giris.png');
  await m.tap('#review-stubborn-btn'); await m.waitForSelector('.st-mix'); await m.waitForTimeout(1200); await m.evaluate(()=>window.scrollTo(0,0)); await m.waitForTimeout(300); await shot('inatci_ogret.png');
  r=await wide(); ok(r[0]&&!r[1].length,'telefon öğretme kartı: yatay taşma yok',r);
  await m.evaluate(()=>{const g=currentGameInstance; while(g.queue[g.index].teach)document.getElementById('st-continue').click(); g.queue[g.index]={word:W,repeat:0}; g.render(); window.scrollTo(0,0);}); await m.waitForTimeout(1200); await m.evaluate(()=>window.scrollTo(0,0)); await m.waitForTimeout(300); await shot('inatci_soru.png');
  r=await wide(); ok(r[0]&&!r[1].length,'telefon soru ekranı: yatay taşma yok',r);
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
