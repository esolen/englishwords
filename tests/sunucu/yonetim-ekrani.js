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
(async()=>{
  const b=await chromium.launch(); await post('register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  // Normal kullanıcı: buton yok
  await fetch('http://localhost:'+process.env.PORT+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'ayse',password:'Ayse12345',email:'a@x.com'})});
  let p=await page(b); await login(p,'ayse','Ayse12345'); await p.click('#app-nav [data-page="ben"]');
  ok(await p.evaluate(()=>document.getElementById('app-logout-btn').offsetParent!==null),'Ben bölümü açık');
  ok(await p.evaluate(()=>[...document.querySelectorAll('.admin-panel-btn')].every(b=>b.offsetParent===null)),'normal kullanıcıda yönetim butonu görünmez');
  await p.close();
  // Yönetici
  p=await page(b); await p.setViewportSize({width:1366,height:900}); await login(p,'yonetici','Yonetim2026'); await p.click('#app-nav [data-page="ben"]');
  ok(await p.evaluate(()=>[...document.querySelectorAll('.admin-panel-btn')].some(b=>b.offsetParent!==null)),'yöneticide yönetim butonu görünür');
  // yenile: kayıtlı oturumla da görünsün
  await p.reload(); await css(p); await p.waitForTimeout(1200);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.admin-panel-btn')].some(b=>b.offsetParent!==null)),'sayfa yenilenince de görünür');
  await p.evaluate(()=>[...document.querySelectorAll('.admin-panel-btn')].find(b=>b.offsetParent!==null).click());
  await p.waitForSelector('#admin-user-list table'); await p.waitForTimeout(300);
  ok((await p.$$eval('#admin-user-list tbody tr',r=>r.length))===3,'kullanıcı tablosu 3 satır');
  await p.screenshot({path:OUT+'admin_users.png'});
  await p.fill('#admin-user-search','ays'); ok((await p.$$eval('#admin-user-list tbody tr',r=>r.length))===1,'arama süzer');
  await p.click('#admin-user-list [data-user]'); await p.waitForSelector('.admin-user-head'); await p.waitForTimeout(300);
  ok(/ayse/.test(await p.textContent('.admin-user-head')),'detay açıldı');
  await p.screenshot({path:OUT+'admin_user.png'});
  await p.click('[data-act="set_password"]'); await p.fill('#ad-pass','Yeni12345'); await p.click('.ad-ok'); await p.waitForTimeout(800);
  ok(!(await p.$('#admin-dialog')),'şifre belirleme penceresi kapandı');
  await p.click('#admin-back'); await p.waitForSelector('#admin-user-list table');
  // Kütüphane
  await p.click('.admin-tabs [data-tab="library"]'); await p.waitForSelector('#lib-list table');
  { const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#lib-export')]); const j=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8')); const n=await p.evaluate(()=>AdminPanel.library.length);
    ok(dl.suggestedFilename()==='kelime-listesi.json'&&j.words.length===n&&n>0&&j.words.every(w=>w.en&&w.tr&&Object.keys(w).join()==='id,en,tr,syn'),'kelime listesi indirilir: tüm kelimeler, yalnızca kelime alanları',j.words.slice(0,2)); }
  const n0=await p.$$eval('#lib-list tbody tr',r=>r.length);
  await p.fill('#lib-en','meticulous'); await p.fill('#lib-tr','titiz, çok dikkatli'); await p.click('#lib-add-one'); await p.waitForTimeout(1000);
  await p.fill('#lib-search','meticul'); await p.waitForTimeout(200);
  ok((await p.$$eval('#lib-list tbody tr',r=>r.length))===1,'eklenen kelime listede');
  await p.click('.lib-edit'); await p.fill('#ed-tr','titiz, kılı kırk yaran'); await p.screenshot({path:OUT+'admin_edit.png'}); await p.click('.ad-ok'); await p.waitForTimeout(1000);
  ok(/kılı kırk yaran/.test(await p.textContent('#lib-list')),'düzenleme görünüyor');
  await p.click('.lib-del'); await p.click('.ad-ok'); await p.waitForTimeout(1000);
  ok(/bulunamadı/.test(await p.textContent('#lib-list')),'silindi');
  await p.fill('#lib-search',''); await p.dispatchEvent('#lib-search','input'); await p.waitForTimeout(200);
  await p.screenshot({path:OUT+'admin_lib.png'});
  await p.click('.admin-tabs [data-tab="log"]'); await p.waitForTimeout(800);
  ok(/Kelime düzenlendi/.test(await p.textContent('#admin-body')),'işlem kaydı sekmesi');
  await p.screenshot({path:OUT+'admin_log.png'});
  await p.keyboard.press('Escape'); ok(!(await p.$('#admin-panel')),'Esc paneli kapatır');
  // Telefon
  const ph=await b.newContext({...require('playwright').devices['iPhone 13']}); const q=await ph.newPage();
  await q.route(/cdn\.tailwindcss\.com/,r=>r.fulfill({path:V+'@tailwindcss/browser/dist/index.global.js',contentType:'application/javascript'}));
  await q.route(/unpkg\.com\/lucide/,r=>r.fulfill({path:V+'lucide/dist/umd/lucide.min.js',contentType:'application/javascript'}));
  await q.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await login(q,'yonetici','Yonetim2026');
  await q.evaluate(()=>AdminPanel.open()); await q.waitForSelector('#admin-user-list table'); await q.waitForTimeout(300);
  await q.screenshot({path:OUT+'admin_phone.png'});
  ok(p.errs.length===0,'konsol hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close();
})();
