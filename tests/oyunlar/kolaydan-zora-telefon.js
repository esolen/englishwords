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



  const spy=(x=p)=>x.evaluate(()=>{window.LOG=[]; if(!window._sp){window._sp=1; const m=WordStore.recordMistake.bind(WordStore),k=WordStore.recordSuccess.bind(WordStore); WordStore.recordMistake=(...a)=>{LOG.push(['bad',a[0],a[2]||'']);return m(...a)}; WordStore.recordSuccess=(...a)=>{LOG.push(['ok',a[0],a[2]||'']);return k(...a)};}
    window.g=()=>currentGameInstance; window.pick=(ok)=>{const G=g(); G.answer(G.q.options.findIndex(o=>o.ok===ok));}; window.txt=()=>document.getElementById('game-stage').textContent;});
  const phase=(f,x=p)=>x.waitForFunction(f=>currentGameInstance&&currentGameInstance.phase===f,f,{timeout:9000});
  const quiz=async(wrongs,x=p)=>{ for(let n=0;n<30;n++){ const st=await x.evaluate(()=>[g().phase,g().index]); if(st[0]!=='quiz')break; await x.evaluate((ok)=>{pick(ok); g().waiting=true; g().next();}, !(st[1]<10&&wrongs.includes(st[1]))); } await phase('result',x); };
  await spy();
  // Görünen ekranda: ana düğme görünür, yazı kesilmez, düğmeler üst üste binmez ve en az 44px, yatay taşma yok
  const denetle=(x)=>x.evaluate(()=>{const v=document.getElementById('mq'),out=[]; if(!v)return ['çerçeve yok']; const R=e=>e.getBoundingClientRect(), vis=e=>e.getClientRects().length>0&&!e.closest('[inert]');
    v.querySelectorAll('.wk-main,.mq-main').forEach(m=>{if(vis(m)&&(R(m).top<0||R(m).bottom>innerHeight+1))out.push('ana düğme dışarıda '+m.id)});
    v.querySelectorAll('h1,h2,button,.ls-name,.ls-count,.wk-word,.wk-mean,.mq-right').forEach(e=>{if(vis(e)&&e.clientWidth&&e.scrollWidth>e.clientWidth+1)out.push('yazı kesik '+(e.id||e.className||e.tagName))});
    v.querySelectorAll('.mq-word,.mq-opts').forEach(e=>{if(e.scrollHeight>e.clientHeight+1)out.push('sığmıyor '+e.className)});
    const bs=[...v.querySelectorAll('button')].filter(e=>vis(e)&&!e.closest('.mq-page,.mq-opts,.wk-body'));
    bs.forEach((a,i)=>{const r=R(a); if(r.height<43.5)out.push('küçük düğme '+(a.id||a.className)); bs.slice(i+1).forEach(c=>{const q=R(c); if(r.left<q.right-1&&q.left<r.right-1&&r.top<q.bottom-1&&q.top<r.bottom-1)out.push('üst üste '+(a.id||a.className)+' / '+(c.id||c.className))})});
    if(document.documentElement.scrollWidth>innerWidth)out.push('yatay taşma'); return out;});
  const tour=async(x,t,size)=>{ const kotu=[]; const sh=async n=>{await x.waitForTimeout(450); const r=await denetle(x); if(r.length)kotu.push(n+': '+r.slice(0,4).join(', ')); await x.screenshot({path:OUT+t+n+'.png'});};
    await x.evaluate(()=>launchGame('step-by-step-lessons')); await phase('map',x); await x.evaluate(()=>{g()._setLevels(g().levels.map((l,i)=>({...l,done:[l.total,Math.round(l.total*.6),Math.round(l.total*.2),0,0][i]})),2); g().level=2; g()._renderMap();}); await sh('map');
    await x.evaluate(()=>g().startLesson(2)); await phase('cards',x); await x.evaluate(()=>{const i=g().deck.findIndex(d=>SentenceBank.get(d.word)); if(i>0)g().cardIndex=i; g()._renderCard();}); await sh('card'); await x.keyboard.press(' '); await sh('back');
    await x.evaluate(()=>{const d=g().deck[g().cardIndex]; d.word={...d.word,en:'responsibility',tr:'sorumluluk, yükümlülük; mesuliyet, görev bilinci, hesap verme zorunluluğu, üstlenilen iş (çoğul: responsibilities), güvenilirlik'}; g()._renderCard(); g()._flip();}); await sh('back_uzun');
    await x.evaluate(()=>{const W=WordStore.getAllWords().filter(w=>SentenceBank.get(w)); while(g().lessonWords.filter(w=>SentenceBank.get(w)).length<2) g().lessonWords[g().lessonWords.findIndex(w=>!SentenceBank.get(w))]=W[Math.floor(Math.random()*W.length)]; g().startQuiz(); g().queue.sort((a,b)=>(b.kind==='sentence')-(a.kind==='sentence')); g()._ask();}); await sh('q1'); await x.evaluate(()=>pick(true)); await sh('ok'); await x.evaluate(()=>g().next()); await x.evaluate(()=>{pick(false)}); await x.waitForTimeout(500); await sh('bad');
    await x.evaluate(()=>{g().next(); g().queue[g().index].kind='en-tr'; g()._ask();}); await sh('q2'); await x.evaluate(()=>{pick(false)}); await x.waitForTimeout(500); await sh('bad_anlam'); await x.evaluate(()=>{g().next(); g().queue[g().index].kind='tr-en'; g()._ask();}); await sh('q3');
    // bankadaki en uzun cümle: soru ve doğru cevap ekranı kesilmeden sığar
    await x.evaluate(()=>{const uz=w=>Math.max(...[...Array(6)].map(()=>SentenceBank.get(w).text.length)); const w=WordStore.getAllWords().filter(w=>SentenceBank.get(w)).map(w=>[uz(w),w]).sort((a,b)=>b[0]-a[0])[0][1]; g().queue[g().index]={word:w,repeat:false,kind:'sentence'}; g()._ask();}); await sh('uzun_cumle'); await x.evaluate(()=>pick(true)); await sh('uzun_cumle_ok');
    for(let i=0;i<25;i++){ await x.evaluate(()=>{const ws=WordStore.getAllWords(); const w=ws[Math.floor(Math.random()*ws.length)]; g().queue[g().index]={word:w,repeat:false,kind:SentenceBank.get(w)?'sentence':Math.random()<.5?'en-tr':'tr-en'}; g()._ask();}); const r=await denetle(x); if(r.length){kotu.push('rastgele '+i+': '+r.slice(0,4).join(', ')+' / '+await x.evaluate(()=>g().q.word.en)); break;} }
    await x.evaluate(()=>{const G=g(); G.score=9; G.total=10; G.missed=new Map([[WordProgress.key(G.lessonWords[0]),G.lessonWords[0]]]); G._renderResult(true,{leveled_up:true,new_level:3});}); await sh('end');
    await x.evaluate(()=>{const G=g(); G.score=6; G._renderResult(false,null);}); await sh('end_kaldi');
    ok(!kotu.length,`${t} ${size}: ana düğme görünür, yazı kesilmez, üst üste binme yok`,kotu.slice(0,5)); await x.evaluate(()=>closeGame()); ok(!x.errs.length,t+' hata yok',x.errs); };
  for(const [t,w,h,kok] of [['lsp_',390,780],['lsk_',320,568],['lso_',360,640],['lsb_',390,780,21],['lsbk_',320,568,21]]){
    const q=await page(b,{...devices['iPhone 13'],viewport:{width:w,height:h},deviceScaleFactor:2}); await login(q,'ayse','Ayse12345'); await q.waitForTimeout(1200); await spy(q); if(kok)await q.addStyleTag({content:`html{font-size:${kok}px !important}`}); await tour(q,t,`${w}x${h}${kok?' '+kok+'px':''}`); await q.context().close(); }
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
