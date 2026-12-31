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
  p.setDefaultTimeout(6000); const G=(f,a)=>p.evaluate(f,a);
  const tools=q=>q.evaluate(()=>{window.g=()=>currentGameInstance;
    window.key=(k,o={})=>{const e=new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o});(document.activeElement||document.body).dispatchEvent(e);return e.defaultPrevented;};
    // yanlışı sınanan kelime daha önce görülmüş olsun (ilk tanışma hata sayılmaz)
    const gor=w=>{const k=WordProgress.key(w);if(!WordProgress.map.has(k))WordProgress.map.set(k,Object.assign(WordProgress._blank(),{seen:1}));};
    window.pick=ok=>{ if(!ok) gor(currentGameInstance.currentQuestion.word); document.querySelector(`#quiz-options-container [data-correct="${ok}"]`).click(); };
    window.log=[]; for(const m of ['recordSuccess','recordMistake']){const o=WordStore[m];WordStore[m]=function(id,t,s){log.push([m,String(id),s]);return o.call(this,id,t,s);};}});
  await tools(p);
  const opts=()=>G(()=>[...document.querySelectorAll('#quiz-options-container button span')].map(x=>x.textContent).join('|'));
  const why=()=>p.waitForSelector('#mc3d-continue');
  // --- ayar ekranı
  await G(()=>launchGame('multiple-choice'));
  ok(await G(()=>g().phase==='setup'&&!g().words.length&&!!document.getElementById('quiz-start')),'önce ayar ekranı, soru yok');
  await p.waitForTimeout(450); await p.click('[data-value="tempo"]'); await p.click('[data-value="10"]'); await p.waitForTimeout(80); await p.screenshot({path:OUT+'mc_setup.png'});
  await p.click('#quiz-start');
  ok(await G(()=>g().words.length===10&&g().words.every(w=>g().levelOf(w)===3)),'Tempo + 10 soru: yalnızca seviye 3');
  await G(()=>{closeGame();launchGame('multiple-choice')}); ok(await G(()=>document.querySelectorAll('.mq-page .on').length===3&&g().settings.mode==='tempo'&&g().settings.size===10),'seçimler hatırlanır'); ok(await G(()=>!/kelimeden/.test(document.getElementById('mq').textContent)),'toplam kelime sayısı yazmaz');
  ok(await G(()=>{const x=g(),a=x.allWords,s=x.seenSessionWordIds; x.allWords=WordStore.getWords().slice(0,20); x.seenSessionWordIds=new Set(x.allWords.slice(0,15).map(w=>String(w.id))); const t=[x._leftText()]; x.allWords.forEach(w=>x.seenSessionWordIds.add(String(w.id))); t.push(x._leftText()); x.allWords=a; x.seenSessionWordIds=s; return /5 kelime kaldı/.test(t[0])&&/baştan başlar/.test(t[1]);}),'küçük havuzda kalan kelime ve bitiş yazar');
  ok(await G(()=>{const o=g().pool;g().pool=o.filter(w=>g().levelOf(w)===1).slice(0,9);g().renderSetup();const r=[document.querySelector('[data-value="tempo"]').disabled,g().activeMode().id];g().start();r.push(g().words.length);g().pool=o;return r.join()==='true,rastgele,9'}),'kelimesi olmayan mod kapalı, Rastgele kullanılır');
  await G(()=>{closeGame();launchGame('multiple-choice')}); await p.waitForTimeout(450); await p.click('[data-value="rastgele"]'); await p.click('[data-value="15"]'); await p.click('#quiz-start');
  ok(await G(()=>WordStore.getWords().length>3000&&g().words.length===15&&g().seenSessionWordIds.size===15),'15 soruluk test');
  // --- soru
  const o1=await opts(); await p.waitForTimeout(450); await p.click('#quiz-star-btn');
  ok(o1===await opts()&&await G(()=>document.getElementById('quiz-star-btn').classList.contains('on')&&document.activeElement===document.body),'yıldız şıkları karıştırmaz, odak kalmaz'); await p.click('#quiz-star-btn');
  ok(!await G(()=>['r','c','a'].map(k=>key(k,{ctrlKey:true})).some(Boolean))&&await G(()=>!g().answered),'Ctrl+R / Ctrl+C / Ctrl+A engellenmez, cevap sayılmaz');
  await p.waitForTimeout(400); await p.screenshot({path:OUT+'mc_q.png'});
  ok(await G(()=>{key('1',{repeat:true});key('2',{repeat:true});return !g().answered&&g().currentIndex===0}),'basılı tutulan tuş cevap sayılmaz');
  ok(await G(()=>!/Seviye/.test(document.getElementById('mq').textContent)&&!document.getElementById('mc-slot').textContent),'pul yeri boş, seviye yazmaz (pul rengi ipucu sanılmasın)');
  // --- yanlış
  ok(await G(()=>{g().words[0]=WordStore.getWords().find(w=>w.en==='recent')||g().words[0];g().currentQuestion=null;g().render();return parseFloat(getComputedStyle(document.querySelector('.mq-word h1')).fontSize)}).then(f=>f>=46),'kısa kelime büyük yazılır'); await p.waitForTimeout(350); await p.screenshot({path:OUT+'mc_q.png'});
  const w0=await G(()=>{const w=g().currentQuestion.word;pick(false);const i=g().answered.index;pick(true);return {en:w.en,tr:w.tr,c:g().currentQuestion.options[i].word,n:g().answers.length}});
  ok(w0.n===1&&await G(()=>!key('Enter')&&g().currentIndex===0),'işaretlenirken ikinci dokunuş ve Enter sayılmaz');
  await p.waitForTimeout(350); await p.screenshot({path:OUT+'mc_mark.png'}); ok(await G(()=>{const e=document.querySelector('.mq-opt.correct'),x=document.querySelector('.mq-opt.wrong'); return e.querySelectorAll('em svg:not(.mc-motif)').length===1&&x.querySelectorAll('em svg:not(.mc-motif)').length===1&&/line-through/.test(getComputedStyle(x.querySelector('span')).textDecorationLine)&&[e,x].every(b=>getComputedStyle(b).color==='rgb(23, 50, 77)')}),'doğru ve yanlış pul işaretle ayrılır, renkle değil'); await why(); await p.waitForTimeout(350);
  const t=await G(()=>document.getElementById('mq').innerText);
  ok([w0.en,w0.tr,w0.c.en,w0.c.tr,'Seçtiğiniz','Doğrusu'].every(x=>t.replace(/\s*;\s*/g,'; ').includes(x)),'yanlışta tüm anlam + seçilenin anlamı',t);
  ok(await G(()=>/Yanlış\. Doğrusu/.test(document.getElementById('mq-live').textContent)),'ekran okuyucuya bildirilir');
  await p.screenshot({path:OUT+'mc_wrong.png'});
  await p.waitForTimeout(1800); ok(await G(()=>g().currentIndex===0),'yanlışta kendiliğinden geçmez');
  ok(await G(()=>key('Enter',{repeat:true})&&g().currentIndex===0),'basılı Enter açıklamayı atlatmaz');
  await p.focus('#quiz-star-btn'); await p.keyboard.press('Enter'); ok(await G(()=>g().currentIndex===0&&document.getElementById('quiz-star-btn').classList.contains('on')),'odaktaki yıldızda Enter yıldızı değiştirir, atlatmaz'); await p.keyboard.press('Enter');
  await p.focus('#mc3d-continue'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok(await G(()=>g().currentIndex===1&&!g().answered),'Enter bir soru ilerletir (çift basış atlatmaz)');
  // --- cümle
  ok(await G(async()=>{await SentenceBank.load();const old=SentenceBank.get;SentenceBank.get=()=>({text:'They _ it.',tr:'Onu <b>yaptılar</b>.',answer:'did'});pick(false);await new Promise(r=>setTimeout(r,800));SentenceBank.get=old;const s=document.getElementById('mq-sent');return s.innerText.includes('They did it.')&&s.innerText.includes('<b>yaptılar</b>')}),'örnek cümle ve çevirisi');
  await p.waitForTimeout(450); await p.click('#mc3d-continue'); ok(await G(()=>g().currentIndex===2),'Devam düğmesi');
  // --- TR→EN
  await G(()=>{g().settings.direction='tr-to-en';g().currentQuestion=null;g().render();window.said=[];const o=AudioService.speak;AudioService.speak=x=>said.push(x);window.unsay=()=>AudioService.speak=o;});
  ok(await G(()=>{key('r');return !said.length&&!document.getElementById('quiz-listen-btn')&&g().currentDir==='tr-to-en'}),'TR→EN: ses cevabı ele vermez'); await p.waitForTimeout(350); await p.screenshot({path:OUT+'mc_tren.png'});
  await G(()=>{const i=g().currentQuestion.options.findIndex(o=>o.isCorrect);key('abcd'[i]);}); await p.waitForTimeout(300); ok(await G(()=>document.querySelector('#mc-slot .mc-stamp').textContent===g().currentQuestion.word.en&&!!document.querySelector('#mc-slot .mc-mark')&&!!document.querySelector('.mq-opt.gone')&&/Doğru/.test(document.getElementById('mq-ask').textContent)),'doğru pul zarfa yapışır, damgalanır'); await p.screenshot({path:OUT+'mc_right.png'}); await p.waitForTimeout(1000);
  ok(await G(()=>g().currentIndex===3&&g().score===10&&log[log.length-1][0]==='recordSuccess'&&log[log.length-1][2]==='recall'),'doğru kendiliğinden ilerler, hatırlama olarak kaydedilir',await G(()=>log));
  await G(()=>{pick(false)}); await why(); ok(await G(()=>{const a=document.getElementById('mq').innerText.replace(/\s*;\s*/g,'; '),q=g().currentQuestion;key('r');unsay();return said.length===1&&a.includes(q.word.en)&&a.includes(q.word.tr)&&a.indexOf('Doğrusu')<a.indexOf(q.word.en)}),'TR→EN yanlış: doğrusu İngilizce, R dinletir'); await p.keyboard.press('ArrowRight');
  await G(()=>{g().settings.direction='en-to-tr';MultipleChoiceGame.CORRECT_DELAY=20;});
  for(let i=4;i<15;i++){ await G(()=>pick(true)); await p.waitForFunction(n=>g().currentIndex>n||g().phase==='done',i); }
  await p.waitForTimeout(200); ok(await G(()=>g().phase==='done'&&g().correctCount===12&&g().wrongCount===3&&/12\/15/.test(document.getElementById('mq').innerText)),'bitiş: 12/15');
  ok(await G(()=>log.filter(x=>x[0]==='recordMistake').length===3&&g().wrongWords.every(w=>document.getElementById('mq').innerText.includes(w.tr))),'kaçanlar listelenir, her yanlış bir kez kaydedilir');
  ok(await G(()=>document.querySelectorAll('.mc-album .mc-stamp').length===12&&document.querySelectorAll('.mc-album .mc-empty').length===3&&g().answers.every(a=>document.getElementById('mq').textContent.includes(a.word.tr))),'pul albümü: 12 pul, 3 boş yer, anlamların tamamı');
  await p.screenshot({path:OUT+'mc_done.png'});
  ok(await G(()=>[...document.querySelectorAll('#game-stage .ls-foot button')].map(b=>b.textContent.trim()+(b.matches('.wk-main')?'*':'')).join()==='Kaçırdıklarımı çalış*,Bitir,Yeni test'),'bitiş düğmeleri: sarı kaçırdıklarım, Bitir, yeni test');
  // --- tekrar turu: alıştırma
  const first=await G(()=>g().answers.map(a=>a.word.id));
  const rep=async good=>{await p.waitForTimeout(450); await p.click('#quiz-retry-btn'); await G(()=>{window.R=g().words.slice();log.length=0;}); const n=await G(()=>R.length);
    for(let i=0;i<n;i++){ await G(x=>pick(x),good); if(!good){await why(); await p.waitForTimeout(450); await p.click('#mc3d-continue');} else await p.waitForFunction(k=>g().currentIndex>k||g().phase==='done',i); }};
  await rep(false); ok(await G(()=>!log.length&&g().wrongCount===3&&g().phase==='done'),'tekrar turunda yanlış ikinci kez kaydedilmez',await G(()=>log));
  await rep(true); ok(await G(()=>log.length===3&&log.every(x=>x[2]==='practice')&&R.every(w=>w.wrongCount>0&&WordProgress.stageOf(w)<=1)),'tekrar turundaki doğrular alıştırma: Zorlu listesinde kalır',await G(()=>log));
  ok(await G(()=>!document.getElementById('quiz-retry-btn')&&/Hepsini bildiniz/.test(document.getElementById('mq').innerText)),'hepsi bilinince tekrar düğmesi yok'); ok(await G(()=>[...document.querySelectorAll('#game-stage .ls-foot button')].map(b=>b.textContent.trim()+(b.matches('.wk-main')?'*':'')).join()==='Bitir*,Yeni test'),'bitiş düğmeleri: kaçan yoksa sarı olan Bitir');
  await G(()=>{LevelFocus.level=3}); await p.waitForTimeout(450); await p.click('#quiz-next-test-btn'); ok(await G(f=>g().words.length===15&&!g().retryOnly&&!g().words.some(w=>f.includes(w.id)),first),'yeni test: önceki kelimeler yok');
  ok(await G(()=>{const x=g(); x.allWords=WordStore.getWords().slice(0,20); x.seenSessionWordIds.clear(); const a=x._pickNewWords(15),c=x._pickNewWords(15); return a.length===15&&c.length===15&&new Set(c.map(w=>w.id)).size===15;}),'küçük havuzda ikinci test de 15 kelime');
  // --- oyun ortasında çıkış
  await G(()=>{pick(false);closeGame()}); await p.keyboard.press('Enter'); await p.waitForTimeout(800); ok(await G(()=>!currentGameInstance&&!document.querySelector('.mq:not(.hidden) #mc3d-continue')),'çıkınca zamanlayıcı ekran açmaz');
  // --- kısayol kapalı
  ok(await G(()=>{launchGame('multiple-choice');const c=document.getElementById('quiz-shortcuts-toggle');c.click();g().start();key('1');const r=!g().answered;closeGame();QuizSettings.shortcutsEnabled=true;QuizSettings.save();return r}),'klavye ayarı kapatılabilir');
  await p.close();
  // --- iki telefon boyutu, en uzun anlamlar ve sorular
  for(const [name,o] of [['iphone',{...devices['iPhone 13']}],['kucuk',{viewport:{width:320,height:568},isMobile:true,hasTouch:true}]]){
    const m=await page(b,o); await login(m,'ayse','Ayse12345'); await m.waitForTimeout(1200); await tools(m);
    const fit=()=>m.evaluate(()=>{const c=[...document.querySelectorAll('.mq-in,.mq-word,.mq-opts,.mq-why,.mq-page')].filter(x=>x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1).map(x=>x.className+x.scrollHeight+'/'+x.clientHeight);const d=document.querySelector('.mq-main');if(d&&d.getBoundingClientRect().bottom>innerHeight)c.push('düğme dışarıda');const small=[...document.querySelectorAll('.mq button')].filter(x=>{const r=x.getBoundingClientRect();return r.width<44||r.height<44});if(small.length)c.push('küçük düğme '+small.map(x=>x.id||x.textContent));return c});
    await m.evaluate(()=>launchGame('multiple-choice')); let r=await fit(); ok(!r.filter(x=>!/mq-page/.test(x)).length,name+': ayar ekranı sığar',r); await m.screenshot({path:OUT+`mc_${name}_setup.png`});
    ok(await m.evaluate(()=>{const e=document.elementFromPoint(innerWidth/2,20);return !!e.closest('.mq')}),name+': üst menünün önünde, tam ekran');
    await m.waitForTimeout(450); await m.tap('#quiz-start'); await m.waitForTimeout(400); r=await fit(); ok(!r.length,name+': soru sığar',r); await m.screenshot({path:OUT+`mc_${name}_q.png`});
    for(const dir of ['en-to-tr','tr-to-en']){
      await m.evaluate(d=>{const x=g();x._clearTimeouts();x.settings.direction=d;x.words=WordStore.getWords().slice().sort((a,b)=>b.tr.length-a.tr.length).slice(0,15);x.currentIndex=0;x.locked=false;x.awaitingContinue=false;x.currentQuestion=null;x.answered=null;x.render();},dir);
      await m.waitForTimeout(400); r=await fit(); const q=await m.evaluate(()=>[parseFloat(getComputedStyle(document.querySelector('.mq-word h1')).fontSize),document.documentElement.scrollWidth-innerWidth,Math.max(...g().currentQuestion.options.map(o=>o.text.length)),g().currentQuestion.word.tr.length]); ok(q[1]<=0&&!r.some(x=>/düğme/.test(x)),`${name} ${dir}: en uzun metin taşmaz`,[r,q]); console.log('INFO',name,dir,JSON.stringify(r),q.join());
      await m.screenshot({path:OUT+`mc_${name}_${dir}.png`});
      const tas=()=>m.evaluate(()=>[...document.querySelectorAll('.mq-opt, .mc-stamp:not(.mini)')].filter(e=>!e.matches('.gone')&&[...e.querySelectorAll('span')].some(x=>{const a=x.getBoundingClientRect(),b=e.getBoundingClientRect();return a.height&&(a.top<b.top-1||a.bottom>b.bottom+1||a.right>b.right+1)})).map(e=>e.textContent.slice(0,60)));
      r=await tas(); ok(!r.length,`${name} ${dir}: yazı pulun dışına taşmaz`,r);
      ok(await m.evaluate(()=>{const k=document.querySelector('.mq-opt'),s=()=>k.querySelector('span').getBoundingClientRect().width,a=s(); k.insertAdjacentHTML('beforeend','<small class="mq-sr">x</small>'); const e=s(); k.lastElementChild.remove(); return Math.abs(a-e)<.5;}),`${name} ${dir}: gizli okuyucu yazısı şıkta yer kaplamaz`); const y0=await m.evaluate(()=>[...document.querySelectorAll('.mc-env,.mq-opt')].map(e=>Math.round(e.getBoundingClientRect().top)).join()); await m.evaluate(()=>{pick(true);g()._clearTimeouts();}); const y1=await m.evaluate(()=>[...document.querySelectorAll('.mc-env,.mq-opt')].map(e=>Math.round(e.getBoundingClientRect().top)).join()); ok(y0===y1,`${name} ${dir}: cevapta hiçbir şey yerinden oynamaz`,[y0,y1]); await m.waitForTimeout(150); r=await tas(); ok(!r.length&&await m.evaluate(()=>{const s=document.getElementById('mc-slot'),q=g().currentQuestion; return s.classList.contains('pic')?!document.querySelector('.gone'):!!s.textContent}),`${name} ${dir}: yapışan pul sığar ya da anlam listede kalır`,r); await m.screenshot({path:OUT+`mc_${name}_${dir}_d.png`});
      await m.evaluate(()=>{const x=g();x.locked=false;x.answered=null;x.render();}); await m.waitForTimeout(450);
      await m.evaluate(()=>pick(false)); await m.waitForSelector('#mc3d-continue'); await m.waitForTimeout(350); r=await fit(); ok(!r.some(x=>/düğme|mq-in/.test(x)),`${name} ${dir}: açıklamada Devam görünür`,r); console.log('INFO',JSON.stringify(r)); await m.screenshot({path:OUT+`mc_${name}_${dir}_y.png`});
    }
    ok(m.errs.length===0,name+': sayfa hatası yok',m.errs); await m.close();
  }
  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  // Dar telefon ve büyük yazı: uzun sözcük harften bölünmez, küçülür; cümledeki nokta boşluktan ayrılıp alt satıra düşmez
  { const d=await page(b,{viewport:{width:360,height:640}}); await login(d,'ayse','Ayse12345'); await d.waitForFunction(()=>WordStore.words.length>20); await d.addStyleTag({content:':root{font-size:130% !important}'});
    const r=await d.evaluate(async()=>{launchGame('multiple-choice'); currentGameInstance.start(); await new Promise(r=>setTimeout(r,300)); const h=document.querySelector('.mq-word h1'), out=[]; for(const s of ['concerning','throughout','notwithstanding','straightforwardness']){h.textContent=s; currentGameInstance.fit(); const t=document.createRange(); t.selectNodeContents(h.firstChild); out.push([s,new Set([...t.getClientRects()].map(x=>Math.round(x.top))).size,h.scrollWidth<=h.clientWidth+1]);} closeGame(); const e=document.createElement('p'); e.innerHTML=gapHtml('see a _.','<i></i>')+gapHtml('<b>_</b> ok','<i></i>'); return {out,bir:e.querySelector('span').innerHTML,b:e.querySelectorAll('b').length,i:e.querySelectorAll('i').length};});
    ok(r.out.every(x=>x[1]===1&&x[2])&&r.bir==='<i></i>.'&&r.b===0&&r.i===2,'uzun sözcük bölünmez, nokta boşluğun yanında kalır',r); await d.context().close(); }
  // Ekran okuyucu: odak boşa düşmez (kart, soru, dönüş), işaret cevaptan önce yok, sonra adda yazar
  { const d=await page(b,{viewport:{width:390,height:760}}); await login(d,'ayse','Ayse12345'); await d.waitForFunction(()=>WordStore.words.length>20);
    const r=await d.evaluate(async()=>{const bek=(n)=>new Promise(r=>setTimeout(r,n)), at=()=>document.activeElement, out={};
      launchGame('flashcards'); out.ayar=at().tagName; currentGameInstance.settings.dir='en-tr'; currentGameInstance.startDeck(); const f=currentGameInstance; out.kelime=at().textContent===f.entry.word.en;
      f.turn(); await bek(400); out.anlam=at().classList.contains('kd-list')&&f.isFlipped; f.next(); await bek(600); out.yeni=at().textContent===f.entry.word.en&&!f.isFlipped;
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true})); await bek(400); out.bosluk=f.isFlipped; out.cizgi=getComputedStyle(at()).outlineStyle;
      closeGame(); await bek(100); out.donus=at().tagName==='H1'&&!!at().closest('.hs-page');
      const dugme=document.getElementById('hs-start')||document.querySelector('.hs button'); dugme.focus(); launchGame('multiple-choice'); currentGameInstance.start(); await bek(300); const g=currentGameInstance, q=g.currentQuestion, o=[...document.querySelectorAll('.mq-opt')];
      out.soru=at().tagName; out.once=!document.querySelector('.mq-opt .mq-sr'); const y=q.options.findIndex(x=>!x.isCorrect), dg=q.options.findIndex(x=>x.isCorrect); g._handleAnswer(o[y]); out.dogru=o[dg].textContent; out.yanlis=o[y].textContent; out.isaretli=o.filter(x=>x.querySelector('.mq-sr')).length; out.boy=Math.max(...o.map(x=>x.scrollWidth-x.clientWidth)); closeGame(); return out;});
    ok(r.ayar==='H1'&&r.kelime&&r.anlam&&r.yeni&&r.bosluk&&r.cizgi==='none'&&r.donus&&r.soru==='H1'&&r.once&&/, doğru cevap$/.test(r.dogru)&&/, seçtiğiniz, yanlış$/.test(r.yanlis)&&r.isaretli===2&&r.boy<=1,'ekran okuyucu: odak yazıda kalır, işaret cevaptan sonra okunur',r); await d.context().close(); }
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
