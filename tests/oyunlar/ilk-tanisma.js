const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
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
  const ilk=await G(()=>['review-center','multiple-choice','fill-blanks','matching','time-attack','twin-bridge'].map((g,i)=>{const w=W[i]; WordStore.recordMistake(w.id,g); Confused.add(w,W[50]); return S(w).join();}));
  ok(ilk.every(x=>x==='0,true,1,0,0'),'ilk tanışmada yanlış: ilerleme yazılır, Zorlu ve karıştırma yazılmaz',ilk);
  ok(await G(()=>WordProgress.get(W[0]).due-Date.now()<11*60000),'kelime az sonra yeniden sorulur');
  await p.waitForTimeout(600); ok((await zorlu()).length===0,'sunucudaki Zorlu listesine de gitmez',await zorlu());
  ok(await G(()=>{WordStore.recordMistake(W[0].id,'multiple-choice'); Confused.add(W[0],W[50]); return S(W[0]).join();})==='1,true,2,0,1','ikinci karşılaşmada yanlış: Zorlu ve karıştırma yazılır',await G(()=>S(W[0])));
  await p.waitForTimeout(800); ok((await zorlu()).join()===await G(()=>W[0].en.toLowerCase()),'sunucuya ulaşır',await zorlu());
  ok(await G(()=>{W[60].wrongCount=1; WordStore.recordMistake(W[60].id,'multiple-choice'); return W[60].wrongCount;})===2,'ilerlemesi olmayan eski zorlu kelime artmaya devam eder');
  ok(await G(()=>{WordStore.recordMistake(W[61].id,'lessons','recall',{taught:true}); WordStore.recordMistake(W[62].id,'twin-bridge','',{taught:true}); return W[61].wrongCount+W[62].wrongCount;})===2,'önce öğretilen kelimede yanlış Zorlu\'ya girer');
  // Günlük Tekrar ekranı
  const tur=async(goster)=>{await G(goster=>{const w=W[goster?80:81]; if(goster)WordStore.recordSuccess(w.id,'review-center','practice'); currentGameInstance&&closeGame(); launchGame('review-center'); const g=currentGameInstance; g.queue=[{word:w,repeat:0},...g.queue.slice(1).filter(e=>e.word!==w)];},goster); await p.waitForTimeout(450); await p.click('#review-start-btn'); await p.waitForFunction(()=>currentGameInstance.phase==='play'); await G(()=>document.querySelector(`#review-options [data-i="${currentGameInstance.q.options.findIndex(o=>!o.correct)}"]`).click()); await p.waitForTimeout(1000); if(goster)return G(()=>[document.querySelector('#rv-ask span').textContent,!!document.querySelector('.mq-why'),currentGameInstance.queue.filter(e=>e.word===currentGameInstance.q.word).length]); return G(()=>[document.querySelector('.mq-chosen strong').textContent,!!document.querySelector('.mq-chosen svg'),!!document.getElementById('review-continue'),currentGameInstance.queue.filter(e=>e.word===currentGameInstance.q.word).length]);};
  let r=await tur(false); ok(r.join()==='Yeni bir kelime. Seçtiğiniz:,false,true,2','yeni kelimede "Yanlış" yazmaz; açıklama, Devam ve tekrar sürer',r); await p.screenshot({path:OUT+'ilk-tanisma.png'});
  r=await tur(true); ok(r.join()==='Yanlış · Bir daha sorulacak,false,2','görülmüş kelimede "Yanlış" yazar',r); await G(()=>closeGame()); await p.waitForTimeout(200);
  // birikmiş tekrar
  const bug=async n=>{await G(n=>{WordProgress.map.clear(); W.slice(0,n).forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,interval:1,seen:1,due:1}))); HomeScreen.go('bugun'); HomeScreen.render();},n); await p.waitForTimeout(450); return G(()=>document.querySelector('#yol .yol-panel').innerText.replace(/\s+/g,' '));};
  r=await bug(20); ok(/20 kelimeyi hatırlayın/.test(r),'20 tekrar: sayı yazılır',r); r=await bug(200); ok(!/200/.test(r)&&/30 kelimeyi hatırlayın/.test(r),'çok birikince borç gibi yazılmaz: turda sorulacak sayı görünür',r); await p.screenshot({path:OUT+'cok-tekrar.png'});
  { const t=await G(()=>{const T=YdsTab, gor=()=>[T.askText({reviews:Array(200),n:{t:0}}),T.askText({reviews:Array(200),n:{t:30}}),T.askText({reviews:Array(12),n:{t:30}}),T.partText({fresh:[],learned:18,ready:[1,2]})]; return gor();}); ok(t.join('|')==='30 kelimeyi hatırlayın|30 kelime daha hatırlayın|12 kelime daha hatırlayın|Bu turda 2 kelime kaldı. Oyunla tamamlayın.','ilk turdan sonra "daha" yazar; kalan kelime sade söylenir',t); }
  { const t=await G(()=>{const T=YdsTab, eski=T.plan, atla=T.Store.get('s:atla'), yaz=(n)=>{T.plan=function(...a){const p=eski.apply(this,a); return {...p,reviews:T.all.slice(0,50),final:false,n:{...p.n,t:n}};}; T.Store.set('s:atla',''); HomeScreen.go('bugun'); HomeScreen.render(); return document.querySelector('.yol-panel').textContent.replace(/\s+/g,' ');};
      const once=yaz(0), sonra=yaz(10); T.plan=eski; T.Store.set('s:atla',atla||''); HomeScreen.render();
      WordStore.setScope({words:T.all.slice(0,8),asked:new Set(T.all.slice(0,8).map(w=>WordProgress.key(w))),part:true}); const parca=ScopeTour.left(); WordStore.setScope({words:T.all.slice(0,8),asked:new Set(T.all.slice(0,8).map(w=>WordProgress.key(w)))}); const gun=ScopeTour.left(); WordStore.setScope(null);
      return {once,sonra,parca,gun};});
    ok(!/eski kelime soruldu/.test(t.once)&&/Bugün 10 eski kelime soruldu/.test(t.sonra)&&/30 kelime daha hatırlayın/.test(t.sonra),'yarım hatırlamada o gün kaç eski kelime sorulduğu yazar',t);
    ok(t.parca===''&&t.gun==='Bütün kelimeler soruldu','parçanın sonunda "Bütün kelimeler soruldu" yazmaz, günün oyununda yazar',t); }
  await p.click('#hs-start'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance instanceof ReviewCenterGame&&currentGameInstance.words.length===30),'ana düğme hatırlamayı o sayıyla açar',await G(()=>currentGameInstance&&currentGameInstance.words.length));
  ok(await G(()=>{const h=document.getElementById('active-game-title');return h.getBoundingClientRect().height<30&&document.getElementById('exit-game-btn').offsetWidth>=44;}),'telefonda oyun adı tek satır, geri oku 44px');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
