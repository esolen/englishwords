// Aynı hesap iki cihazda: bir cihazda oyun ya da sayfa açık kalmışken ötekinde çalışılırsa, dönünce ekran eski kalmaz ve ötekinin işi geri alınmaz
const {chromium}=require('playwright');
const ROOT='http://localhost:'+process.env.PORT, sifre='Kayip2026x';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,500)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json().catch(()=>null)];};
const hece=(n,h)=>[0,1,2,3].map(i=>h[Math.floor(n/h.length**i)%h.length]).join('');
const liste=[...Array(900)].map((_,i)=>({en:'q'+hece(i,['ba','do','ki','lu','me','ro','ta','vi','zu','ne'])+'n',tr:'k'+hece(i,['ar','ol','ip','un','es','ır','ut','im','az','ek']),lv:i%3+1,syn:['s'+hece(i,['ba','do','ki','lu','me','ro','ta','vi','zu','ne'])]}));
(async()=>{
  const b=await chromium.launch(); await fetch(ROOT+'/__karsilama?v=1');
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token, yon=await uye('yonetici');
  await post('admin',{action:'library_import',entries:liste.slice(0,300).map(w=>({english:w.en,turkish:w.tr}))},yon);
  await post('admin',{action:'yds_list',step:'start'},yon); for(let i=0;i<900;i+=400) await post('admin',{action:'yds_list',step:'add',from:i,words:liste.slice(i,i+400)},yon); await post('admin',{action:'yds_list',step:'finish',total:900},yon);
  const ac=async u=>{ const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:800},timezoneId:'Europe/Istanbul',locale:'tr-TR'}), p=await c.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message)); p.setDefaultTimeout(8000);
    await p.route(/fonts\.|jsdelivr/,x=>x.fulfill({body:''})); p.G=(f,a)=>p.evaluate(f,a);
    await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn');
    await p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading&&YdsTab.ready&&YdsTab.list&&!YdsTab.asking&&!YdsTab.loading); await p.waitForTimeout(300); return p; };
  const gonder=p=>p.G(async()=>{await WordProgress.flush(); for(let i=0;i<3;i++){await YdsTab.Store.push(); await new Promise(r=>setTimeout(r,150));}});
  // Uygulamaya dönüş: son alımın üstünden bir dakika geçmiş sayılır, gerçek olay gönderilir
  const don=async p=>{ await p.G(()=>{YdsTab.Store.pullAt-=120000; document.dispatchEvent(new Event('visibilitychange'));}); await p.waitForFunction(()=>!YdsTab.asking&&Date.now()-YdsTab.Store.pullAt<60000); await p.waitForTimeout(250); };
  const sunucu=(p,ad)=>p.G(async ad=>{const j=await (await apiFetch('/api/words?yds=1&since=0')).json(); return (j.items.find(x=>x[0]===ad)||[])[1];},ad);
  // İki cihaz: 30'luk duraklar; ilk durakta 20 karta bakılmış
  const kur=async(u,f)=>{ await uye(u); const a=await ac(u); await a.waitForSelector('.ys-kutu'); await a.G(()=>{closeGame(); const T=YdsTab; T.choose('durak',{size:30}); T.now(); const l=T.portion(1).fresh.slice(0,20); l.forEach(w=>T.decide(w,'l'));}); if(f) await a.G(f); await gonder(a);
    const k=await ac(u); await k.G(()=>{if(currentGameInstance)closeGame();}); return [a,k]; };
  const bitir=(p,no)=>p.G(no=>{const T=YdsTab; T.dayWords(no).forEach(w=>{T.decide(w,'l'); WordStore.setScope(T.scope([w])); WordStore.recordSuccess(w.id,'multiple-choice','recognition'); WordStore.setScope(null);}); T.justDone='';},no);
  const kapat=async(...l)=>{ ok(l.every(p=>!p.errs.length),'sayfa hatası yok',l.map(p=>p.errs)); for(const p of l) await p.context().close(); };

  // ---------- 1) oyun açıkken öteki cihaz aynı parçayı bitirir, sonra ilerler
  { const [a,k]=await kur('oyunda');
    const once=await k.G(()=>{YdsTab.go(); return [!!currentGameInstance,(WordStore.scope.words||[]).map(w=>w.en)];}); ok(once[0]&&once[1].length===20,'eski cihazda parça açık',once);
    const soru=await k.G(()=>document.getElementById('game-stage').innerText);
    await bitir(a,1); await a.G(()=>YdsTab.go2(2)); await gonder(a); await don(k);
    ok(await k.G(()=>document.getElementById('game-stage').innerText)===soru,'açık oyunun ekranı değişmez');
    ok(await k.G(()=>YdsTab.cur)===2,'hesabın kaydı oyun açıkken alınır');
    await k.G(()=>{const w=WordStore.scope.words[0]; WordStore.recordSuccess(w.id,'multiple-choice','recognition');}); await gonder(k);
    ok(await sunucu(a,'s:gun')===2,'eski oyundaki cevap öteki cihazın ilerlediği durağı geri almaz',await sunucu(a,'s:gun'));
    const sonra=await k.G(en=>{closeGame(); const T=YdsTab, l=T.portion(T.cur); return [T.dayStats(1).learned,[...l.ready,...l.fresh].filter(w=>en.includes(w.en)).length];},once[1]); ok(sonra.join()==='30,0','oyundan çıkınca biten kelimeler yeniden sorulmaz',sonra);
    // Başka duraktan bilerek açılan parça yeri değiştirmeyi sürdürür
    ok(await k.G(()=>{const T=YdsTab, w=T.dayWords(4)[0], s=T.scope([w]); s.looks=true; s.move=4; WordStore.setScope(s); WordStore.recordSuccess(w.id,'flashcards','card'); WordStore.setScope(null); return T.cur;})===4,'bakılan başka duraktan açılan parça o durağı çalışılan yapar');
    await kapat(a,k); }

  // ---------- 2) plan sayfası açık kalmışken öteki cihaz günlük sayıyı değiştirip günler bitirir
  { const [a,k]=await kur('planda',()=>{const T=YdsTab; T.choose('gun',{exam:'tarih:'+T.today(Date.now()+80*864e5),size:75,auto:false});});
    await k.G(()=>YdsTab.page('yds-giris',{step:'sayi'})); await k.waitForSelector('.ys-sayi'); await k.click('.ys-sayi [data-id="100"]');
    await a.G(()=>{const T=YdsTab; T.choose('gun',{size:30,auto:false}); T.go2(2);}); await bitir(a,2); await a.G(()=>YdsTab.go2(3)); await bitir(a,3); const ids=await a.G(()=>[2,3].map(n=>YdsTab.id(n)+':'+YdsTab.dayWords(n).map(w=>w.en).join())); await gonder(a); await don(k);
    await k.waitForTimeout(450); await k.click('[data-do=sayi]'); await gonder(k);
    await a.G(async()=>{await YdsTab.Store.pull(); YdsTab.build();}); const r=await a.G(()=>[[2,3].map(n=>YdsTab.id(n)+':'+YdsTab.dayWords(n).map(w=>w.en).join()),YdsTab.packSize,YdsTab.dayStats(2).learned]);
    ok(JSON.stringify(r[0])===JSON.stringify(ids)&&r[1]===100&&r[2]===30,'açık kalmış plan sayfasından kaydetmek öteki cihazda biten günleri bozmaz',[r[0].map(x=>x.slice(0,12)),ids.map(x=>x.slice(0,12)),r[1],r[2]]); await kapat(a,k); }

  // ---------- 3) Seviyem ve durak sonu sayfaları açık kalmışken
  { const [a,k]=await kur('sayfada',()=>{YdsTab.setEasy(1); Welcome.setLevel(YdsTab.Store.uid,1);});
    await k.G(()=>YdsTab.page('yds-giris',{step:'duzey'})); await k.waitForSelector('[data-do=duzey]');
    await a.G(()=>{Welcome.setLevel(YdsTab.Store.uid,3); YdsTab.setEasy(3);}); await gonder(a); const d=JSON.stringify(await sunucu(a,'s:kolay')); await don(k); await k.waitForTimeout(450); await k.click('[data-do=duzey]'); await gonder(k);
    ok(/,3\]\]$/.test(d)&&JSON.stringify(await sunucu(a,'s:kolay'))===d,'dokunmadan kaydedilen Seviyem sayfası öteki cihazın düzeyini geri almaz',[d,await sunucu(a,'s:kolay')]);
    for(const dugme of ['next','home']){ const [x,y]=await a.G(()=>[YdsTab.cur,YdsTab.cur+1]); await gonder(a); await k.G(async()=>{await YdsTab.Store.pull(); YdsTab.build();}); await k.G(n=>{YdsTab.page('yds-bitti',{no:n});},x); await k.waitForSelector('.mq [data-do]');
      await a.G(n=>YdsTab.go2(n),y+1); await gonder(a); await don(k); await k.G(s=>currentGameInstance.act(s),dugme); await gonder(k); ok(await sunucu(a,'s:gun')===y+1,'açık kalmış durak sonu sayfası ('+dugme+') ilerlenen durağı geri almaz',[await sunucu(a,'s:gun'),y+1]); }
    // Durak oyunda bitti, o sırada öteki cihaz bir durak atlayıp ilerledi: oyun kapanınca açılan sayfa da geri almaz
    { const x=await a.G(()=>YdsTab.cur); await k.G(async()=>{await YdsTab.Store.pull(); YdsTab.build(); const T=YdsTab, l=T.dayWords(T.cur); WordStore.setScope(null); launchGame('multiple-choice',{scope:T.scope(l)}); l.forEach(w=>{T.decide(w,'l'); WordStore.recordSuccess(w.id,'multiple-choice','recognition');});});
      await gonder(k); await a.G(async n=>{await YdsTab.Store.pull(); YdsTab.go2(n);},x+2); await gonder(a); await don(k); await k.G(()=>closeGame()); await k.waitForFunction(()=>currentGameInstance&&currentGameInstance.constructor.name==='YdsDonePage'); await k.G(()=>currentGameInstance.act('home')); await gonder(k); ok(await sunucu(a,'s:gun')===x+2,'oyunda biten durağın sonu sayfası da ilerlenen durağı geri almaz',[await sunucu(a,'s:gun'),x+2]); }
    await kapat(a,k); }

  // ---------- 4) eş anlamlı ayarı açık oyunun ortasında gelmez, oyun kapanınca gelir; ileri tarihli gün kaydı sayılmaz
  { const [a,k]=await kur('esli'); await k.G(()=>launchGame('review-center')); await a.G(()=>{SynonymMode.set(true); YdsTab.Store.set('s:es',1);}); await gonder(a); await don(k);
    const r=await k.G(()=>{const x=[!!currentGameInstance,SynonymMode.on]; closeGame(); HomeScreen.render(); return [...x,SynonymMode.on];}); ok(r.join()==='true,false,true','eş anlamlı ayarı açık oyunu değiştirmez, kapanınca geçer',r);
    const g=await k.G(()=>{const T=YdsTab, n=T.days(T.today()).o; T.Store.set('d:'+T.today(Date.now()+3*864e5)+':x',{o:500}); return [n,T.days(T.today()).o];}); ok(g[0]===g[1],'ileri tarihli gün kaydı bugünün sayısına eklenmez',g); await kapat(a,k); }
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.stack.replace(/\n/g,' ~ ').slice(0,1200));process.exit(1)});
