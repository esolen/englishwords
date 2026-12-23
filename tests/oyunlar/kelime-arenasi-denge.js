const {chromium,devices}=require('playwright'); const fs=require('fs');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), MAILS=OUT+'posta-'+process.env.PORT+'.jsonl';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const mails=()=>fs.existsSync(MAILS)?fs.readFileSync(MAILS,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const B='http://localhost:'+process.env.PORT+'/api/auth/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
async function page(b,opts){const ctx=await b.newContext(opts||{viewport:{width:1000,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await p.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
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



  const r=await p.evaluate(()=>{ launchGame('word-arena'); const out=[];
    const sim=(skill,know,seed)=>{ const g=new WordArenaGame(); g.scene={fx(){},render(){},dispose(){},canvas:null}; g.phase='start';
      const lt=NightCourierGame.loadThree; NightCourierGame.loadThree=()=>new Promise(()=>{}); currentGameInstance=g; g.startRun(); NightCourierGame.loadThree=lt; g.scene={fx(){},dispose(){},canvas:null}; g.phase='play'; g.notice=()=>{}; g.updateHud=()=>{}; g._later=(f)=>f(); g.renderOver=()=>{};
      let waves=0,lv=0; WordStore.recordMistake=()=>{}; WordStore.recordSuccess=()=>{}; AuthStore.recordStatToBackend=()=>{}; AudioService.speak=()=>{}; AudioService.playSfx=()=>{};
      while(g.t<900&&g.phase!=='dying'){ 
        if(g.phase==='explain'){g.resume();continue;} if(g.phase==='level'){document.querySelectorAll('.arena-card')[Math.floor(Math.random()*3)%document.querySelectorAll('.arena-card').length].click();lv++;continue;}
        if(g.phase==='quiz'){ const b=[...document.querySelectorAll('.arena-opt')]; const ok=Math.random()<know; b[ok?0:1].click(); const q=document.querySelector('#arena-result [data-main]'); if(q)q.click(); continue;}
        // hareket: kaç + (dalga varsa) doğru daireye git
        const p=g.player; let x=0,z=0; if(skill>0){ for(const e of g.enemies){const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||1; if(d<5){const w=skill*(5-d)/d; x+=dx/d*w; z+=dz/d*w;}} x-=p.x*0.06; z-=p.z*0.06; for(const m of g.gems){const d=Math.hypot(m.x-p.x,m.z-p.z)||1; if(d<7){x+=(m.x-p.x)/d*.12;z+=(m.z-p.z)/d*.12;}} }
        if(g.wave){ if(g.wave.want==null){waves++; const ci=g.wave.q.options.findIndex(o=>o.correct); g.wave.want=Math.random()<know?ci:(ci+1)%g.wave.pads.length; g.wave.go=2.5;} g.wave.go-=1/30; if(g.wave.go<0){const d=g.wave.pads[g.wave.want],dx=d.x-p.x,dz=d.z-p.z,l=Math.hypot(dx,dz)||1; x+=dx/l*2;z+=dz/l*2; if(l<.8){x=dx;z=dz;}} }
        const l=Math.hypot(x,z)||1,m=Math.min(1,l); g._moveVector=()=>[x/l*m,z/l*m]; g.update(1/30);
      } return {t:Math.round(g.t),waves,lv,level:g.level,kills:g.kills,n:g.enemies.length}; };
    const S={}; for(const [n,sk,k] of [['duran',0,.7],['acemi',.6,.6],['orta',1.2,.75],['usta',2.2,.9]]){ S[n]=[]; for(let i=0;i<6;i++) S[n].push(sim(sk,k)); } return S; });
  for(const k in r) console.log('INFO',k,r[k].map(x=>`${x.t}s w${x.waves} L${x.lv} k${x.kills}`).join(' | '));
  if(p.errs.length) console.log('FAIL',p.errs); await b.close(); process.exit(0);
})().catch(e=>{console.log('Error',e.message.slice(0,900));process.exit(1)});
