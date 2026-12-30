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
  let p=await page(b,{viewport:{width:1100,height:900}}); await login(p,'ayse','Ayse12345'); await p.waitForTimeout(1500);
  p.setDefaultTimeout(6000); const G=f=>p.evaluate(f);

  // motor: Biliyor kelimenin aralığı uzar
  const iv=await G(()=>{const P=WordProgress,D=86400000,w={en:'__t'},t=Date.now()-300*D; const o=[]; P.record(w,true,'x','recognition',t); P.record(w,true,'x','recognition',t+D); let n=t+D; for(let i=0;i<6;i++){n=P.get(w).due+1000; P.record(w,true,'x',i%2?'recall':'recognition',n); o.push(P.get(w).interval);} const early=P.get(w).interval; P.record(w,true,'x','recall',n+2*D); o.push(P.get(w).interval===early); P.record(w,false,'x','recall',n+3*D); o.push(P.get(w).stage); P.map.delete('__t'); P.dirty.delete('__t'); return o;});
  ok(JSON.stringify(iv)==='[6,12,24,48,96,120,true,1]','aralık 6/12/24…120 gün uzar; erken doğru uzatmaz; yanlış düşürür',iv);
  // 40 zorlu kelime az önce görülmüş, 5 zamanı gelmiş
  const ses=await G(()=>{const P=WordProgress,ws=WordStore.getWords(),now=Date.now(); ws.slice(0,40).forEach(w=>{w.wrongCount=1; P.map.set(P.key(w),Object.assign(P._blank(),{stage:1,seen:now-60000,due:now+9e5}));});
    ws.slice(40,45).forEach(w=>P.map.set(P.key(w),Object.assign(P._blank(),{stage:2,interval:3,seen:now-4*864e5,due:now-1000,advDay:'2020-01-01'})));
    ws.slice(45,85).forEach(w=>{w.wrongCount=1;}); LevelFocus.level=1; const kisa=new ReviewCenterGame(); window.__kisa=[kisa.words.length,kisa.plan.fresh,kisa.words.filter(w=>ws.indexOf(w)<40).length]; LevelFocus.level=3; launchGame('review-center'); const g=currentGameInstance; return {n:g.words.length,plan:g.plan,recent:g.words.filter(w=>ws.indexOf(w)<40).length,uniq:new Set(g.words.map(w=>P.key(w))).size};});
  ok(ses.n===20&&ses.uniq===20&&ses.plan.due===5&&ses.plan.hard===6&&ses.plan.fresh===9&&ses.recent===0,'tur: 5 zamanı gelen + 6 zorlu + 9 yeni; az önce sorulan yok',ses);
  ok(await G(()=>__kisa.join()==='11,0,0'),'başlangıç düzeyinde tur öğretilmemiş kelimeyle dolmaz, kısa kalır',await G(()=>__kisa));
  // Şık, DOM'da işaret olmadığı için oyun durumundan bulunur
  const HELP=()=>{window.pick=(ok)=>document.querySelector(`#review-options [data-i="${currentGameInstance.q.options.findIndex(o=>o.correct===ok)}"]`);
    window.step=async(ok)=>{const g=currentGameInstance,n=g.index; pick(ok).click(); while(g.index===n&&g.phase==='play'){const c=document.getElementById('review-continue'); if(c)c.click(); await new Promise(r=>setTimeout(r,20));}};};
  await G(HELP);
  await p.waitForTimeout(450); await p.screenshot({path:OUT+'rv_intro.png'});
  ok(await G(()=>document.getElementById('rv-mix').textContent==='5 zamanı gelen · 6 zorlu · 9 yeni'&&document.getElementById('rv-count').textContent==='20 kelime'),'giriş: sayı ve içerik tek satırda');
  await p.click('.rv-size[data-size="10"]'); ok(await G(()=>currentGameInstance.words.length===10&&document.getElementById('rv-count').textContent==='10 kelime'&&localStorage.getItem('review_session_size_v1')==='10'),'tur uzunluğu 10 seçilir ve hatırlanır');
  await p.click('#review-start-btn'); await p.waitForFunction(()=>currentGameInstance.phase==='play'); await p.waitForTimeout(600); await p.screenshot({path:OUT+'rv_q.png'});
  ok(await G(()=>!document.querySelector('#game-stage [data-correct]')&&[...document.querySelectorAll('#review-options button')].every(b=>b.getAttributeNames().sort().join()==='class,data-i,type')&&!/Tanıdık|Biliyor|Bağlamda|Usta/.test(document.getElementById('mq').innerText)),'cevaptan önce DOM\'da doğru şıkkı ele veren işaret ve aşama adı yok');
  ok(await G(()=>{const e=new KeyboardEvent('keydown',{key:'1',ctrlKey:true,cancelable:true}); window.dispatchEvent(e); return !e.defaultPrevented&&!currentGameInstance.locked;}),'Ctrl+1 engellenmez');
  ok(await G(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:'1',repeat:true,cancelable:true})); return !currentGameInstance.locked;}),'basılı tutulan tuş cevap sayılmaz');
  const w0=await G(()=>({w:currentGameInstance.q.word,c:currentGameInstance.q.word.wrongCount||0}));
  await G(()=>{const w=currentGameInstance.q.word,k=WordProgress.key(w); if(!(WordProgress.get(w)||{}).seen)WordProgress.map.set(k,Object.assign(WordProgress._blank(),{stage:1,seen:1,due:1}));});   // ilk tanışma değil
  await G(()=>pick(false).click()); await p.waitForTimeout(300); await p.screenshot({path:OUT+'rv_wrong.png'});
  const kisa=()=>G(()=>({b:document.querySelector('#rv-ask span').textContent,ok:document.querySelectorAll('#review-options .correct').length,x:document.querySelectorAll('#review-options .wrong').length,sayfa:!!document.querySelector('#review-continue, .mq-why')}));
  let kr=await kisa(); ok(kr.b==='Yanlış · Bir daha sorulacak'&&kr.ok===1&&kr.x===1&&!kr.sayfa,'yanlışta sayfa açılmaz: seçilen ✗, doğrusu ✓',kr);
  ok(await G(()=>currentGameInstance.queue.length===11&&currentGameInstance.queue[4].repeat===1&&currentGameInstance.queue[4].word===currentGameInstance.q.word),'yanlış kelime 4 kart sonra tekrar gelir');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000); ok(await G(()=>currentGameInstance.index===1&&!currentGameInstance.locked),'Enter tek kart ilerletir');
  ok(await G(()=>Math.abs(parseFloat(document.querySelector('.mq-bar i').style.transform.slice(7))-2/10)<0.001&&document.querySelector('.mq-no').textContent==='2/10'),'üst çubuk: tekrar eklense de geri gitmez, toplam 10 kalır');
  await G(()=>{window.SAY=[]; new MutationObserver(()=>{const n=document.querySelector('.mq-no'),b=document.querySelector('.mq-bar i'); if(n&&b){const s=n.textContent+'|'+b.style.transform; if(SAY[SAY.length-1]!==s)SAY.push(s);}}).observe(document.getElementById('game-stage'),{childList:true,subtree:true});});
  await G(()=>{ReviewCenterGame.CORRECT_DELAY=20; ReviewCenterGame.WRONG_SHOW=20;});
  await G(()=>step(true));
  for(let i=2;i<11;i++){ if(i===4){ // tekrar kartında yine yanlış
      const c=await G(()=>currentGameInstance.q.word.wrongCount); await G(()=>pick(false).click()); ok(await G(()=>currentGameInstance.q.word.wrongCount)===c,'tekrar kartında ikinci yanlış yeniden sayılmaz'); }
    else await G(()=>step(true)); await p.waitForFunction(n=>currentGameInstance.index>n,i); }
  await G(async()=>{while(currentGameInstance.phase==='play')await step(true);});
  // tur sonunda kaçan kelime: tüm anlamları, seçilen ve anlamı
  { const bt=await p.textContent('#mq'),s=await G(()=>currentGameInstance.phase); ok(s==='bak'&&bt.includes('Kaçırdığınız kelime')&&bt.includes('1/1')&&bt.includes(w0.w.en)&&bt.includes(w0.w.tr)&&/Seçtiğiniz/.test(bt)&&/Sonuca geç/.test(bt)&&!/Geç(?!i)/.test(bt.replace('Sonuca geç',''))&&!/bir daha sorulacak/.test(bt),'tur sonunda kaçan kelime anlamlarıyla gösterilir',[s,bt]); await p.waitForTimeout(450); await p.click('#review-continue'); await G(()=>{SAY=SAY.filter(x=>!x.startsWith('1/1|'));}); }
  { const s=await G(()=>SAY.map(x=>[x.split('|')[0],parseFloat(x.split('|')[1].slice(7))]));
    ok(s.every(([t])=>/^(\d+\/10|Tekrar( \d+\/\d+)?)$/.test(t))&&s.some(([t])=>/^Tekrar/.test(t))&&s.every((x,i)=>!i||x[1]>=s[i-1][1]-0.001),'sayaç: toplam hep 10, tekrar kartında "Tekrar", çubuk hiç geri gitmez',s); }
  await p.waitForTimeout(600); await p.screenshot({path:OUT+'rv_done.png'});
  ok(await G(()=>currentGameInstance.results.length===10&&currentGameInstance.results.filter(r=>!r.correct).length===1&&currentGameInstance.fixed.size===1),'bitiş: 10 kelime, 1 yanlış, düzeltildi');
  ok(await G(()=>{const g=currentGameInstance,rows=[...document.querySelectorAll('.mq-miss')],up=g.results.filter(r=>r.after>r.before),N=WordProgress.STAGE_NAMES; return document.getElementById('rv-score').textContent==='10 kelimenin 9\'unu hatırladınız'&&rows.length===10&&rows[0].querySelector('b').textContent===g.results.find(r=>!r.correct).word.en&&/Bu turda düzeltildi/.test(rows[0].textContent)&&up.every(r=>rows.some(x=>x.textContent.includes(r.word.en)&&x.textContent.includes(N[r.before]+' → '+N[r.after])))&&document.querySelectorAll('.mq-sum')[0].textContent.startsWith(up.length+' kelime bir aşama ilerledi.')&&document.getElementById('review-retry-btn').classList.contains('wk-main');}),'sonuç: puan, önce kaçırılanlar, aşama değişimi yazıyla, ana düğme kaçırdıklarım');
  await p.click('#review-retry-btn'); await p.waitForTimeout(300); ok(await G(()=>currentGameInstance.words.length===1&&currentGameInstance.phase==='play'),'kaçırdıklarımı tekrar et');
  await G(()=>pick(true).click()); await p.waitForTimeout(100); await G(()=>closeGame()); await p.waitForTimeout(900);

  // ---- pencere ve perde: turda bir kez açılır, bir kez kapanır; kelimeler arasında kıpırdamaz ----
  { const kur=(n)=>p.evaluate(n=>{closeGame(); window.PR=[]; const M=RoomWindow._move,D=RoomWindow.draw; RoomWindow._M=M; RoomWindow._D=D;
      RoomWindow._move=function(to,d){PR.push(to); return M.call(this,to,d);}; window.CIZ=0; RoomWindow.draw=function(t){CIZ++; return D.call(this,t);};
      const ws=uniqueWords(WordStore.getWords()).slice(400,400+n); launchGame('yds-tekrar',{scope:{words:ws,all:WordStore.getAllWords()}});},n).then(()=>p.waitForSelector('.tp-masa',{state:'attached'}));
    const geri=()=>G(()=>{RoomWindow._move=RoomWindow._M; RoomWindow.draw=RoomWindow._D;});
    await G(()=>{SentenceBank.map=SentenceBank.map||new Map(); ReviewCenterGame.CORRECT_DELAY=ReviewCenterGame.WRONG_SHOW=20;}); await kur(5);
    let r=await G(()=>{const c=document.querySelector('#rw-on'),s=c.querySelector('.rw-perde').getBoundingClientRect(),q=(x,y)=>document.querySelector('.tp-bekle')&&getComputedStyle(document.querySelector(x)).opacity;
      return {is:c.dataset.is,z:getComputedStyle(c).zIndex,alt:Math.round(s.bottom-document.querySelector('.tp-masa').getBoundingClientRect().bottom),h1:q('.mq-word h1'),sik:q('.mq-opt span'),bekle:currentGameInstance.waiting};});
    ok(r.is==='aciliyor'&&r.z==='3'&&r.alt>=-1&&r.h1==='0'&&r.sik==='0'&&r.bekle,'tur başında kapalı perde bütün sahneyi örter, kelime ve şıklar görünmez',r);
    r=await G(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:'1',cancelable:true})); return currentGameInstance.locked;}); ok(!r,'perde açılırken tuş cevap sayılmaz');
    await p.waitForFunction(()=>document.querySelector('#rw-on').dataset.is==='acik'); await p.waitForTimeout(300);
    r=await G(()=>({t:RoomWindow.t,o:getComputedStyle(document.querySelector('.mq-word h1')).opacity,z:getComputedStyle(document.querySelector('#rw-on')).zIndex}));
    ok(r.t===1&&r.o==='1'&&r.z==='auto','perde açılınca kelime görünür, perde soruların arkasına geçer',r);
    r=await G(async()=>{const w=document.getElementById('rw'),c=document.getElementById('rw-on'),n=CIZ,g=currentGameInstance; let ayni=true,yer=[]; await step(false);
      while(g.index<g.queue.length-1&&g.phase==='play'){ayni=ayni&&document.getElementById('rw')===w&&document.getElementById('rw-on')===c&&!document.querySelector('.tp-bekle,.tp-geldi'); yer.push(document.querySelector('.rw-tekne').style.transform); await step(true);}
      return {ayni,ciz:CIZ-n,pr:PR.join(),yer:new Set(yer).size,q:g.queue.length};});
    ok(r.ayni&&r.ciz===0&&r.pr==='1'&&r.yer>=4,'kelimeler arasında perde yeniden kurulmaz, hiç çizilmez; yalnızca tekne ilerler',r);
    await G(()=>step(true)); r=await G(()=>({ph:currentGameInstance.phase,pr:PR.join()})); ok(r.ph==='bak'&&r.pr==='1','kaçanlara bakılırken perde açık kalır',r);
    await G(()=>document.getElementById('review-continue').click()); r=await G(()=>({ph:currentGameInstance.phase,pr:PR.join()})); ok(r.ph==='done'&&r.pr==='1,0','perde tur bitince bir kez kapanır',r);
    await p.waitForTimeout(1500); ok(await G(()=>RoomWindow.t===0&&CIZ<400&&document.getElementById('rw-on').dataset.is==='kapali'),'perde tam kapanır'); await p.screenshot({path:OUT+'rv_perde_son.png'});
    // yarıda çıkış, hemen yeni tur: eski hareket yeni perdeye karışmaz
    await kur(3); await p.waitForTimeout(250); await kur(3); ok(await G(()=>RoomWindow.t<0.2),'yarıda çıkıp yeniden açınca perde baştan başlar'); await p.waitForFunction(()=>RoomWindow.t===1); await p.waitForTimeout(700);
    ok(await G(()=>RoomWindow.t===1&&!document.querySelector('.tp-bekle')),'yeni turda perde açık kalır');
    await G(()=>{window._raf=window.requestAnimationFrame; window.requestAnimationFrame=()=>0;}); await kur(3); await p.waitForTimeout(1600);
    ok(await G(()=>{window.requestAnimationFrame=_raf; return RoomWindow.t===1&&!currentGameInstance.waiting&&!document.querySelector('.tp-bekle');}),'kareler durursa (uygulama arkada) perde yarıda kalmaz');
    await p.emulateMedia({reducedMotion:'reduce'}); await kur(3); ok(await G(()=>RoomWindow.t===1&&!currentGameInstance.waiting),'hareket azaltma açıkken perde beklemeden açıktır'); await p.emulateMedia({reducedMotion:'no-preference'});
    ok(await G(()=>{const g=currentGameInstance; return [[1,'1\'ini'],[2,'2\'sini'],[3,'3\'ünü'],[6,'6\'sını'],[9,'9\'unu'],[10,'10\'unu'],[20,'20\'sini'],[40,'40\'ını'],[27,'27\'sini'],[100,'100\'ünü']].every(([n,t])=>g._sumText(n,300)===`300 kelimenin ${t} hatırladınız`)&&g._sumText(0,5)==='5 kelimeye baktınız'&&g._sumText(5,5)==='5 kelimenin hepsini hatırladınız';}),'sonuç cümlesinde sayı ekleri doğru');
    await geri(); await G(()=>closeGame()); await p.waitForTimeout(500); }

  // ---- cümle sorusu ("Biliyor" ve üstü) ----
  await G(()=>{WordProgress.flush=async()=>{}; ReviewCenterGame.CORRECT_DELAY=1300; ReviewCenterGame.WRONG_SHOW=1500;
    window.bak=()=>{const g=currentGameInstance; g.queue.length=g.index+1; g._advance();};   // tur burada bitsin
    const U=uniqueWords(WordStore.getWords()).slice(300,320); window.U=U;
    // Özgün, uydurma örnek cümle
    SentenceBank.map=new Map(U.map(w=>[w.en.toLowerCase(),[['The old clock near the _ window stopped again.','Pencerenin yanındaki eski saat yine durdu.',['maple','river','stone']]]]));
    window.LOG=[]; const R=WordProgress.record; WordProgress.record=function(w,c,g,s,n){LOG.push([w.en,c,g,s]); return R.call(this,w,c,g,s,n);};
    window.ADDS=0; const A=Confused.add; Confused.add=function(){ADDS++; return A.apply(this,arguments);};
    window.one=(w,stage)=>{closeGame(); LOG.length=0; ADDS=0; WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'})); w.wrongCount=0;
      launchGame('review-center'); const g=currentGameInstance; g._start(); g.queue=[{word:w,repeat:0},...U.slice(10,15).map(x=>({word:x,repeat:0}))]; g.index=0; g.render(); return g;};});
  let r=await G(()=>{const g=one(U[0],2); return {dir:g.q.dir,opts:g.q.options.map(o=>o.text).sort(),h:document.querySelector('.mq-word h1').textContent,gap:!!document.querySelector('.ls-gap'),mark:!!document.querySelector('#game-stage [data-correct], #fb3d-hint'),listen:!!document.getElementById('review-listen'),want:['maple','river','stone',U[0].en.toLowerCase()].sort()};});
  ok(r.dir==='sentence'&&r.gap&&JSON.stringify(r.opts)===JSON.stringify(r.want)&&!r.mark&&!r.listen&&!r.h.toLowerCase().includes('yine'),'Biliyor kelime boşluklu cümleyle: bankanın 3 çeldiricisi, ipucu ve ses yok',r);
  await p.waitForTimeout(450); await p.screenshot({path:OUT+'rv_cumle.png'});
  await G(()=>pick(true).click()); await p.waitForTimeout(1800); await p.screenshot({path:OUT+'rv_cumle_dogru.png'});
  r=await G(()=>({i:currentGameInstance.index,log:LOG,t:document.getElementById('mq').textContent,stage:WordProgress.stageOf(U[0]),go:!!document.getElementById('review-continue')}));
  ok(r.log.length===1&&r.log[0][3]==='context'&&r.stage===3&&r.i===0&&r.go&&/Pencerenin yanındaki/.test(r.t)&&/Bağlamda aşamasına geçti/.test(r.t),'cümlede doğru: context yazılır, "Bağlamda"ya geçer, çeviriyle "Devam" beklenir',r);
  await p.click('#review-continue'); ok(await G(()=>currentGameInstance.index===1),'"Devam" ilerletir');
  r=await G(()=>{one(U[1],2); pick(false).click(); const g=currentGameInstance; return {log:LOG,adds:ADDS,rep:g.queue[4]&&[g.queue[4].dir,g.queue[4].repeat,g.queue[4].word===U[1]]};});
  ok(r.log.length===1&&r.log[0][1]===false&&r.log[0][3]==='context'&&!r.adds&&JSON.stringify(r.rep)==='["sentence",1,true]','cümlede yanlış: context, karıştırma yazılmaz, tekrarı yine cümle',r);
  // dokununca hemen geçilir; çift dokunuş yanlışı göstermeden geçmez
  { await p.waitForFunction(()=>!currentGameInstance.waiting); await G(()=>{clearTimeout(currentGameInstance.timer); currentGameInstance.brief=false; currentGameInstance.render();}); await p.waitForTimeout(450); const k=await G(()=>currentGameInstance.q.options.findIndex(o=>!o.correct)),q=await p.locator(`#review-options [data-i="${k}"]`).boundingBox(),x=q.x+q.width/2,y=q.y+q.height/2;
    await p.mouse.dblclick(x,y); await p.waitForTimeout(150); const a=await G(()=>[currentGameInstance.index,currentGameInstance.answered]); ok(a.join()==='0,true','yanlışa çift dokunmak kelimeyi geçirmez',a);
    await p.waitForTimeout(450); await p.mouse.click(x,y); ok(await G(()=>currentGameInstance.index===1),'yanlışta dokununca beklemeden geçilir');
    await G(()=>{one(U[1],2); pick(false).click();}); await p.waitForTimeout(1200); const b=await G(()=>currentGameInstance.index); await p.waitForTimeout(600); ok(b===0&&await G(()=>currentGameInstance.index===1),'dokunulmazsa kendiliğinden geçer');
    await G(()=>{one(U[1],2); pick(false).click();}); }
  r=await G(()=>{bak(); return document.getElementById('mq').textContent;}); ok(/The old clock near the/.test(r)&&/yine durdu/.test(r),'cümle sorusunda yanlış: dolu cümle ve çevirisi',r);
  r=await G(async()=>{const g=one(U[1],2); pick(false).click(); clearTimeout(g.timer); g.index=4; g.render(); const d=g.q.dir,n=WordProgress.stageOf(U[1]); LOG.length=0; pick(true).click(); return [d,n,LOG[0][3],ADDS];});
  ok(JSON.stringify(r)==='["sentence",1,"practice",0]','tekrar kartı yine cümle ve "practice" (aşama 1\'e düşse de)',r);
  // başlangıç düzeyinde cümlenin Türkçesi istenince açılır; açılan soru hatırlama sayılır
  { const T=()=>G(()=>{const b=document.getElementById('rv-tr'); return b?b.textContent.trim():'';});
    await G(()=>{window.RUNG=LevelFocus.rung; LevelFocus.rung=()=>3; one(U[0],2);}); ok(await T()==='','düzeyi ileride olana "Türkçesini göster" çıkmaz');
    await G(()=>{LevelFocus.rung=()=>2; one(U[0],2);}); await p.waitForFunction(()=>!currentGameInstance.waiting); await p.waitForTimeout(450); ok(await T()==='Türkçesini göster'&&!/yine durdu/.test(await p.textContent('#mq')),'başlangıçta kapalı gelir',await T()); await p.screenshot({path:OUT+'rv_turkce_kapali.png'});
    const boy=()=>G(()=>getComputedStyle(document.getElementById('review-options')).fontSize), b0=await boy(); await p.click('#rv-tr-btn'); ok(/yine durdu/.test(await T())&&!await p.$('#rv-tr-btn')&&await boy()===b0,'dokununca Türkçesi açılır, şıkların yazısı küçülmez',[await T(),b0,await boy()]); await p.screenshot({path:OUT+'rv_turkce_acik.png'});
    { const s=()=>G(()=>document.querySelector('.tp-bos').getBoundingClientRect().height), v=p.viewportSize(), s0=await s(); await p.setViewportSize({width:v.height,height:v.width}); await p.waitForTimeout(150); await p.setViewportSize(v); await p.waitForTimeout(150); ok(Math.abs(await s()-s0)<2,'ipucu açıkken yan çevrilip düzeltilince manzara geri gelir',[s0,await s()]); }
    r=await G(()=>{LOG.length=0; pick(true).click(); return [LOG.length,LOG[0][3],WordProgress.stageOf(U[0])];}); ok(r.join()==='1,recall,2','Türkçesi açılınca hatırlama yazılır, "Bağlamda"ya geçmez',r);
    r=await G(()=>{one(U[0],2); pick(true).click(); return [LOG[0][3],WordProgress.stageOf(U[0])];}); ok(r.join()==='context,3','açılmadan bilinirse cümle sayılır',r);
    await G(()=>one(U[0],2)); await p.waitForFunction(()=>!currentGameInstance.waiting); await p.keyboard.press('h'); ok(/yine durdu/.test(await T()),'klavyede H açar');
    await G(()=>{one(U[1],2); pick(false).click();}); ok(await G(()=>getComputedStyle(document.getElementById('rv-tr-btn')).visibility==='hidden'),'cevaptan sonra düğme gizlenir'); r=await G(()=>[one(U[2],1).q.dir,!!document.getElementById('rv-tr')]); ok(r.join()==='en-to-tr,false','cümle olmayan soruda düğme yok',r); await G(()=>{LevelFocus.rung=RUNG;}); }
  r=await G(()=>[one(U[2],1).q.dir,one(U[3],0).q.dir]); ok(r.every(d=>d==='en-to-tr'),'Yeni/Tanıdık kelimede cümle sorulmaz',r);
  r=await G(()=>{SynonymMode.on=true; const w=uniqueWords(WordStore.getWords()).find(x=>synonymsOf(x).length); SentenceBank.map.set(w.en.toLowerCase(),SentenceBank.map.values().next().value); const d=one(w,3).q.dir; SynonymMode.on=false; return d;}); ok(r==='syn','eş anlamlı modunda cümle sorusu yok',r);
  // yanlış açıklamasında örnek cümle (cümle olmayan soruda da)
  await G(()=>{one(U[4],1); pick(false).click(); bak();}); await p.waitForSelector('#review-continue');
  r=await G(()=>[currentGameInstance.q.dir,document.querySelector('.mq-why').textContent,ADDS]); ok(r[0]==='en-to-tr'&&/The old clock near the .* window/.test(r[1])&&/yine durdu/.test(r[1])&&r[2]===1,'yanlış açıklamasında örnek cümle ve çevirisi',r);
  // iki kaçan: sırayla gelir, "Geç" doğrudan sonuca götürür; puan bir kez yazılır, bakarken çıkılsa da yazılmıştır
  r=await G(()=>{const g=one(U[6],1); g.waiting=false; window.PUAN=0; const R=AuthStore.recordStatToBackend; AuthStore.recordStatToBackend=function(id){if(id==='review-center')PUAN++;}; pick(false).click(); g.queue=[g.queue[0],{word:U[7],repeat:0}]; g._advance(); WordProgress.map.set(WordProgress.key(U[7]),Object.assign(WordProgress._blank(),{stage:1,seen:1,due:1})); pick(false).click(); PUAN=0; bak();
    const d=()=>[document.querySelector('.mq-no').textContent,document.querySelector('.mq-word h1').textContent,!!document.getElementById('review-skip')].join(), o=[d()===['1/2',U[6].en,true].join(),PUAN===1]; window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',cancelable:true})); o.push(d()===['2/2',U[7].en,false].join()); window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',cancelable:true})); o.push(g.phase==='done',PUAN===1,document.querySelectorAll('.mq-miss').length===2);
    const h=one(U[6],1); pick(false).click(); h.results.push(h.results[0]); bak(); document.getElementById('review-skip').click(); o.push(h.phase==='done'); AuthStore.recordStatToBackend=R; return o;}); ok(r.every(Boolean),'kaçanlar tek tek, "Geç" sonuca götürür, puan bir kez',r);
  // cümle dosyası inmezse eski soru türü
  // cümleler inerken yazı çıkmaz: perde kapalı bekler
  await G(()=>{window.BANK=SentenceBank.map; SentenceBank.map=null; SentenceBank.loading=new Promise(r=>{window.GELDI=r;}); one(U[5],3);}); await p.waitForTimeout(150);
  ok(await G(()=>currentGameInstance.phase==='loading'&&!/hazırlanıyor|yükleniyor/i.test(document.getElementById('game-stage').innerText)&&document.querySelector('#rw-on').dataset.is==='kapali'&&document.querySelector('#rw-on .rw-perde path').hasAttribute('d')),'beklerken perde kapalı durur, yükleniyor yazmaz');
  await G(()=>{SentenceBank.map=BANK; GELDI(BANK);}); await p.waitForFunction(()=>currentGameInstance.phase==='play'); await G(()=>{SentenceBank.loading=null; closeGame();}); await p.waitForTimeout(300);
  await G(()=>{window.BANK=SentenceBank.map; SentenceBank.map=null; SentenceBank.loading=Promise.resolve(new Map()); one(U[5],3);}); await p.waitForFunction(()=>currentGameInstance.phase==='play');
  ok(await G(()=>currentGameInstance.q.dir!=='sentence'&&!!document.getElementById('review-options')),'cümle dosyası inmezse eski soru türü'); await G(()=>{SentenceBank.map=BANK; SentenceBank.loading=null; closeGame();}); await p.waitForTimeout(300);

  // ---- küçük ekranlar ve büyük yazı ----
  for(const [w,h,big] of [[320,568],[360,640],[390,780],[320,568,true]]){
    const k=await page(b,{viewport:{width:w,height:h},hasTouch:true,isMobile:true,serviceWorkers:'block'}); await login(k,'ayse','Ayse12345'); await k.waitForFunction(()=>WordStore.words.length>3000);
    if(big) await k.addStyleTag({content:'html{font-size:21px !important}'});
    await k.evaluate(HELP);
    await k.evaluate(()=>{WordProgress.flush=async()=>{}; const P=WordProgress,u=uniqueWords(WordStore.getWords());
      u.slice(0,40).forEach((x,i)=>P.map.set(P.key(x),Object.assign(P._blank(),{stage:2,lapses:i<3?5:0,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'})));
      const x=u[0]; x.en='consequently'; x.tr='sonuç olarak, bu nedenle, dolayısıyla, bunun sonucunda, böylelikle, bu yüzden, netice itibarıyla'; window.X=x;
      P.map.set(P.key(x),Object.assign(P._blank(),{stage:2,lapses:5,interval:3,seen:Date.now()-4*864e5,due:Date.now()-1000,advDay:'2020-01-01'}));
      SentenceBank.map=new Map([[x.en,[['The bus was very late that rainy evening, and _ we all walked home together under a purple umbrella.','Otobüs o yağmurlu akşam çok gecikti; bu yüzden hepimiz mor bir şemsiyenin altında eve birlikte yürüdük.',['maple','river','stone']]]]]);});
    const fit=(ad)=>k.evaluate(()=>{const out=[],root=document.getElementById('mq'),vis=e=>e.getClientRects().length&&!e.closest('[inert]');
        root.querySelectorAll('button').forEach(e=>{if(!vis(e))return; const r=e.getBoundingClientRect(); if(r.width<43.5||r.height<43.5)out.push('küçük '+e.id); if(e.scrollWidth>e.clientWidth+1)out.push('kesik '+e.textContent);});
        root.querySelectorAll('*').forEach(e=>{if(!vis(e)||e.closest('svg,.wk-label'))return; const r=e.getBoundingClientRect(); if(r.width&&(r.left<-1||r.right>innerWidth+1))out.push('taşma '+e.className);});
        const bl=[...root.children].filter(vis); bl.forEach((e,i)=>{const r=e.getBoundingClientRect(); if(i&&bl[i-1].getBoundingClientRect().bottom>r.top+1)out.push('üst üste '+e.className); if(r.bottom>innerHeight+1)out.push('ekran dışı '+e.className);});
        // kaydırılamayan bir kutuda içerik kalmasın
        root.querySelectorAll('.mq-up,.mq-word,.mq-opts,.mq-why,.mq-page,.wk-body').forEach(e=>{if(vis(e)&&e.scrollHeight>e.clientHeight+2&&getComputedStyle(e).overflowY==='visible')out.push('sığmıyor '+e.className);});
        // tekne ve yolu kelime kartının arkasında kalmaz (kullanıcı isteği)
        const kart=root.querySelector('.tp-bos ~ .mq-word'); if(kart&&['.rw-tekne','.rw-yol'].some(s=>document.querySelector(s).getBoundingClientRect().bottom>kart.getBoundingClientRect().top))out.push('tekne örtülü');
        return out.slice(0,6);}).then(r=>ok(!r.length,`${w}x${h}${big?' 21px':''} ${ad}`,r));
    await k.evaluate(()=>launchGame('review-center')); await k.waitForTimeout(400); await fit('giriş');
    ok(await k.evaluate(()=>{const r=document.getElementById('review-start-btn').getBoundingClientRect(); return r.bottom<=innerHeight;}),`${w}x${h} Başla görünür`);
    await k.evaluate(()=>{const g=currentGameInstance; g._start(); g.queue=[{word:X,repeat:0},...g.queue.filter(e=>e.word!==X)]; g.render();}); await k.waitForTimeout(400); await fit('cümle sorusu');
    ok(await k.evaluate(()=>currentGameInstance.q.dir==='sentence'),`${w}x${h} uzun örnekte cümle sorusu açık`);
    await k.evaluate(()=>pick(true).click()); await k.waitForTimeout(400); await fit('cümle doğru'); await k.screenshot({path:OUT+`rv_${w}${big?'b':''}_cumle.png`});
    await k.evaluate(()=>{const g=currentGameInstance; X.wrongCount=0; WordProgress.map.get(WordProgress.key(X)).stage=1; g.queue[g.index]={word:X,repeat:0}; g.render(); pick(false).click(); clearTimeout(g.timer);}); await k.waitForTimeout(400); await fit('yanlış'); await k.evaluate(()=>{const g=currentGameInstance; g.results.push(g.results[g.results.length-1]); g.queue.length=g.index+1; g._advance();}); await k.waitForTimeout(400); await fit('kaçan, çok uzun anlam'); await k.screenshot({path:OUT+`rv_${w}${big?'b':''}_yanlis.png`});
    ok(await k.evaluate(()=>['review-skip','review-continue'].every(i=>{const r=document.getElementById(i).getBoundingClientRect(); return r.top>0&&r.bottom<=innerHeight&&r.right<=innerWidth&&r.height>=44;})),`${w}x${h} Geç ve Sıradaki görünür`);
    await k.evaluate(()=>currentGameInstance.renderEnd()); await k.waitForTimeout(300); await fit('sonuç');
    await k.evaluate(()=>{closeGame(); launchGame('review-center'); document.getElementById('review-stubborn-btn').click(); const g=currentGameInstance; const o=uniqueWords(WordStore.getWords())[9]; Confused.add(X,o); Confused.add(X,o); g.queue[0]={word:X,teach:true,repeat:0}; g.render();}); await k.waitForTimeout(500); await fit('inatçı kartı'); await k.screenshot({path:OUT+`rv_${w}${big?'b':''}_inatci.png`});
    ok(await k.evaluate(()=>{const r=document.getElementById('st-continue').getBoundingClientRect(); return r.bottom<=innerHeight;}),`${w}x${h} inatçıda Devam hep görünür`);
    ok(!k.errs.length,`${w}x${h} sayfa hatası yok`,k.errs); await k.context().close();
  }
  // telefon
  const m=await page(b,{...devices['iPhone 13']}); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1000);
  await m.evaluate(HELP);
  await m.evaluate(()=>launchGame('review-center')); await m.waitForTimeout(400); await m.screenshot({path:OUT+'rv_ph_intro.png'});
  await m.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>x.en.length<9&&x.tr.length<20); g.queue[0]={word:w,repeat:0};}); await m.tap('#review-start-btn'); await m.waitForFunction(()=>currentGameInstance.phase==='play'); await m.waitForTimeout(700); await m.screenshot({path:OUT+'rv_ph.png'});
  await m.evaluate(()=>{const g=currentGameInstance; pick(false).click(); if(!g.q.met){g.queue.length=g.index+1; g._advance();}}); await m.waitForTimeout(1200); await m.screenshot({path:OUT+'rv_ph_wrong.png'});
  ok(await m.evaluate(()=>{const r=document.getElementById('review-continue').getBoundingClientRect(); return r.top>0&&r.bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth+1;}),'telefonda Devam görünür, taşma yok');
  ok(p.errs.length===0&&m.errs.length===0,'sayfa hatası yok',[p.errs,m.errs]);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
