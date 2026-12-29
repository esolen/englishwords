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
  await post('register',{username:'bora',password:'Bora12345',email:'b@x.com'});
  let p=await page(b,{viewport:{width:1100,height:900},serviceWorkers:'block'}); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000); p.setDefaultTimeout(9000); const G=(f,a)=>p.evaluate(f,a);
  // find'daki ucuz ön eleme (baş ve son harfi ayrı) hiçbir ikizi kaçırmaz
  ok(await G(()=>{const ks=[...new Set(WordStore.getWords().map(w=>normEn(w.en)).filter(k=>/^[a-z]{4,}$/.test(k)))].slice(0,900); let n=0; for(const a of ks) for(const b of ks) if(a<b&&a[0]!==b[0]&&a[a.length-1]!==b[b.length-1]&&TwinPairs.likeness(a,b)) n++; return ks.length>50&&n===0;}),'ön eleme ikiz kaçırmaz');
  let r=await G(()=>{const L=(a,b)=>TwinPairs.likeness(a,b)>0; return {evet:[['affect','effect'],['principal','principle'],['quite','quiet'],['desert','dessert'],['contact','contrast']].filter(x=>!L(...x)),hayir:[['abandon','abandoned'],['conclusion','conclusive'],['favour','favor'],['analyse','analyze'],['table','window'],['cat','car'],['same','same'],['loose','lose']].filter(x=>L(...x))};});
  ok(!r.evet.length&&!r.hayir.length,'ikiz tanımı: yazımı yakın evet; aynı kökün ekli hâli, İngiliz/Amerikan yazımı, kısa kelime hayır',r);
  r=await G(()=>{const w=(en,tr,synonyms=[])=>({id:en,en,tr,synonyms}),C=(a,b)=>TwinPairs.clash(a,b); return [C(w('affect','etkilemek'),w('effect','etki, sonuç')),C(w('a','bir, iki'),w('b','üç; iki')),C(w('a','bir',['b']),w('b','iki')),C(w('a','elektrik akımı'),w('b','hava akımı')),C(w('a','teslim etmek'),w('b','kabul etmek')),C(w('a',''),w('b','x'))];});
  ok(JSON.stringify(r)==='[false,true,true,true,false,true]','iki doğru cevap doğuran çift elenir (ortak anlam, eş anlam, ortak sözcük, boş anlam)',r);

  await G(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,D=86400000; TwinBridgeGame.CORRECT_DELAY=30;
    window.wipe=()=>{closeGame();P.map.clear();P.dirty.clear();localStorage.removeItem('confused_v1_'+AuthStore.user.id);localStorage.removeItem('daily_new_v1_'+AuthStore.user.id);DailyGoal.set(30);WordStore.getDistractorPool().forEach(w=>w.wrongCount=0);};
    window.see=(w,o={})=>P.map.set(P.key(w),Object.assign(P._blank(),{stage:1,seen:Date.now()-3*D,due:Date.now()+9*D,interval:1,advDay:'2020-01-01'},o));
    window.NO3D=()=>!performance.getEntriesByType('resource').some(e=>/three/.test(e.name))&&!document.querySelector('#game-stage canvas'); window.W=(en)=>WordStore.getWords().find(w=>P.key(w)===en); window.LOG=[]; const R=P.record; P.record=function(w,c,g,s,n){LOG.push([P.key(w),c,g,this.skillFor(g,s)]); return R.call(this,w,c,g,s,n);}; });
  r=await G(()=>{wipe(); launchGame('twin-bridge'); const t=document.getElementById('game-stage').textContent; return [t.includes('Henüz yeterli ikiz'),LOG.length];});
  ok(r[0]&&!r[1],'hiç kelime görülmemişse nedeni yazılı ekran; kayıt yok',r);
  r=await G(()=>{wipe(); const ws=WordStore.getWords(); ws.slice(0,2500).forEach(w=>see(w)); const t0=performance.now(),ps=TwinPairs.find(ws,8),ms=performance.now()-t0; const k=ps.flat().map(w=>WordProgress.key(w)); return {n:ps.length,uniq:new Set(k).size,seen:ps.every(p=>p.every(w=>WordProgress.get(w))),bad:ps.filter(([a,b])=>TwinPairs.clash(a,b)||!TwinPairs.likeness(k[0]&&a.en.toLowerCase(),b.en.toLowerCase())).length,ms:Math.round(ms)};});
  ok(r.n===8&&r.uniq===16&&r.seen&&!r.bad,'8 çift, 16 ayrı kelime; önce ikisi de görülmüş olanlar',r); console.log('  çift arama süresi:',r.ms,'ms');
  r=await G(()=>{wipe(); const ws=WordStore.getWords(),all=ws.filter(w=>/^[a-z]{5,}$/.test(w.en)); all.filter((_,i)=>i%9===0).forEach(w=>see(w)); const fresh=()=>TwinPairs.find(ws,8).flat().filter(w=>!WordProgress.get(w)).length; const a=TwinPairs.find(ws,8).every(p=>p.some(w=>WordProgress.get(w))); DailyGoal.set(10); localStorage.setItem('daily_new_v1_'+AuthStore.user.id,JSON.stringify({day:WordProgress.today(),count:8})); const two=fresh(); localStorage.setItem('daily_new_v1_'+AuthStore.user.id,JSON.stringify({day:WordProgress.today(),count:10})); return [a,two,fresh()];});
  ok(r[0]&&r[1]<=2&&r[2]===0,'çiftte en az biri görülmüş; günlük yeni kelime hedefi aşılmaz',r);
  r=await G(()=>{wipe(); WordStore.getWords().slice(0,900).forEach(w=>see(w)); Confused.add(W('delay'),W('escape')); const bir=TwinPairs.find(WordStore.getWords(),8).some(p=>p.some(w=>w.en==='delay')&&p.some(w=>w.en==='escape')); Confused.add(W('delay'),W('escape')); return (bir?'tek yanlışla geldi ':'')+TwinPairs.find(WordStore.getWords(),8)[0].map(w=>w.en).sort().join();});
  ok(r==='delay,escape','kullanıcının karıştırdığı çift en başta (yazımı benzemese de)',r);

  // Akış
  await G(()=>launchGame('twin-bridge')); await p.waitForSelector('#tb-continue');
  r=await G(()=>{const g=currentGameInstance,q=g.queue,bad=[]; for(let t=0;t<200;t++){const x=g._buildQueue(g.pairs); if(x.slice(0,4).some(e=>!e.teach)||x.slice(4,12).some(e=>e.teach)||x.length!==24||x[4].pair===x[3].pair||x.slice(5,12).some((e,i)=>e.pair===x[i+4].pair))bad.push(t);} const side=[...document.querySelectorAll('.tb-side')]; return {bad:bad.length,n:side.length,tr:side.every((s,i)=>s.querySelector('.tb-tr').textContent===q[0].pair[i].tr),log:LOG.length,no3d:NO3D(),planks:document.querySelectorAll('.tb-plank').length,head:document.getElementById('active-game-title').textContent};});
  ok(!r.bad&&r.n===2&&r.tr&&!r.log,'4 tanıtım kartı → 8 soru; aynı çift arka arkaya gelmez; kart kayıt yazmaz',r); ok(r.no3d&&r.planks===16,'2D: Three.js istenmez, canvas yok; köprüde 16 tahta',r);
  r=await G(()=>{const k=(key,x)=>window.dispatchEvent(new KeyboardEvent('keydown',Object.assign({key,cancelable:true},x))),g=currentGameInstance; k('1'); const a=g.index; k('Enter',{repeat:true}); const b=g.index; k('Enter'); const c=g.index; k(' ');k(' ');k(' '); const w=g.q.word; const o=[...document.querySelectorAll('[data-side] span')].map(x=>x.textContent.trim()); return {a,b,c,phase:g.phase,ask:document.querySelector('#mq .mq-word h1').textContent.replace(/\u2060/g,'')===askTr(w),opts:o.includes(w.en)&&o.length===2,leak:!!document.querySelector('[data-correct]')};});
  ok(r.a===0&&r.b===0&&r.c===1&&r.phase==='ask'&&r.ask&&r.opts&&!r.leak,'klavye; soru = Türkçe anlam, iki şık, cevap sayfada işaretli değil',r);
  r=await G(async()=>{LOG.length=0; const g=currentGameInstance,wrong=g.q.word,other=g.q.sides[1-g.q.right]; g._answer(1-g.q.right); g._answer(g.q.right); const log1=JSON.stringify(LOG); const wait=(f)=>new Promise((res,rej)=>{const t=Date.now(),i=setInterval(()=>{if(f()){clearInterval(i);res();}else if(Date.now()-t>8000){clearInterval(i);rej(new Error('bekleme '+g.phase));}},15);}); await wait(()=>document.getElementById('tb-continue')); const ex=document.getElementById('mq').textContent.replace(/\u2060/g,''); const pl=()=>[...document.querySelectorAll('.tb-plank')].map(x=>x.classList[1]||'-').join(); const p1=pl(); await new Promise(f=>setTimeout(f,250)); const stay=g.phase; const conf=JSON.stringify(Confused._read()); let again=0,gap=0,n=0;
    document.getElementById('tb-continue').click();
    while(g.phase!=='done'){ await wait(()=>['teach','ask','explain','done'].includes(g.phase)); if(g.phase==='done')break; if(g.phase!=='ask'){document.getElementById('tb-continue').click();continue;} n++; if(g.q.repeat){again++;if(again===1)gap=n; g._answer(again===1?1-g.q.right:g.q.right);} else g._answer(g.q.right); }
    return {log1,want:JSON.stringify([[WordProgress.key(wrong),false,'twin-bridge','self']]),ex:ex.includes(wrong.tr)&&ex.includes(other.tr),stay,conf:conf.includes(WordProgress.key(other)),again,gap,rec:LOG.filter(x=>x[0]===WordProgress.key(wrong)).map(x=>x[1]+x[3]).join(),max:LOG.filter(x=>!x[1]).length,skills:[...new Set(LOG.map(x=>x[3]))].sort().join(),first:g.first.size,row:document.querySelectorAll('.tb-row.bad').length,no3d:NO3D(),p1,p2:pl(),sum:document.getElementById('tb-score').textContent,stage:Math.max(...LOG.map(x=>WordProgress.map.get(x[0]).stage))};});
  ok(r.log1===r.want&&r.ex&&r.stay==='explain'&&r.conf,'yanlış: bir kayıt, ikinci basış sayılmaz, iki kelimenin tüm anlamları "Devam" denene kadar durur, karıştırma yazılır',r);
  ok(r.again===2&&r.gap===5&&r.rec==='falseself,truepractice'&&r.max===1,'yanlış kelime 4 soru sonra tekrar; tekrar practice, ikinci yanlış sayılmaz',r);
  ok(r.first===16&&r.row===1&&r.no3d&&r.stage===1&&r.sum==='15/16','bitiş: 16 kelime, 1 hatalı çift, 15/16; 3D yok; aşama en çok Tanıdık',r);
  ok(r.p1.startsWith('miss,-')&&r.p2.startsWith('fixed,on')&&r.p2.split(',').filter(x=>x==='on').length===15,'köprü: yanlışta boş çerçeve, sonra düzeltilince çizgili; bilinenler dolu',[r.p1,r.p2]);
  r=await G(async()=>{wipe(); see(W('delay'),{stage:2}); see(W('escape')); for(let i=0;i<2;i++)Confused.add(W('delay'),W('escape')); LOG.length=0; const s=[]; const o=AuthStore.recordStatToBackend; AuthStore.recordStatToBackend=(...a)=>s.push(a); const run=async()=>{currentGameInstance=new TwinBridgeGame([[W('delay'),W('escape')]]); currentGameInstance.init(); const g=currentGameInstance; for(let i=0;i<900&&g.phase!=='done';i++){ if(g.phase==='teach')document.getElementById('tb-continue').click(); else if(g.phase==='ask')g._answer(g.q.right); await new Promise(f=>setTimeout(f,10)); }}; await run(); const n1=Object.values(Confused._read())[0]; const sk=LOG.map(x=>x[0]+x[3]).sort().join(); await run(); const left=Object.keys(Confused._read()).length; closeGame(); AuthStore.recordStatToBackend=o; return {n1:n1&&n1.n,left,sk,s:s.map(x=>x[0]+x[1]).join()};});
  ok(r.n1===1&&r.left===0&&r.sk==='delaypractice,escapeself'&&r.s==='twin-bridge20,twin-bridge20','ayırt edilen çiftin karıştırma sayısı azalır; "Biliyor" kelime practice; puan bir kez',r);
  // Giriş yerleri, eş anlamlı modu, yarıda çıkış
  r=await G(()=>{wipe(); launchGame('review-center'); const a=!!document.getElementById('review-twin-btn'); closeGame(); WordStore.getWords().slice(0,900).forEach(w=>see(w)); launchGame('review-center'); document.getElementById('review-twin-btn').click(); const b2=currentGameInstance.constructor.name; const g=currentGameInstance; closeGame(); SynonymMode.on=true; launchGame('review-center'); const d=!!document.getElementById('review-twin-btn'); SynonymMode.on=false; closeGame(); return [a,b2,g.phase,g.timers.size+g.listeners.length,d];});
  ok(!r[0]&&r[1]==='TwinBridgeGame'&&r[2]==='destroyed'&&r[3]===0&&!r[4],'giriş yalnızca Günlük Tekrar\'da, 20 kelime görülünce; çıkışta temizlenir; eş anlamlı modunda gizli',r);
  r=await G(()=>{wipe(); const L=WordStore.getWords(),iki=L.filter((w,i)=>i>400).slice(0,30); iki.forEach(w=>see(w)); const f=TwinPairs.find,o=[]; TwinPairs.readyFor=null; for(const n of [0,1,2]){TwinPairs.find=()=>Array(n).fill(1); launchGame('review-center'); o.push(!!document.getElementById('review-twin-btn')); closeGame();} TwinPairs.find=f; TwinPairs.readyFor=null; return o.join();});
  ok(r==='false,false,true','benzer çift yoksa düğme hiç görünmez',r);
  r=await G(async()=>{const L=SentenceBank.load,M=SentenceBank.map,D=TwinBridgeGame.BANK_WAIT; SentenceBank.map=null; SentenceBank.load=()=>new Promise(()=>{}); TwinBridgeGame.BANK_WAIT=300; launchGame('twin-bridge'); const bekle=currentGameInstance.phase; await new Promise(f=>setTimeout(f,450)); for(let i=0;i<4;i++)document.getElementById('tb-continue').click(); const g=currentGameInstance; g._answer(g.q.right); await new Promise(f=>setTimeout(f,200)); const x=[bekle,g.asked,g.phase,NO3D()]; SentenceBank.load=L; SentenceBank.map=M; TwinBridgeGame.BANK_WAIT=D; closeGame(); return x;});
  ok(r[0]==='loading'&&r[1]===1&&r[2]==='ask'&&r[3],'cümle dosyası gelmezse beklemeden sonra cümlesiz çalışır; Three.js istenmez',r);
  ok(!p.errs.length,'sayfa hatası yok',p.errs);

  // Telefon: soru + köprü + şıklar kaydırmadan
  p=await page(b,Object.assign({},devices['iPhone 13'],{serviceWorkers:'block'})); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>3000);
  await p.evaluate(()=>{WordProgress.flush=async()=>{}; WordStore.getWords().slice(0,1500).forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,seen:1,due:9e15}))); launchGame('twin-bridge');});
  await p.waitForSelector('#tb-continue'); await p.waitForTimeout(700); await p.screenshot({path:OUT+'ikiz-kart.png'});
  await p.evaluate(()=>{for(let i=0;i<4;i++)document.getElementById('tb-continue').click(); scrollTo(0,0);}); await p.waitForTimeout(900); await p.screenshot({path:OUT+'ikiz-soru.png'});
  r=await p.evaluate(()=>({y:scrollY,ask:document.getElementById('tb-ask').getBoundingClientRect().top>0,opt:Math.round(document.getElementById('tb-options').getBoundingClientRect().bottom),h:innerHeight,w:document.documentElement.scrollWidth,iw:innerWidth}));
  ok(r.y===0&&r.ask&&r.opt<=r.h&&r.w<=r.iw,'telefon: soru, köprü ve şıklar kaydırmadan sığar',r); console.log('  ',JSON.stringify(r));
  await p.evaluate(()=>{const g=currentGameInstance; g._answer(g.q.right);}); await p.waitForTimeout(500); await p.screenshot({path:OUT+'ikiz-dogru.png'});
  await p.waitForFunction(()=>currentGameInstance.phase==='ask'); await p.waitForTimeout(500);
  // Çift dokunuş: açıklama ve sıradaki ekran atlanmaz
  const wrongSide=await p.evaluate(()=>1-currentGameInstance.q.right); await p.click(`[data-side="${wrongSide}"]`); await p.waitForSelector('#tb-continue'); await p.click('#tb-continue'); await p.waitForTimeout(100);
  ok(await p.evaluate(()=>currentGameInstance.phase==='explain'),'açıklama gelir gelmez dokunmak atlatmaz'); await p.screenshot({path:OUT+'ikiz-aciklama.png'});
  await p.waitForTimeout(450); await p.evaluate(()=>{window.I=currentGameInstance.index;});
  // İkinci dokunuş beklemeden yapılır: p.click düğmenin durmasını bekler, o da 400 ms'lik korumanın sonuna denk gelir
  await p.click('#tb-continue');
  { const b = await p.evaluate(() => { const r = document.querySelector('[data-side="0"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.click(b[0], b[1]); }
  ok(await p.evaluate(()=>currentGameInstance.index===I+1&&currentGameInstance.phase==='ask'),'"Devam"a çift dokunuş sıradaki soruyu cevaplamaz');
  // Küçük telefonlar ve büyük yazı: taşma, kesilme, üst üste binme yok; dokunma en az 44px
  for(const [w,h] of [[320,568],[360,640],[390,780]]) for(const root of [0,21]) {
    await p.setViewportSize({width:w,height:h});
    const bad=[];
    for(const scr of ['teach','ask','explain','done','empty']) {
      await p.evaluate(([scr,root])=>{document.documentElement.style.fontSize=root?root+'px':''; closeGame(); const ws=WordStore.getWords(); const long=[...ws].sort((a,b)=>b.tr.length-a.tr.length||b.en.length-a.en.length).slice(0,6); const pairs=[[long[0],long[1]],[long[2],long[3]],[long[4],long[5]]];
        currentGameInstance=new TwinBridgeGame(pairs); launchGame('twin-bridge'); const g0=currentGameInstance; g0.destroy(); const g=currentGameInstance=new TwinBridgeGame(scr==='empty'?[]:pairs); g.init();
        if(scr==='ask'||scr==='explain'){g.index=3; g._next();}
        if(scr==='explain'){TwinBridgeGame.WRONG_DELAY=0; g._answer(1-g.q.right);}
        if(scr==='done'){g.asked=6; g.planks=['on','miss','fixed','on','on','on']; g.first.set(WordProgress.key(long[0]),true); g.first.set(WordProgress.key(long[1]),true); g._finish();}
      },[scr,root]);
      await p.waitForTimeout(500);
      const r=await p.evaluate(()=>{const R=document.getElementById('mq'),out=[],box=e=>e.getBoundingClientRect();
        if(document.documentElement.scrollWidth>innerWidth) out.push('sayfa taşar');
        R.querySelectorAll('button').forEach(b=>{const r=box(b); if(r.width<43.5||r.height<43.5) out.push('küçük '+b.id+' '+Math.round(r.width)+'x'+Math.round(r.height)); if(r.right>innerWidth+1||r.left<-1) out.push('yatay '+b.id); if(!b.closest('.mq-page')&&(r.bottom>innerHeight+1||r.top<-1)) out.push('dışarıda '+b.id);});
        R.querySelectorAll('h1,h2,h3,p,span,b,button').forEach(e=>{if(e.scrollWidth>e.clientWidth+1&&e.clientWidth&&getComputedStyle(e).display!=='inline') out.push('kesik '+e.tagName+' '+e.textContent.slice(0,30));});
        const k=[...R.children].filter(e=>box(e).height); k.forEach((e,i)=>{if(i&&box(e).top<box(k[i-1]).bottom-1) out.push('üst üste '+e.className); if(box(e).bottom>innerHeight+1) out.push('alta taşar '+e.className);});
        const pg=R.querySelector('.mq-page'); if(pg&&box(pg).height<120) out.push('içerik alanı dar '+Math.round(box(pg).height));
        return out;});
      if(r.length) bad.push([scr,r]);
    }
    ok(!bad.length,`${w}x${h}${root?' 21px yazı':''}: İkizler ekranları sığar`,bad);
  }
  await p.evaluate(()=>{document.documentElement.style.fontSize=''; closeGame();});
  ok(!p.errs.length,'telefonda sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?fails+' HATA':'TAMAM'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
