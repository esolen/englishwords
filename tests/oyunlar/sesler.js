const {chromium,devices}=require('playwright');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
// Ses efektleri: yumuşak, kırpılmayan, kısa; anahtar cihazda saklanır; kelime Amerikan sesiyle okunur
(async()=>{
  const b=await chromium.launch(), ctx=await b.newContext({...devices['iPhone 13']}), p=await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await p.goto('http://localhost:'+process.env.PORT+'/'); await p.waitForTimeout(500);
  await p.fill('#gate-username','owner'); await p.fill('#gate-password','1234'); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.close();});
  await p.waitForTimeout(200);
  // Uygulamanın kendi koduyla kayda alınır, dalga ölçülür
  const m=await p.evaluate(async()=>{const out={}; for(const [k,notes] of Object.entries(AudioService.NOTES)){ const c=new OfflineAudioContext(1,44100*1.5,44100); notes.forEach(n=>AudioService._strike(c,c.destination,0.005,n)); const d=(await c.startRendering()).getChannelData(0);
    let peak=0,last=0,step=0; for(let i=1;i<d.length;i++){const v=Math.abs(d[i]); if(v>peak)peak=v; if(v>0.002)last=i; const s=Math.abs(d[i]-d[i-1]); if(s>step)step=s;} out[k]={peak:+peak.toFixed(3),sure:+(last/44100).toFixed(2),step:+step.toFixed(3),low:Math.min(...notes.map(n=>n[1]))};} return out;});
  console.log(JSON.stringify(m));
  ok(['click','pop','correct','wrong','win'].every(k=>m[k]&&m[k].peak>0.02&&m[k].peak<0.4),'beş ses de duyulur, hiçbiri patlamaz',m);
  ok(Object.values(m).every(x=>x.step<0.1),'çıt sesi yok (dalgada ani sıçrama yok)',m);
  ok(m.click.peak<m.correct.peak/2&&m.click.sure<=0.08,'düğme sesi en kısık ve en kısa',m);
  ok(m.wrong.peak<=m.correct.peak&&m.wrong.sure<0.5&&m.win.sure<1.2,'yanlış sesi doğrudan yüksek değil; sesler kısa',m);
  ok(Object.values(m).every(x=>x.low>=330),'telefon hoparlörünün duyuramayacağı kalın nota yok',m);
  ok(await p.evaluate(async()=>/playSfx\('(\w+)'/.test('') || [...(await (await fetch('app.js')).text()).matchAll(/playSfx\(([^)]*)\)/g)].flatMap(x=>[...x[1].matchAll(/'(\w+)'/g)].map(y=>y[1])).filter(k=>!['ok','bad'].includes(k)).every(k=>AudioService.NOTES[k])),'uygulamada istenen her sesin karşılığı var');
  // Anahtar
  await p.evaluate(()=>HomeScreen.go('ben')); await p.evaluate(()=>document.getElementById('sfx-toggle').click());
  ok(await p.evaluate(()=>AudioService.sfxEnabled===false),'anahtar sesi kapatır');
  await p.reload(); await p.waitForTimeout(1200); await p.evaluate(()=>HomeScreen.go('ben')); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>AudioService.sfxEnabled===false&&!document.getElementById('sfx-toggle').checked),'kapatılan ses yeniden açılışta da kapalı');
  ok(await p.evaluate(()=>{let n=0; const o=AudioService._strike; AudioService._strike=()=>n++; AudioService.playSfx('win'); AudioService.setSfx(true); AudioService.playSfx('win'); AudioService.playSfx('yok'); AudioService._strike=o; return n===AudioService.NOTES.win.length;}),'kapalıyken çalmaz, açılınca çalar, bilinmeyen ses hata vermez');
  // Okuma sesi
  const v=await p.evaluate(()=>{const say=[]; const mk=(l)=>l.map(lang=>({lang,name:lang})); let list; Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},getVoices:()=>list,speak:u=>say.push(u.__v)}});
    window.SpeechSynthesisUtterance=function(t){this.text=t; Object.defineProperty(this,'voice',{set(x){this.__v=x.lang;}});}; for(list of [mk(['tr-TR','en-AU','en-GB','en-US']),mk(['en_IN','en_US']),mk(['en-AU','en-GB']),mk(['en-AU']),mk(['tr-TR'])]) AudioService.speak('a'); return say;});
  ok(v[0]==='en-US'&&v[1]==='en_US'&&v[2]==='en-GB'&&v[3]==='en-AU'&&v[4]===undefined,'kelime önce Amerikan, yoksa İngiliz sesiyle okunur',v);
  ok(!errs.length,'sayfa hatası yok',errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
