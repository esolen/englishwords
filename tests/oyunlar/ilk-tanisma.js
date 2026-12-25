const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
  await p.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await p.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); return p;}
(async()=>{
  const b=await chromium.launch(), D=86400000;
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const yon=await uye('yonetici'), t=await uye('ayse'); await uye('bora');
  await post('admin',{action:'library_import',entries:require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,300).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}))},yon);
  const hazir=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading);
  const gir=async(p,u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(p); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  const p=await page(b), G=(f,a)=>p.evaluate(f,a), zorlu=async()=>(await (await fetch(ROOT+'/api/words/wrong',{headers:{Authorization:'Bearer '+await G(()=>AuthStore.user.token)}})).json()).wrongWords;
  await gir(p,'ayse'); await G(()=>{window.W=uniqueWords(WordStore.words); window.S=(w)=>[w.wrongCount,WordProgress.get(w).seen>0,WordProgress.get(w).wrong,WordProgress.stageOf(w),Confused._read&&Object.keys(Confused._read()).length];});
  // her oyunda ilk yanlış
  const ilk=await G(()=>['review-center','multiple-choice','fill-blanks','matching','word-bomb','word-arena','time-attack','night-courier','word-wheel','flashcards'].map((g,i)=>{const w=W[i]; WordStore.recordMistake(w.id,g); Confused.add(w,W[50]); return S(w).join();}));
  ok(ilk.every(x=>x==='0,true,1,0,0'),'ilk tanışmada yanlış: ilerleme yazılır, Zorlu ve karıştırma yazılmaz',ilk);
  ok(await G(()=>WordProgress.get(W[0]).due-Date.now()<11*60000),'kelime az sonra yeniden sorulur');
  await p.waitForTimeout(600); ok((await zorlu()).length===0,'sunucudaki Zorlu listesine de gitmez',await zorlu());
  ok(await G(()=>{WordStore.recordMistake(W[0].id,'multiple-choice'); Confused.add(W[0],W[50]); return S(W[0]).join();})==='1,true,2,0,1','ikinci karşılaşmada yanlış: Zorlu ve karıştırma yazılır',await G(()=>S(W[0])));
  await p.waitForTimeout(800); ok((await zorlu()).join()===await G(()=>W[0].en.toLowerCase()),'sunucuya ulaşır',await zorlu());
  ok(await G(()=>{W[60].wrongCount=1; WordStore.recordMistake(W[60].id,'multiple-choice'); return W[60].wrongCount;})===2,'ilerlemesi olmayan eski zorlu kelime artmaya devam eder');
  ok(await G(()=>{WordStore.recordMistake(W[61].id,'lessons','recall',{taught:true}); WordStore.recordMistake(W[62].id,'twin-bridge','',{taught:true}); return W[61].wrongCount+W[62].wrongCount;})===2,'önce öğretilen kelimede yanlış Zorlu\'ya girer');
  // gerçek ders: öğretildikten sonra yanlış
  await G(()=>launchGame('step-by-step-lessons',{lesson:true})); await p.waitForFunction(()=>currentGameInstance&&currentGameInstance.phase==='cards'); ok(await G(()=>{const g=currentGameInstance; g.startQuiz(); const w=g.q.word; w.wrongCount=0; g.answer(g.q.options.findIndex(o=>!o.ok)); return WordStore.getAllWords().find(x=>x.id===w.id).wrongCount;})===1,'derste yanlış Zorlu\'ya girer'); await G(()=>closeGame()); await p.waitForTimeout(200);
  // Günlük Tekrar ekranı
  const tur=async(goster)=>{await G(goster=>{const w=W[goster?80:81]; if(goster)WordStore.recordSuccess(w.id,'review-center','practice'); currentGameInstance&&closeGame(); launchGame('review-center'); const g=currentGameInstance; g.queue[0]={word:w,repeat:0};},goster); await p.click('#review-start-btn'); await p.waitForTimeout(300); await p.click('#review-options [data-correct="false"]'); await p.waitForTimeout(700); return G(()=>[document.querySelector('#rv3d-back .mc3d-verdict').textContent,document.getElementById('rv3d-back').classList.contains('bad'),!!document.getElementById('rv3d-continue'),currentGameInstance.queue.filter(e=>e.word===currentGameInstance.q.word).length]);};
  let r=await tur(false); ok(r.join()==='Yeni bir kelime,false,true,2','yeni kelimede "Yanlış" yazmaz; açıklama, Devam ve tekrar sürer',r); await p.screenshot({path:OUT+'ilk-tanisma.png'});
  r=await tur(true); ok(r.join()==='✗ Yanlış,true,true,2','görülmüş kelimede "Yanlış" yazar',r); await G(()=>closeGame()); await p.waitForTimeout(200);
  // birikmiş tekrar
  const bug=async n=>{await G(n=>{WordProgress.map.clear(); W.slice(0,n).forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,interval:1,seen:1,due:1}))); HomeScreen.go('bugun'); HomeScreen.render();},n); return G(()=>[document.getElementById('hs-title').textContent,document.getElementById('hs-sub').textContent,document.getElementById('review-due-count').textContent].join(' | '));};
  await G(()=>{localStorage.removeItem('lesson_open_v1_'+AuthStore.user.id);});
  r=await bug(50); ok(/^50 kelime tekrar bekliyor.*50 tekrar$/.test(r),'50 tekrar: sayı yazılır',r); r=await bug(51); ok(/^Tekrar zamanı geldi \| Kısa turlarla.*50\+ tekrar$/.test(r)&&!/51/.test(r),'50\'den çok: büyük sayı yazılmaz',r); await p.screenshot({path:OUT+'cok-tekrar.png'});
  await p.click('#hs-start'); r=await G(()=>document.querySelector('.rv3d').textContent); ok(/Kalanlar sonraki turlarda|\d+ tekrar daha/.test(r),'ana düğme Günlük Tekrar\'ı açar',r.slice(0,200));
  ok(await G(()=>{const h=document.getElementById('active-game-title');return h.getBoundingClientRect().height<30&&document.getElementById('exit-game-btn').offsetWidth>=44;}),'telefonda oyun adı tek satır, geri oku 44px');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
