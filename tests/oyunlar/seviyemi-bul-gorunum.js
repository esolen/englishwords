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
  // Ekranda taşma, üst üste binme, kesilme ve küçük düğme ölçümü
  const measure=x=>x.evaluate(()=>{const R=e=>e.getBoundingClientRect(), $=s=>document.querySelector('#game-stage '+s), bad=[];
    if(document.documentElement.scrollWidth>innerWidth) bad.push('yatay taşma');
    for(const b of document.querySelectorAll('#game-stage button')){const r=R(b); if(r.height<44||r.width<44) bad.push('küçük düğme '+b.textContent.trim().slice(0,20)+' '+Math.round(r.height)); if(r.left<0||r.right>innerWidth+1) bad.push('yandan taşan düğme');}
    for(const e of document.querySelectorAll('#game-stage h1,#game-stage p:not(.mq-sr),#game-stage span,#game-stage b,#game-stage button')) if(e.clientWidth&&e.scrollWidth>e.clientWidth+1) bad.push('kesilen yazı '+e.textContent.trim().slice(0,25));
    for(const sel of ['.mq-main','#lt-go','#lt-home','#lt-start','#lt-idk','.ls-foot']){const e=$(sel); if(e&&(R(e).bottom>innerHeight+1||R(e).top<0)) bad.push('görünmüyor '+sel);}
    const parts=['.mq-up','.mq-opts','#lt-idk'].map(s=>$(s)).filter(Boolean).length?['.mq-up','.mq-opts','#lt-idk','.ls-state','.mq-page','.ls-foot'].map(s=>$(s)).filter(Boolean):[];
    for(let i=1;i<parts.length;i++) if(R(parts[i]).top<R(parts[i-1]).bottom-1) bad.push('üst üste '+parts[i].className);
    const o=$('.mq-opts'); if(o){ if(o.scrollHeight>o.clientHeight+1) bad.push('şıklar sığmıyor'); for(const b of o.children){const r=R(b); if(r.bottom>innerHeight+1) bad.push('şık ekran dışında');} const w=$('.mq-word'); if(w.scrollHeight>w.clientHeight+1) bad.push('soru sığmıyor'); }
    return bad;});
  const tour=async(o,t,font)=>{const x=await page(b,o); await login(x,'ayse','Ayse12345'); await x.waitForTimeout(1200); x.setDefaultTimeout(9000);
    if(font) await x.evaluate(f=>{document.documentElement.style.fontSize=f},font);
    const look=async name=>{await x.waitForTimeout(700); await x.screenshot({path:OUT+t+name+'.png'}); const bad=await measure(x); ok(!bad.length,t+' '+name+': taşma, kesilme, üst üste binme, küçük düğme yok',bad);};
    // Testi verilen bilme oranlarıyla sonuca kadar yürütür (zamanlayıcısız)
    const run=know=>x.evaluate(async k=>{launchGame('level-test');g().startTest();for(let n=0;n<40&&g().phase==='test';n++){const q=g().q;g().answer(k[q.level-1]>(n*7%10)/10?q.options.findIndex(o=>o.ok):-1);g()._clearTimers();if(LevelEstimator.done(g().log))await g()._verdict();else g()._question();}for(let n=0;n<100&&g().phase!=='verdict';n++)await new Promise(r=>setTimeout(r,50));return g().found.level;},know);
    await x.evaluate(()=>{window.g=()=>currentGameInstance; localStorage.removeItem('level_test_v1_'+AuthStore.user.id); launchGame('level-test');}); await look('giris');
    await x.evaluate(()=>g().startTest()); await look('soru');
    // Çift dokunuş: ikinci dokunuş yeni sorunun şıkkına düşer, sayılmaz
    await x.waitForTimeout(500); const r=await x.evaluate(()=>{const r=document.querySelector('.mq-opt').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
    await x.mouse.click(r.x,r.y); await x.waitForFunction(()=>g().log.length===1&&!g().locked,null,{timeout:5000,polling:20}); await x.mouse.click(r.x,r.y); await x.waitForTimeout(100);
    ok(await x.evaluate(()=>g().log.length===1&&!g().locked),t+' çift dokunuş sonraki soruyu cevaplamaz');
    await x.evaluate(()=>{g().answer(g().q.options.findIndex(o=>!o.ok));g()._clearTimers();}); await look('yanlis');
    await x.evaluate(()=>{g()._question(); g().q.word={...g().q.word,en:'counterrevolutionary'}; g().q.options.forEach((o,i)=>o.text='gereğinden fazla uzatmak, ayrıntıya boğmak; sözü dolandırmak '+i);
      const q=g().q, next=LevelTestGame.question; LevelTestGame.question=()=>q; g()._question(); LevelTestGame.question=next;}); await look('uzun');
    for(const [n,k,want] of [['sonuc1',[0,0,0,0,0],1],['sonuc3',[1,1,.3,0,0],3],['sonuc5',[1,1,1,1,1],5]]){const L=await run(k); ok(Math.abs(L-want)<=1,t+' '+n+' seviyesi',L); await look(n);}
    await x.route(/api\/lessons/,q=>q.abort()); await run([1,1,.3,0,0]); ok(await x.evaluate(()=>!!document.querySelector('.ls-warn #lt-resend')),t+' kaydedilemedi uyarısı'); await look('kayitsiz');
    await x.unroute(/api\/lessons/); await x.waitForTimeout(450); await x.click('#lt-resend'); await x.waitForFunction(()=>!document.getElementById('lt-unsaved'),null,{timeout:9000}); ok(true,t+' Şimdi dene gönderir');
    await x.evaluate(()=>launchGame('level-test')); await look('giris-sonuclu');
    ok(!x.errs.length,t+' hata yok',x.errs); await x.context().close();};
  const phone=(w,h)=>({viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:true});
  await tour(phone(320,568),'lt320_'); await tour(phone(360,640),'lt360_'); await tour(phone(390,780),'lt390_');
  await tour(phone(320,568),'lt320b_','21px'); await tour(phone(390,780),'lt390b_','21px'); await tour({viewport:{width:1280,height:800}},'lt1280_');
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
