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
  const A0=await post('register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const [,L]=await post('login',{username:'yonetici',password:'Yonetim2026'});
  for(let i=0;i<dict.length;i+=400){ await fetch('http://localhost:'+process.env.PORT+'/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict.slice(i,i+400)})}); }
  await post('register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  let p=await page(b,{viewport:{width:1200,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForTimeout(1500);
  const mod=async x=>{await p.evaluate(()=>HomeScreen.go('ben')); await p.waitForSelector('#yds-syn'); if(await p.isChecked('#yds-syn')!==x) await p.click('#yds-syn'); await p.waitForTimeout(300);};
  await mod(true); ok(await p.evaluate(()=>SynonymMode.on&&localStorage.getItem('synonym_mode_v1_'+AuthStore.user.id)==='1'),'Ben\'deki anahtar modu açar, hesaba özel hatırlanır');
  await p.screenshot({path:OUT+'syn_dash.png'});
  // seçili havuzda eş anlamlısı olan kelime yok → uyarı + normal soru
  await p.evaluate(()=>{window.__toasts=[]; const o=window.showToast; window.showToast=(m,t)=>{window.__toasts.push(m); return o(m,t);};
    HomeScreen.go('yds');}); await p.waitForSelector('#yds-page [data-game="multiple-choice"]');
  await p.evaluate(()=>{const T=YdsTab, f=T.dayWords; T.dayWords=no=>f.call(T,no).filter(x=>!synonymsOf(x).length); T.dayGame('multiple-choice',1,T.dayWords(1).slice(0,15),T.GAMES.find(g=>g[0]==='multiple-choice')); T.dayWords=f; currentGameInstance.start();}); await p.waitForTimeout(500);
  const nf=await p.evaluate(()=>({t:window.__toasts.join('|'), syn:!!(currentGameInstance&&currentGameInstance.currentQuestion&&currentGameInstance.currentQuestion.syn)}));
  ok(/eş anlamlısı olan kelime az/i.test(nf.t)&&!nf.syn,'eş anlamlısı olmayan bölümde uyarı verir, normal sorar',nf);
  ok(await p.evaluate(()=>{closeGame(); const all=WordStore.getAllWords(); launchGame('multiple-choice',{scope:{words:all.slice(0,40),all}}); currentGameInstance.start(); const a=!currentGameInstance.currentQuestion.syn; closeGame(); return a&&SynonymMode.on;}),'Atölye dışındaki kapsamlı oyun modu almaz, kapanınca mod geri gelir');
  await p.waitForTimeout(400);
  // soru üretim kalitesi: 300 soru
  const qa=await p.evaluate(()=>{const ws=WordStore.getWords().filter(w=>synonymsOf(w).length); let bad=[],nul=0;
    for(let i=0;i<300;i++){const w=ws[Math.floor(Math.random()*ws.length)]; const q=buildSynonymQuestion(w,4); if(!q){nul++;continue;}
      const c=q.options.filter(o=>o.correct); const texts=q.options.map(o=>normEn(o.text));
      if(c.length!==1||new Set(texts).size!==4||!synonymsOf(w).map(normEn).includes(normEn(c[0].text))) bad.push(w.en);
      for(const o of q.options){ if(o.correct) continue; if(synonymsOf(w).map(normEn).includes(normEn(o.text))) bad.push(w.en+'~'+o.text);
        const ow=WordStore.getAllWords().find(x=>normEn(x.en)===normEn(o.text)); if(ow&&meaningsOverlap(meaningSet(ow.tr),meaningSet(w.tr))) bad.push(w.en+'≡'+o.text);} }
    return {bad,nul};});
  ok(qa.bad.length===0&&qa.nul<5,'300 soru: tek doğru şık, çeldirici eş anlamlı/aynı anlamlı değil',qa);
  // sorulan kelimeyle ortak eş anlamlısı olan kelime çeldirici olamaz (ikisi de doğru sayılabilirdi)
  ok(await p.evaluate(()=>{const ws=WordStore.getWords().filter(w=>synonymsOf(w).length), a=ws[0], s=synonymsOf(a)[0], es=[...WordStore.getAllWords()].filter(w=>w!==a&&normEn(w.en)!==normEn(s)&&!synonymsOf(a).map(normEn).includes(normEn(w.en))), eski=es.map(w=>w.synonyms), temiz=es.slice(0,12), kirli=new Set(es.slice(12).map(w=>normEn(w.en))); es.slice(12).forEach(w=>{w.synonyms=[...(w.synonyms||[]),synonymsOf(a)[synonymsOf(a).length-1]];}); let kotu=0; for(let i=0;i<60;i++) buildSynonymQuestion(a,4).options.forEach(o=>{if(!o.correct&&kirli.has(normEn(o.text)))kotu++;}); es.forEach((w,i)=>{w.synonyms=eski[i];}); return kotu===0;}),'ortak eş anlamlısı olan kelime çeldirici olmaz');
  // cevap biçiminden bulunmasın: ortak edat tek şıkta kalmaz, aynı köklü eş anlamlı yerine öteki sorulur, kalıp şık tek kalmaz
  const bic=await p.evaluate(()=>{const all=WordStore.getAllWords(), sakla=all.slice(0,9).map(w=>[w,w.en,w.tr,w.synonyms,w.antonyms]), kur=(i,en,tr,syn)=>Object.assign(all[i],{en,tr,synonyms:syn||[],antonyms:[]});
    kur(0,'zarbel of','qq bir',['morvane of']); kur(1,'tilgo of','qq iki'); kur(2,'fenzu of','qq uc'); kur(3,'karpo of','qq dort'); kur(4,'bolvi with','qq bes'); kur(5,'plontage','qq alti',['plontaged','drevic']); kur(6,'surnel','qq yedi',['hopri lasku']);
    let edat=0,kok=0,kalip=0; for(let i=0;i<30;i++){ if(!buildSynonymQuestion(all[0],4).options.every(o=>/\bof\b/.test(o.text)))edat++; if(buildSynonymQuestion(all[5],4).correct!=='drevic')kok++; if(buildSynonymQuestion(all[6],4).options.filter(o=>/\s/.test(o.text)).length<2)kalip++; }
    // Ağaç: sağdaki kelimelerin anlamı ortaksa iki çift birlikte gelmez
    kur(0,'abavo','qa',['dimino']); kur(1,'mitavo','qb',['redavo']); kur(2,'dimino','qc, qortak'); kur(3,'redavo','qd, qortak'); const g=Object.assign(Object.create(MatchingGame.prototype),{synMode:true,pool:[all[0],all[1]]}); const cift=g._pickPairs(2).length;
    sakla.forEach(([w,en,tr,synonyms,antonyms])=>Object.assign(w,{en,tr,synonyms,antonyms})); return {edat,kok,kalip,cift};});
  ok(bic.edat===0&&bic.kok===0&&bic.kalip===0&&bic.cift===1,'eş anlamlı şık biçiminden belli olmaz; Ağaçta karışan iki çift birlikte gelmez',bic);
  // Büyük listede edatı az bulunan kelime: bütün liste anlam karşılaştırmasından geçmez (zayıf telefonda takılıyordu)
  { const h=await p.evaluate(()=>{const eski=WordStore.getAllWords, bak=meaningsOverlap, L=[]; for(let i=0;i<6000;i++) L.push({id:900000+i,en:i===0?'zarbel of':i<30?'k'+i+' of':i%3?'w'+i+' ba':'w'+i,tr:'anlam'+i,synonyms:i===0?['k1 of']:[],antonyms:[]}); let n=0; WordStore.getAllWords=()=>L; window.meaningsOverlap=(...a)=>{n++; return bak(...a);}; try{ const q=buildSynonymQuestion(L[0],4); return {n,edat:q.options.every(o=>/ of$/.test(o.text))}; } finally { WordStore.getAllWords=eski; window.meaningsOverlap=bak; }}); ok(h.edat&&h.n>0&&h.n<400,'eş anlamlı şık seçimi büyük listede de kısa sürer',h); }
  { const t=await p.evaluate(()=>['multiple-choice','fill-blanks','matching','time-attack','flashcards'].map(id=>YdsTab.introHtml(id,1).match(/<p id="yds-anlat">(.*?)<\/p>/)[1])); ok(t.slice(0,4).every(x=>/eş anlamlısı/.test(x))&&!/eş anlam/.test(t[4]),'mod açıkken oyun anlatımı eş anlamlıyı söyler',t); }
  // Çoktan Seçmeli
  await p.evaluate(()=>(launchGame('multiple-choice'),currentGameInstance&&currentGameInstance.start())); await p.waitForTimeout(600);
  const mc=await p.evaluate(()=>({h:document.getElementById('game-stage').innerText.slice(0,200), syn:!!currentGameInstance.currentQuestion.syn, all:currentGameInstance.words.every(w=>synonymsOf(w).length)}));
  ok(mc.syn&&/EŞ ANLAMLISI|Eş anlamlısı/.test(mc.h)&&mc.all,'Çoktan Seçmeli eş anlamlı sorar',mc);
  await p.screenshot({path:OUT+'syn_mc.png'});
  await p.evaluate(()=>{const b=[...document.querySelectorAll('#quiz-options-container .mq-opt')].find(b=>b.dataset.correct==='false'); b.click();}); await p.waitForTimeout(950);
  const note=await p.textContent('#quiz-syn-note'); ok(note&&/≈/.test(note)&&/=/.test(note),'yanlışta açıklama: eş anlamlı + anlamlar',note);
  await p.screenshot({path:OUT+'syn_mc_wrong.png'});
  await p.evaluate(()=>closeGame()); await p.waitForTimeout(300);
  // İnfilak
  await p.evaluate(()=>launchGame('time-attack')); await p.waitForTimeout(500);
  ok(!!(await p.$('#ta-syn-note')),'İnfilak: eş anlamlı modu yazılır');
  await p.click('.ta-dur[data-duration="30"]'); await p.click('#ta-start'); await p.waitForTimeout(600);
  ok(await p.evaluate(()=>currentGameInstance.q&&currentGameInstance.q.dir==='syn'&&/EŞ ANLAMLISI|Eş anlamlısı/.test(document.getElementById('game-stage').innerText)),'İnfilak eş anlamlı sorar');
  await p.evaluate(()=>closeGame()); await p.waitForTimeout(300);
  // Günlük Tekrar
  // Önceki oyunlarda görülmüş kelime rastlarsa açıklama hemen değil tur sonunda gelir (kasıtlı): burada hepsi ilk karşılaşma olsun
  await p.evaluate(()=>{WordProgress.map.clear();});
  await p.evaluate(()=>launchGame('review-center')); await p.waitForTimeout(450); await p.click('#review-start-btn'); await p.waitForTimeout(500);
  ok(await p.evaluate(()=>currentGameInstance.q.dir==='syn'&&currentGameInstance.words.every(w=>synonymsOf(w).length)),'Günlük Tekrar eş anlamlı sorar');
  await p.evaluate(()=>document.querySelector(`#review-options [data-i="${currentGameInstance.q.options.findIndex(o=>!o.correct)}"]`).click()); await p.waitForTimeout(1000); await p.screenshot({path:OUT+'rv_syn.png'});
  ok(await p.evaluate(()=>{const g=currentGameInstance,t=document.getElementById('mq').textContent; return t.includes(synonymExplainText(g.q.syn).split(' ≈ ')[0])&&t.includes('≈')&&!!document.getElementById('review-continue');}),'Günlük Tekrar eş anlamlı açıklaması',await p.evaluate(()=>{const g=currentGameInstance,w=g.q.word||g.words[0],r=WordProgress.get(w);return {met:g.q.met,kelime:w.en,kayit:r,metin:document.getElementById('mq').textContent.slice(0,300)};}));
  await p.evaluate(()=>closeGame()); await p.waitForTimeout(200);
  // Tur rastgele bir kelimeyle açılır; cümledeki anlama uyan eş anlamlısı olmayan kelime cümlesiz sorulur: cümleli bir soru gelene dek yeniden açılır
  let cumlesiz=true; for(let i=0;i<8;i++){ await p.evaluate(()=>{closeGame(); launchGame('fill-blanks');}); await p.waitForFunction(()=>currentGameInstance.q); await p.waitForTimeout(300); const x=await p.evaluate(()=>{const q=currentGameInstance.q, s=SentenceBank.get(q.word); return [!!q.sentence,!!s&&synonymsFor(q.word,s.tr).length>0];}); if(x[0]!==x[1]) cumlesiz=x; if(x[0]) break; }
  ok(cumlesiz===true,'cümle yalnızca eş anlamlı ona uyunca gösterilir',cumlesiz);
  // Sekiz açılışta cümleli soru hiç gelmeyebilir: son denetim cümlesi uyan belirli bir kelimeyle yapılır
  await p.evaluate(()=>{closeGame(); launchGame('fill-blanks');}); await p.waitForFunction(()=>currentGameInstance.q);
  await p.evaluate(()=>{const get=SentenceBank.get; let s; const w=WordStore.getWords().find(x=>{s=synonymsOf(x).length&&SentenceBank.get(x); return s&&synonymsFor(x,s.tr).length;}), g=currentGameInstance; window.__w=w.en; SentenceBank.get=()=>s; /* cümle her çağrıda rastgele: bulunan cümle sabitlenir */ g.queue[g.index]={word:w,repeat:0}; try{ g.render(); } finally { SentenceBank.get=get; }}); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const q=currentGameInstance.q; return q.kind==='syn'&&!!q.sentence&&synonymsOf(q.word).includes(q.answer);}),'Boşluk Doldurma cümledeki kelimenin eş anlamlısını sorar',await p.evaluate(()=>{const q=currentGameInstance.q;return {secilen:window.__w,kelime:q.word.en,tur:q.kind,cumle:q.sentence&&q.sentence.tr,es:synonymsOf(q.word)};}));
  await p.screenshot({path:OUT+'fb_syn.png'});
  // cümledeki anlama uymayan eş anlamlı doğru sayılmaz; uyanı yoksa kelime cümlesiz sorulur
  const uy=await p.evaluate(()=>{const all=WordStore.getAllWords(), sakla=all.slice(0,3).map(w=>[w,w.en,w.tr,w.synonyms,w.antonyms]), get=SentenceBank.get, kur=(i,en,tr,syn)=>Object.assign(all[i],{en,tr,synonyms:syn||[],antonyms:[]});
    kur(0,'zarbel','amaç; itiraz etmek',['morvane','tilgo']); kur(1,'morvane','hedef, amaç'); kur(2,'tilgo','karşı çıkmak, itiraz etmek'); const kim=new Set(); let cumle=0;
    SentenceBank.get=()=>({no:0,text:'The _ of the game is to win.',tr:'Oyunun amacı kazanmaktır.',distractors:['a','b','c'],answer:'zarbel'}); const g=currentGameInstance; for(let i=0;i<25;i++){const q=g._buildQuestion({word:all[0]}); kim.add(q.answer); if(q.sentence)cumle++;}
    all[0].synonyms=['tilgo']; const q=g._buildQuestion({word:all[0]}), yalniz=[q.kind,q.answer,q.sentence]; SentenceBank.get=get; sakla.forEach(([w,en,tr,synonyms,antonyms])=>Object.assign(w,{en,tr,synonyms,antonyms})); return [[...kim].join(),cumle,yalniz.join()];});
  ok(uy.join('|')==='morvane|25|syn,tilgo,','Boşluk: yalnızca cümledeki anlama uyan eş anlamlı sorulur',uy);
  await p.evaluate(()=>document.querySelector(`#blank-options-container [data-i="${currentGameInstance.q.options.findIndex(o=>!o.correct)}"]`).click()); await p.waitForSelector('#fb-why'); await p.waitForTimeout(200); await p.screenshot({path:OUT+'fb_syn2.png'});
  ok(await p.evaluate(()=>{const q=currentGameInstance.q; return document.querySelector('.fb-row .fb-note').textContent===q.answer&&document.querySelector('.fb-syn').textContent.includes('≈')&&document.querySelector('.fb-word b').textContent===q.word.en&&document.querySelector('.fb-card .mn').textContent===q.word.tr;}),'eş anlamlı notu ≈ yanındaki boşluğa yapışır, açıklaması altta');
  await p.evaluate(()=>closeGame()); await p.waitForTimeout(200);
  // Kapat
  await mod(false);
  await p.evaluate(()=>(launchGame('multiple-choice'),currentGameInstance&&currentGameInstance.start())); await p.waitForTimeout(500);
  ok(await p.evaluate(()=>!currentGameInstance.currentQuestion.syn&&!/≈|Eş anlamlı/.test(document.getElementById('game-stage').innerText)),'mod kapalı: Çoktan Seçmeli normal, eş anlamlı yok');
  await p.evaluate(()=>closeGame());
  // telefonda
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1200);
  // Önce çalışılmış kelimeler, sonra yeniler, en sonda az önce sorulanlar
  { const r=await p.evaluate(()=>{closeGame(); SynonymMode.set(true); const T=YdsTab, f=T.dayWords, l=WordStore.words.filter(w=>synonymsOf(w).length).slice(0,24); T.dayWords=()=>l; l.forEach(w=>T.decide(w,'')); l.slice(0,3).forEach(w=>T.decide(w,'l')); l.slice(3,6).forEach(w=>T.decide(w,'o')); T.dayGame('multiple-choice',1,l,T.GAMES.find(g=>g[0]==='multiple-choice')); const s=WordStore.scope; s.asked=new Set(); const ilk=ScopeTour.sorted(l).slice(0,6).every(w=>l.indexOf(w)<6), yeni=l.slice(6).filter(w=>T.isFree(w)).length; s.asked=new Set(l.slice(0,6).map(w=>WordProgress.key(w))); const son=ScopeTour.sorted(l).slice(0,yeni).every(w=>T.isFree(w)); closeGame();
      T.dayWords=()=>l; T.dayGame('time-attack',1,l,T.GAMES.find(g=>g[0]==='time-attack')); if(currentGameInstance.phase!=='play') currentGameInstance.startRound(); const ilkSoru=l.indexOf(currentGameInstance.q.word)<6; WordStore.scope.asked=new Set(); const bomba=ilkSoru&&currentGameInstance._order().slice(0,6).every(w=>l.indexOf(w)<6)&&currentGameInstance.synMode; closeGame();
      T.dayWords=()=>l; const F=T.finalWeek; T.finalWeek=()=>true; T.dayGame('multiple-choice',1,l.slice(0,6),T.GAMES.find(g=>g[0]==='multiple-choice')); const hafta=WordStore.getWords().every(w=>!T.isFree(w)); T.finalWeek=F; T.dayWords=f; closeGame(); l.forEach(w=>T.decide(w,'')); return [ilk,yeni>5,son,hafta,bomba];}); ok(r.join()==='true,true,true,true,true','eş anlamlı oyununda önce çalışılmış kelimeler, sonra yeniler; sınav haftasında yeni kelime girmez',r); }
  // Sonuç listesinde kaçan kelimenin yanında eş anlamlısı da yazar
  { const r=await p.evaluate(async()=>{SynonymMode.set(true); launchGame('multiple-choice'); let g=currentGameInstance; g.start(); const q=g.currentQuestion, y=q.options.findIndex(o=>!o.isCorrect), a=q.word.en+' ≈ '+q.syn.correct; document.querySelectorAll('.mq-opt')[y].click(); g._clearTimers&&g._clearTimers(); g.renderComplete(); const t1=document.querySelector('.mc-empty b').textContent; closeGame();
      launchGame('time-attack'); g=currentGameInstance; if(g.phase!=='play') g.startRound(); const k=g.q, i=k.options.findIndex(o=>!o.correct), b=k.word.en+' ≈ '+k.syn.correct; g.answer(i); g.finish(); const t2=document.querySelector('.mq-miss b').textContent; closeGame(); return [t1===a,t2===b,t1,t2];}); ok(r[0]&&r[1],'Şıklar ve İnfilak sonucunda kaçanın eş anlamlısı yazar',r); }
  await m.evaluate(()=>SynonymMode.set(true)); await m.waitForTimeout(400);
  await m.evaluate(()=>(launchGame('multiple-choice'),currentGameInstance&&currentGameInstance.start())); await m.waitForTimeout(600);
  await m.evaluate(()=>{window.scrollTo(0, document.getElementById('game-stage').getBoundingClientRect().top+window.scrollY-60); document.body.scrollLeft=0;});
  await m.screenshot({path:OUT+'syn_phone.png'});
  ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'telefonda yatay taşma yok');
  // Ayar hesapla gelir: eski cihazdaki açık ayar hesaba yazılır, yeni telefona gelir, orada kapatılınca ötekinde de kapanır
  { await post('register',{username:'fatma',password:'Fatma12345',email:'f@x.com'}); const bir=await page(b), iki=await page(b), K="localStorage.getItem('synonym_mode_v1_'+AuthStore.user.id)", al=q=>q.evaluate(async()=>{YdsTab.synAccount(); await YdsTab.Store.push(); await YdsTab.Store.pull(); YdsTab.synAccount(); return [SynonymMode.on,localStorage.getItem('synonym_mode_v1_'+AuthStore.user.id),(YdsTab.Store.items['s:es']||{}).at===1].join();}), bekle=q=>q.waitForFunction(()=>YdsTab.Store.pulled&&!YdsTab.asking);
    await login(bir,'fatma','Fatma12345'); await bekle(bir); ok(await al(bir)==='false,,false','ayara hiç dokunmayanın hesabına bir şey yazılmaz');
    await bir.evaluate(()=>SynonymMode.set(true)); let r=await al(bir); ok(r==='true,1,true','eski cihazdaki açık ayar hesaba bir kez yazılır',r);
    await login(iki,'fatma','Fatma12345'); await bekle(iki); r=await al(iki); ok(r==='true,1,true','yeni telefonda ayar açık gelir',r);
    await iki.evaluate(()=>HomeScreen.go('ben')); await iki.waitForSelector('#yds-syn'); ok(await iki.isChecked('#yds-syn'),'yeni telefonda anahtar açık görünür'); await iki.click('#yds-syn'); await iki.waitForTimeout(300); ok(await al(iki)==='false,0,false','elle kapatılınca kapalı kalır');
    r=await al(bir); ok(r==='false,0,false','kapatılan ayar öteki cihazda da kapanır',r);
    r=await bir.evaluate(()=>{const k='synonym_mode_v1_'+AuthStore.user.id; SynonymMode.take(1,1); const a=SynonymMode.on; localStorage.removeItem(k); WordStore.scope={words:[],syn:false}; SynonymMode.on=false; SynonymMode.take(1,9); const o=SynonymMode.on; WordStore.setScope(null); return [a,o,SynonymMode.on].join();}); ok(r==='false,false,true','eski kayıt elle seçileni değiştirmez; oyun açıkken mod oynamaz, kapanınca gelir',r); p.errs.push(...bir.errs,...iki.errs); }
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
