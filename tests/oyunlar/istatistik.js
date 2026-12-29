const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), ROOT='http://localhost:'+process.env.PORT;
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
const post=async(p,b,t)=>{const r=await fetch(ROOT+'/api/'+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
const sifre='Kayip2026x';
async function page(b,opts){const ctx=await b.newContext(Object.assign({serviceWorkers:'block',viewport:{width:390,height:800}},opts)); const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))p.errs.push(e.message)}); p.setDefaultTimeout(8000);
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); return p;}
(async()=>{
  const b=await chromium.launch(), D=86400000;
  const uye=async u=>(await post('auth/register',{username:u,password:sifre,email:u+'@x.com'}))[1].token;
  const gun=(i=0)=>{const d=new Date(Date.now()-i*D);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const al=async t=>(await (await fetch(ROOT+'/api/words?progress=1',{headers:{Authorization:'Bearer '+t}})).json()).days;
  const yon=await uye('yonetici'), t1=await uye('ayse'), t2=await uye('bora');
  await post('admin',{action:'library_import',entries:require('../ornek-sozluk').entries.filter(e=>e.core).slice(0,300).map(e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant}))},yon);
  // sunucu
  const yolla=(t,days)=>post('words',{action:'progress',items:[],days},t);
  let r=await yolla(t1,[{day:gun(1),device:'telefon1',answers:20,fresh:5,moved:2}]); ok(r[0]===200&&r[1].days_saved,'gün kaydı yazılır',r);
  await yolla(t1,[{day:gun(1),device:'telefon1',answers:20,fresh:5,moved:2}]); await yolla(t1,[{day:gun(1),device:'telefon1',answers:12,fresh:1,moved:1}]);
  let d=await al(t1); ok(d.length===1&&d[0].answers===20&&d[0].fresh===5&&d[0].moved===2,'tekrar ya da eski gönderim sayıyı değiştirmez',d);
  await yolla(t1,[{day:'2020-01-01',device:'telefon1',answers:9},{day:gun(-5),device:'telefon1',answers:9},{day:"x' OR 1",device:'telefon1',answers:9},{day:gun(),device:'A;B',answers:9},null,{day:gun(2),device:'telefon1',answers:-4,fresh:'abc',moved:1e12}]);
  d=await al(t1); ok(d.length===2&&d[0].answers===0&&d[0].fresh===0&&d[0].moved===20000,'bozuk gün ve cihaz atlanır, sayılar sınırlanır',d);
  ok((await al(t2)).length===0,'başkasının günleri görünmez'); ok((await fetch(ROOT+'/api/words?progress=1')).status===401,'oturumsuz okunamaz');
  // istemci
  const hazir=p=>p.waitForFunction(()=>AuthStore.wordState==='hazir'&&!AuthStore._loading);
  const gir=async(p,u)=>{await p.goto(ROOT+'/'); await p.fill('#gate-username',u); await p.fill('#gate-password',sifre); await p.click('#gate-auth-submit-btn'); await hazir(p); await p.waitForTimeout(200); const m=await p.$('#ep-later'); if(m) await m.click();};
  const p=await page(b), G=(f,a)=>p.evaluate(f,a), yazi=()=>G(()=>document.getElementById('hs-week-text').textContent), cubuk=()=>G(()=>[...document.querySelectorAll('#hs-past-week .hs-week>div span')].map(x=>+x.textContent)), ozet=()=>G(()=>{const w=StudyDays.week(AuthStore.user.id),t=f=>w.reduce((a,d)=>a+d[f],0);return [w.filter(d=>d.answers).length,t('fresh'),t('moved')];});
  await gir(p,'bora'); await p.click('#app-nav [data-page="istatistik"]'); ok(/Hoş geldiniz/.test(await yazi())&&await G(()=>document.getElementById('hs-past').hidden),'hiç çalışmamış: sayı yok, kibar açıklama',await yazi());
  await G(()=>{const w=uniqueWords(WordStore.words); window.W=w; for(let i=0;i<6;i++)WordStore.recordSuccess(w[i].id,'multiple-choice','recognition'); WordStore.recordMistake(w[6].id,'multiple-choice','recognition'); WordStore.recordSuccess(w[0].id,'multiple-choice','practice'); HomeScreen.render();});
  ok((await cubuk()).join()==='0,0,0,0,0,0,8','bugünün cevapları en sağda',await cubuk()); ok((await ozet()).join()==='1,7,0','1 gün, 7 yeni; ilk görülme "ilerleyen" sayılmaz',await ozet()); ok(/Son 7 günde 1 gün çalıştınız\. 7 yeni kelimeyle tanıştınız\./.test(await yazi()),'özet cümlesi',await yazi());
  await G(()=>{const k=WordProgress.key(W[1]),q=WordProgress.map.get(k); q.advDay='2020-01-01'; q.stage=1; WordStore.recordSuccess(W[1].id,'multiple-choice','recognition'); HomeScreen.render();}); ok((await ozet())[2]===1,'aşama atlayan kelime sayılır',await ozet());
  await G(()=>WordProgress.flush()); d=await al(t2); ok(d.length===1&&d[0].answers===9&&d[0].fresh===7&&d[0].moved===1,'sunucuya gider',d); ok(await G(()=>!StudyDays.pending(AuthStore.user.id).length),'gönderilen yeniden gönderilmez');
  // ikinci cihaz + sayfa yenileme
  await yolla(t2,[{day:gun(),device:'tablet22',answers:11,fresh:3,moved:0},{day:gun(3),device:'tablet22',answers:30,fresh:10,moved:4},{day:gun(7),device:'tablet22',answers:50,fresh:0,moved:0}]);
  await p.reload(); await hazir(p); ok(await G(()=>HomeScreen.page)==='istatistik','yenilenince aynı bölüm'); ok((await cubuk()).join()==='0,0,0,30,0,0,20','iki cihaz toplanır, 7 günden eskisi görünmez',await cubuk());
  await p.screenshot({path:OUT+'istatistik-1.png',fullPage:true});
  // aşama adları açıklanır, dar ekranda taşmaz
  const as=()=>G(()=>[...document.querySelectorAll('#hs-stages li')].map(l=>[l.querySelector('b').textContent,l.querySelector('small').textContent,l.querySelector('strong').textContent])); let s=await as();
  ok(s.length===4&&s[0][0]==='Tanıdık'&&s.every(x=>x[0]&&x[1]&&/^[\d.]+$/.test(x[2]))&&s[2][0]==='Bağlamda'&&/Cümle/.test(s[2][1]),'hiç bakılmamış kelime sayısı yazılmaz; dört aşamanın her birinde ad, açıklama ve sayı',s);
  const eski=p.viewportSize(); await p.setViewportSize({width:320,height:640}); ok(await G(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#hs-stages li')].every(l=>l.scrollWidth<=l.clientWidth)),'320 pikselde taşmaz'); await p.screenshot({path:OUT+'istatistik-320.png',fullPage:true}); await p.setViewportSize({width:390,height:760}); await G(()=>document.getElementById('hs-stages').scrollIntoView()); await p.screenshot({path:OUT+'istatistik-asama.png'}); await p.setViewportSize(eski);
  // depo silinince sunucudan geri gelir (cihaz kimliği aynı)
  await G(()=>localStorage.removeItem('study_days_v1_'+AuthStore.user.id)); await p.reload(); await hazir(p); ok((await cubuk())[6]===20,'cihazdaki kopya silinirse sunucudan döner',await cubuk());
  // internetsiz cevap, bağlantı dönünce gider
  await p.route(/api\/words/,x=>x.abort()); await G(()=>{WordStore.recordSuccess(W2=uniqueWords(WordStore.words)[9].id,'multiple-choice','recognition');}); await G(()=>WordProgress.flush()); ok(await G(()=>StudyDays.pending(AuthStore.user.id).length===1),'gönderilemeyen gün bekler'); await p.unroute(/api\/words/); await G(()=>WordProgress.flush()); d=await al(t2); ok(d.find(x=>x.device!=='tablet22').answers===10,'bağlantı dönünce gider',d);
  // özet cümleleri
  const c=await G(()=>{const g=(l)=>l.map(a=>({answers:a,fresh:0,moved:0})), T=(...a)=>HomeScreen.weekText(...a); return [T(g([0,0,0,0,0,0,0]),50,20),T(g([1,1,1,1,1,1,1]),50,20),T(g([0,0,1,0,0,0,0]),50,0),T(g([0,0,1,0,0,0,0]),50,20)];});
  ok(/20 kelimenin tekrar zamanı/.test(c[0])&&!/çalışmadı|0 gün/.test(c[0]),'boş hafta suçlanmaz',c); ok(/her gün çalıştınız\.$/.test(c[1]),'dolu hafta',c[1]); ok(c[2]==='Son 7 günde 1 gün çalıştınız.'&&/dilerseniz/.test(c[3]),'az çalışılan haftada devam önerisi',c);
  // gün sınırı yerel gece yarısı
  ok(await G(()=>{const u='deneme',g=new Date(new Date().setHours(0,0,0,0)).getTime()-60000; StudyDays.add(u,g,true,false); StudyDays.add(u,g+2*60000,false,false); const w=StudyDays.week(u,g+2*60000).map(x=>x.answers).join(); localStorage.removeItem('study_days_v1_'+u); return w;}).then(x=>x==='0,0,0,0,0,1,1'),'gece yarısı yeni gün');
  ok(await G(()=>!document.querySelector('.hs-page[data-page="ben"] #hs-stages')),'Ben\'de yalnızca ayarlar');
  // hesap değişince
  await G(()=>document.getElementById('app-logout-btn').click()); await p.waitForFunction(()=>!AuthStore.user); await gir(p,'ayse'); await G(()=>HomeScreen.go('istatistik')); ok((await cubuk()).join()==='0,0,0,0,0,20,0'||(await G(()=>StudyDays.week(AuthStore.user.id).map(x=>x.answers).join()))==='0,0,0,0,0,20,0','aynı cihazda başka hesap yalnızca kendininkini görür',await cubuk());
  ok(!p.errs.length,'sayfa hatası yok',p.errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
