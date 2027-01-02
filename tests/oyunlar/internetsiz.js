// İnternetsiz açılış: cihaz kopyası (IndexedDB), üç yükleme durumu ve service worker önbelleği
const {chromium,devices}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const ROOT='http://localhost:'+process.env.PORT, B=ROOT+'/api/auth/', U=ROOT+'/api/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const down=v=>fetch(ROOT+'/__down?v='+v);
const G=(p,f,a)=>p.evaluate(f,a);
// waitForFunction async işlevi BEKLEMEZ (söz verilen nesneyi doğru sayar): depo denetimleri bununla beklenir
const bekle=async(p,f,ms=10000)=>{for(const t=Date.now();;){const v=await p.evaluate(f).catch(()=>null); if(v) return v; if(Date.now()-t>ms) throw new Error('bekleme doldu: '+String(f).slice(0,120)); await new Promise(r=>setTimeout(r,60));}};
const stubs=async t=>{
  await t.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:'',contentType:'text/css'}));
};
// net.on=false: /api istekleri ağ hatası verir (internet yok); sayfa dosyaları gelmeye devam eder
async function device(b,opts={},init){
  const c=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:1000,height:900}},opts)), net={on:true,calls:[]};
  if(init) await c.addInitScript(init);
  const p=await c.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)});
  await stubs(p);
  await p.route(/\/api\//,r=>{net.calls.push(r.request().url()); return net.on?r.continue():r.abort('internetdisconnected');});
  return {c,p,net};
}
const css=p=>p.addStyleTag({content:'.hidden{display:none !important}'});
const open=async p=>{await p.goto(ROOT+'/'); await css(p);};
const reload=async p=>{await p.reload(); await css(p);};
const login=async(p,u)=>{await p.fill('#gate-username',u);await p.fill('#gate-password','Cevrimdisi2026x');await p.click('#gate-auth-submit-btn');await p.waitForFunction(()=>AuthStore.user&&AuthStore.wordState==='hazir'&&WordStore.words.length>20);await p.click('#ep-later',{timeout:800}).catch(()=>{});};
const ready=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading&&WordStore.words.length>20,null,{timeout:8000});
const idle=p=>p.waitForFunction(()=>!WordProgress.dirty.size&&!WordProgress.sending.size&&!Object.keys(ListSync.pending()).length&&!AuthStore._loading,null,{timeout:8000});
const copy=(p,uid)=>G(p,async id=>{const c=await OfflineCopy.read(id);return c&&{n:c.words.length,study:c.study,wrong:c.wrong,progress:c.progress}},uid);
const view=p=>G(p,()=>{const v=id=>{const e=document.getElementById(id);return !!e&&e.getClientRects().length>0};return {n:WordStore.words.length,strip:v('offline-strip')&&document.getElementById('offline-strip').textContent,box:v('words-state')&&document.getElementById('words-state-text').textContent,retry:v('words-retry-btn'),empty:v('empty-library-banner')}});
const st=(p,w)=>G(p,w=>({stage:WordProgress.stageOf({en:w}),study:WordStore.isInStudyList(w),wrong:(WordStore.words.find(x=>x.en===w)||{}).wrongCount}),w);
const logout=async p=>{await G(p,()=>document.getElementById('app-logout-btn').click());await p.waitForFunction(()=>!AuthStore.user,null,{timeout:8000});};

(async()=>{
  const b=await chromium.launch();
  for(const u of ['ayse','zeki']){const g=await post('register',{username:u,password:'Cevrimdisi2026x',email:u+'@x.com'});if(g[0]>=300)console.log('INFO kayıt',JSON.stringify(g));}
  const tok=async u=>(await post('login',{username:u,password:'Cevrimdisi2026x'}))[1].token, A=await tok('ayse'), Z=await tok('zeki');
  const H=t=>({'Content-Type':'application/json',Authorization:'Bearer '+t}), get=async(q,t=A)=>(await fetch(U+q,{headers:H(t)})).json();
  const send=async(q,body,t=A)=>(await fetch(U+q,{method:'POST',headers:H(t),body:JSON.stringify(body)})).json();
  const N=Date.now()-1e6, R=o=>({stage:1,interval:1,due:N+864e5,streak:1,lapses:0,correct:1,wrong:0,seen:N,advDay:'2026-12-01',...o});
  await send('words',{action:'progress',items:[{word:'vague',...R({stage:3})}]});
  await send('study-list/add',{word:'brief',english:'brief'}); await send('words/wrong',{word:'notion',english:'notion'});
  await send('words/add',{words:[{english:'zekionly',turkish:'yalnız zeki'}]},Z);

  // 1. Çevrimiçi açılış kopyayı yazar
  const {c,p,net}=await device(b); await open(p); await login(p,'ayse'); await ready(p);
  const uid=await G(p,()=>AuthStore.user.id), total=await G(p,()=>WordStore.words.length);
  await p.waitForTimeout(500); let k=await copy(p,uid);
  ok(k&&k.n===total&&k.study.includes('brief')&&k.wrong.includes('notion')&&k.progress.vague.stage===3,'cihaz kopyası yazılır',k&&{...k,progress:0});

  // 2. İnternetsiz yenileme
  net.on=false; await reload(p); await ready(p); let v=await view(p);
  ok(v.n===total&&/^İnternet yok/.test(v.strip)&&!v.box&&!v.empty,'internetsiz yenilemede kelimeler ve şerit',v);
  ok((await st(p,'vague')).stage===3&&(await st(p,'brief')).study&&(await st(p,'notion')).wrong===1,'aşama, yıldız ve zorlu gelir',[await st(p,'vague'),await st(p,'brief'),await st(p,'notion')]);

  // 3. İnternetsiz cevap, ikinci internetsiz açılış, bağlantı dönüşü
  await G(p,()=>{WordStore.recordSuccess(WordStore.words.find(w=>w.en==='adequate').id,'multiple-choice');WordStore.toggleStudyList('accurate')});
  await reload(p); await ready(p);
  ok((await st(p,'adequate')).stage===1&&(await st(p,'accurate')).study,'internetsiz cevap ikinci internetsiz açılışta görünür');
  net.on=true; await G(p,()=>window.dispatchEvent(new Event('online'))); await p.waitForFunction(()=>!AuthStore.degraded); await idle(p);
  ok((await get('words?progress=1')).progress.adequate&&(await get('study-list')).studyList.includes('accurate'),'bağlantı dönünce sunucuya gider');
  ok(!(await view(p)).strip,'şerit kaybolur',await view(p));
  // onaylanıp kuyruktan silinen kayıtlar kopyada da güncel
  await G(p,()=>{WordStore.recordSuccess(WordStore.words.find(w=>w.en==='exact').id,'multiple-choice');WordStore.toggleStudyList('exact');return WordProgress.flush()}); await idle(p);
  net.on=false; await reload(p); await ready(p);
  ok(!(await G(p,()=>Object.keys(localStorage).some(x=>/pending/.test(x))))&&(await st(p,'exact')).stage===1&&(await st(p,'exact')).study,'gönderilen cevap ve yıldız kopyada da var',await st(p,'exact'));
  net.on=true;

  // 4. Sunucu 504
  await down(1); await reload(p); await ready(p); v=await view(p);
  ok(v.n===total&&/^Sunucuya ulaşılamadı/.test(v.strip),'sunucu 504: kopyadan açılır',v);
  await down(0); await G(p,()=>document.dispatchEvent(new Event('visibilitychange'))); await p.waitForFunction(()=>!AuthStore.degraded,null,{timeout:8000});
  ok(!(await view(p)).strip,'sunucu düzelince şerit kaybolur');

  // Olağan açılışta zorlu ve yıldız listesi kelimelerle aynı yanıtta gelir, ayrı istek yapılmaz
  net.calls.length=0; await reload(p); await p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore.degraded&&!AuthStore._loading,null,{timeout:8000});
  ok(net.calls.filter(u=>/api\/words\?user_id/.test(u)).length===1&&!net.calls.some(u=>/words\/wrong|study-list/.test(u))&&(await st(p,'brief')).study&&(await st(p,'notion')).wrong===1,'üç liste tek istekte gelir',net.calls);

  // 5. Tek liste okunamadı (yanıtta null, yedek uç da bozuk)
  let bos=null; await p.route(/api\/words\?user_id/,async r=>{const x=await r.fetch(),d=await x.json();d[bos]=null;await r.fulfill({response:x,json:d});});
  for(const [re,ad,alan] of [[/api\/study-list\?/,'yıldız','study_list'],[/api\/words\/wrong\?/,'zorlu','wrong_words']]){
    bos=alan; await p.route(re,r=>r.fulfill({status:500,body:'x'})); await reload(p); await ready(p); await p.waitForFunction(()=>!AuthStore.degraded&&!AuthStore._loading,null,{timeout:8000});
    const a=await st(p,'brief'), z=await st(p,'notion'); ok(a.study&&z.wrong===1,ad+' ucu bozukken liste boşalmaz',[a,z]); await p.unroute(re);
  }
  await p.unroute(/api\/words\?user_id/); k=await copy(p,uid); ok(k.study.includes('brief')&&k.wrong.includes('notion'),'bozuk uç kopyayı da boşaltmaz',[k.study,k.wrong]);

  // 6. Oyun açıkken liste değişmez
  net.on=false; await reload(p); await ready(p); await G(p,()=>launchGame('multiple-choice'));
  await send('words/add',{words:[{english:'zzyeni',turkish:'yeni gelen'}]}); net.on=true; net.calls.length=0;
  await G(p,()=>{window.__w=WordStore.words;window.dispatchEvent(new Event('online'))}); await p.waitForTimeout(1200);
  ok(await G(p,()=>WordStore.words===window.__w)&&!net.calls.some(u=>/api\/words\?user_id/.test(u)),'oyun açıkken liste yenilenmez',net.calls);
  await G(p,()=>closeGame()); await p.waitForFunction(n=>WordStore.words.length===n+1&&!AuthStore.degraded,total,{timeout:8000});
  ok(true,'ana ekrana dönünce taze liste gelir');

  // Zayıf çekim: cümlelerin kopyası varsa sunucu en çok 3 sn beklenir, oyun açılır
  { await G(p,u=>OfflineCopy.saveSentences(u,{hash:'x',sentences:[['zzkopya',['A _ b.','a',['c','d','e']]]]}),uid); let n=0, ver; await p.route(/sentences=1/,rt=>{n++;ver=()=>rt.fulfill({json:{same:true}});}); const x=await G(p,async()=>{SentenceBank.map=null;SentenceBank.loading=null;const t=Date.now();const m=await SentenceBank.load();return [Date.now()-t,m.has('zzkopya'),SentenceBank.partial];}); await ver(); const y=await G(p,async()=>{await new Promise(r=>setTimeout(r,300));const t=Date.now();await SentenceBank.load();return [Date.now()-t,SentenceBank.partial,SentenceBank.asked];}); ok(n===1&&y[0]<1000&&!y[1]&&!y[2],'geç gelen yanıt beklemeden ve yeniden istenmeden kullanılır',[n,y]); await p.unroute(/sentences=1/); ok(x[0]>=2900&&x[0]<4500&&x[1]&&x[2],'yavaş sunucuda cümle kopyası 3 sn sonra kullanılır, sonra yeniden sorulur',x); }

  // 7. Çıkış kopyayı siler, hesaplar karışmaz
  const cumle=()=>G(p,async u=>!!await OfflineCopy.sentences(u),uid); await G(p,u=>OfflineCopy.saveSentences(u,{hash:'x',sentences:[]}),uid); const vardi=await cumle();
  await logout(p); await p.waitForTimeout(400); ok(!(await copy(p,uid)),'çıkışta kopya silinir',await copy(p,uid)); ok(vardi&&!(await cumle()),'çıkışta cümle kopyası da silinir');
  await login(p,'zeki'); await ready(p); const zid=await G(p,()=>AuthStore.user.id); await p.waitForTimeout(500);
  net.on=false; await reload(p); await ready(p);
  ok(await G(p,()=>WordStore.words.some(w=>w.en==='zekionly')&&!WordStore.words.some(w=>w.en==='zzyeni')&&!WordStore.studyList.size&&!WordProgress.map.size)&&!(await copy(p,uid)),'ikinci hesap yalnızca kendi verisini görür');
  // başka hesabın kopyası duruyor olsa da okunmaz
  await G(p,()=>{const u=JSON.parse(localStorage.getItem(AuthStore.USER_STORAGE_KEY));u.id=999999;localStorage.setItem(AuthStore.USER_STORAGE_KEY,JSON.stringify(u))});
  await reload(p); await p.waitForFunction(()=>AuthStore.wordState==='ulasilamadi',null,{timeout:8000});
  ok((await view(p)).n===0,'başka uid\'nin kopyası okunmaz',await view(p));
  await G(p,id=>{const u=JSON.parse(localStorage.getItem(AuthStore.USER_STORAGE_KEY));u.id=id;localStorage.setItem(AuthStore.USER_STORAGE_KEY,JSON.stringify(u))},zid);
  net.on=true; await reload(p); await ready(p);

  // 8. Geç gelen yanıt: çıkıştan sonra ne listeye ne kopyaya yazılır
  let release; const gate=new Promise(r=>release=r), slow=/api\/words\?user_id/;
  await p.route(slow,async r=>{await gate;await r.continue()});
  await G(p,()=>{AuthStore.fetchUserWords()}); await p.waitForTimeout(300); await logout(p); release(); await p.waitForTimeout(1000); await p.unroute(slow);
  ok((await view(p)).n===0&&!(await copy(p,zid))&&await G(p,()=>!WordProgress.map.size&&!AuthStore.wordState),'çıkıştan sonra gelen yanıt yok sayılır',await view(p));

  // 9. 401 internetsizlik sayılmaz
  await login(p,'ayse'); await ready(p); await p.waitForTimeout(500); ok(!!(await copy(p,uid)),'kopya yeniden oluşur');
  await p.route(/api\/words\?user_id/,r=>r.fulfill({status:401,json:{}})); await reload(p); await p.waitForFunction(()=>!AuthStore.user,null,{timeout:8000}); await p.waitForTimeout(400);
  ok(!(await copy(p,uid))&&(await view(p)).n===0,'401: kopya silinir, giriş ekranı'); await p.unroute(/api\/words\?user_id/);

  // 10. Ortak kütüphane cihazda kalır: yeniden girişte yalnızca kişisel kısım iner, sonuç birebir aynıdır
  {
    const yanit=[]; await p.route(/api\/words\?user_id/,async r=>{const x=await r.fetch(),j=await x.json();yanit.push({lib:/&lib=/.test(r.request().url()),same:j.library.same,n:j.words.length});r.fulfill({json:j});});
    const hepsi=()=>G(p,()=>JSON.stringify(WordStore.words.map(w=>[w.id,w.en,w.tr,w.ydsLevel,w.ease,w.synonyms,w.isLibrary,w.wrongCount])));
    await login(p,'ayse'); await ready(p); await p.waitForTimeout(500); const w1=await hepsi(); await logout(p); await login(p,'ayse'); await ready(p); let son=yanit[yanit.length-1];
    ok(son.lib&&son.same&&son.n<total&&w1===await hepsi(),'yeniden girişte kütüphane inmez, liste aynı',son);
    await logout(p); await login(p,'zeki'); await ready(p); son=yanit[yanit.length-1];
    ok(son.same&&await G(p,()=>WordStore.words.some(w=>w.en==='zekionly'&&!w.isLibrary)&&!WordStore.words.some(w=>w.en==='zzyeni')&&!WordStore.studyList.size&&!WordProgress.map.size),'öteki hesap yalnızca ortak kelimeleri devralır',son);
    ok(await G(p,async()=>!(await OfflineCopy.library()).words.some(w=>w.english==='zekionly'||w.english==='zzyeni')),'kütüphane kopyasında kişisel kelime yok');
    await logout(p); await G(p,()=>OfflineCopy._run('readwrite',tx=>{tx.objectStore('kopya').delete(OfflineCopy.LIB);})); yanit.length=0; await login(p,'ayse'); await ready(p);
    ok(yanit[0].same&&yanit[1]&&!yanit[1].lib&&yanit[1].n>=total&&w1===await hepsi(),'cihazdaki kütüphane okunamazsa tamamı istenir',yanit);
    await logout(p); await G(p,()=>localStorage.setItem('library_hash_v1','eskiozet')); yanit.length=0; await login(p,'ayse'); await ready(p); ok(yanit.length===1&&!yanit[0].same&&w1===await hepsi(),'kütüphane değiştiyse yenisi iner',yanit);
    await p.unroute(/api\/words\?user_id/);
    // Kısa beklemede "yükleniyor" yazısı görünmez, uzarsa görünür
    await logout(p); let birak; const kapi=new Promise(r=>birak=r); await p.route(/api\/words\?user_id/,async r=>{await kapi;await r.continue();});
    await p.fill('#gate-username','ayse'); await p.fill('#gate-password','Cevrimdisi2026x'); await p.click('#gate-auth-submit-btn'); await p.waitForFunction(()=>AuthStore.wordState==='yukleniyor');
    const gorunur=()=>G(p,()=>getComputedStyle(document.getElementById('words-state')).visibility==='visible'); const once=await gorunur(); await p.waitForTimeout(1500);
    ok(!once&&await gorunur(),'"yükleniyor" yazısı ancak bekleme uzarsa çıkar',once); birak(); await ready(p); await p.unroute(/api\/words\?user_id/);
  }
  ok(!p.errs.length,'sayfa hatası yok',p.errs); await c.close();

  // 13. Yanıt gecikirken: kopya beklemeden açılır, istek sürer; 10 sn sonra "Bağlantı yavaş" yazar
  const w=await device(b), wp=w.p; await open(wp); await login(wp,'ayse'); await ready(wp); await wp.waitForTimeout(500);
  const wordsRe=/api\/words\?user_id/, studyRe=/api\/study-list\?/, wrongRe=/api\/words\/wrong\?/, addRe=/api\/study-list\/add/;
  const before=await G(wp,()=>WordStore.words.length);
  await send('words/add',{words:[{english:'zzyavas',turkish:'geç gelen'}]});
  const oldStudy=await get('study-list'), oldWrong=await get('words/wrong');
  // yanıt isteğin başındaki (eski) veridir; test "bırak" deyince gelir
  const hang=async()=>{let go; const gate=new Promise(r=>go=r); await wp.route(wordsRe,async r=>{const res=await r.fetch(); await gate; await r.fulfill({response:res})});
    await wp.route(studyRe,r=>r.fulfill({json:oldStudy})); await wp.route(wrongRe,r=>r.fulfill({json:oldWrong})); return go;};
  const unhang=async()=>{for(const re of [wordsRe,studyRe,wrongRe]) await wp.unroute(re);};
  // bekleyen bir yıldız + asılı kalan gönderimi: kopyadan açılışı bekletmez
  w.net.on=false; await G(wp,()=>WordStore.toggleStudyList('cease')); w.net.on=true;
  let stuck; await wp.route(addRe,r=>{stuck=r}); let release2=await hang(); let t0=Date.now(); await reload(wp);
  await wp.waitForFunction(()=>AuthStore.degraded==='kopya'&&WordStore.words.length>20,null,{timeout:9000}); let ms=Date.now()-t0; v=await view(wp);
  ok(ms<2500&&v.n===before&&!v.box&&!v.strip,'kopya hemen ekranda, uyarı yok',[ms,v]);
  ok((await st(wp,'cease')).study&&await G(wp,()=>!!AuthStore._loading),'bekleyen yıldız görünür, istek iptal edilmedi');
  await wp.unroute(addRe); await stuck.continue();
  await G(wp,()=>{WordStore.recordSuccess(WordStore.words.find(x=>x.en==='sufficient').id,'multiple-choice');WordStore.toggleStudyList('hinder');ListSync.flush();return WordProgress.flush()});
  await wp.waitForFunction(()=>!Object.keys(ListSync.pending()).length&&!WordProgress.dirty.size&&!WordProgress.sending.size,null,{timeout:25000});
  ok((await get('study-list')).studyList.includes('hinder')&&!oldStudy.studyList.includes('hinder'),'yıldız yanıt beklenirken onaylandı');
  await wp.waitForFunction(()=>AuthStore.degraded==='yavas',null,{timeout:12000}); v=await view(wp); ok(/^Bağlantı yavaş, kayıtlı kelimelerle/.test(v.strip)&&v.n===before,'10 sn yanıt yoksa şerit çıkar, liste durur',v);
  release2(); await wp.waitForFunction(()=>!AuthStore._loading&&!AuthStore.degraded,null,{timeout:8000}); v=await view(wp);
  ok(v.n===before+1&&!v.strip,'geç gelen yanıt uygulanır, şerit kalkar',v);
  ok((await st(wp,'hinder')).study&&(await st(wp,'cease')).study&&(await st(wp,'sufficient')).stage===1,'eski yanıt cevabı ve yıldızı geri almaz',[await st(wp,'hinder'),await st(wp,'cease'),await st(wp,'sufficient')]);
  await unhang(); await idle(wp); await wp.waitForTimeout(400); ok((await copy(wp,uid)).study.includes('hinder'),'kopya da yıldızı korur');
  // yanıt oyun açıkken gelirse
  await send('words/add',{words:[{english:'zzoyun',turkish:'oyun sırasında'}]});
  release2=await hang(); await reload(wp); await wp.waitForFunction(()=>AuthStore.degraded==='kopya',null,{timeout:9000});
  await G(wp,()=>{launchGame('multiple-choice');window.__w=WordStore.words}); release2(); await wp.waitForFunction(()=>!AuthStore._loading,null,{timeout:8000});
  ok(await G(wp,()=>WordStore.words===window.__w&&AuthStore.deferred),'oyun açıkken gelen yanıt listeyi değiştirmez');
  await unhang(); await G(wp,()=>closeGame()); await wp.waitForFunction(n=>WordStore.words.length===n&&!AuthStore.degraded,before+2,{timeout:8000}); ok(true,'oyundan çıkınca taze liste');
  // kopya yoksa beklemeye devam
  await G(wp,()=>OfflineCopy.remove(AuthStore.user.id)); release2=await hang(); await reload(wp); await wp.waitForTimeout(5000); v=await view(wp);
  ok(v.n===0&&/yükleniyor/.test(v.box)&&!v.strip,'kopya yoksa "yükleniyor" sürer',v); release2(); await ready(wp); await unhang();

  // 14. Kendiliğinden yeniden deneme (süre testte kısaltılır)
  ok(await G(wp,()=>AuthStore.RETRY_MS===30000&&AuthStore.SLOW_MS===10000&&!AuthStore._retryTimer),'sorun yokken zamanlayıcı yok');
  await down(1); await G(wp,()=>{AuthStore.RETRY_MS=400;return AuthStore.fetchUserWords()});
  await G(wp,()=>launchGame('multiple-choice')); w.net.calls.length=0; await wp.waitForTimeout(1200);
  ok(await G(wp,()=>AuthStore.deferred&&!!AuthStore._retryTimer)&&!w.net.calls.some(u=>wordsRe.test(u)),'oyun açıkken istek yok, ertelenir',w.net.calls);
  await G(wp,()=>closeGame()); await wp.waitForTimeout(300); await down(0);
  await wp.waitForFunction(()=>!AuthStore.degraded&&!AuthStore._retryTimer,null,{timeout:6000}); ok(true,'sunucu düzelince olay beklemeden kendiliğinden toparlar, zamanlayıcı kalkar');
  await down(1); await G(wp,()=>AuthStore.fetchUserWords()); ok(await G(wp,()=>!!AuthStore._retryTimer),'sorun varken zamanlayıcı kurulu'); await down(0);
  await logout(wp); ok(await G(wp,()=>!AuthStore._retryTimer),'çıkışta zamanlayıcı temiz');
  ok(!wp.errs.length,'yavaş bağlantıda sayfa hatası yok',wp.errs); await w.c.close();

  // 10. Kopya yok + internet yok → ulaşılamadı / tekrar dene
  const y=await device(b); await open(y.p); await login(y.p,'ayse'); await G(y.p,()=>OfflineCopy.remove(AuthStore.user.id));
  y.net.on=false; await reload(y.p); await y.p.waitForFunction(()=>AuthStore.wordState==='ulasilamadi',null,{timeout:8000}); v=await view(y.p);
  ok(/ulaşılamadı/.test(v.box)&&v.retry&&!v.empty&&!v.strip,'kopya yok: ulaşılamadı ve Tekrar dene',v);
  await G(y.p,()=>launchGame('flashcards'));
  ok(await G(y.p,()=>/Kelimelere ulaşılamadı\. Bağlantını/.test(document.body.textContent)&&!currentGameInstance),'oyun açılmaz, anlaşılır mesaj');
  y.net.on=true; const hold=/api\/words\?user_id/; let go; const g2=new Promise(r=>go=r); await y.p.route(hold,async r=>{await g2;await r.continue()});
  await y.p.click('#words-retry-btn'); v=await view(y.p); ok(/yükleniyor/.test(v.box)&&!v.retry&&!v.empty,'yükleniyor ekranı',v); go(); await ready(y.p); v=await view(y.p);
  ok(!v.box&&!v.strip&&!v.empty,'Tekrar dene ile çalışır',v); await y.p.unroute(hold);
  await y.p.route(hold,r=>r.fulfill({json:{success:true,words:[],progress:{}}})); await G(y.p,()=>AuthStore.fetchUserWords()); v=await view(y.p);
  ok(v.empty&&!v.box,'gerçekten boşsa "kelimen yok" ekranı',v); await y.c.close();

  // 11. IndexedDB yokken eskisi gibi
  const n=await device(b,{},()=>{Object.defineProperty(window,'indexedDB',{value:undefined})}); await open(n.p); await login(n.p,'ayse'); await ready(n.p);
  await G(n.p,()=>{WordStore.recordSuccess(WordStore.words.find(w=>w.en==='ample').id,'multiple-choice');return WordProgress.flush()}); await idle(n.p);
  ok((await get('words?progress=1')).progress.ample&&(await st(n.p,'brief')).study,'IndexedDB yokken çevrimiçi çalışır');
  n.net.on=false; await reload(n.p); await n.p.waitForFunction(()=>AuthStore.wordState==='ulasilamadi',null,{timeout:8000});
  ok(!n.p.errs.length,'IndexedDB yokken internetsiz: ulaşılamadı, hata yok',n.p.errs); await n.c.close();

  // 12. Service worker: ilk ziyaretten sonra gerçekten internetsiz açılış (telefon)
  const s=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined}); await stubs(s); const q=await s.newPage(); q.errs=[]; q.on('pageerror',e=>q.errs.push(e.message));
  await q.goto(ROOT+'/'); await login(q,'ayse'); await ready(q); await G(q,()=>navigator.serviceWorker.ready);
  await bekle(q,async()=>(await caches.match('/icon-512.png'))&&[...await (await caches.open('kelime-ezber-cdn')).keys()].some(r=>r.url.includes('fonts.googleapis.com/css2')));
  const list=()=>G(q,async()=>{const o={};for(const n of await caches.keys())o[n]=(await (await caches.open(n)).keys()).map(r=>r.url);return o});
  let cs=await list(); const local=Object.entries(cs).find(([n])=>n.startsWith('kelime-ezber-cache-'))[1], cdn=cs['kelime-ezber-cdn']||[];
  ok(['/','/index.html','/manifest.json?v=3.0','/icon-192.png','/icon-512.png'].every(x=>local.includes(ROOT+x))&&local.some(x=>/\/app\.js\?v=/.test(x))&&['style.css','vendor/tailwind.css','vendor/ikonlar.js'].every(f=>local.some(x=>x.includes('/'+f+'?v='))),'yerel dosyalar ilk kurulumda saklanır',local);
  ok(cdn.length>0&&cdn.every(u=>/fonts\.|jsdelivr/.test(u)),'dışarıdan yalnızca yazı tipi gelir, ayrı depoda',cdn);
  await reload(q); await ready(q);
  // sorgulu sayfa açılışı saklanmaz
  const l=await s.newPage(); await l.goto(ROOT+'/?reset=gizli123'); await l.goto(ROOT+'/?verify_email=gizli456'); await l.waitForTimeout(800);
  ok(!Object.values(await list()).flat().some(u=>/gizli/.test(u)),'?reset / ?verify_email adresleri önbellekte yok',await list());
  await l.close();
  await s.unrouteAll(); await s.setOffline(true); await q.reload(); await ready(q); v=await view(q);
  ok(v.n>20&&/İnternet yok/.test(v.strip)&&await G(q,()=>!!window.lucide&&getComputedStyle(document.body).display==='flex'&&getComputedStyle(document.getElementById('auth-gate-view')).display==='none'),'internetsiz yenileme: sayfa, stiller ve kelimeler',v);
  ok(await G(q,()=>fetch('/manifest.json?yok=1').then(()=>false,()=>true)),'deneme gerçekten internetsiz');
  await css(q); await q.waitForTimeout(3500); await G(q,()=>window.scrollTo(0,0)); await q.screenshot({path:OUT+'internetsiz_tel.png'});
  const o=await s.newPage(); await o.goto(ROOT+'/?reset=gizli789'); ok(await G(o,()=>!!document.getElementById('app-nav')),'internetsiz sorgulu adres index.html açar'); await o.close();
  cs=await list(); ok(!Object.values(cs).flat().some(u=>new URL(u).pathname.startsWith('/api/')),'/api yanıtı SW önbelleğinde yok');
  const wide=await G(q,()=>({w:document.documentElement.scrollWidth,v:innerWidth,strip:document.getElementById('offline-strip').getBoundingClientRect().right}));
  ok(wide.w<=wide.v&&wide.strip<=wide.v,'telefonda yatay taşma yok',wide);
  await s.close();
  const t=await device(b,{...devices['iPhone 13'],defaultBrowserType:undefined,serviceWorkers:'block'}); await open(t.p); await login(t.p,'ayse'); await G(t.p,()=>OfflineCopy.remove(AuthStore.user.id));
  t.net.on=false; await t.p.reload(); await t.p.waitForFunction(()=>AuthStore.wordState==='ulasilamadi',null,{timeout:8000}); await css(t.p); await t.p.waitForTimeout(3500); await G(t.p,()=>window.scrollTo(0,0));
  await t.p.screenshot({path:OUT+'internetsiz_yok.png'}); ok((await view(t.p)).retry,'telefon: ulaşılamadı görüntüsü'); await t.c.close();

  // Service worker'lı temiz context (her deneme kendi kaydıyla)
  const fresh=async()=>{const x=await b.newContext(); await stubs(x); const pg=await x.newPage(); return {x,pg};};
  const has=(pg,n,u)=>G(pg,async([n,u])=>(await caches.keys()).includes(n)&&!!(await (await caches.open(n)).match(u)),[n,u]);
  const stored=pg=>bekle(pg,async()=>!!(await caches.match('/index.html'))&&[...await (await caches.open('kelime-ezber-cdn')).keys()].some(r=>r.url.includes('fonts.googleapis.com/css2')));

  // 15. Yeni sürüm etkinleşince eski sürüm deposu silinir, CDN deposu kalır
  // (İlk açılışın kendi temizliği bitmeden, controller gelmeden eski depo kurulmaz: yarım depoyu görüp siliyordu)
  const e=await fresh(); await e.pg.goto(ROOT+'/'); await G(e.pg,()=>navigator.serviceWorker.ready); await stored(e.pg); await e.pg.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await G(e.pg,async()=>{for(const k of (await caches.keys()).filter(k=>/^kelime-ezber-cache-v/.test(k)))for(const u of ['/sentences.json','/'+ExtraMeanings.URL])await (await caches.open(k)).delete(u);await (await caches.open('kelime-ezber-cache-eski')).put('/eski',new Response('x'));for(const u of ['/sentences.json','/'+ExtraMeanings.URL,'/vendor/ek-anlam.json?v=0.1','/'+YdsTab.FOTO,'/'+YdsTab.FOTO_GOZ,'/yds/foto.js?v=0.1'])await (await caches.open('kelime-ezber-cache-eski')).put(u,new Response('{"iz":1}'));await (await caches.open('kelime-ezber-cdn')).put('/iz',new Response('x'));await navigator.serviceWorker.register('/sw.js?yeni=1')});
  await bekle(e.pg,async()=>!(await caches.has('kelime-ezber-cache-eski')));
  ok(await has(e.pg,'kelime-ezber-cdn','/iz'),'activate eski sürümü siler, CDN deposunu silmez');
  { const d=await G(e.pg,async()=>{const k=(await caches.keys()).find(k=>/^kelime-ezber-cache-v/.test(k)),c=await caches.open(k); return (await Promise.all(['/yds/takvim.json','/sentences.json','/'+ExtraMeanings.URL,'/'+YdsTab.FOTO,'/'+YdsTab.FOTO_GOZ,'/vendor/ek-anlam.json?v=0.1','/yds/foto.js?v=0.1'].map(u=>c.match(u)))).map(x=>!!x).join();}); ok(d==='true,true,true,true,true,false,false','güncellemede sınav takvimi, cümleler ve ek anlamlar cihazda kalır, eski ek anlam sürümü kalmaz',d); }
  await e.x.close();

  // 15b. Uygulama açık kalmışken yeni sürüm çıkarsa: öne gelince kendiliğinden yenilenir; kullanıcı dokunduysa ya da oyundaysa beklenir
  { const g=await fresh(); let acilis=0; g.pg.on('load',()=>acilis++); const v=()=>G(g.pg,()=>document.querySelector('script[src*="app.js"]').src.split('v=')[1]), one=()=>G(g.pg,()=>{AppUpdate.asked=0;document.dispatchEvent(new Event('visibilitychange'));});
    await g.pg.goto(ROOT+'/'); await g.pg.waitForFunction(()=>!!navigator.serviceWorker.controller&&!!AppUpdate.reg,null,{timeout:8000}); await stored(g.pg); await one(); await g.pg.waitForTimeout(1500); ok(acilis===1,'sürüm aynıyken sayfa yenilenmez',acilis);
    await fetch(ROOT+'/__yeni?v=99.1'); await one(); await G(g.pg,()=>{AppUpdate.touched=true;}); await g.pg.waitForFunction(()=>AppUpdate.ready,null,{timeout:8000}); ok(acilis===1,'ekrana dokunan kullanıcının önünde yenilenmez');
    await G(g.pg,()=>{currentGameInstance={};document.dispatchEvent(new Event('visibilitychange'));}); await g.pg.waitForTimeout(500); ok(acilis===1,'oyun açıkken yenilenmez'); await G(g.pg,()=>{currentGameInstance=null;});
    await one(); await g.pg.waitForFunction(()=>/v=99\.1/.test(document.querySelector('script[src*="app.js"]')?.src||''),null,{timeout:8000}).catch(()=>{}); await g.pg.waitForTimeout(2500); ok(await v()==='99.1'&&acilis===2,'öne gelince yeni sürüme bir kez geçer',[await v(),acilis]);
    await fetch(ROOT+'/__yeni'); await g.x.close(); }

  // 15c. Metin dosyası kurulumda saklanır (hiç Atölye açılmadan): güncelleme arkada inip uygulama internetsiz açılırsa Atölye gelir
  { const m=await fresh(); await m.pg.goto(ROOT+'/manifest.json'); await G(m.pg,async()=>{await navigator.serviceWorker.register('/sw.js');}); const url=await bekle(m.pg,async()=>{for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())if(/paragraf\.json/.test(r.url))return r.url;}).catch(()=>'');
    ok(url.endsWith(require('fs').readFileSync(require('path').join(__dirname,'../../yds/yds.js'),'utf8').match(/TEXTS: '([^']+)'/)[1]),'metin dosyası kurulumda saklanır',url); await m.x.close(); }

  // 16. Yarım kurulum (app.js inmedi): eski depo durur ve açar; tamamlanınca temizlenir
  const h=await fresh(); await h.pg.goto(ROOT+'/manifest.json');
  await G(h.pg,async()=>{const c=await caches.open('kelime-ezber-cache-v0');for(const u of ['/','/index.html'])await c.put(u,new Response('<p id="eski">eski sürüm</p>',{headers:{'Content-Type':'text/html'}}))});
  await fetch(ROOT+'/__boz?f=/app.js'); await G(h.pg,async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready});
  await bekle(h.pg,async()=>!!navigator.serviceWorker.controller);
  const yeni=await G(h.pg,async()=>(await caches.keys()).find(k=>k.startsWith('kelime-ezber-cache-')&&k!=='kelime-ezber-cache-v0'));
  ok(await has(h.pg,'kelime-ezber-cache-v0','/index.html')&&!(await has(h.pg,yeni,'/index.html')),'yarım kurulum: eski depo durur, yeni sayfa yazılmaz',yeni);
  await fetch(ROOT+'/__boz?f=/'); await h.pg.goto(ROOT+'/'); ok(!!(await h.pg.$('#eski')),'sunucu hatasında eski depodaki sayfa açılır');
  await fetch(ROOT+'/__boz'); await h.pg.goto(ROOT+'/'); await bekle(h.pg,async()=>!(await caches.has('kelime-ezber-cache-v0')));
  ok(await has(h.pg,yeni,'/index.html'),'sayfa ve dosyaları tamamlanınca eski depo silinir');
  // Güncelleme yarıda kalırsa uygulamanın kendi sürüm sorgusu sayfayı dosyasız saklamaz (internetsiz açılış boş kalırdı)
  { const sorgu=()=>G(h.pg,async(n)=>{const c=await caches.open(n), yds=(await c.keys()).find(r=>/yds\/yds\.js/.test(r.url)), var1=!!yds; for(const r of await c.keys()) if(/yds\/yds\.js|index\.html/.test(r.url))await c.delete(r); await fetch('/index.html').then(r=>r.text()); await new Promise(r=>setTimeout(r,700)); return [var1,!!(await c.match('/index.html')),(await c.keys()).some(r=>/yds\/yds\.js/.test(r.url))];},yeni);
    await fetch(ROOT+'/__boz?f=/yds/yds.js'); const a=await sorgu(); await fetch(ROOT+'/__boz'); const b2=await sorgu(); ok(a.join()==='true,false,false'&&b2.slice(1).join()==='true,true','yarım güncelleme: dosyası inmeyen sayfa saklanmaz',[a,b2]); }
  // yerel dosyada 500 / 404: saklı kopya
  await stored(h.pg);
  for(const f of ['/','/app.js','/style.css']){ await fetch(ROOT+'/__boz?f='+f); await h.pg.goto(ROOT+'/');
    ok(await G(h.pg,()=>typeof WordStore==='object'&&!!document.getElementById('app-nav')&&[...document.styleSheets].some(x=>/style\.css/.test(x.href||'')&&x.cssRules.length>10)),f+' sunucu hatası verirken sayfa açılır'); }
  await fetch(ROOT+'/__boz'); await h.x.close();

  // 17. Asılı ağ: bağlantı var görünür ama sayfa dosyaları ve CDN yanıt vermez
  const d=await fresh(); await d.pg.goto(ROOT+'/'); await login(d.pg,'ayse'); await ready(d.pg); await G(d.pg,()=>navigator.serviceWorker.ready); await stored(d.pg);
  await d.pg.reload(); await ready(d.pg);
  let held=0; await d.x.unrouteAll(); await d.x.route(/cdn\.tailwindcss|unpkg\.com|fonts\./,r=>{ if(r.request().serviceWorker()) held++; });
  // Yalnızca kopyadan açılış ölçülür: bekletilen altı dosya (sw.js dahil) HTTP/1.1'in altı bağlantısını doldurunca kelime isteği burada sıra bekler (canlıda HTTP/2)
  await fetch(ROOT+'/__bekle?v=60000'); const t1=Date.now(); await d.pg.reload(); await d.pg.waitForFunction(()=>AuthStore.wordState==='hazir'&&WordStore.words.length>20,null,{timeout:8000}); const took=Date.now()-t1;
  console.log('INFO asılı ağda açılış '+took+' ms, bekletilen SW CDN isteği '+held);
  ok(held>0&&took>2500&&took<9000&&await G(d.pg,()=>!!window.lucide),'asılı ağ: sayfa saklı kopyadan kelimelerle açılır',[took,held]);
  await fetch(ROOT+'/__bekle'); await d.x.close();
  // 18. Giriş ekranı sunucuyu uyandırır: kimlik göndermez, veri dönmez, oturum açıkken yapılmaz
  const g=await device(b), uy=u=>/\?wake=1|auth\/login/.test(u); const basliklar=[]; g.p.on('request',r=>{if(uy(r.url()))basliklar.push([r.url(),r.headers().authorization||'',r.postData()||''])});
  await open(g.p); await g.p.waitForTimeout(400);
  ok(basliklar.length===2&&basliklar.every(x=>!x[1])&&basliklar.some(x=>x[2]==='{"action":"wake"}'),'giriş ekranı iki ucu bir kez uyandırır',basliklar);
  await g.p.locator('#gate-auth-form input').first().click(); await g.p.waitForTimeout(200); ok(basliklar.length===2,'forma dokunmak hemen yeniden uyandırmaz');
  const bosluk=await (await fetch(U+'words?wake=1')).json(), giris=await post('login',{action:'wake'});
  ok(JSON.stringify(bosluk)==='{"success":true}'&&giris[0]===200&&JSON.stringify(giris[1])==='{"success":true}','uyandırma yanıtında veri yok',[bosluk,giris]);
  await login(g.p,'ayse'); await ready(g.p); basliklar.length=0; await reload(g.p); await ready(g.p); ok(!basliklar.some(x=>/wake/.test(x[0]+x[2])),'oturum açıkken uyandırma yok',basliklar);
  await g.c.close();
  await b.close();
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL beklenmeyen hata',e.stack);process.exit(1)});
