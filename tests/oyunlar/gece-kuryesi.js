const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
async function setup(b,opts){const ctx=await b.newContext(opts); const page=await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await page.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.classList.add('hidden');});
  return {page,errs};}
(async()=>{
  const b=await chromium.launch();
  const {page,errs}=await setup(b,{viewport:{width:1000,height:950}});
  await page.evaluate(()=>{localStorage.removeItem('time_attack_mode_v1'); launchGame('time-attack');}); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>document.querySelectorAll('.ta-mode').length===2 && /Klasik/.test(document.querySelector('.ta-mode.bg-red-500').textContent)),'Zamana Karşı: mod seçimi, varsayılan Klasik');
  await page.click('.ta-mode[data-mode="courier"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>localStorage.getItem('time_attack_mode_v1')==='courier' && /Neon çatılarda/.test(document.getElementById('game-stage').innerText)),'Gece Kuryesi modu seçildi ve hatırlanıyor');
  await page.screenshot({path:OUT+'nc_select.png'});
  await page.click('.ta-dur[data-duration="60"]'); await page.waitForFunction(()=>currentGameInstance&&currentGameInstance.phase==='play',null,{timeout:20000}); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>!!currentGameInstance.scene3d && currentGameInstance.canvas.getContext && !!document.querySelector('#nc-wrap canvas')),'3D sahne (WebGL) açıldı');
  const s1=await page.evaluate(()=>{const g=currentGameInstance; return {cls:g.constructor.name, phase:g.phase, canvas:!!document.getElementById('nc-canvas'), lanes:document.querySelectorAll('.nc-lane').length, word:document.getElementById('nc-word').textContent, opts:g.q.options.map(o=>o.text), corr:g.q.options.filter(o=>o.correct).length, wtr:g.q.word.tr, wen:g.q.word.en, dir:g.q.dir, header:document.getElementById('game-title')?document.getElementById('game-title').textContent:''};});
  ok(s1.cls==='NightCourierGame'&&s1.phase==='play'&&s1.canvas&&s1.lanes===3,'3-2-1 sonrası koşu başladı: canvas + 3 şerit kartı',s1);
  ok(s1.corr===1&&s1.opts.includes(s1.dir==='en-to-tr'?s1.wtr:s1.wen),'tam 1 doğru şık; doğru şık TÜM anlamlarıyla',s1);
  const t0=await page.evaluate(()=>currentGameInstance.timeLeftMs()); await page.waitForTimeout(1000);
  const t1=await page.evaluate(()=>currentGameInstance.timeLeftMs());
  ok(t0-t1>800&&t0-t1<1300,'sayaç Date.now ile ilerliyor ('+(t0-t1)+' ms)');
  const z0=await page.evaluate(()=>currentGameInstance.gate.z);
  ok(z0<120&&z0>60,'kapı yaklaşıyor (z='+z0.toFixed(1)+')');
  await page.screenshot({path:OUT+'nc_run.png'});
  // klavye: şerit değiştir → doğru şeride geç, kapı geçsin
  const ci=await page.evaluate(()=>currentGameInstance.q.options.findIndex(o=>o.correct));
  await page.keyboard.press(String(ci+1)); await page.waitForTimeout(100);
  ok(await page.evaluate((ci)=>currentGameInstance.lane===ci && document.querySelectorAll('.nc-lane')[ci].classList.contains('ring-2'),ci),'1-3 tuşu şeride geçiriyor, kart vurgulanıyor');
  await page.evaluate(()=>{currentGameInstance.obstacles=[]; currentGameInstance.gate.z=0.5;}); await page.waitForTimeout(300);
  const s2=await page.evaluate(()=>({score:currentGameInstance.score, combo:currentGameInstance.combo, correct:currentGameInstance.correctCount, asked:currentGameInstance.asked}));
  ok(s2.correct===1&&s2.combo===1&&s2.score>=10&&s2.asked===2,'doğru kapı: puan + seri, yeni kapı geldi',s2);
  // yanlış
  const w=await page.evaluate(()=>{const g=currentGameInstance; g.obstacles=[]; const wi=g.q.options.findIndex(o=>!o.correct); g.lane=wi; g.vis=wi; const r={en:g.q.word.en,tr:g.q.word.tr,id:g.q.word.id,left:g.timeLeftMs()}; g.gate.z=0.3; return r;});
  await page.waitForTimeout(250);
  const s3=await page.evaluate(()=>({rev:currentGameInstance.revealing, fb:document.getElementById('nc-feedback').textContent, left:currentGameInstance.timeLeftMs(), missed:currentGameInstance.missed.size, combo:currentGameInstance.combo, correctBtn:document.querySelectorAll('.nc-lane.correct').length, wrongBtn:document.querySelectorAll('.nc-lane.wrong').length}));
  ok(s3.rev&&s3.fb.includes(w.tr)&&s3.fb.includes(w.en)&&s3.missed===1&&s3.combo===0,'yanlış kapı: doğru cevap tüm anlamıyla gösteriliyor, seri sıfır',s3);
  ok(w.left-s3.left>2700&&w.left-s3.left<3600&&s3.correctBtn===1&&s3.wrongBtn===1,'−3 sn ceza, doğru/yanlış kartlar işaretli ('+(w.left-s3.left)+')',s3);
  const p1=await page.evaluate(()=>currentGameInstance.timeLeftMs()); await page.waitForTimeout(700);
  ok(await page.evaluate((p1)=>currentGameInstance.timeLeftMs()===p1,p1),'gösterim sırasında sayaç duruyor');
  await page.screenshot({path:OUT+'nc_wrong.png'});
  await page.waitForTimeout(900); ok(await page.evaluate(()=>currentGameInstance.revealing&&/Senin seçtiğin/.test(document.getElementById('nc-feedback').textContent)),'kurye: yanlışta Devam beklenir'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>!currentGameInstance.revealing && currentGameInstance.asked===3 && currentGameInstance.retryQueue.length===1),'Devam sonrası yeni kapı; kaçırılan kelime tekrar kuyruğunda');
  // aynı kelime tekrar yanlış → recordMistake 1 kez
  const rm=await page.evaluate(()=>{let n=0; const orig=WordStore.recordMistake; WordStore.recordMistake=function(){n++;return orig.apply(this,arguments)}; const g=currentGameInstance; const w=[...g.missed.values()][0]; g.q.word=w; g.q.resolved=false; g.obstacles=[]; g.lane=g.q.options.findIndex(o=>!o.correct); g.vis=g.lane; g.resolveGate(); WordStore.recordMistake=orig; return n;});
  ok(rm===0,'aynı kelime turda ikinci kez yanlış → tekrar kaydedilmez',rm);
  await page.waitForTimeout(300); await page.click('#nc-continue'); await page.waitForTimeout(100);
  // engel: baca, zıplamadan çarp → −2 sn; zıplayınca +3
  const ob=await page.evaluate(async()=>{const g=currentGameInstance; g.gate.z=110; g.obstacles=[{z:0.4,lane:g.lane,type:'chimney',done:false}]; const l0=g.timeLeftMs(); await new Promise(r=>setTimeout(r,200)); const hit=l0-g.timeLeftMs();
    g.obstacles=[{z:0.5,lane:g.lane,type:'line',done:false}]; g.slide(); const s0=g.score; await new Promise(r=>setTimeout(r,500)); return {hit, dodge:g.score-s0};});
  ok(ob.hit>1800&&ob.hit<2500&&ob.dodge===3,'baca çarpması −2 sn; ip altından eğilince +3',ob);
  // dokunma ile şerit
  const box=await page.locator('#nc-canvas').boundingBox();
  await page.mouse.click(box.x+box.width*0.9, box.y+box.height*0.7); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>currentGameInstance.lane===2),'canvas sağına dokunma → sağ şerit');
  await page.mouse.move(box.x+box.width*0.8,box.y+box.height*0.7); await page.mouse.down(); await page.mouse.move(box.x+box.width*0.4,box.y+box.height*0.7,{steps:4}); await page.mouse.up(); await page.waitForTimeout(80);
  ok(await page.evaluate(()=>currentGameInstance.lane===1),'sola kaydırma → bir şerit sola');
  await page.click('.nc-lane[data-lane="0"]'); ok(await page.evaluate(()=>currentGameInstance.lane===0),'şerit kartına dokunma → o şerit');
  // duraklat
  await page.keyboard.press('p'); const pl=await page.evaluate(()=>currentGameInstance.timeLeftMs()); const pz=await page.evaluate(()=>currentGameInstance.gate.z); await page.waitForTimeout(500);
  ok(await page.evaluate(([pl,pz])=>currentGameInstance.paused&&currentGameInstance.timeLeftMs()===pl&&currentGameInstance.gate.z===pz,[pl,pz]),'duraklatma: sayaç ve dünya duruyor');
  await page.click('#nc-resume'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>!currentGameInstance.paused),'devam et');
  // bitiş
  await page.evaluate(()=>{currentGameInstance.endTime=Date.now()+50;}); await page.waitForTimeout(400);
  const end=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(await page.evaluate(()=>!currentGameInstance.scene3d && !document.querySelector('#game-stage canvas')),'bitişte WebGL sahnesi serbest bırakıldı');
  ok(/Teslimat Bitti/.test(end)&&end.includes(w.tr)&&/Kaçırdığın kelimeler \(1\)/.test(end),'bitiş: kaçırılanlar tüm anlamlarıyla, kelime başına 1 kez',end.slice(0,250));
  ok(await page.evaluate(()=>{const b=JSON.parse(localStorage.getItem('night_courier_best_v1')||'{}'); return b[60]>0;}),'rekor süre bazlı kaydedildi');
  await page.screenshot({path:OUT+'nc_end.png'});
  await page.click('#nc-change'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>currentGameInstance instanceof TimeAttackGame && currentGameInstance.mode==='courier' && /Rekor/.test(document.getElementById('game-stage').innerText)),'Süre/Mod Değiştir → seçim ekranı, Kurye rekoru görünüyor');
  await page.click('.ta-mode[data-mode="classic"]'); await page.click('.ta-dur[data-duration="30"]'); await page.waitForTimeout(2400);
  ok(await page.evaluate(()=>currentGameInstance instanceof TimeAttackGame && currentGameInstance.phase==='play' && document.querySelectorAll('#ta-options .game-option-btn').length===4),'Klasik mod hâlâ çalışıyor');
  await page.evaluate(()=>closeGame());
  // kapatma: rAF/dinleyici sızıntısı yok
  const leak=await page.evaluate(async()=>{launchGame('night-courier'); await new Promise(r=>setTimeout(r,100)); const ta=currentGameInstance; const isTA=ta instanceof TimeAttackGame; ta.mode='courier'; ta.stage.querySelector('.ta-dur[data-duration="30"]').click(); for(let i=0;i<100&&currentGameInstance.phase!=='play';i++) await new Promise(r=>setTimeout(r,150)); const g=currentGameInstance; closeGame(); const z=g.gate&&g.gate.z; await new Promise(r=>setTimeout(r,300)); return {isTA, stopped:g.phase==='destroyed'&&(!g.gate||g.gate.z===z), listeners:g.listeners.length, scene:g.scene3d, canvases:document.querySelectorAll('#game-stage canvas').length};});
  ok(leak.isTA&&leak.stopped&&leak.listeners===0&&leak.scene===null,'GAMES[night-courier] seçim ekranına gider; kapatınca döngü + dinleyiciler temizlenir',leak);
  ok(errs.length===0,'sayfa hatası yok',errs);
  // telefon
  const m=await setup(b,{...require('playwright').devices['iPhone 13']});
  await m.page.evaluate(()=>{localStorage.setItem('time_attack_mode_v1','courier'); launchGame('time-attack');}); await m.page.waitForTimeout(300);
  await m.page.click('.ta-dur[data-duration="60"]'); await m.page.waitForFunction(()=>currentGameInstance&&currentGameInstance.phase==='play',null,{timeout:20000}); await m.page.waitForTimeout(1500);
  await m.page.evaluate(()=>{window.scrollTo(0, document.getElementById('nc-bar').getBoundingClientRect().top+window.scrollY-8); document.body.scrollLeft=0; document.documentElement.scrollLeft=0;}); await m.page.waitForTimeout(300);
  await m.page.screenshot({path:OUT+'nc_phone.png'});
  const vis=await m.page.evaluate(()=>{const l=[...document.querySelectorAll('.nc-lane')]; return {fit:l.every(x=>x.getBoundingClientRect().bottom<=window.innerHeight), ov:document.documentElement.scrollWidth<=window.innerWidth+1, h:window.innerHeight, bottoms:l.map(x=>Math.round(x.getBoundingClientRect().bottom))};});
  ok(vis.fit&&vis.ov,'telefonda kelime + koşu + 3 şerit kartı tek ekranda, yatay taşma yok',vis);
  ok(m.errs.length===0,'telefonda sayfa hatası yok',m.errs);
  await b.close();
  console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
