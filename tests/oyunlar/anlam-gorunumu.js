// Anlamların görünümü (Meanings): hiçbir anlam kaybolmaz; ";" satır, parantez etiket, "..." boş kutu olur.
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
  const duz=`(x)=>x.replace(/\u2060/g,'').replace(/\s*([;,])\s*/g,'$1 ').trim()`;
  let r=await G((d)=>{const duz=eval(d),box=document.createElement('div'),bad=[]; const T=[...WordStore.words.map(w=>w.tr),'sorun, mesele; (dergi) sayı; yayımlamak','ya ... ya da; ikisinden biri; (olumsuzda) de','(bir şey)’e ek olarak, de / da, ve; (hem) … hem de …; hem de…, (onu) da','kuruyemiş (fındık, ceviz gibi)','bozuk (parantez; iki','ters) parantez; üç','<b>x</b>; "y" & z','yalnızca ... değil (not only ... but also)','']; T.forEach(t=>{box.innerHTML=Meanings.html(t); if(duz(box.textContent)!==duz(t))bad.push([t,box.textContent]); if(box.querySelector('b'))bad.push(t);}); return {n:T.length,bad:bad.slice(0,3)};},duz);
  ok(r.n>300&&!r.bad.length,'her anlamın metni eksiksiz, HTML kaçışlı',r);
  r=await G(()=>{const box=document.createElement('div'),v=(t)=>{box.innerHTML=Meanings.html(t);return [box.querySelectorAll('.mn-r').length,box.querySelectorAll('.mn-e').length,box.querySelectorAll('.mn-o').length];}; return [v('sorun, mesele; (dergi) sayı; yayımlamak'),v('ya ... ya da; ikisinden biri; (olumsuzda) de'),v('(bir şey)’e ek olarak'),v('bozuk (parantez; iki')];});
  ok(JSON.stringify(r)==='[[3,1,0],[3,1,1],[1,0,0],[1,0,0]]','satır, etiket ve boş kutu',r);
  for(const [w,h] of [[390,760],[320,568]]){ await p.setViewportSize({width:w,height:h});
    r=await G(async()=>{if(currentGameInstance)closeGame(); await new Promise(x=>setTimeout(x,500)); const w=WordStore.words[5],o=WordStore.words[9]; w.tr='ya ... ya da; ikisinden biri; (hastalığa) yakalanmak; meydana gelmek'; launchGame('multiple-choice'); const g=currentGameInstance; g.start(); g.currentQuestion={word:w,isEnToTr:true,options:[{word:w,ok:true,correct:true,text:w.tr},{word:o,text:o.tr}]}; g.answered={index:1}; g._explain();
      const c=document.querySelector('.mc-env'),k=c.getBoundingClientRect(),m=document.getElementById('mc3d-continue').getBoundingClientRect(),x=[...c.querySelectorAll('.mn-x')]; return {h1:c.querySelector('h1').textContent===w.en,rows:c.querySelectorAll('.mn-r').length,lv:document.getElementById('mc3d-back').dataset.level===String(WkCard.color(w)),ic:k.left>=0&&k.right<=innerWidth&&m.bottom<=innerHeight+1,tasan:[...c.querySelectorAll('.mn-r')].some(e=>e.scrollWidth>e.clientWidth+1),gizli:x.length&&x.every(e=>e.offsetWidth<=1)};});
    ok(r.h1&&r.rows===4&&r.lv&&r.ic&&!r.tasan&&r.gizli,w+'x'+h+' açıklama kartı sığar, işaretler görünmez',r); }
  r=await G(async()=>{closeGame(); await new Promise(x=>setTimeout(x,500)); const w=WordStore.words[5]; HomeScreen.go('kelimeler'); HomeScreen.openWord(w.en); const d=document.getElementById('word-sheet-card'); return [d.querySelectorAll('#word-sheet-tr .sz-m.no').length,d.querySelector('h2').textContent===w.en,WkCard.short('ev sahibi; ev sahipliği yapmak; sunucu; konak')];});
  ok(r[0]===4&&r[1]&&r[2].lines.length===4&&!r[2].more,'kelime penceresi ve kısa anlam: hepsi görünür',r);
  ok(!p.errs.length,'hata yok',p.errs);
  await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
