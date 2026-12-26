const {chromium,devices}=require('playwright');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
// Ses efekti yoktur (kullanıcı kararı); tek ses kelime okunuşudur ve önce Amerikan sesiyle okunur
(async()=>{
  const b=await chromium.launch(), ctx=await b.newContext({...devices['iPhone 13']}), p=await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await p.addInitScript(()=>{window.__ses=[]; for(const k of ['AudioContext','webkitAudioContext']) if(window[k]) window[k]=class{constructor(){window.__ses.push(k);}}; const o=HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play=function(){window.__ses.push('audio'); return o.call(this);};});
  await p.goto('http://localhost:'+process.env.PORT+'/'); await p.waitForTimeout(500);
  await p.fill('#gate-username','owner'); await p.fill('#gate-password','1234'); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.close();});
  await p.waitForTimeout(200);
  // Hiçbir yerde efekt üretilmez: tarayıcının ses üreticisi ve <audio> hiç çağrılmamalı
  ok(await p.evaluate(()=>typeof AudioService.playSfx==='undefined'&&!document.getElementById('sfx-toggle')),'efekt kodu ve "Ses efektleri" anahtarı yok');
  for(const id of ['flashcards','multiple-choice','fill-blanks','review-center','matching','word-wheel','time-attack','step-by-step-lessons','level-test','twin-bridge']){
    await p.evaluate(i=>launchGame(i),id); await p.waitForTimeout(700);
    for(let n=0;n<8;n++){ await p.evaluate(()=>{const b=[...document.querySelectorAll('#game-play-view button, #game-stage button')].filter(x=>x.offsetParent&&!x.disabled&&!x.closest('[inert]')&&!/Çık|Geri|kapat/i.test(x.getAttribute('aria-label')||x.textContent)); const m=b.filter(x=>x.matches('.mq-opt,.mt-card')); (m[0]||b[b.length-1])?.click();}); await p.waitForTimeout(250); }
    await p.evaluate(()=>closeGame()); await p.waitForTimeout(200);
  }
  const used=await p.evaluate(()=>window.__ses);
  ok(used.length===0,'on oyunda düğme, cevap ve geçişler ses çıkarmaz',used);
  // Okuma sesi
  const v=await p.evaluate(()=>{const say=[]; const mk=(l)=>l.map(lang=>({lang,name:lang})); let list; Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},getVoices:()=>list,speak:u=>say.push(u.__v)}});
    window.SpeechSynthesisUtterance=function(t){this.text=t; Object.defineProperty(this,'voice',{set(x){this.__v=x.lang;}});}; for(list of [mk(['tr-TR','en-AU','en-GB','en-US']),mk(['en_IN','en_US']),mk(['en-AU','en-GB']),mk(['en-AU']),mk(['tr-TR'])]) AudioService.speak('a'); return say;});
  ok(v[0]==='en-US'&&v[1]==='en_US'&&v[2]==='en-GB'&&v[3]==='en-AU'&&v[4]===undefined,'kelime önce Amerikan, yoksa İngiliz sesiyle okunur',v);
  ok(!errs.length,'sayfa hatası yok',errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
