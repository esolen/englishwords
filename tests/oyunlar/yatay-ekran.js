// Yan tutulan telefon: soru görünür, şıkların hepsi ekrandadır; döndürülünce yazı yeniden büyür.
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
  await G(async()=>{WordProgress.flush=async()=>{}; await SentenceBank.load(); const n=Date.now(),W=WordStore.getWords().slice(0,40); W.forEach(w=>WordProgress.map.set(WordProgress.key(w),Object.assign(WordProgress._blank(),{stage:1,interval:3,seen:n-9e8,due:n-1e6})));
    window.S=()=>({words:W,all:WordStore.getWords(),pool:W,no:1,id:'1',title:'1. gün',skillOf:()=>'recognition'});
    window.ac=(id)=>{launchGame(id,{scope:S()}); const b=[...document.querySelectorAll('#game-stage .wk-main, #review-start-btn')].find(x=>x.offsetParent); if(!document.querySelector('.mq-opts')){if(id==='multiple-choice')currentGameInstance.start();else if(b)b.click();}};
    // soru kutusu en az 60 px, bütün şıklar kaydırmadan görünür
    window.bak=()=>{const q=[...document.querySelectorAll('.mq-word,.qz-kart,.de-kart,.tp .mq-word')].find(e=>e.offsetParent), t=q&&(q.querySelector('h1,.qz-orta,p')||q), o=[...document.querySelectorAll('.mq-opts .mq-opt')]; if(!q||o.length!==4)return ['eksik',o.length];
      const r=t.getBoundingClientRect(),k=q.getBoundingClientRect(), gizli=r.height<14||r.bottom>k.bottom+2||r.top<k.top-2; return gizli||o.some(b=>{const x=b.getBoundingClientRect();return x.bottom>innerHeight+1||x.top<0||x.height<40;})?['gizli',Math.round(r.height),Math.round(k.height),...o.map(b=>Math.round(b.getBoundingClientRect().bottom))]:0;};});
  for(const [w,h] of [[667,375],[740,360],[844,390]]){
    await p.setViewportSize({width:w,height:h}); const bad=[];
    for(const id of ['multiple-choice','level-test','review-center','quiz','deneme']){
      await G((id)=>{if(id==='quiz'||id==='deneme')YdsTab.open('yds-'+id,S().words,S(),true); else ac(id);},id);
      await p.waitForFunction(()=>document.querySelector('.mq-opts .mq-opt'),null,{timeout:12000}).catch(()=>{}); await p.waitForTimeout(700);
      const r=await G(()=>bak()); if(r)bad.push([id,r]); await G(()=>closeGame()); await p.waitForTimeout(150);
    }
    ok(!bad.length,`${w}x${h}: soru ve dört şık birlikte görünür`,bad);
  }
  await G(()=>ac('multiple-choice')); await p.waitForTimeout(300);
  const boy=()=>G(()=>parseFloat(getComputedStyle(document.querySelector('.mq-word h1')).fontSize)); await p.setViewportSize({width:560,height:300}); await p.waitForTimeout(200); const a=await boy(); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(200); const z=await boy();
  await G(()=>{currentGameInstance.fit();}); ok(z>=a&&z===await boy()&&z>=30,'döndürülünce kelime yeniden sığdırılır',[a,z]);
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?fails+' HATA':'TAMAM'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
