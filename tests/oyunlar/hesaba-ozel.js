const {chromium,devices}=require('playwright'); const fs=require('fs');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), MAILS=OUT+'posta-'+process.env.PORT+'.jsonl';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const mails=()=>fs.existsSync(MAILS)?fs.readFileSync(MAILS,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const B='http://localhost:'+process.env.PORT+'/api/auth/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block'},opts)||{viewport:{width:1000,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); p.errs=errs; return p;}
const css=async p=>{await p.waitForTimeout(600); await p.addStyleTag({content:'.hidden{display:none !important}'});};
const login=async(p,u,pw)=>{await p.goto('http://localhost:'+process.env.PORT+'/'); await css(p); await p.fill('#gate-username',u); await p.fill('#gate-password',pw); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500); const m=await p.$('#email-prompt-modal'); if(m) await p.click('#ep-later').catch(()=>{});};
(async()=>{
  const b=await chromium.launch();
  const dict=require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,400).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}));
  await post('register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'}); const [,L]=await post('login',{username:'yonetici',password:'Yonetim2026'});
  const U='http://localhost:'+process.env.PORT+'/api/';
  await fetch(U+'admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict})});
  for(const u of ['ayse','zeki']) await post('register',{username:u,password:'Kayip2026x',email:u+'@x.com'});
  const [,A]=await post('login',{username:'ayse',password:'Kayip2026x'}), H={'Content-Type':'application/json',Authorization:'Bearer '+A.token};
  const level=async()=>(await (await fetch(U+'words',{headers:H})).json());
  const p=await page(b); p.setDefaultTimeout(8000); const G=(f,a)=>p.evaluate(f,a), ready=()=>p.waitForFunction(()=>WordStore.words.length>100&&AuthStore.wordState==='hazir');
  const gir=async u=>{await p.fill('#gate-username',u); await p.fill('#gate-password','Kayip2026x'); await p.click('#gate-auth-submit-btn'); await ready();};
  const cik=async()=>{await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user);};
  const f=()=>G(()=>String(+SynonymMode.on));
  // --- kelime seçimi hesaba özel
  await login(p,'ayse','Kayip2026x'); await ready(); ok(await f()==='0','yeni hesapta mod kapalı',await f());
  await G(()=>SynonymMode.set(true)); ok(await f()==='1','seçim açıldı',await f());
  await cik(); ok(await f()==='0','çıkınca kapanır',await f()); await gir('zeki'); ok(await f()==='0','aynı telefondaki başka hesap etkilenmez',await f());
  await cik(); await gir('ayse'); ok(await f()==='1','sahibi dönünce seçimi durur',await f());
  await p.reload(); await css(p); await ready(); ok(await f()==='1','yenileyince de durur',await f());
  // kaldırılan kelime seçimi (Favorilerim / Zorlu) açık kalmış eski cihaz: bütün kelimeler gelir
  await G(()=>{const i=AuthStore.user.id;localStorage.setItem('wordplay_filters_v1_'+i,JSON.stringify({studyList:true,difficult:true}))});
  await p.reload(); await css(p); await ready(); ok(await f()==='1'&&await G(()=>WordStore.getWords().length===WordStore.words.length),'eski sürümde açık kalmış kelime seçimi yok sayılır',await f());
  // --- internetsiz ölçülen seviye
  await p.route(/api\/lessons/,r=>r.abort());
  await G(()=>{LessonQueue.push(AuthStore.user.id,{action:'set_level',level_number:4})}); await p.reload(); await css(p); await ready();
  ok(await G(()=>LevelFocus.level===4&&LessonQueue.list(AuthStore.user.id).length===1)&&(await level()).lesson_level===1,'gönderilmemiş seviye yeniden açınca eskisiyle ezilmez',await G(()=>LevelFocus.level));
  await p.unroute(/api\/lessons/); await G(()=>window.dispatchEvent(new Event('online'))); await p.waitForFunction(()=>!LessonQueue.list(AuthStore.user.id).length); ok((await level()).lesson_level===4&&(await level()).level_ready===true,'bağlantı dönünce ders ekranı açılmadan gider');
  ok(await G(()=>{const r=LessonQueue.sentAlready(AuthStore.user.id);return !!r&&r.new_level===4}),'"Şimdi dene" arka planda giden sonucu bilir');
  // --- eşzamanlı gönderim
  let n=0,ust=0,su=0; await p.route(/api\/lessons/,async r=>{n++;su++;ust=Math.max(ust,su);await new Promise(x=>setTimeout(x,120));su--;await r.continue()});
  const e=await G(async()=>{const u=AuthStore.user.id;for(const l of [2,3])LessonQueue.push(u,{action:'set_level',level_number:l});const a=[LessonQueue.send(u),LessonQueue.send(u)];LessonQueue.push(u,{action:'set_level',level_number:5});a.push(LessonQueue.send(u));const r=await Promise.all(a);return [r.map(x=>x&&x.new_level),LessonQueue.list(u).length]});
  ok(n===3&&ust===1&&e[1]===0&&e[0].every(x=>x===5)&&(await level()).lesson_level===5,'aynı anda üç çağrı: her kayıt bir kez ve sırayla gider',[n,ust,e]); await p.unroute(/api\/lessons/);
  // --- başkasının oturumunda gönderilmez
  await G(()=>LessonQueue.push('baska',{action:'set_level',level_number:1})); ok(await G(async()=>await LessonQueue.send('baska')===null&&LessonQueue.list('baska').length===1)&&(await level()).lesson_level===5,'kuyruk yalnızca sahibinin oturumunda gider');
  // --- oturum yokken cevap yazılmaz (sonra giren hesaba geçerdi)
  ok(await G(()=>{const u=AuthStore.user,w=WordStore.words[5]; AuthStore.user=null; const r=WordProgress.record(w,true,'multiple-choice'),n=WordProgress.dirty.size; AuthStore.user=u; return r===null&&n===0;}),'oturum yokken cevap yazılmaz');
  // --- başka hesabın şifre yenileme bağlantısı: internet kesik olsa da önceki hesabın listesi görünmez, kopyası kalmaz, bekleyen cevabı kaybolmaz
  await p.reload(); await css(p); await ready(); const eski=await G(async()=>{WordStore.toggleStudyList(WordStore.words[3].en); await new Promise(r=>setTimeout(r,1500)); return AuthStore.user.id;});
  const kopya=()=>G(async id=>{await OfflineCopy.chain; const db=await OfflineCopy._open(); const all=[]; for(const t of ['kopya','harita','ek']) all.push(...await new Promise(r=>{const q=db.transaction(t).objectStore(t).getAllKeys(); q.onsuccess=()=>r(q.result);})); return all.filter(k=>String(k).split(/[:|_,]/).includes(String(id))).length;},eski);
  ok(await kopya()>0,'açık hesabın internetsiz kopyası var',await kopya());
  await post('login',{action:'request_reset',identifier:'zeki'}); let link; for(let i=0;i<40&&!link;i++){await p.waitForTimeout(100); link=(mails().reverse().find(m=>/zeki@/.test(m.to)&&/reset=/.test(m.text||m.html))||{}).text;} const tok=(/reset=([\w-]+)/.exec(link||'')||[])[1];
  await p.goto('http://localhost:'+process.env.PORT+'/?reset='+tok); await css(p); await p.waitForSelector('#rs-new'); await ready();
  await G(()=>{WordProgress.flush=async()=>{}; WordStore.recordSuccess(WordStore.words[7].id,'multiple-choice');});
  await p.route(/api\/(words|study-list|statistics)/,r=>r.abort()); await p.waitForTimeout(500); await p.fill('#rs-new','Yenisi2026x'); await p.fill('#rs-new2','Yenisi2026x'); await p.click('#rs-submit'); await p.waitForFunction(()=>AuthStore.user&&AuthStore.user.username==='zeki'); await p.waitForTimeout(800);
  const yeni=await G(id=>[WordStore.words.length,WordStore.studyList.size,WordProgress.map.size,Object.keys(JSON.parse(localStorage.getItem('progress_pending_v1_'+id)||'{}')).length],eski);
  ok(yeni[0]===0&&yeni[1]===0&&yeni[2]===0,'yenileme bağlantısıyla giren önceki hesabın listesini görmez',yeni); ok(yeni[3]===1,'önceki hesabın gönderilmemiş cevabı durur',yeni); ok(await kopya()===0,'önceki hesabın internetsiz kopyası silinir',await kopya());
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
