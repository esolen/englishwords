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
  await c.end();
  await p.fill('#cp-email','Ornek.Test@Example.com'); await p.click('#cp-email-save'); await p.waitForTimeout(1200);
  ok(/doğrulama bağlantısı gönderildi/.test(await p.textContent('#cp-email-msg')),'doğrulama e-postası gönderildi mesajı');
  await p.screenshot({path:OUT+'acc_modal.png'});
  let ms=mails(); const vm=ms[ms.length-1];
  ok(vm&&vm.to.includes('ornek.test@example.com')&&/verify_email=/.test(vm.text),'doğrulama e-postası küçük harfli adrese, bağlantıyla geldi',vm);
  // doğrulanmadan reset gitmez
  [s,d]=await post('login',{action:'request_reset',identifier:'ornek.test@example.com'});
  ok(mails().length===ms.length,'doğrulanmamış e-postaya yenileme bağlantısı gitmez');
  const vlink=/(http\S+verify_email=[A-Za-z0-9_-]+)/.exec(vm.text)[1];
  await p.goto(vlink); await css(p); await p.waitForTimeout(1000);
  ok(!/verify_email/.test(p.url()),'bağlantı anahtarı adres çubuğundan silindi',p.url());
  await p.evaluate(()=>AuthStore.openChangePasswordModal()); await p.waitForTimeout(700);
  ok(/ornek\.test@example\.com/.test(await p.textContent('#cp-email-status')),'e-posta doğrulandı olarak görünüyor');
  [s,d]=await post('login',{action:'verify_email',token:/verify_email=([A-Za-z0-9_-]+)/.exec(vm.text)[1]}); ok(s===400,'doğrulama bağlantısı ikinci kez kullanılamaz');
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
  [s,d]=await post('login',{action:'reset_password',token:tok2,new_password:'Baska1234'}); ok(s===400,'bağlantı ikinci kez kullanılamaz');
  // kilit kaldırılıyor mu: 8 hatalı giriş → kilit → reset → giriş
  for(let i=0;i<8;i++) await post('login',{username:'deniz',password:'yanlis'+i});
  [s,d]=await post('login',{username:'deniz',password:'Çiçek2025a'}); ok(s===429,'8 hatalı deneme sonrası kilit');
  await post('login',{action:'request_reset',identifier:'deniz'}); ms=mails(); const tok3=/reset=([A-Za-z0-9_-]+)/.exec(ms[ms.length-1].text)[1];
  [s,d]=await post('login',{action:'reset_password',token:tok3,new_password:'Kilit1234'}); ok(s===200&&d.token,'kilitliyken e-postayla yenileme çalışır');
  [s,d]=await post('login',{username:'deniz',password:'Kilit1234'}); ok(s===200,'yenileme sonrası kilit kalktı');
  // istek sınırı
  let last; for(let i=0;i<4;i++){ [s,d]=await post('login',{action:'request_reset',identifier:'spam@x.com'}); last=s; } ok(last===429,'aynı adrese saatte 3 istekten fazlası engellenir');
  ok(p.errs.length===0,'sayfa hatası yok',p.errs);
  await b.close(); console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
