// Zorlu Kelimeler (.mq + WkCard): kart, listeden çıkarma, bitiş ekranları; ilerleme kaydı YAZMAZ.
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
  await fetch('http://localhost:'+process.env.PORT+'/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+L.token},body:JSON.stringify({action:'library_import',entries:dict.slice(0,400)})});
  await post('register',{username:'ayse',password:'Ayse12345',email:'a@x.com'});
  const p=await page(b,Object.assign({},devices['iPhone 13'],{serviceWorkers:'block'})); await login(p,'ayse','Ayse12345'); await p.waitForFunction(()=>WordStore.words.length>=300); p.setDefaultTimeout(9000);
  const G=(f,a)=>p.evaluate(f,a), tik=async s=>{await p.waitForTimeout(450); await p.click(s);};
  await G(()=>{WordProgress.flush=async()=>{}; window.LOG=[]; const R=WordProgress.record; WordProgress.record=function(...a){LOG.push(a[1]);return R.apply(this,a);};
    window.hard=(n)=>{WordStore.getDistractorPool().forEach((w,i)=>w.wrongCount=i<n?2:0);}; window.txt=()=>document.getElementById('game-stage').textContent; hard(3); launchGame('difficult-words');});
  await p.waitForSelector('#diff-main-btn');
  let r=await G(()=>{const g=currentGameInstance,c=document.getElementById('wk-card'); return {n:g.deck.length,no:document.querySelector('.mq-no').textContent,main:document.getElementById('diff-main-btn').textContent,back:c.querySelector('.wk-back').inert,prev:document.getElementById('diff-prev-btn').disabled,blame:/yanlış/i.test(txt()),level:!!c.dataset.level,head:document.getElementById('active-game-title').textContent};});
  ok(r.n===3&&r.no==='1/3'&&r.main==='Anlamını gör'&&r.back&&r.prev&&!r.blame&&r.level,'ön yüz: 1/3, "Anlamını gör", yanlış sayısı yazılmaz',r);
  await tik('#diff-main-btn'); await p.click('#diff-main-btn');
  r=await G(()=>{const g=currentGameInstance,c=document.getElementById('wk-card'); return {i:g.currentIndex,back:!c.querySelector('.wk-back').inert,tr:c.querySelector('.wk-means').textContent.replace(/\u2060/g,'')===WkCard.short(g.word.tr).lines.join(''),syn:!!c.querySelector('.wk-syn,.learned-hard-btn'),main:document.getElementById('diff-main-btn').textContent};});
  ok(r.i===0&&r.back&&r.tr&&!r.syn&&r.main==='Sonraki','arka yüz: kısa anlam, eş anlamlı yok; çift dokunuş kartı atlatmaz',r);
  await tik('#diff-main-btn'); r=await G(()=>[currentGameInstance.currentIndex,document.querySelector('.mq-no').textContent]); ok(r[0]===1&&r[1]==='2/3','"Sonraki" ilerler',r);
  await tik('#diff-prev-btn'); ok(await G(()=>currentGameInstance.currentIndex===0),'"Önceki" döner');
  await tik('#diff-main-btn'); await tik('#diff-main-btn');   // 2. karta
  await p.waitForTimeout(450);
  r=await G(()=>{window.W2=currentGameInstance.word; window.W3=currentGameInstance.deck[2]; return W2.en;}); await p.click('#diff-mastered-btn'); await p.click('#diff-mastered-btn');
  r=await G(()=>{const g=currentGameInstance; return {n:g.deck.length,i:g.currentIndex,next:g.word===W3,out:!WordStore.isDifficultWord(W2),three:WordStore.getDifficultWords().length,toast:[...document.querySelectorAll('.toast')].map(t=>t.textContent.trim()).join('|'),no:document.querySelector('.mq-no').textContent,en:W2.en};});
  ok(r.n===2&&r.i===1&&r.next&&r.out&&r.three===2&&r.no==='2/2'&&r.toast.includes('Kelime zorlu listenizden çıkarıldı.')&&!r.toast.includes(r.en),'listeden çıkarılır, sıradaki gelir, çift dokunuş ikinciyi çıkarmaz, bildirim kelimeyi yazmaz',r);
  await p.click('.toast button'); r=await G(()=>({n:currentGameInstance.deck.length,back:currentGameInstance.word===W2,hard:WordStore.isDifficultWord(W2),c:W2.wrongCount,toast:!!document.querySelector('.toast')}));
  ok(r.n===3&&r.back&&r.hard&&r.c===2&&!r.toast,'"Geri al": kelime listeye ve desteye döner',r);
  await tik('#diff-mastered-btn'); ok(await G(()=>currentGameInstance.deck.length===2&&!WordStore.isDifficultWord(W2)),'yeniden çıkarılabilir');
  await G(()=>{const w=currentGameInstance.word,d=document.createElement('div'); d.innerHTML=hardWordLearnButtonHtml(w); document.body.append(d); window.B=d.querySelector('button'); B.click(); window.N1=[WordStore.isDifficultWord(w),B.style.display]; document.querySelector('.toast button').click(); window.N2=[WordStore.isDifficultWord(w),B.style.display]; d.remove();});
  r=await G(()=>[N1,N2]); ok(!r[0][0]&&r[0][1]==='none'&&r[1][0]&&r[1][1]==='','"Bunu Öğrendim" de geri alınır',r);
  await tik('#diff-main-btn'); await tik('#diff-main-btn');
  r=await G(()=>txt()); ok(/Hepsine baktınız\./.test(r),'son karttan sonra sakin bitiş',r);
  await tik('#diff-review-btn'); ok(await G(()=>currentGameInstance.constructor.name==='ReviewCenterGame'),'"Günlük tekrara geç"');
  await G(()=>{closeGame(); hard(1); launchGame('difficult-words');}); await tik('#diff-mastered-btn');
  ok(await G(()=>/Zorlu listeniz boş\./.test(txt())),'son kelime çıkarılınca "Zorlu listeniz boş."'); await tik('#diff-home-btn'); ok(await G(()=>!currentGameInstance),'"Bitir" oyunu kapatır');
  ok(await G(()=>LOG.length===0),'hiçbir ilerleme kaydı yazılmaz');
  // Küçük telefonlar ve büyük yazı
  for(const [w,h] of [[320,568],[360,640],[390,780]]) for(const root of [0,21]) {
    await p.setViewportSize({width:w,height:h}); const bad=[];
    for(const scr of ['front','back','end','empty']) {
      await G(([scr,root])=>{document.documentElement.style.fontSize=root?root+'px':''; closeGame(); const all=WordStore.getDistractorPool(); const long=[...all].sort((a,b)=>b.tr.length-a.tr.length)[0]; all.forEach(x=>x.wrongCount=0); if(scr!=='empty')long.wrongCount=3; launchGame('difficult-words'); if(scr==='back')currentGameInstance._flip(); if(scr==='end'){currentGameInstance.currentIndex=1; currentGameInstance.render();}},[scr,root]);
      await p.waitForTimeout(600);
      const r=await G(()=>{const R=document.getElementById('mq'),out=[],box=e=>e.getBoundingClientRect();
        if(document.documentElement.scrollWidth>innerWidth) out.push('sayfa taşar');
        R.querySelectorAll('button').forEach(b=>{if(b.closest('[inert]'))return; const r=box(b); if(r.width<43.5||r.height<43.5) out.push('küçük '+(b.id||b.className)); if(r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1) out.push('dışarıda '+(b.id||b.className)); if(b.scrollWidth>b.clientWidth+1) out.push('kesik '+b.textContent);});
        const k=[...R.children].filter(e=>box(e).height&&!e.classList.contains('wk-scene')); k.forEach((e,i)=>{if(i&&box(e).top<box(k[i-1]).bottom-1) out.push('üst üste '+e.className);});
        const c=document.getElementById('wk-card'),s=document.getElementById('wk-scene'); if(c){const a=box(c),z=box(s); if(a.top<z.top-1||a.bottom>z.bottom+1) out.push('kart taşar'); if(z.height<200) out.push('kart alanı dar '+Math.round(z.height));}
        return out;});
      if(r.length) bad.push([scr,r]);
    }
    ok(!bad.length,`${w}x${h}${root?' 21px yazı':''}: Zorlu ekranları sığar`,bad);
  }
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?fails+' HATA':'TAMAM'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
