const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); return p;}
(async()=>{
  await fetch(ROOT+'/__karsilama?v=1');
  const b=await chromium.launch();
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const yon=await uye('yonetici');
  const hazir=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading);
  const gir=async(p,u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(p); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  const soru=p=>p.evaluate(()=>!!document.querySelector('.ys-kutu'));
  // yeni üye: Kendi hızımda → Seviyeme göre → metinler
  const metne=async p=>{await p.waitForSelector('[data-id="durak"]'); await p.waitForTimeout(450); await p.click('[data-id="durak"]'); await p.click('[data-do="soru"]'); await p.waitForTimeout(450); await p.click('[data-id="seviye"]'); await p.click('[data-do="nereden"]'); await p.waitForFunction(()=>Welcome.open); await p.waitForTimeout(250);};
  const acik=p=>p.evaluate(()=>!document.getElementById('welcome-view').hidden);
  // 40'tan az kelime: açılmaz ve iz bırakmaz
  await uye('erken'); let p=await page(b); await gir(p,'erken'); ok(!await acik(p)&&!await soru(p)&&await p.evaluate(()=>WordStore.words.length>0&&uniqueWords(WordStore.words).length<40&&Welcome.read(AuthStore.user.id)===null),'40\'tan az kelimede açılmaz, iz bırakmaz'); await p.context().close();

  const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,400).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
  await post('admin',{action:'library_import',entries:dict},yon);
  // kimler görmez
  for(const [ad,yap] of [['yildizli',t=>post('study-list/add',{word:'abandon'},t)],['yanlisli',t=>post('words/wrong',{word:'abandon'},t)],['ilerlemis',t=>post('words',{action:'progress',items:[{word:'abandon',stage:1,interval:1,due:Date.now(),seen:Date.now(),correct:1,streak:1,base:0}]},t)],['kelimeli',t=>post('words/add',{words:[{english:'zzword',turkish:'deneme'}]},t)],['dersli',t=>post('lessons',{action:'complete',level_number:1,correct_count:10,total_questions:10,completed_words:['abandon']},t)],['seviyeli',t=>post('lessons',{action:'set_level',level_number:1},t)]]){
    const t=await uye(ad); await yap(t); const r=await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t}})).json(); ok(r.fresh_account===false,ad+' hesap yeni sayılmaz',r.fresh_account); }
  const t0=await uye('ayse'); ok((await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json()).fresh_account===true,'iz bırakmamış hesap yeni sayılır');

  p=await page(b); const G=(f,a)=>p.evaluate(f,a), yaz=()=>G(()=>document.getElementById('welcome-view').textContent.replace(/\s+/g,' ')), h1=()=>G(()=>document.querySelector('#welcome-view h1').textContent);
  await gir(p,'yonetici'); await p.waitForTimeout(600); ok(!await acik(p)&&!await soru(p),'yönetici görmez'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user);
  await gir(p,'ayse'); await metne(p); ok(await acik(p)&&/en zor cümle/.test(await yaz())&&await G(()=>!document.getElementById('app-nav').getClientRects().length&&document.activeElement.tagName==='H1'),'"Seviyeme göre" seçen metinlere geçer, menü gizli, odak başlıkta',await yaz());
  await p.waitForFunction(()=>[...document.querySelectorAll('#welcome-view img')].every(i=>i.complete&&i.naturalWidth>0)); ok(true,'karakter çizimi yüklenir'); await p.screenshot({path:OUT+'karsilama-1.png'});
  // yerleşim: 320 px ve büyük yazı
  const yer=async ad=>{for(const [w,h,f] of [[320,568],[390,800],[1280,800],[390,800,'200%']]){await p.setViewportSize({width:w,height:h}); await G(f=>document.documentElement.style.fontSize=f||'',f); const v=await G(()=>{const e=document.getElementById('welcome-view');return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].filter(x=>x.offsetHeight<44).length,[...e.querySelectorAll('*')].filter(x=>x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!=='inline').length];}); ok(v[0]<=0&&!v[1]&&!v[2],`${ad} ${w}x${h}${f?' büyük yazı':''}: sığar`,v);} await G(()=>document.documentElement.style.fontSize=''); await p.setViewportSize({width:390,height:800});};
  const sec=async s=>{await p.waitForTimeout(320); await p.click(s);}, kayit=()=>G(()=>Welcome.read(AuthStore.user.id));
  ok(/en zor cümle/.test(await h1())&&await G(()=>document.querySelectorAll('.wl-opt b[lang=en]').length===5),'cümle merdiveni: 5 cümle'); await yer('cümleler'); await p.screenshot({path:OUT+'karsilama-2.png'});
  await G(()=>{window.LOG=0;for(const k of ['recordMistake','recordSuccess'])WordStore[k]=()=>{LOG++;}; Confused.add=()=>{LOG++;};});
  await sec('.wl-opt:nth-child(3)'); ok(await G(()=>Welcome.step==='metin'&&Welcome.q.level===2),'ilk metin seçilen cümlenin bir altından');
  // hızlı çift dokunuş: yeni sayfada cevap sayılmaz
  await p.click('.wl-opt'); ok((await kayit()).answers.length===0,'hemen ardından gelen dokunuş cevap sayılmaz');
  ok(await G(()=>!/Doğru|Yanlış|✓|✗/.test(document.getElementById('welcome-view').textContent)&&!document.querySelector('#welcome-view [data-correct]')),'doğru/yanlış gösterilmez');
  for(const t of ['anlam','kelime','bosluk']){ await G(t=>{const T=Placement.TEXTS.map((x,i)=>[x,i]).filter(([x])=>x[1]===t).sort((a,b)=>b[0].join().length-a[0].join().length)[0]; const [level,type,text,ask,options]=T[0]; Welcome.shown[0]={i:T[1],level,type,text,ask,right:options[0],options}; Welcome.go('metin');},t); await yer('metin '+t); await p.screenshot({path:OUT+`karsilama-3-${t}.png`}); }
  await G(()=>{Welcome.shown=[];Welcome.go('metin');}); const m0=await G(()=>Welcome.q.text);
  await p.waitForTimeout(320); await p.keyboard.press(String(await G(()=>Welcome.q.options.indexOf(Welcome.q.right)+1))); let k=await kayit(); ok(k.answers.length===1&&k.answers[0].result==='ok'&&k.answers[0].level===2,'klavyeyle cevap',k.answers);
  await p.waitForTimeout(320); await p.keyboard.press('4'); k=await kayit(); ok(k.answers[1].result==='idk','4 = Emin değilim'); ok(await G(()=>{const r=document.getElementById('wl-back').getBoundingClientRect(); return r.width>=44&&r.height>=44&&r.left>=0;}),'"Geri" dokunma alanı en az 44x44'); await p.click('#wl-back'); await p.click('#wl-back'); ok((await kayit()).answers.length===0&&await G(()=>Welcome.q.text)===m0,'Geri: cevap silinir, aynı metin gelir');
  await sec('.wl-opt'); await p.reload(); await hazir(p); ok(await acik(p)&&(await kayit()).answers.length===1&&await G(()=>Welcome.step==='metin'),'yarıda kapanınca kaldığı metinden sürer');
  await p.click('#wl-back'); await G(()=>{window.LOG=0;for(const k of ['recordMistake','recordSuccess'])WordStore[k]=()=>{LOG++;};});
  for(let n=0;n<7;n++){ await p.waitForFunction(n=>Welcome.step==='metin'&&Welcome.read(AuthStore.user.id).answers.length===n,n); await p.waitForTimeout(320); await G(()=>{const q=Welcome.q,o=[...document.querySelectorAll('.wl-opt')]; (q.level<=2?o[q.options.indexOf(q.right)]:document.getElementById('wl-idk')).click();}); }
  k=await kayit(); ok(new Set(k.answers.map(x=>x.i)).size===7,'7 metin, hiçbiri tekrar etmez'); const Lv=await kayit(); ok([2,3].includes(Lv.level)&&Lv.done&&new RegExp('Seviye '+Lv.level).test(await h1())&&!/%/.test(await yaz()),'1-2 anlayan 2-3. seviyeden başlar; yüzde yazmaz',Lv); await yer('sonuç'); await p.screenshot({path:OUT+'karsilama-5.png'});
  await sec('#wl-easier'); const L={level:Lv.level-1}; ok(new RegExp('Seviye '+L.level).test(await h1())&&(await kayit()).level===L.level,'"Daha kolayından" bir seviye indirir');
  await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); const s=await (await fetch(ROOT+'/api/words',{headers:{Authorization:'Bearer '+t0}})).json(); ok(s.lesson_level===L.level&&s.level_ready&&!Object.keys(s.progress).length&&s.fresh_account===false&&await G(()=>!LOG&&!WordProgress.map.size&&!DailyGoal.count()),'seviye kaydedilir, kelime ilerlemesi yazılmaz',[s.lesson_level,s.progress]);
  // hesap ve metinler
  const H=await G(()=>{const out={}; const T=Placement.TEXTS; out.sayi=[1,2,3,4,5].every(d=>['anlam','kelime','bosluk'].every(t=>T.filter(x=>x[0]===d&&x[1]===t).length===2)); out.sik=T.every(x=>x[4].length===3&&new Set(x[4]).size===3&&(x[1]!=='bosluk'||x[2].split('_').length===2)&&(x[1]!=='kelime'||/\*.+\*/.test(x[2])));
    const tur=(pick,f)=>{const log=[];while(log.length<Placement.N){const q=Placement.question(pick,log);log.push({level:q.level,i:q.i,result:f(q)});}return Placement.level(pick,log);};
    out.hic=[0,3,5].map(k=>tur(k,()=>'idk')); out.hep=[0,3,5].map(k=>tur(k,()=>'ok')); let yuksek=0; const rnd=()=>['ok','bad','idk'][Math.floor(Math.random()*3)]; for(let i=0;i<1000;i++)if(tur(5,rnd)>3)yuksek++; out.yuksek=yuksek;
    out.ayni=[1,2,17].every(u=>new Set(Array.from({length:12},()=>Placement.question(3,[],u).i)).size===1);
    out.artan=[1,2,3,4,5].map(L=>tur(3,q=>q.level<L?'ok':'idk')); return out;});
  ok(H.ayni,'sayfa yenilenince aynı metin gelir'); ok(H.sayi&&H.sik,'her düzeyde 3 türden 2 metin, 3 ayrı şık',H); ok(H.hic.every(x=>x===1),'hiç anlamayan, ne seçerse seçsin 1. seviye',H.hic); ok(H.hep[0]===5&&H.hep[1]>=4&&H.hep[2]===5,'hepsini anlayan 4-5. seviye (orta cümle seçtiyse temkinli 4)',H.hep); ok(H.yuksek<120,'en zor cümleyi seçip rastgele işaretleyenlerin en çok %12\'si 4-5. seviyeye düşer',H.yuksek); ok(H.artan.every((x,i)=>Math.abs(x-i-1)<=1&&x<=i+1),'seviye anlaşılan düzeyi izler, yukarı taşmaz',H.artan);
  await p.click('#wl-home'); await p.waitForSelector('#hs-start'); ok(!await acik(p)&&await G(L=>YdsTab.level===L&&YdsTab.mode==='durak',L.level),'"Başlayalım" Ana Menü\'yü o seviyeyle açar'); ok(await G(()=>![...document.querySelectorAll('img[src*="karakter/"]')].some(e=>e.getClientRects().length)),'susamuru ana ekranda görünmez'); await G(()=>YdsTab.Store.push()); await p.waitForTimeout(250);
  await p.reload(); await hazir(p); await p.waitForTimeout(600); ok(!await acik(p)&&!await soru(p),'bir daha çıkmaz');
  const p2=await page(b); await gir(p2,'ayse'); await p2.waitForTimeout(600); ok(!await acik(p2)&&!await soru(p2),'ikinci cihazda da çıkmaz'); await p2.context().close();
  // geç
  await uye('zeki'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'zeki'); await metne(p); ok(await acik(p),'aynı telefonda başka yeni üye'); await p.click('#wl-skip'); await p.waitForSelector('#hs-start'); ok(!await acik(p)&&await G(()=>document.getElementById('hs-start').getClientRects().length>0&&!LessonQueue.list(AuthStore.user.id).length),'"Şimdilik geç" ana ekranı açar, seviye yazmaz'); await p.reload(); await hazir(p); ok(!await acik(p),'geçince bu cihazda bir daha çıkmaz');
  // kopma
  await uye('kopuk'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'kopuk'); await metne(p); await p.route(/api\/lessons/,r=>r.abort()); await G(()=>{Welcome.save({pick:3,answers:[1,2,2,2,2,2,2].map((level,i)=>({level,i,result:'ok'}))}); Welcome.go('metin');});
  await p.waitForFunction(()=>/Bağlantı gelince/.test(document.getElementById('welcome-view').textContent)); ok(await G(()=>LessonQueue.level(AuthStore.user.id)===Welcome.read(AuthStore.user.id).level),'bağlantı yoksa seviye bekler'); await p.click('#wl-home'); await p.unroute(/api\/lessons/); await G(()=>window.dispatchEvent(new Event('online'))); await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); ok(await G(()=>LevelFocus.level===Welcome.read(AuthStore.user.id).level),'bağlantı dönünce gider');
  // çıkış / oturum düşmesi
  await uye('giden'); await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'giden'); await metne(p); ok(await acik(p),'açık'); await G(()=>AuthStore.sessionExpired()); ok(!await acik(p)&&await G(()=>document.getElementById('gate-username').getClientRects().length>0),'oturum düşünce kapanır, giriş ekranı gelir');
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
