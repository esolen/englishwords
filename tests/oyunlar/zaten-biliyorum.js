// "Zaten biliyorum": hiç görülmemiş kelime öğretilmeden geçilir, BİR KEZ sorulur. Doğruysa 30 gün gelmez, yanlışsa ceza yok, öğretilir.
const {chromium,devices}=require('playwright'); const OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const ROOT='http://localhost:'+process.env.PORT;
const post=async(p,b,t)=>(await fetch(ROOT+'/api/'+p,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(t||'')},body:JSON.stringify(b)})).json();
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,400).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
(async()=>{
  const b=await chromium.launch();
  await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const y=await post('auth/login',{username:'yonetici',password:'Yonetim2026'}); await post('admin',{action:'library_import',entries:dict},y.token);
  await post('auth/register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  const p=await (await b.newContext({...devices['Pixel 5'],viewport:{width:360,height:640}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.setDefaultTimeout(8000);
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  const gir=async()=>{await p.waitForFunction(()=>typeof AuthStore!=='undefined'&&AuthStore.wordState==='hazir'&&WordStore.getWords().length>0,null,{timeout:15000}); await p.evaluate(()=>{window.g=()=>currentGameInstance; window.P=(w)=>WordProgress.get(w); AudioService.speak=()=>{};});};
  await p.goto(ROOT+'/'); await p.fill('#gate-username','ayse'); await p.fill('#gate-password','Ayse12345'); await p.click('#gate-auth-submit-btn'); await gir();
  const G=(f,a)=>p.evaluate(f,a), bas=async s=>{await p.waitForTimeout(450); await p.click(s);}, phase=f=>p.waitForFunction(f=>g().phase===f,f);
  const GUN=864e5;

  // ---- Hafıza motoru
  const m=await G(()=>{const [a,b,c]=WordStore.getAllWords().slice(-3), n0=DailyGoal.count?DailyGoal.count():null, key='daily_new_v1_'+AuthStore.user.id, say=()=>(JSON.parse(localStorage.getItem(key)||'{}').count||0);
    const s0=say(), can=WordProgress.canClaim(a); WordStore.recordSuccess(a.id,'lessons','known'); const s1=say(), x={...P(a)}; WordStore.recordSuccess(b.id,'lessons','recall'); const s2=say(), y1={...P(b)};
    WordStore.recordSuccess(b.id,'lessons','known'); const y2={...P(b)}; const now=x.due+1; WordProgress.record(a,true,'multiple-choice','recognition',now); const z={...P(a)};
    return {can,sonra:WordProgress.canClaim(a),s0,s1,s2,x,gun:Math.round((x.due-Date.now())/864e5),y1,y2,z};});
  ok(m.can&&!m.sonra&&m.x.stage===2&&m.gun===30&&m.x.interval===30,'bilinen kelime: Biliyor aşaması, 30 gün sonra',m);
  ok(m.s1===m.s0&&m.s2===m.s0+1,'günlük yeni kelime hedefinden düşmez',m);
  ok(m.y1.stage===1&&m.y2.stage===1&&m.y2.interval===1,'daha önce görülmüş kelime bu yolla zıplamaz',m);
  ok(m.z.interval===60,'30 gün sonraki doğruda aralık ikiye katlanır',m.z);

  // ---- Ders
  await G(()=>launchGame('step-by-step-lessons',{lesson:true})); await phase('cards');
  ok(await G(()=>{const r=[...document.querySelectorAll('.ls-skip button')].map(b=>b.getBoundingClientRect()); return r.length===2&&r.every(x=>x.height>=44&&x.left>=0&&x.right<=innerWidth&&x.bottom<=innerHeight)}),'ders kartında düğme var, 360x640 ekrana sığıyor');
  await p.waitForTimeout(400); await p.screenshot({path:OUT+'bilirim-ders.png'});
  const w=await G(()=>g().deck.slice(0,3).map(d=>({id:String(d.word.id),en:d.word.en,tr:d.word.tr})));
  await bas('#lesson-claim-btn'); await p.waitForFunction(()=>g().cardIndex===1);
  const t1=await G(()=>({t:document.getElementById('toast-container').textContent,seen:!!(P(g().deck[0].word)||{}).seen,c:g().claimed.size,deck:g().deck.length}));
  ok(/testte bir kez/.test(t1.t)&&!t1.t.includes(w[0].tr)&&!t1.seen&&t1.c===1&&t1.deck===10,'kart geçilir, henüz hiçbir şey kaydedilmez, anlam yazılmaz',t1);
  await bas('#lesson-claim-btn'); await p.waitForFunction(()=>g().cardIndex===2);
  await bas('#lesson-flip-btn'); ok(await G(()=>!document.getElementById('lesson-claim-btn')&&!g().claimed.has(WordProgress.key(g().deck[2].word))),'anlam açılınca düğme kalkar');
  await bas('#lesson-prev-btn'); await p.waitForFunction(()=>g().cardIndex===1); await bas('#lesson-flip-btn');
  ok(await G(()=>g().claimed.size===1),'geri dönüp anlamına bakınca "biliyorum" düşer');
  // yarım ders: işaret kaybolmaz
  await G(()=>{closeGame(); launchGame('step-by-step-lessons',{resume:true});}); await phase('cards'); ok(await G(()=>g().claimed.size===1&&g().cardIndex===1),'yarım derste işaret korunur');
  // üçüncü kelime de işaretlenir ve testte yanlış yapılır
  await G(()=>{g().claimed.add(WordProgress.key(g().deck[2].word)); g().startQuiz();});
  for(let n=0;n<14;n++){ if(await G(()=>g().phase)!=='quiz') break; await G((bad)=>{const q=g().q; g().answer(q.options.findIndex(o=>o.ok===!(q.word.en===bad&&!q.repeat))); g().waiting=true; g().next();},w[2].en); }
  await phase('result');
  const s=await G((w)=>{const f=id=>WordStore.getAllWords().find(x=>String(x.id)===id), k=f(w[0].id), n=f(w[1].id), y=f(w[2].id); return {k:P(k),n:P(n),y:P(y),zor:y.wrongCount||0,skor:g().score,sor:g().known.filter(e=>e===w[0].en).length};},w);
  ok(s.k.stage===2&&s.k.interval===30&&s.sor===1,'testte bir kez soruldu, doğru: 30 gün',s);
  ok(s.n.stage===1&&s.n.interval===1,'kartı açılan kelime normal yolda (1 gün)',s);
  ok(s.y.stage===0&&s.y.seen>0&&s.zor===0&&s.skor===9,'yanlış: Zorlu listesine girmez, az sonra yine sorulur',s);
  await G(()=>WordProgress.flush()); await p.waitForTimeout(500);

  // ---- Kelime Kartları
  await G(()=>{closeGame(); localStorage.setItem('flashcards_settings_v1',JSON.stringify({dir:'en-tr',size:10,autoSpeak:false,mode:'rastgele'})); launchGame('flashcards');}); await bas('#fc-start');
  // Kelime Kartları'nda "Zaten biliyorum" yerine "Tahmin edeyim": hiç görülmemiş kelime doğru yazılırsa 30 gün gelmez
  const yeni=()=>G(()=>{const G=g(); const i=G.queue.findIndex((e,k)=>k>=G.currentIndex&&!e.repeat&&!G.peeked.has(String(e.word.id))&&WordProgress.canClaim(e.word)); if(i<0) return null; G.currentIndex=i; G.render(); return {id:String(G.entry.word.id),en:G.entry.word.en,tr:G.entry.word.tr,i};});
  const tahmin=async(x)=>{await bas('#fc-guess-btn'); await p.waitForTimeout(450); await p.fill('#fc-guess-in',x); await p.press('#fc-guess-in','Enter'); await p.waitForTimeout(450);};
  const kayit=(id)=>G(id=>{const w=WordStore.getAllWords().find(w=>String(w.id)===id), x=P(w)||{}; return {seen:x.seen||0,stage:x.stage||0,interval:x.interval||0,zor:w.wrongCount||0,msg:(document.querySelector('.kd-msg')||{}).textContent||'',open:g().isFlipped,len:g().queue.length};},id);
  let k=await yeni(); ok(!!k&&await G(()=>{const r=document.getElementById('fc-guess-btn').getBoundingClientRect(); return r.height>=44&&r.bottom<=innerHeight}),'"Tahmin edeyim" görünür ve sığar',k);
  await tahmin(k.tr.split(/[,;]/)[0].toUpperCase());
  let v=await kayit(k.id); ok(v.open&&v.stage===2&&v.interval===30&&/Doğru/.test(v.msg)&&/30 gün/.test(v.msg),'doğru tahmin: 30 gün, anlam açılır',v); await p.screenshot({path:OUT+'bilirim-dogru.png'});
  await bas('#mark-known-btn'); await p.waitForTimeout(600);
  v=await kayit(k.id); ok(v.stage===2&&v.interval===30&&await G(()=>g().knownCount===1),'sonraki karta geçince kayıt değişmez',v);
  k=await yeni(); const len=await G(()=>g().queue.length); await tahmin('bambaska');
  v=await kayit(k.id); ok(!v.seen&&!v.zor&&v.open&&/Siz: bambaska/.test(v.msg)&&v.len===len+1,'tutmayan tahmin: hata yazılmaz, anlam açılır, kelime yeniden kuyruğa girer',v); await p.screenshot({path:OUT+'bilirim-yanlis.png'});
  // anlam görüldükten sonra geri dönüp aynısını yazmak 30 gün kazandırmaz
  await G(()=>g().render()); await tahmin(k.tr.split(/[,;]/)[0]); v=await kayit(k.id); ok(!v.seen&&/Doğru/.test(v.msg)&&!/30 gün/.test(v.msg),'anlamı görülen kelime tahminle atlanamaz',v);
  // Türkçeden İngilizceye
  const tr=await G(()=>{const G=g(), e=WordStore.getAllWords().find(w=>WordProgress.canClaim(w)); G.peeked.clear(); G.queue=[{word:e,dir:'tr-en',repeat:0}]; G.currentIndex=0; G.render(); return {id:String(e.id),en:e.en,head:document.getElementById('kd-head').textContent.toLowerCase().split(/\W+/)};});
  ok(!tr.head.includes(tr.en.toLowerCase()),'Türkçe sorulan kartta İngilizce görünmez',tr);
  await tahmin(tr.en); v=await kayit(tr.id); ok(v.stage===2&&v.interval===30,'İngilizcesini yazmak da sayılır',v);
  // Sunucuya ulaştı mı
  await G(()=>{closeGame(); return WordProgress.flush();}); await p.waitForTimeout(800); await p.reload(); await gir();
  ok(await G(id=>{const x=P(WordStore.getAllWords().find(w=>String(w.id)===id)); return x&&x.stage===2&&x.interval===30},w[0].id),'yeniden açılınca kayıt yerinde');
  ok(!errs.length,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,900));process.exit(1)});
