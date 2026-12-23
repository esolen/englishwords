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
// Kütüphaneyi topluca değiştiren araçlar: yanlış kelime silinmemeli. Bütün veriler uydurmadır.
(async()=>{
  const b=await chromium.launch(), A0='http://localhost:'+process.env.PORT+'/api/', H=t=>({'Content-Type':'application/json',Authorization:'Bearer '+t});
  const reg=async(u,pw)=>{await post('register',{username:u,password:pw,email:u+'@x.com'}); return (await post('login',{username:u,password:pw}))[1].token;};
  const A=await reg('yonetici','Yonetim2026'), U=await reg('ali','Ali12345x'), adm=async x=>(await fetch(A0+'admin',{method:'POST',headers:H(A),body:JSON.stringify(x)})).json();
  const {Pool}=require(require('path').join(__dirname,'../../')+'node_modules/pg'), db=new Pool({connectionString:process.env.DATABASE_URL}), sql=async(q,a)=>(await db.query(q,a)).rows;
  const E=require('../ornek-sozluk').entries, DOSYA=OUT+'silme-'+process.env.PORT+'.json';
  await sql('DELETE FROM user_words WHERE user_id=1');
  // Eski liste: 1.200 kelime. İlk 300'ü dosyayla BİREBİR aynı (tuzak), kalanı farklı anlamlı.
  const core=E.filter(e=>e.core), term=E.filter(e=>!e.core&&!['color','colour','favorable','favourable','adequate','adequate for','account','account for'].includes(e.en)), eski=[...core.slice(20,170),...term.slice(0,150)].map(e=>({english:e.en,turkish:e.tr})).concat(core.slice(200,1100).map(e=>({english:e.en,turkish:'eski '+e.tr})));
  const ozel=[{en:'colour',tr:'renk',syn:['hue'],ant:[],core:true},{en:'favourable',tr:'olumlu',syn:['promising'],ant:[],core:true},{en:'adequate',tr:'yeterli',syn:['ample'],ant:[],core:true},{en:'account',tr:'hesap',syn:[],ant:[],core:true}];
  const dosya=[...ozel,...core.slice(20,1500).filter(e=>!['adequate','account','favourable','colour','color','favorable'].includes(e.en)),...term.slice(0,2600)];
  fs.writeFileSync(DOSYA,JSON.stringify({format:1,entries:dosya}));
  for(const w of [{english:'color',turkish:'renk'},{english:'favorable',turkish:'olumlu'},{english:'adequate for',turkish:'yeterli'},{english:'account for',turkish:'açıklamak'}]) eski.push(w);
  for(let i=0;i<eski.length;i+=1000) await adm({action:'library_add',words:eski.slice(i,i+1000)}); await sql("UPDATE user_words SET created_at=now()-interval '60 days'");
  const old=await sql('SELECT id,english,turkish FROM user_words WHERE user_id=1');
  const p=await page(b); await p.setViewportSize({width:1366,height:900}); await login(p,'yonetici','Yonetim2026'); await p.evaluate(()=>AdminPanel.open()); await p.click('.admin-tabs [data-tab="library"]'); await p.waitForSelector('#lib-list table');
  const cnt=()=>p.evaluate(()=>AdminPanel.library.length), db0=async()=>(await sql('SELECT count(*)::int c FROM user_words WHERE user_id=1'))[0].c;
  const n0=await cnt(); ok(n0===eski.length,'eski liste kuruldu',[n0,eski.length]);
  // --- ekrandan içe aktarma: edat ve yazım tekrarları eklenmez
  await p.setInputFiles('#lib-import-file',DOSYA); await p.waitForSelector('#lib-import-preview'); await p.click('#lib-import-preview'); await p.waitForSelector('.admin-import-sum'); await p.waitForFunction(()=>!document.querySelector('#lib-import-run').disabled); await p.click('#lib-import-run'); await p.click('.admin-dialog .ad-ok'); await p.waitForFunction(n=>AdminPanel.library.length>n,n0,{timeout:20000});
  const has=e=>p.evaluate(e=>AdminPanel.library.some(w=>w.english===e),e);
  ok(!(await has('adequate'))&&!(await has('colour'))&&await has('account'),'adequate/colour eklenmez, account (farklı anlam) eklenir');
  const now=new Map((await sql('SELECT id,turkish FROM user_words WHERE user_id=1')).map(w=>[w.id,w.turkish])); ok(old.every(o=>now.get(o.id)===o.turkish),'eski kelimelerin anlamı değişmez');
  // --- eski sürümün bıraktığı fazlalık: teknik terimler + yazım tekrarları doğrudan eklenir
  const ek=[...ozel.slice(0,3),...dosya.filter(e=>!e.core)].map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant})); for(let i=0;i<ek.length;i+=400) await adm({action:'library_import',entries:ek.slice(i,i+400)});
  const T=term.slice(150,2600), ali=(await sql("SELECT id FROM users WHERE username='ali'"))[0].id;
  await sql('UPDATE user_words SET turkish=$2 WHERE user_id=1 AND english=$1',[T[10].en,'benim düzelttiğim']); await sql('INSERT INTO user_words(user_id,english,turkish) VALUES($1,$2,$3)',[ali,T[20].en,T[20].tr]); await adm({action:'library_add',words:[{english:'zzmyword',turkish:'elle'}]}); await sql("INSERT INTO user_study_list(user_id,english) VALUES($1,$2)",[ali,T[40].en.toLowerCase()]);
  await p.evaluate(()=>AdminPanel.close()); await p.evaluate(()=>AdminPanel.open()); await p.click('.admin-tabs [data-tab="library"]'); await p.waitForSelector('#lib-list table'); await p.waitForFunction(()=>AdminPanel.library.some(w=>w.english==='zzmyword'));
  for(const [i,x] of ['{"words":[{"en":"a","tr":"b"}]}','bozuk{',JSON.stringify({entries:old.map(o=>({en:o.english,tr:o.turkish,core:false}))})].entries()){const f=OUT+'yanlis-'+process.env.PORT+'-'+i+'.json'; fs.writeFileSync(f,x); await p.setInputFiles('#lib-clean-file',f); await p.waitForTimeout(600); ok(!(await p.$('#lib-clean-run')),'yanlış dosyada silme düğmesi çıkmaz '+i);}
  const before=await sql('SELECT id,user_id,english,turkish FROM user_words'); await p.setInputFiles('#lib-clean-file',DOSYA); await p.waitForSelector('#lib-clean-run');
  const r=await p.$$eval('#lib-clean label b',x=>x.map(e=>+e.textContent)); ok(r[0]===T.length-1&&r[1]===3,'bulunan fazlalık: teknik terimler (düzeltilen hariç) + 3 tekrar',[r,T.length]);
  await p.click('#lib-clean-run'); await p.waitForSelector('#ad-confirm-del'); await p.click('.ad-cancel'); ok((await sql('SELECT count(*)::int c FROM user_words'))[0].c===before.length,'vazgeçince silinmez');
  await sql('UPDATE user_words SET turkish=$2 WHERE user_id=1 AND english=$1',[T[50].en,'az önce düzelttim']);
  await p.click('#lib-clean-run'); await p.waitForSelector('#ad-confirm-del'); let k=0; await p.route('**/api/admin',rt=>(rt.request().postData()||'').includes('library_delete')&&++k===2?rt.abort():rt.continue());
  await p.fill('#ad-confirm-del','SİL'); const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.ad-ok')]); const bk=JSON.parse(fs.readFileSync(await dl.path())); await p.waitForFunction(()=>/kaldı/.test(document.querySelector('.ad-err').textContent)); ok(/1000 kelime silindi/.test(await p.textContent('.ad-err')),'bağlantı kopunca kaç kelime silindiği yazar',await p.textContent('.ad-err'));
  await p.click('.ad-ok'); await p.waitForFunction(()=>!document.querySelector('#admin-dialog'),null,{timeout:20000}); await p.unroute('**/api/admin');
  const after=await sql('SELECT id,user_id,english,turkish,synonyms FROM user_words'), M=new Map(after.map(w=>[w.id,w])), gone=before.filter(w=>!M.has(w.id));
  ok(old.every(o=>M.has(o.id)&&M.get(o.id).turkish===o.turkish),'eski kelimelerin HEPSİ duruyor (dosyayla birebir aynı 300 kelime dahil)'); ok(gone.length===T.length-2+3&&gone.every(w=>w.user_id===1),'yalnızca fazlalıklar silindi',[gone.length,T.length]); ok(bk.entries.length===gone.length,'yedek = silinen',[bk.entries.length,gone.length]);
  const en=x=>after.filter(w=>w.english===x); ok(en(T[10].en).length===1&&en(T[50].en).length===1&&en('zzmyword').length===1&&en(T[20].en).every(w=>w.user_id===ali)&&en(T[20].en).length===1,'düzeltilen, elle eklenen ve başka kullanıcının kelimesi duruyor'); ok(en('color')[0].synonyms.includes('hue')&&en('adequate for')[0].synonyms.includes('ample'),'silinen tekrarın eş anlamlıları kalan yazıma geçer'); ok((await sql('SELECT count(*)::int c FROM user_study_list WHERE user_id=$1',[ali]))[0].c===1,'kullanıcının yıldızları durur');
  // --- seçerek silme
  const sel=()=>p.evaluate(()=>AdminPanel.libSelected.size), n1=await cnt(); await p.click('#lib-check-page'); ok(await sel()===100,'sayfadaki 100 kelime seçilir'); await p.click('#lib-sel-none'); const c=p.locator('.lib-check'); await c.nth(2).click(); await c.nth(9).click({modifiers:['Shift']}); ok(await sel()===8,'Shift ile aralık',await sel());
  const [d2]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.click('#lib-del-sel'); await p.click('.ad-ok');})()]); await p.waitForFunction(n=>AdminPanel.library.length===n-8,n1); ok(JSON.parse(fs.readFileSync(await d2.path())).entries.length===8&&await sel()===0,'8 kelime silinir, yedeği iner');
  await p.fill('#lib-search','zzmy'); await p.click('#lib-sel-all'); ok(await sel()===1,'yalnızca arama sonucu seçilir'); await p.fill('#lib-search','qqq'); ok(/görünmüyor/.test(await p.textContent('#lib-sel-info')),'gizli kalan seçim belirtilir'); await p.fill('#lib-search',''); await p.click('#lib-sel-none');
  await p.click('#lib-sel-all'); await p.click('#lib-del-sel'); await p.waitForTimeout(300); await p.uncheck('#ad-backup'); await p.click('.ad-ok'); await p.waitForTimeout(300); ok(await db0()===n1-8&&/SİL/.test(await p.textContent('.ad-err')),'SİL yazmadan silinmez'); await p.fill('#ad-confirm-del','sil'); await p.click('.ad-ok'); await p.waitForFunction(()=>AdminPanel.library.length===0,null,{timeout:20000}); ok(await db0()===0&&(await sql('SELECT count(*)::int c FROM user_words WHERE user_id=$1',[ali]))[0].c===1,'1000 sınırı aşılır; başka kullanıcının kelimesi kalır');
  ok(!p.errs.length,'sayfa hatası yok',p.errs); await db.end(); await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,400));process.exit(1)});
