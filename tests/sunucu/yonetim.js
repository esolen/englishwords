const B='http://localhost:'+process.env.PORT+'/api/';
let fails=0; const ok=(c,m,d)=>{ if(c) console.log('PASS',m); else {fails++; console.log('FAIL',m,'→',JSON.stringify(d).slice(0,300));} };
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});let j=null;try{j=await r.json();}catch(e){};return [r.status,j||{}];};
const adm=(b,t)=>post('admin',b,t);
(async()=>{
  let s,d;
  [s,d]=await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'}); ok(s===201,'yönetici kaydı',d);
  [s,d]=await post('auth/login',{username:'yonetici',password:'Yonetim2026'}); ok(d.is_admin===true,'girişte is_admin=true',d); const A=d.token;
  [s,d]=await post('auth/register',{username:'ali',password:'Ali12345x',email:'ali@x.com'});
  [s,d]=await post('auth/login',{username:'ali',password:'Ali12345x'}); ok(d.is_admin===false,'normal kullanıcı is_admin=false',d); let U=d.token; const aliId=d.user.id;
  [s,d]=await post('auth/login',{action:'account'},U); ok(d.is_admin===false,'account: ali admin değil');
  [s,d]=await post('auth/login',{action:'account'},A); ok(d.is_admin===true,'account: yönetici admin');
  // Güvenlik
  [s,d]=await adm({action:'users'}); ok(s===401,'oturumsuz → 401',d);
  [s,d]=await adm({action:'users'},U); ok(s===403,'normal kullanıcı → 403',d);
  [s,d]=await adm({action:'library_delete',ids:[1,2,3]},U); ok(s===403,'normal kullanıcı kütüphane silemez',d);
  [s,d]=await post('auth/login',{username:'ali',password:'Ali12345x',is_admin:true}); ok(d.is_admin===false,'istemci is_admin gönderse de admin olmaz');
  // İlerleme oluştur
  await post('words',{action:'progress',items:[{word:'abundant',stage:2,interval:3,streak:2,correct:3,wrong:1,due:Date.now()+86400000,seen:Date.now()}]},U);
  await post('study-list/add',{english:'vague'},U);
  await post('words/wrong',{word:'hinder',action:'add'},U);
  // Listeler
  [s,d]=await adm({action:'overview'},A); ok(s===200&&d.counts.users===3&&d.counts.library_words>0,'özet sayıları',d);
  [s,d]=await adm({action:'users'},A); ok(d.users.length===3&&d.users.find(u=>u.username==='owner').is_library_owner&&d.users.find(u=>u.username==='yonetici').is_admin,'kullanıcı listesi + rozetler',d);
  ok(!JSON.stringify(d).includes('password_hash')&&!JSON.stringify(d).includes('scrypt'),'şifre özeti asla gönderilmez');
  [s,d]=await adm({action:'user_detail',user_id:aliId},A);
  ok(d.study_list.includes('vague')&&d.hard_words.includes('hinder')&&d.progress.some(p=>p.word_key==='abundant'&&p.stage===2)&&d.stages[2]===1,'kişisel ilerleme görünür',d);
  // Şifre belirle
  [s,d]=await adm({action:'set_password',user_id:aliId,new_password:'kisa'},A); ok(s===400,'zayıf şifre reddedilir');
  [s,d]=await adm({action:'set_password',user_id:aliId,new_password:'YeniSifre9'},A); ok(s===200,'şifre belirlendi',d);
  [s,d]=await post('words',{action:'progress',items:[]},U); ok(s===401,'eski oturum kapandı');
  [s,d]=await post('auth/login',{username:'ali',password:'YeniSifre9'}); ok(d.success,'yeni şifreyle giriş'); U=d.token;
  // Dondur
  [s,d]=await adm({action:'set_disabled',user_id:aliId,disabled:true},A); ok(s===200,'donduruldu');
  [s,d]=await post('words',{action:'progress',items:[]},U); ok(s===401,'dondurulunca oturum geçersiz');
  [s,d]=await post('auth/login',{username:'ali',password:'YeniSifre9'}); ok(s===403&&/askıya/.test(d.error),'dondurulmuş hesap giriş yapamaz',d);
  [s,d]=await adm({action:'set_disabled',user_id:aliId,disabled:false},A);
  [s,d]=await post('auth/login',{username:'ali',password:'YeniSifre9'}); ok(d.success,'açılınca giriş yapar'); U=d.token;
  // Kendini dondur/sil, kütüphane sahibini sil
  const me=(await adm({action:'users'},A))[1].users; const yid=me.find(u=>u.username==='yonetici').id, oid=me.find(u=>u.username==='owner').id;
  [s,d]=await adm({action:'set_disabled',user_id:yid,disabled:true},A); ok(s===400,'yönetici kendini donduramaz');
  [s,d]=await adm({action:'delete_user',user_id:oid,confirm_username:'owner'},A); ok(s===400,'kütüphane sahibi silinemez',d);
  // Kütüphane
  [s,d]=await adm({action:'library_list'},A); const n0=d.words.length; ok(n0>0,'kütüphane listesi');
  [s,d]=await adm({action:'library_add',words:[{english:'meticulous',turkish:'titiz, çok dikkatli'},{english:'abundant',turkish:'bol'},{english:'',turkish:'x'}]},A);
  ok(d.added===1&&d.skipped===2,'kütüphaneye ekle (tekrar/eksik atlanır)',d);
  [s,d]=await adm({action:'library_list'},A); const met=d.words.find(w=>w.english==='meticulous'); ok(met&&met.yds_level>=1,'eklenen kelime + YDS seviyesi');
  [s,d]=await post('words',{},U).catch(()=>[0,{}]);
  let r=await fetch(B+'words',{headers:{Authorization:'Bearer '+U}}); let wj=await r.json(); ok(wj.words.some(w=>w.english==='meticulous'&&w.library),'diğer kullanıcı yeni kütüphane kelimesini görür');
  [s,d]=await adm({action:'library_update',id:met.id,english:'meticulous',turkish:'titiz, kılı kırk yaran',yds_level:4,example_en:'She is meticulous.'},A); ok(s===200,'kelime düzenlendi',d);
  [s,d]=await adm({action:'library_list'},A); ok(d.words.find(w=>w.id===met.id).turkish==='titiz, kılı kırk yaran'&&d.words.find(w=>w.id===met.id).yds_level===4,'düzenleme kaydedildi');
  // Ali'nin kendi kelimesi kütüphane işlemiyle değiştirilemez
  await post('words/add',{words:[{english:'aliword',turkish:'alinin'}]},U);
  r=await fetch(B+'words',{headers:{Authorization:'Bearer '+U}}); wj=await r.json(); const aw=wj.words.find(w=>w.english==='aliword');
  [s,d]=await adm({action:'library_update',id:aw.id,english:'hacked',turkish:'x'},A); ok(s===404,'kütüphane dışı kelime düzenlenemez',d);
  [s,d]=await adm({action:'library_delete',ids:[aw.id]},A); ok(d.deleted===0,'kütüphane dışı kelime silinemez',d);
  [s,d]=await adm({action:'library_delete',ids:[met.id]},A); ok(d.deleted===1,'kütüphaneden sil');
  // Sil
  [s,d]=await adm({action:'delete_user',user_id:aliId,confirm_username:'yanlis'},A); ok(s===400,'yanlış onay → silinmez');
  [s,d]=await adm({action:'delete_user',user_id:aliId,confirm_username:'ali'},A); ok(s===200,'hesap silindi',d);
  [s,d]=await post('auth/login',{username:'ali',password:'YeniSifre9'}); ok(s===401,'silinen hesap giriş yapamaz');
  // Kayıt
  [s,d]=await adm({action:'log'},A); const acts=d.log.map(l=>l.action);
  ok(['delete_user','library_delete','library_update','library_add','set_password','view_user','disable_user','enable_user'].every(a=>acts.includes(a)),'işlem kaydı tutuluyor',acts);
  ok(!/ali@x\.com/.test(JSON.stringify(d.log))&&!d.log.some(l=>l.target==='ali'),'silinen hesabın adı ve e-postası işlem kaydında kalmaz',d.log.filter(l=>/ali/.test(l.target+l.detail)));
  // Sınırlar: aynı anda gelen denemeler de sayılır; kelime ucu sınırsız değildir
  [s,d]=await post('auth/register',{username:'veli',password:'Veli12345x',email:'v@x.com'}); const V=d.token;
  r=await Promise.all([...Array(25)].map((_,i)=>post('auth/login',{username:'veli',password:'Yanlis123'+i}))); ok(r.filter(x=>x[0]===401).length<=8&&r.some(x=>x[0]===429),'aynı anda 25 yanlış giriş: en çok 8 şifre denenir',r.map(x=>x[0]));
  // Gerçekten aynı anda (ayrı bağlantılarla) gelen denemeler: kilit olmadan 200 turun 41'inde sınır aşılıyordu
  { const {Pool}=require('pg'), auth=require('../../api/_auth'), pool=new Pool({connectionString:process.env.DATABASE_URL,max:25}); let en=0; for(let i=0;i<60;i++) en=Math.max(en,(await Promise.all([...Array(25)].map(()=>auth.reserveAttempt(pool,'login_user','yaris'+i,8,15)))).filter(Boolean).length); await pool.end(); ok(en===8,'25 ayrı bağlantıdan aynı anda gelen denemelerde de sınır 8',en); }
  r=await Promise.all([...Array(20)].map((_,i)=>post('auth/login',{action:'change_password',current_password:'Yanlis123'+i,new_password:'YeniSifre9'},V))); ok(r.filter(x=>x[0]===401).length<=8&&r.some(x=>x[0]===429),'şifre değiştirmede mevcut şifre sınırsız denenemez',r.map(x=>x[0]));
  await post('auth/register',{username:'can',password:'Can12345x',email:'c@x.com'}); r=await Promise.all([...Array(8)].map(()=>post('auth/login',{username:'can',password:'Can12345x'}))); ok(r.every(x=>x[0]===200),'aynı anda doğru girişler birbirini kilitlemez',r.map(x=>x[0]));
  [s,d]=await post('words/add',{words:[...Array(201)].map((_,i)=>({english:'w'+i,turkish:'t'}))},V); ok(s===400,'bir seferde en çok 200 kelime',d);
  for(let i=0;i<10;i++) await post('words/add',{words:[...Array(200)].map((_,k)=>({english:'w'+i+'x'+k,turkish:'t'}))},V); [s,d]=await post('words/add',{words:[{english:'fazla',turkish:'t'}]},V); ok(s===400,'hesap başına kelime sınırı',d);
  [s,d]=await post('words/add',{words:[null,{english:{a:1},turkish:5}]},V); ok(s===400,'bozuk kayıt sunucuyu düşürmez',[s,d]);
  [s,d]=await post('words/wrong',{word:'a'.repeat(300)},V); ok(s===400,'aşırı uzun kelime zorlu listesine yazılmaz',d); [s,d]=await post('study-list/add',{english:'a'.repeat(300)},V); ok(s===400,'aşırı uzun kelime favorilere yazılmaz',d);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ');
})();
