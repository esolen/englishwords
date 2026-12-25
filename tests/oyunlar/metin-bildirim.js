// Hesap pencereleri (<dialog>, geri tuşu), tek ve üstte duran bildirim, kibar "siz" dili, düzeltilen metinler
const {chromium}=require('playwright');
const fs=require('fs'), path=require('path'), R=path.join(__dirname,'../../'), OUT=path.join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const ROOT='http://localhost:'+process.env.PORT, H=t=>({'Content-Type':'application/json',Authorization:'Bearer '+t});
const post=async(u,b,t='')=>(await fetch(ROOT+'/api/'+u,{method:'POST',headers:H(t),body:JSON.stringify(b)})).json();
const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,300).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));

// Bilinen "sen" kalıpları (yönetim paneli dışındaki yazılar). Dar tutulur: yalnızca gerçekten kullanılmış biçimler.
const SEN=/(?<![\p{L}])(sen|senin|sana|seni|şifren|noktan|sonucun|kutunu|bilmediklerin|kapatabilirsin|isteyebilirsin|yapmadıysan|istedin|tıkla|kontrol et\.|adresini yaz|sorun var)(?![\p{L}])/iu;
function tara(){
  const dosyalar={'app.js':s=>s.slice(0,s.indexOf('const AdminPanel')),'index.html':s=>s,'api/auth/login.js':s=>s,'api/auth/register.js':s=>s,'api/_mail.js':s=>s};
  const bulunan=[];
  for(const [f,kes] of Object.entries(dosyalar)){
    kes(fs.readFileSync(R+f,'utf8')).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g,'').split('\n').forEach((l,i)=>{
      const kod=l.replace(/(^|[\s;{}),])\/\/.*$/,'$1'); if(SEN.test(kod)) bulunan.push(f+':'+(i+1)+' '+kod.trim().slice(0,80)); });
  }
  return bulunan;
}

(async()=>{
  const s=tara(); ok(!s.length,'kullanıcı yazılarında bilinen "sen" kalıbı yok',s);
  await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  const L=await post('auth/login',{username:'yonetici',password:'Yonetim2026'});
  await post('admin',{action:'library_import',entries:dict},L.token);
  await post('auth/register',{username:'ayse',password:'Deneme12345',email:'a@x.com'});
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'}); const p=await ctx.newPage(); p.setDefaultTimeout(8000);
  const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  const G=(f,a)=>p.evaluate(f,a), bekle=ms=>p.waitForTimeout(ms), geri=async()=>{await G(()=>history.back()); await bekle(300);};
  await p.goto(ROOT+'/'); await bekle(400);
  const min=()=>G(()=>document.getElementById('gate-password').minLength);
  ok(await min()===4,'girişte eski kısa şifreler engellenmez'); await p.click('#gate-toggle-mode-btn');
  ok(await min()===8&&await p.isVisible('#gate-password-rule'),'kayıtta 8 karakter kuralı baştan yazılı',await min()); await p.click('#gate-toggle-mode-btn');
  await p.fill('#gate-username','ayse'); await p.fill('#gate-password','Deneme12345'); await p.click('#gate-auth-submit-btn');
  await p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading&&WordStore.words.length>100);
  await p.click('#ep-later',{timeout:700}).catch(()=>{}); await bekle(300);

  // ---- pencereler: geri tuşu yalnızca pencereyi kapatır
  const durum=()=>G(()=>({sayfa:HomeScreen.page,pencere:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(),kayit:!!(history.state&&history.state.pencere),n:document.querySelectorAll('#change-password-modal').length}));
  await p.click('#app-nav [data-page="ben"]'); await p.click('.change-password-btn'); await bekle(300);
  let d=await durum(); ok(d.pencere==='change-password-modal'&&d.kayit,'Hesabım <dialog> olarak açılır',d);
  const olcu=await G(()=>{const m=document.getElementById('change-password-modal'); return {
    etiket:[...m.querySelectorAll('input')].every(i=>m.querySelector(`label[for="${i.id}"]`)), yazi:Math.min(...[...m.querySelectorAll('input')].map(i=>parseFloat(getComputedStyle(i).fontSize))),
    boy:Math.min(...[...m.querySelectorAll('input,button')].filter(x=>x.getClientRects().length).map(x=>x.getBoundingClientRect().height)),
    tasma:m.scrollWidth-m.clientWidth, kayar:m.scrollHeight>m.clientHeight&&getComputedStyle(m).overflowY==='auto', kural:m.querySelector('#cp-rule').textContent}});
  ok(olcu.etiket&&olcu.yazi>=16&&olcu.boy>=44&&olcu.tasma<=0&&olcu.kayar&&olcu.kural==='En az 8 karakter, bir harf ve bir rakam','etiket, 16px+ yazı, 44px+ alan, taşma yok, kayar, kural kutunun altında',olcu);
  await geri(); d=await durum(); ok(!d.pencere&&d.sayfa==='ben'&&!d.kayit&&d.n===0,'geri tuşu pencereyi kapatır, Ben\'de kalınır',d);
  await geri(); d=await durum(); ok(d.sayfa==='bugun','bir geri daha Bugün\'e döner',d);
  await p.click('#app-nav [data-page="ben"]'); await p.click('.change-password-btn'); await bekle(200); await p.click('#change-password-modal .am-close'); await bekle(300);
  d=await durum(); ok(!d.pencere&&d.sayfa==='ben'&&!d.kayit,'✕ ile kapanınca geçmişte kayıt kalmaz',d);
  await p.click('.change-password-btn'); await bekle(200); await p.keyboard.press('Escape'); await bekle(300);
  d=await durum(); ok(!d.pencere&&d.sayfa==='ben'&&!d.kayit,'Esc (Android geri isteğiyle aynı olay) de öyle',d);
  await geri(); ok((await durum()).sayfa==='bugun','ardından tek geri yeter');
  for(const [ad,ac] of [['pool-sheet',()=>HomeScreen.openPool()],['word-sheet',()=>HomeScreen.openWord(WordStore.words[0].en)]]){
    await p.click('#app-nav [data-page="kelimeler"]'); await G(ac); await bekle(300); let x=await durum(); await geri(); const y=await durum();
    ok(x.pencere===ad&&!y.pencere&&y.sayfa==='kelimeler'&&!y.kayit,ad+': geri tuşu yalnızca paneli kapatır',{x,y});
  }
  await G(()=>AuthStore.openForgotModal()); await bekle(200); await geri(); d=await durum(); ok(!d.pencere&&d.sayfa==='kelimeler','Şifremi unuttum penceresi de',d);

  // ---- bildirim: tek, üstte, dokunmayı geçirir
  await G(()=>HomeScreen.go('bugun')); await bekle(300);
  const t=()=>G(()=>{const k=document.getElementById('toast-container'),e=k.querySelector('.toast'); if(!e)return {n:0};const r=e.getBoundingClientRect();
    return {n:k.children.length,m:e.textContent,ust:r.top,alt:r.bottom,sol:r.left,sag:r.right,gecer:getComputedStyle(k).pointerEvents,rol:k.getAttribute('role'),simge:!!e.querySelector('svg'),px:parseFloat(getComputedStyle(e).fontSize)}});
  await G(()=>{showToast('Birinci bildirim');showToast('İkinci bildirim','warning');}); await bekle(300);
  let x=await t(); ok(x.n===1&&x.m==='İkinci bildirim'&&x.rol==='status'&&x.simge&&x.px>=15&&x.gecer==='none'&&x.sol>=0&&x.sag<=320,'yenisi eskisinin yerine geçer; uyarıda simge var',x);
  await G(()=>showToast('Bir sorun oldu.','error')); ok((await t()).rol==='alert','hata "alert" olarak duyurulur');
  await G(()=>showToast('Sıra kaydedildi.')); await bekle(1900); const ilk=await G(()=>{window.__t=document.querySelector('.toast'); showToast('Sıra kaydedildi.'); return window.__t===document.querySelector('.toast');});
  await bekle(1400); ok(ilk&&(await t()).n===1,'aynı yazı yeniden gelirse yalnızca süresi yenilenir');
  await bekle(1600); ok((await t()).n===0,'kısa yazı 2,5 sn sonra kalkar');
  await G(()=>showToast('Oturum kapatıldı. Gönderilemeyen çalışmalarınız bu cihazda saklandı; tekrar giriş yapınca gönderilecek.','warning')); await bekle(4000);
  ok((await t()).n===1,'uzun yazı daha uzun kalır'); await bekle(2600); ok((await t()).n===0,'en çok 6 sn');
  await G(()=>{HomeScreen.openPool(); showToast('Pencere açıkken de görünür.');}); await bekle(200);
  ok(await G(()=>document.querySelector('.toast').closest('dialog')!==null),'pencere açıkken bildirim pencerenin katmanındadır'); await geri();
  ok(await G(()=>document.getElementById('toast-container').parentNode===document.body),'pencere kapanınca yerine döner');

  // Bildirim, görünen cevap ve ana düğmelerin hiçbiriyle kesişmez
  const kesisen=(sec,mesaj)=>G(async([sec,mesaj])=>{showToast(mesaj,'warning'); await new Promise(r=>setTimeout(r,350)); const a=document.querySelector('.toast').getBoundingClientRect();
    const L=[...document.querySelectorAll(sec)].filter(e=>e.getClientRects().length); return {n:L.length,cakisan:L.filter(e=>{const r=e.getBoundingClientRect();return r.top<a.bottom&&r.bottom>a.top&&r.left<a.right&&r.right>a.left}).map(e=>e.id||e.className)};},[sec,mesaj]);
  const UZUN='Bu derste 6 kelimeyi zaten biliyorsunuz; onlar yalnızca testte sorulacak.';
  const iyi=(r,ad)=>ok(r.n>0&&!r.cakisan.length,ad+': bildirim düğmelerin üstüne gelmez',r);
  iyi(await kesisen('#hs-start',UZUN),'Bugün');
  await G(()=>launchGame('step-by-step-lessons',{lesson:true})); await p.waitForFunction(()=>currentGameInstance&&currentGameInstance.phase==='cards'); await bekle(500);
  iyi(await kesisen('#lesson-prev-btn, #lesson-again-btn, #lesson-flip-btn, #lesson-known-btn, #exit-game-btn',UZUN),'Kolaydan Zora kartı 320x568');
  await G(()=>{window.scrollTo(0,0); currentGameInstance.startQuiz();}); await bekle(500);
  iyi(await kesisen('#game-stage .mc3d-key, #exit-game-btn',UZUN),'Kolaydan Zora testi 320x568');
  await G(()=>closeGame()); await bekle(300);
  await G(()=>{launchGame('flashcards'); currentGameInstance.startDeck(); currentGameInstance.flip();}); await bekle(500);
  iyi(await kesisen('.wk-foot button, .wk-top button',UZUN),'Kelime Kartları');
  await G(()=>closeGame()); await bekle(300);
  await G(()=>{launchGame('multiple-choice'); currentGameInstance.start();}); await bekle(600);
  iyi(await kesisen('.mq-opt, .mq-main, .mq-top button',UZUN),'Çoktan Seçmeli');
  await G(()=>closeGame()); await bekle(300);

  // ---- metinler
  const sev=await G(()=>{const all=[...Array(60)].map((_,i)=>({id:i,en:i<10?'b. c'+i:'word'+i,tr:'anlam '+i,ydsLevel:1}));
    return LevelTestGame.bank(all)[0].all.some(w=>w.en.includes('.'));});
  ok(sev===false,'seviye testinde noktalı kayıt sorulmaz');
  const sonuc=(count)=>G(count=>{loadThree=()=>Promise.resolve(null); launchGame('level-test'); const g=currentGameInstance; g.sizes=[200,200,200,200,200]; g.log=[]; g.found={level:1,known:[0,0,0,0,0],count,n:20}; g._renderVerdict(true); const t=document.getElementById('game-stage').textContent; closeGame(); return t;},count);
  const az=await sonuc(0), cok=await sonuc(400);
  ok(!/tanesini tanıyorsunuz/.test(az)&&/en kolay kelimelerden başlıyoruz/.test(az)&&/Başlangıç noktanız/.test(az),'listenin %5\'inden azında tahmin cümlesi yazılmaz',az);
  ok(/yaklaşık 400 tanesini tanıyorsunuz/.test(cok),'yeterince bilinince yazılır');
  ok(await G(()=>{loadThree=()=>Promise.resolve(null); launchGame('level-test'); const t=document.getElementById('game-stage').textContent; closeGame(); return !/dakika/.test(t)&&/En fazla \d+ soru\./.test(t);}),'ölçülmemiş süre yazılmaz');
  await G(()=>{HomeScreen.go('kelimeler'); const w=WordStore.words[0]; WordStore.recordMistake(w.id,'multiple-choice',undefined,{taught:true}); HomeScreen.showList('zorlu');}); await bekle(200);
  const z=await G(()=>{const e=document.getElementById('nav-difficult-btn'),c=getComputedStyle(e);return {h:e.getBoundingClientRect().height,k:parseFloat(c.borderTopWidth),g:!e.hidden}});
  ok(z.g&&z.h>=44&&z.k>0,'"Zorlu kelimeleri çalış" düğme gibi görünür',z); await p.screenshot({path:OUT+'metin-zorlu.png'});
  ok(!errs.length,'sayfa hatası yok',errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
