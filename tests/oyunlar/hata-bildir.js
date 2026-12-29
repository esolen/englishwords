// "Hata bildir": kelime kartında hazır nedenler, sunucu denetimleri, yönetim panelindeki liste
const {chromium,devices}=require('playwright'); const {Client}=require('pg'); const path=require('path'); const ROOT='http://localhost:'+process.env.PORT, OUT=path.join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(u,b,t)=>{const r=await fetch(ROOT+'/api/'+u,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(t||'')},body:JSON.stringify(b)});return [r.status,await r.json()];};
(async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL}); await c.connect(); const q=async(s,a)=>(await c.query(s,a)).rows;
  const kayit=async u=>{await post('auth/register',{username:u,password:'Sifre2026',email:u+'@x.com'}); return (await post('auth/login',{username:u,password:'Sifre2026'}))[1];};
  const y=await kayit('yonetici'), a=await kayit('ayse'), v=await kayit('veli'), bil=(b,t)=>post('words',{action:'report',...b},t);
  await post('words/add',{words:[{english:'ozelkelime',turkish:'özel'}]},v.token);
  const once=JSON.stringify(await q('SELECT * FROM user_words ORDER BY id'));
  // sunucu
  let r=await bil({word:'abandon',reason:'anlam'}); ok(r[0]===401,'oturumsuz bildirilemez',r);
  r=await bil({word:'Abandon ',reason:'anlam',user_id:v.user.id},a.token); let s=await q('SELECT user_id,word_key,reason FROM word_reports'); ok(r[0]===200&&s.length===1&&s[0].user_id===a.user.id&&s[0].word_key==='abandon','bildirim oturum sahibine yazılır',[r,s]);
  await bil({word:'abandon',reason:'anlam'},a.token); ok((await q('SELECT 1 FROM word_reports')).length===1,'aynı bildirim ikinci kez sayılmaz');
  const kotu=[]; for(const b of [{word:'abandon',reason:'baska'},{word:'olmayankelime',reason:'anlam'},{word:'ozelkelime',reason:'anlam'},{word:'',reason:'anlam'},{reason:['anlam']}]) kotu.push((await bil(b,v.token))[0]); ok(kotu.every(x=>x===400)&&(await q('SELECT 1 FROM word_reports')).length===1,'geçersiz neden, olmayan ve kişisel kelime alınmaz',kotu);
  await bil({word:'abandon',reason:'cumle',sentence_no:'<b>'},v.token); ok((await q("SELECT sentence_no FROM word_reports WHERE reason='cumle'"))[0].sentence_no===null,'cümle numarası sayı değilse boş kalır'); await q("DELETE FROM word_reports WHERE reason='cumle'");
  for(let k=0;k<30;k++) await q('INSERT INTO word_reports(user_id,word_key,reason) VALUES($1,$2,$3)',[v.user.id,'k'+k,'yazim']); r=await bil({word:'abandon',reason:'yazim'},v.token); ok(r[0]===429,'günde 30 bildirimden sonra durur',r); await q('DELETE FROM word_reports WHERE user_id=$1',[v.user.id]);
  r=await post('admin',{action:'report_list'},a.token); ok(r[0]===403,'liste yalnızca yöneticiye açık',r);
  // ekran
  const b=await chromium.launch(), errs=[]; const ac=async(u,o)=>{const p=await (await b.newContext({serviceWorkers:'block',...o})).newPage(); p.on('pageerror',e=>errs.push(e.message)); p.setDefaultTimeout(8000); await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password','Sifre2026'); await p.click('#gate-auth-submit-btn'); await p.waitForFunction(()=>WordStore.words.length>5); return p;};
  let p=await ac('veli',{...devices['Pixel 5'],viewport:{width:320,height:640}}); const G=(f,x)=>p.evaluate(f,x), rap=()=>G(()=>document.getElementById('word-report').innerText);
  await G(()=>HomeScreen.go('kelimeler')); await G(()=>HomeScreen.openWord('ozelkelime')); ok((await rap())==='','kişisel kelimede düğme yok',await rap()); await G(()=>HomeScreen.closeSheets()); await p.waitForTimeout(300);
  await G(()=>HomeScreen.openWord('abandon')); await p.waitForFunction(()=>HomeScreen.sentOpen); const yildiz=await G(()=>WordStore.isInStudyList('abandon')); await p.waitForTimeout(450); await p.screenshot({path:OUT+'hata-bildir-1.png'});
  await p.click('#word-report-open'); await p.waitForTimeout(450); const g=await G(()=>({n:document.querySelectorAll('[data-report]').length,kucuk:[...document.querySelectorAll('#word-report button')].filter(x=>x.offsetHeight<44).length,odak:document.activeElement.tagName,tas:document.getElementById('word-sheet').scrollWidth<=innerWidth})); ok(g.n===3&&!g.kucuk&&g.odak==='H3'&&g.tas,'üç neden, dokunma alanı yeterli',g); await p.screenshot({path:OUT+'hata-bildir-2.png'});
  await fetch(ROOT+'/__down?v=1'); await p.click('[data-report="cumle"]'); await p.waitForFunction(()=>/Gönderilemedi/.test(document.getElementById('word-report').innerText)); await fetch(ROOT+'/__down?v=0'); ok(await G(()=>[...document.querySelectorAll('[data-report]')].every(x=>!x.disabled)),'gönderilemezse söylenir, yeniden denenir');
  await p.click('[data-report="cumle"]'); await p.waitForFunction(()=>/ulaştı/.test(document.getElementById('word-report').innerText)); s=await q("SELECT sentence_no FROM word_reports WHERE reason='cumle'"); ok(s.length===1&&s[0].sentence_no===await G(()=>HomeScreen.sentOpen.no)&&!await G(()=>document.querySelectorAll('[data-report]').length),'gönderilir, hangi cümle olduğu yazılır',s); await p.screenshot({path:OUT+'hata-bildir-3.png'});
  ok(await G(()=>WordStore.isInStudyList('abandon'))===yildiz,'bildirim yıldızı değiştirmez');
  await G(()=>{HomeScreen.closeSheets();SentenceBank.map=new Map();}); await p.waitForTimeout(300); await G(()=>HomeScreen.openWord('abandon')); await p.waitForTimeout(450); await p.click('#word-report-open'); ok(!/cümle/i.test(await rap())&&/Anlam/.test(await rap()),'cümle yoksa cümle nedeni çıkmaz',await rap());
  // yönetici
  p=await ac('yonetici',{viewport:{width:1100,height:760}}); await G(()=>AdminPanel.open()); await p.waitForFunction(()=>/\(1\)/.test(document.querySelector('[data-tab="reports"]').textContent)); await p.click('[data-tab="reports"]'); await p.waitForSelector('tr[data-key]'); const t=await p.innerText('#admin-body');
  ok(/abandon/.test(t)&&/Anlam: 1 kişi/.test(t)&&/Cümle: 1 kişi/.test(t)&&!/veli|ayse/.test(t)&&await G(()=>{const n=document.querySelectorAll('#admin-body td .admin-note');return n.length===2&&/_/.test(n[0].textContent);}),'liste: neden, kişi sayısı, cümle; kim olduğu yok',t); await p.screenshot({path:OUT+'hata-bildir-yonetim.png'});
  await p.click('.rp-edit'); await p.waitForSelector('#ed-tr'); ok(await p.inputValue('#ed-en')==='abandon','Düzenle o kelimeyi açar'); await G(()=>document.getElementById('admin-dialog').remove());
  await p.setViewportSize({width:360,height:700}); ok(await G(()=>{const x=document.querySelector('.admin-close').getBoundingClientRect();return x.right<=innerWidth;}),'telefonda sekmeler sığar'); await p.screenshot({path:OUT+'hata-bildir-yonetim-360.png'});
  await p.click('.rp-done'); await p.waitForFunction(()=>/Bekleyen bildirim yok/.test(document.getElementById('admin-body').textContent)); ok(!(await q('SELECT 1 FROM word_reports')).length&&(await q("SELECT 1 FROM admin_log WHERE action='report_close'")).length===1,'Kapat listeyi boşaltır, işlem kaydına yazılır');
  ok(JSON.stringify(await q('SELECT * FROM user_words ORDER BY id'))===once,'hiçbir kelime değişmez');
  ok(!errs.length,'sayfa hatası yok',errs); console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); await c.end(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.slice(0,900));process.exit(1)});
