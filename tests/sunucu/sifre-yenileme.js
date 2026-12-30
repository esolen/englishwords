const {chromium,devices}=require('playwright'); const fs=require('fs');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/'), MAILS=OUT+'posta-'+process.env.PORT+'.jsonl';
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
const mails=()=>fs.existsSync(MAILS)?fs.readFileSync(MAILS,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
const B='http://localhost:'+process.env.PORT+'/api/auth/';
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
async function page(b,opts){const ctx=await b.newContext(opts||{viewport:{width:1000,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await p.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''})); p.errs=errs; return p;}
const css=async p=>{await p.waitForTimeout(600); await p.addStyleTag({content:'.hidden{display:none !important}'});};
(async()=>{
  // kullanıcı
  // Mevcut (eski) kullanıcı: e-postasız, doğrudan DB'de
  const auth=require(require('path').join(__dirname,'../../')+'api/_auth.js'); const {Client}=require(require('path').join(__dirname,'../../')+'node_modules/pg');
  const c=new Client(process.env.DATABASE_URL); await c.connect();
  await fetch('http://localhost:'+process.env.PORT+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}); // tabloları oluştur
  await c.query("INSERT INTO users (username,password_hash) VALUES ('deniz',$1)",[await auth.hashPassword('Eski1234x')]);
  let s,d;
  // Yeni kayıtta e-posta zorunlu
  [s,d]=await post('register',{username:'yeniuye',password:'Yeni1234x'}); ok(s===400&&/E-posta/.test(d.error),'kayıt: e-postasız reddedilir',d);
  [s,d]=await post('register',{username:'yeniuye',password:'Yeni1234x',email:'yeni@uye.com'}); ok(s===201&&d.email_sent===true,'kayıt: e-postayla kabul, doğrulama gönderildi',d);
  ok(mails().some(m=>m.to.includes('yeni@uye.com')&&/verify_email=/.test(m.text)),'yeni üyeye doğrulama e-postası gitti');
  [s,d]=await post('login',{username:'yeniuye',password:'Yeni1234x'}); ok(s===200&&d.needs_email===false,'yeni üyeye girişte e-posta tekrar sorulmaz');
  // Mevcut kullanıcı: ilk girişte bir kez sorulur
  [s,d]=await post('login',{username:'deniz',password:'Eski1234x'}); ok(d.needs_email===true,'mevcut kullanıcıya ilk girişte e-posta sorulur');
  [s,d]=await post('login',{username:'deniz',password:'Eski1234x'}); ok(d.needs_email===false,'ikinci girişte tekrar sorulmaz (bir kerelik)');
  await c.query("UPDATE users SET email_prompted=FALSE WHERE username='deniz'");
  // API güvenlik kontrolleri
  [s,d]=await post('login',{action:'account'}); ok(s===401,'account oturumsuz → 401');
  [s,d]=await post('login',{action:'request_reset',identifier:'deniz'}); const m0=mails().filter(m=>/Şifre yenileme/.test(m.subject)).length;
  ok(s===200&&/varsa/.test(d.message)&&m0===0,'e-postası olmayan hesap: aynı genel yanıt, e-posta gitmez',[s,d,m0]);
  [s,d]=await post('login',{action:'request_reset',identifier:'yok@yok.com'}); ok(s===200&&d.message,'olmayan e-posta: aynı genel yanıt (hesap var/yok sızmaz)');
  const b=await chromium.launch();
  const p=await page(b);
  await p.goto('http://localhost:'+process.env.PORT+'/'); await css(p);
  ok(await p.isVisible('#gate-forgot-btn'),'giriş ekranında "Şifremi unuttum" var');
  await p.click('#gate-toggle-mode-btn'); ok(!(await p.isVisible('#gate-forgot-btn')),'kayıt modunda gizli'); await p.click('#gate-toggle-mode-btn');
  await p.click('#gate-toggle-mode-btn'); ok(await p.isVisible('#gate-email')&&await p.evaluate(()=>document.getElementById('gate-email').required),'kayıt modunda e-posta alanı zorunlu');
  await p.screenshot({path:OUT+'register.png'});
  await p.click('#gate-toggle-mode-btn'); ok(!(await p.isVisible('#gate-email')),'giriş modunda e-posta alanı gizli');
  await p.fill('#gate-username','deniz'); await p.fill('#gate-password','Eski1234x'); await p.click('#gate-auth-submit-btn'); await p.waitForTimeout(1500);
  ok(await p.isVisible('#email-prompt-modal'),'mevcut kullanıcı girişte "E-posta Adresini Ekle" penceresini görüyor');
  await p.screenshot({path:OUT+'email_prompt.png'});
  await p.click('#ep-later'); ok(!(await p.isVisible('#email-prompt-modal')),'Şimdi değil kapatır');
  // Hesabım → e-posta ekle
  await p.evaluate(()=>AuthStore.openChangePasswordModal()); await p.waitForTimeout(600);
  ok(/Henüz e-posta eklenmedi/.test(await p.textContent('#cp-email-status')),'Hesabım: e-posta durumu gösteriliyor');

  await p.fill('#cp-email','Ornek.Test@Example.com'); await p.click('#cp-email-save'); await p.waitForTimeout(1200);
  ok(await p.isVisible('#cp-email-msg')&&/doğrulama bağlantısı gönderildi/.test(await p.textContent('#cp-email-msg')),'doğrulama e-postası gönderildi mesajı');
  await p.screenshot({path:OUT+'acc_modal.png'});
  let ms=mails(); let vm=ms[ms.length-1];
  ok(vm&&vm.to.includes('ornek.test@example.com')&&/verify_email=/.test(vm.text),'doğrulama e-postası küçük harfli adrese, bağlantıyla geldi',vm);
  // doğrulanmış adresi hiç olmayan hesapta bağlantı bekleyen adrese gider (bekletilir; aşağıda doğrulama akışı sürer)
  [s,d]=await post('login',{action:'request_reset',identifier:'ornek.test@example.com'}); const bek=mails();
  ok(bek.length===ms.length+1&&/reset=/.test(bek[bek.length-1].text)&&bek[bek.length-1].to.includes('ornek.test@example.com'),'doğrulanmamış kayıt adresine de yenileme bağlantısı gider');
  // bekleyen adres de korunur: yenileme bağlantısı ona gittiği için şifresiz değiştirilirse hesap ele geçirilebilirdi
  { const t=(await post('login',{username:'deniz',password:'Eski1234x'}))[1], tok=t.token||t.user.token, bekleyen=async()=>(await c.query("SELECT pending_email FROM users WHERE username='deniz'")).rows[0].pending_email, n=mails().length;
    [s,d]=await post('login',{action:'set_email',email:'hirsiz@x.com'},tok); const [s1]=await post('login',{action:'remove_email'},tok), [s2]=await post('login',{action:'set_email',email:'hirsiz@x.com',password:'Yanlis11'},tok);
    ok(s===403&&d.password===true&&s1===403&&s2===403&&await bekleyen()==='ornek.test@example.com'&&mails().length===n,'doğrulanmamış adres şifresiz değiştirilemez ve kaldırılamaz',[s,s1,s2,await bekleyen()]);
    ok(!(await p.isVisible('#cp-email-pass')),'Hesabım: bekleyen adreste şifre kutusu boşuna çıkmaz');
    await p.fill('#cp-email','baska@x.com'); ok(await p.isVisible('#cp-email-pass'),'başka adres yazılınca şifre sorulur'); await p.click('#cp-email-save'); await p.waitForTimeout(300); ok(/Önce şifrenizi yazın/.test(await p.textContent('#cp-email-msg'))&&await bekleyen()==='ornek.test@example.com','şifre boşken değişmez'); await p.screenshot({path:OUT+'acc_bekleyen.png'});
    await p.fill('#cp-email-pass','Eski1234x'); await p.click('#cp-email-save'); await p.waitForTimeout(1200); ok(await bekleyen()==='baska@x.com','doğru şifreyle değişir',await bekleyen());
    await c.query("UPDATE users SET pending_email='ornek.test@example.com' WHERE username='deniz'"); await c.query("DELETE FROM auth_attempts WHERE kind IN ('change_password','verify_mail')");
    await p.evaluate(()=>{document.querySelector('#cp-email').value='';AuthStore.loadEmailSection(document.querySelector('#cp-email-box').closest('dialog,[id$=modal]')||document);}); await p.waitForTimeout(600); ok(await p.inputValue('#cp-email')==='ornek.test@example.com'&&!(await p.isVisible('#cp-email-pass')),'aynı adrese yeniden göndermek şifre istemez');
    [s]=await post('login',{action:'set_email',email:'Ornek.Test@Example.com'},tok); ok(s===200,'sunucu da istemez',s); vm=mails().pop(); /* yeni bağlantı eskisini geçersiz kılar */ await c.query("DELETE FROM auth_attempts WHERE kind='verify_mail'"); }
  const vlink=/(http\S+verify_email=[A-Za-z0-9_-]+)/.exec(vm.text)[1];
  await p.goto(vlink); await css(p); await p.waitForTimeout(1000);
  ok(!/verify_email/.test(p.url()),'bağlantı anahtarı adres çubuğundan silindi',p.url());
  await p.evaluate(()=>AuthStore.openChangePasswordModal()); await p.waitForTimeout(700);
  ok(/ornek\.test@example\.com/.test(await p.textContent('#cp-email-status')),'e-posta doğrulandı olarak görünüyor');
  [s,d]=await post('login',{action:'verify_email',token:/verify_email=([A-Za-z0-9_-]+)/.exec(vm.text)[1]}); ok(s===400,'doğrulama bağlantısı ikinci kez kullanılamaz');
  // doğrulanmış adres: değiştirmek ve kaldırmak şifre ister
  { const t=(await post('login',{username:'deniz',password:'Eski1234x'}))[1], tok=t.token||t.user.token, satir=async()=>(await c.query("SELECT email,pending_email FROM users WHERE username='deniz'")).rows[0];
    const n0=mails().length; [s,d]=await post('login',{action:'set_email',email:'hirsiz@x.com'},tok); ok(s===403&&/şifrenizi/.test(d.error),'şifresiz adres değiştirilemez',[s,d]);
    [s,d]=await post('login',{action:'set_email',email:'hirsiz@x.com',password:'Yanlis11'},tok); ok(s===403&&d.error==='Şifre hatalı.','yanlış şifreyle adres değiştirilemez',[s,d]);
    [s]=await post('login',{action:'remove_email'},tok); const [s1]=await post('login',{action:'remove_email',password:'Yanlis11'},tok); let k=await satir(); ok(s===403&&s1===403&&k.email==='ornek.test@example.com'&&!k.pending_email&&mails().length===n0,'şifresiz kaldırılamaz, e-posta da gitmez',[s,s1,k]);
    for(let i=0;i<7;i++) await post('login',{action:'remove_email',password:'Yanlis11'},tok); [s]=await post('login',{action:'remove_email',password:'Eski1234x'},tok); ok(s===429&&(await satir()).email,'8 hatalı denemeden sonra beklenir',s);
    await c.query("DELETE FROM auth_attempts WHERE kind='change_password'");
    ok(await p.isVisible('#cp-email-pass'),'Hesabım: doğrulanmış adreste şifre kutusu görünür');
    await p.click('#cp-email-remove'); await p.waitForTimeout(300); ok(/Önce şifrenizi yazın/.test(await p.textContent('#cp-email-msg'))&&(await satir()).email,'şifre boşken kaldırılmaz, neden yazılır');
    await p.fill('#cp-email-pass','Yanlis11'); await p.click('#cp-email-remove'); await p.waitForTimeout(900); ok(/Şifre hatalı/.test(await p.textContent('#cp-email-msg'))&&(await satir()).email,'yanlış şifre ekranda söylenir');
    await p.fill('#cp-email','yeni.adres@x.com'); await p.fill('#cp-email-pass','Eski1234x'); await p.click('#cp-email-save'); await p.waitForTimeout(1200); k=await satir(); ok(k.pending_email==='yeni.adres@x.com'&&k.email==='ornek.test@example.com'&&await p.inputValue('#cp-email-pass')==='','doğru şifreyle yeni adres doğrulama bekler, eskisi durur, kutu boşalır',k);
    await p.fill('#cp-email-pass','Eski1234x'); await p.click('#cp-email-remove'); await p.waitForTimeout(1200); k=await satir(); ok(!k.email&&!k.pending_email&&!(await p.isVisible('#cp-email-pass'))&&/kaldırıldı/.test(await p.textContent('#cp-email-msg')),'doğru şifreyle kaldırılır, şifre kutusu kalkar',k);
    await c.query("UPDATE users SET email='ornek.test@example.com',email_verified=TRUE,pending_email=NULL WHERE username='deniz'"); await c.query("DELETE FROM auth_attempts WHERE kind='verify_mail'"); }
  // çıkış → şifremi unuttum
  await p.evaluate(()=>{document.getElementById('change-password-modal').classList.add('hidden'); localStorage.clear();}); await p.goto('http://localhost:'+process.env.PORT+'/'); await css(p);
  await p.click('#gate-forgot-btn'); await p.fill('#fg-id','ORNEK.TEST@example.com'); await p.click('#fg-submit'); await p.waitForTimeout(1500);
  ok(/bağlantısı gönderildi/.test(await p.textContent('#fg-msg')),'şifremi unuttum: genel başarı mesajı');
  await p.screenshot({path:OUT+'forgot.png'});
  ms=mails(); let rm=ms[ms.length-1];
  ok(rm&&/reset=/.test(rm.text)&&/Şifre yenileme/.test(rm.subject),'yenileme e-postası geldi',rm&&rm.subject);
  fs.writeFileSync(OUT+'reset_mail.html', rm.html);
  // kullanıcı adıyla da istek → eski bağlantı geçersizleşir
  [s,d]=await post('login',{action:'request_reset',identifier:'deniz'}); ms=mails(); const rm2=ms[ms.length-1];
  const tok1=/reset=([A-Za-z0-9_-]+)/.exec(rm.text)[1], tok2=/reset=([A-Za-z0-9_-]+)/.exec(rm2.text)[1];
  ok(tok1!==tok2,'kullanıcı adıyla da istenebiliyor; yeni bağlantı üretildi');
  [s,d]=await post('login',{action:'reset_password',token:tok1,new_password:'Yeni5678x'}); ok(s===400,'eski (yerine yenisi gönderilmiş) bağlantı geçersiz');
  // zayıf şifre bağlantıyı yakmaz
  [s,d]=await post('login',{action:'reset_password',token:tok2,new_password:'123'}); ok(s===400&&/8 karakter/.test(d.error),'zayıf şifre reddedilir');
  // arayüzden yenile
  const link2=/(http\S+reset=[A-Za-z0-9_-]+)/.exec(rm2.text)[1];
  await p.goto(link2); await css(p); await p.waitForTimeout(500);
  ok(await p.isVisible('#reset-modal')&&!/reset=/.test(p.url()),'bağlantı açılınca Yeni Şifre ekranı, anahtar adresten silindi');
  await p.screenshot({path:OUT+'reset_modal.png'});
  await p.fill('#rs-new','Çiçek2025a'); await p.fill('#rs-new2','Çiçek2025a'); await p.click('#rs-submit'); await p.waitForTimeout(1800);
  ok(await p.evaluate(()=>!!(AuthStore.user&&AuthStore.user.token&&AuthStore.user.username==='deniz')),'şifre yenilendi ve oturum açıldı');
  [s,d]=await post('login',{username:'deniz',password:'Eski1234x'}); ok(s===401,'eski şifre artık geçersiz');
  [s,d]=await post('login',{username:'deniz',password:'Çiçek2025a'.normalize('NFD')}); ok(s===200,'yeni şifre (Türkçe harfli, farklı klavye) ile giriş');
  [s,d]=await post('login',{action:'reset_password',token:tok2,new_password:'Baska1234'}); ok(s===400&&d.expired===true,'bağlantı ikinci kez kullanılamaz');
  // kilit kaldırılıyor mu: 8 hatalı giriş → kilit → reset → giriş
  for(let i=0;i<8;i++) await post('login',{username:'deniz',password:'yanlis'+i});
  [s,d]=await post('login',{username:'deniz',password:'Çiçek2025a'}); ok(s===429,'8 hatalı deneme sonrası kilit');
  await post('login',{action:'request_reset',identifier:'deniz'}); ms=mails(); const tok3=/reset=([A-Za-z0-9_-]+)/.exec(ms[ms.length-1].text)[1];
  [s,d]=await post('login',{action:'reset_password',token:tok3,new_password:'Kilit1234'}); ok(s===200&&d.token,'kilitliyken e-postayla yenileme çalışır');
  [s,d]=await post('login',{username:'deniz',password:'Kilit1234'}); ok(s===200,'yenileme sonrası kilit kalktı');
  // e-postayla giriş
  await c.query("DELETE FROM auth_attempts");
  const h=async x=>auth.hashPassword(x), giris=(u,p)=>post('login',{username:u,password:p});
  await c.query("INSERT INTO users (username,password_hash,email,email_verified,pending_email) VALUES ('iki1',$1,'iki@x.com',TRUE,NULL),('iki2',$2,NULL,FALSE,'iki@x.com'),('bekleyen',$3,NULL,FALSE,'bek@x.com')",[await h('Birinci1'),await h('Ikinci22'),await h('Bekler33')]);
  [s,d]=await giris(' IKI@x.com ','Birinci1'); ok(s===200&&d.user.username==='iki1','doğrulanmış e-postayla giriş (büyük harf, boşluk)',d);
  [s,d]=await giris('iki@x.com','Ikinci22'); ok(s===200&&d.user.username==='iki2','aynı adresli iki hesap: şifresi tutan açılır',d);
  [s,d]=await giris('bek@x.com','Bekler33'); ok(s===200&&d.user.username==='bekleyen','doğrulanmamış e-postayla da giriş',d);
  [s,d]=await giris('iki1','Birinci1'); ok(s===200,'kullanıcı adıyla giriş sürer');
  const y1=await giris('iki@x.com','Yanlis11'), y2=await giris('yok@x.com','Yanlis11'), y3=await giris('yokboyle','Yanlis11'); ok(y1[0]===401&&[y2,y3].every(y=>y[0]===401&&y[1].error===y1[1].error),'hata metni hesabın varlığını belli etmez',[y1,y2,y3]);
  await c.query("DELETE FROM auth_attempts"); for(let i=0;i<8;i++) await giris('iki1','Yanlis11');
  [s,d]=await giris('iki1','Birinci1'); ok(s===429,'kullanıcı adı kilitlendi'); [s,d]=await giris('iki@x.com','Birinci1'); ok(s===401&&d.error===y1[1].error,'kilit e-postayla aşılamaz, kilitli olduğu da belli olmaz',d); [s,d]=await giris('iki@x.com','Ikinci22'); ok(s===200,'aynı adresli öbür hesap etkilenmez',d);
  await c.query("DELETE FROM auth_attempts"); for(let i=0;i<8;i++) await giris('iki@x.com','Yanlis11');
  [s]=await giris('iki@x.com','Birinci1'); const [s2]=await giris('iki1','Birinci1'); ok(s===429&&s2===429,'e-postayla yapılan hatalar kullanıcı adını da kilitler',[s,s2]);
  await c.query("DELETE FROM auth_attempts"); await c.query("UPDATE users SET disabled=TRUE WHERE username='iki1'"); [s]=await giris('iki@x.com','Birinci1'); ok(s===403,'dondurulmuş hesap e-postayla da açılmaz');
  // yenileme: hangi adrese gider, ne zaman geçersizleşir
  await c.query("DELETE FROM auth_attempts"); await c.query("INSERT INTO users (username,password_hash,email,email_verified,pending_email) VALUES ('yeni1',$1,NULL,FALSE,'yeni1@x.com'),('iki3',$1,'eski@x.com',TRUE,'yenisi@x.com')",[await h('Birinci1')]);
  const iste=async id=>{await c.query("DELETE FROM auth_attempts"); const n=mails().length, r=await post('login',{action:'request_reset',identifier:id}); return {m:mails().slice(n),t:r[1].message};}, anahtar=m=>/reset=([A-Za-z0-9_-]+)/.exec(m.text)[1], kul=async u=>(await c.query('SELECT * FROM users WHERE username=$1',[u])).rows[0], yenile=(t,s)=>post('login',{action:'reset_password',token:t,new_password:s});
  let g=await iste('yeni1'); const genel=(await iste('yok2@x.com')); ok(g.m.length===1&&g.m[0].to.includes('yeni1@x.com')&&!genel.m.length&&genel.t===g.t,'kullanıcı adıyla da bekleyen adrese gider; yanıt hesabın varlığını belli etmez',[g,genel]);
  await c.query("UPDATE users SET pending_email='baska@x.com' WHERE username='yeni1'"); [s]=await yenile(anahtar(g.m[0]),'Yepyeni12'); let k=await kul('yeni1'); ok(s===400&&!k.email_verified&&(await giris('yeni1','Birinci1'))[0]===200,'adres değiştiyse eski kutudaki bağlantı çalışmaz',[s,k.email]);
  g=await iste('baska@x.com'); [s,d]=await yenile(anahtar(g.m[0]),'Yepyeni12'); k=await kul('yeni1'); ok(s===200&&d.token&&k.email==='baska@x.com'&&k.email_verified&&!k.pending_email,'yenileyince adres doğrulanmış olur',k);
  g=await iste('yenisi@x.com'); ok(!g.m.length,'doğrulanmış adresi olan hesapta bekleyen adrese gitmez',g.m); g=await iste('eski@x.com'); [s]=await yenile(anahtar(g.m[0]),'Yepyeni34'); k=await kul('iki3'); ok(g.m.length===1&&s===200&&k.email==='eski@x.com'&&k.pending_email==='yenisi@x.com','doğrulanmış adresle yenileme bekleyen adrese dokunmaz',k);
  for(let i=0;i<6;i++) await c.query("INSERT INTO users (username,password_hash,pending_email) VALUES ($1,'x','kurban@x.com')",['sahte'+i]); await c.query("INSERT INTO users (username,password_hash,email,email_verified) VALUES ('kurban','x','kurban@x.com',TRUE)");
  g=await iste('kurban@x.com'); ok(g.m.length===5&&/Merhaba kurban,/.test(g.m[0].text),'aynı adresi yazan sahte hesaplar gerçek sahibini engelleyemez',g.m.map(x=>x.text.slice(0,20)));
  // giriş ekranı
  await p.setViewportSize({width:320,height:568}); await p.evaluate(()=>{localStorage.clear();}); await p.goto('http://localhost:'+process.env.PORT+'/'); await p.waitForSelector('#gate-username'); await p.waitForTimeout(300);
  const ekran=()=>p.evaluate(()=>({tasma:document.documentElement.scrollWidth-innerWidth,kural:[...document.querySelectorAll('.gate-new')].map(e=>e.getClientRects().length>0).join(),etiket:document.getElementById('gate-username-label').textContent,kucuk:[...document.querySelectorAll('.gate button,.gate input')].filter(e=>e.offsetHeight&&e.offsetHeight<44).length}));
  let e=await ekran(); ok(e.tasma<=0&&e.kural==='false,false,false'&&/e-posta/.test(e.etiket)&&!e.kucuk,'giriş: e-posta da yazılabilir, 320 px sığar',e); await p.setViewportSize({width:390,height:800}); await p.screenshot({path:require('path').join(__dirname,'../.cikti/giris.png')});
  await p.click('#gate-toggle-mode-btn'); e=await ekran(); ok(e.tasma<=0&&e.kural==='true,true,true'&&e.etiket==='Kullanıcı adı'&&!e.kucuk,'kayıt: kurallar hep görünür',e); await p.screenshot({path:require('path').join(__dirname,'../.cikti/kayit.png')}); await p.click('#gate-toggle-mode-btn');
  // istek sınırı
  let last; for(let i=0;i<4;i++){ [s,d]=await post('login',{action:'request_reset',identifier:'spam@x.com'}); last=s; } ok(last===429,'aynı adrese saatte 3 istekten fazlası engellenir');
  for(let i=0;i<8;i++) await post('login',{action:'request_reset',identifier:'spam@x.com'}); [s,d]=await post('login',{action:'request_reset',identifier:'baska@x.com'}); ok(s===200,'bir kişinin tekrarı ağdaki başkasının şifre yenilemesini engellemez',[s,d]);
  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  await c.end(); await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
