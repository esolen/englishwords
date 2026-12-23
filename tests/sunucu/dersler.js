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
  const [,A]=await post('login',{username:'ayse',password:'Ayse12345'}); const U='http://localhost:'+process.env.PORT+'/api/';
  const get=async(q,t=A.token)=>{const r=await fetch(U+'lessons?'+q,{headers:t?{Authorization:'Bearer '+t}:{}});return [r.status,await r.json()];};
  const put=async(b,t=A.token)=>{const r=await fetch(U+'lessons',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});return [r.status,await r.json()];};
  ok((await get('overview=1',null))[0]===401&&(await put({action:'reset'},null))[0]===401,'oturumsuz 401');
  let [,o]=await get('overview=1'); ok(o.levels.length===5&&o.user_level===1&&o.levels.every(l=>l.done===0),'harita: 5 seviye',o); console.log('INFO seviyeler '+o.levels.map(l=>l.total).join(' / '));
  const sum=o.levels.reduce((a,l)=>a+l.total,0);
  let [,l1]=await get('level=1'); ok(l1.lesson.words_data.length===10&&l1.lesson.words_data.every(w=>w.yds_level===1)&&new Set(l1.lesson.words_data.map(w=>w.english)).size===10,'ders: 10 ayrı kelime, hepsi seviye 1',l1.lesson&&l1.lesson.words_data.map(w=>w.yds_level));
  const W=l1.lesson.words_data.map(w=>w.english);
  let [,r]=await put({action:'complete',level_number:1,correct_count:7,total_questions:10,completed_words:W}); ok(!r.passed&&r.levels[0].done===0,'7/10 geçmez, kelime tamamlanmaz',r);
  [,r]=await put({action:'complete',level_number:1,correct_count:8,total_questions:10,completed_words:[...W.slice(0,8),'uydurma-kelime']}); ok(r.passed&&r.levels[0].done===8&&!r.leveled_up,'8/10 geçer: 8 kelime, uydurma kelime sayılmaz',r);
  let seen=false; for(let i=0;i<8;i++){const [,x]=await get('level=1'); if(x.lesson.words_data.some(w=>W.slice(0,8).includes(w.english)))seen=true;} ok(!seen,'tamamlanan kelime yeni derste gelmez');
  // yıldızlı küçük liste: seviye atlatmaz
  const S=async w=>fetch(U+'study-list/add',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+A.token},body:JSON.stringify({english:w,word:w})});
  let [,l3]=await get('level=3'); const T=l3.lesson.words_data.map(w=>w.english); for(const w of T) await S(w);
  [,o]=await get('overview=1&study_only=true'); ok(o.levels[2].total===10&&o.levels[0].total===0,'filtre: 10 yıldızlı kelime kendi seviyesinde',o.levels);
  [,r]=await get('level=1&study_only=true'); ok(r.lesson.level_number===3,'boş seviyede en yakın dolu seviye',r.lesson&&r.lesson.level_number);
  [,r]=await put({action:'complete',level_number:3,correct_count:10,total_questions:10,completed_words:T,study_only:true}); ok(r.passed&&!r.leveled_up&&r.new_level===1&&r.levels[2].done===10,'küçük liste bitince genel seviye ATLAMAZ',r);
  [,r]=await get('level=3&study_only=true'); ok(r.lesson.review===true&&r.lesson.words_data.length===10,'bitmiş havuz: tekrar dersi'); [,o]=await get('overview=1'); ok(o.levels[2].done===10&&o.levels[0].done===8,'tekrar dersi ilerlemeyi SİLMEZ',o.levels);
  // seviyeyi gerçekten bitir (doğrudan veritabanında, son 1 kelime hariç)
  const {Client}=require(require('path').join(__dirname,'../../')+'node_modules/pg'); const c=new Client(process.env.DATABASE_URL); await c.connect();
  const uid=(await c.query("SELECT id FROM users WHERE username='ayse'")).rows[0].id; const {levelOf,difficultyOf}=require(require('path').join(__dirname,'../../')+'api/_levels'); const rows=(await c.query('SELECT lower(trim(english)) k, english, yds_level FROM user_words')).rows; const all=[...new Set(rows.filter(x=>levelOf(x)===1).map(x=>x.k))];
  await c.query('UPDATE lesson_progress SET completed_word_ids=$1 WHERE user_id=$2',[JSON.stringify({4:all.slice(1),3:T.map(x=>x.toLowerCase())}),uid]);
  [,o]=await get('overview=1'); ok(o.levels[0].done===o.levels[0].total-1,'eski kayıtta başka seviyeye yazılmış kelimeler de sayılır',[o.levels[0],all.length]);
  [,r]=await get('level=1'); const lone=r.lesson.words_data.filter(w=>w.english.toLowerCase().trim()===all[0]); ok(r.lesson.words_data.length===10&&r.lesson.new_words===1&&!r.lesson.is_mini&&lone.length===1,'son kalan 1 kelime: ders bitmiş kelimelerle 10\'a tamamlanır',r.lesson);
  [,r]=await put({action:'complete',level_number:1,correct_count:10,total_questions:10,completed_words:r.lesson.words_data.map(w=>w.english)}); ok(r.leveled_up&&r.new_level===2&&r.level_complete&&!r.all_levels_complete,'seviye tümüyle bitince 2. seviye açılır',r);
  // seviye içi sıra + yönetici elle seviye + veritabanı değişmez
  const rk=k=>difficultyOf({english:k}).rank, l4=rows.filter(x=>levelOf(x)===4).map(x=>rk(x.k)).sort((a,b)=>a-b); let mx=0; for(let i=0;i<4;i++){const [,x]=await get('level=4'); mx=Math.max(mx,...x.lesson.words_data.map(w=>rk(w.english)));} ok(mx<=l4[24],'ders, seviyenin sıradaki en kolay 25 kelimesinden seçilir',[mx,l4[24]]);
  const [,Y0]=await post('login',{username:'yonetici',password:'Yonetim2026'}); const adm=async b=>(await fetch(U+'admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+Y0.token},body:JSON.stringify(b)})).json();
  let lib=(await adm({action:'library_list'})).words, one=lib.find(x=>x.english==='abate'); ok(one&&one.yds_level===5&&levelOf({english:'agree with',yds_level:5})===1,'panelde yeni seviye görünür',one);
  await adm({action:'library_update',id:one.id,english:one.english,turkish:one.turkish,yds_level:2}); const s2=async()=>(await adm({action:'library_list'})).words.find(x=>x.id===one.id).yds_level; ok(await s2()===2,'elle verilen seviye geçerli'); await adm({action:'library_update',id:one.id,english:one.english,turkish:one.turkish}); ok(await s2()===2,'seviye gönderilmeden düzenlenince elle seviye korunur');
  ok((await c.query('SELECT count(*)::int n FROM user_words WHERE yds_level>5')).rows[0].n===1,'seviyeler veritabanına yazılmaz (yalnızca elle verilen)');
  let w=await (await fetch(U+'words',{headers:{Authorization:'Bearer '+A.token}})).json(); ok(w.lesson_level===2&&w.count>=sum&&w.words.every(x=>x.yds_level>=1&&x.yds_level<=5)&&w.words.find(x=>x.english==='abate').yds_level===2,'kelime yanıtında seviye',w.lesson_level);
  const [,Y]=await post('login',{username:'yonetici',password:'Yonetim2026'}); const n0=(await c.query('SELECT count(*) n, md5(string_agg(english||turkish,\'|\' ORDER BY id)) h FROM user_words')).rows[0]; [,o]=await get('overview=1',Y.token); ok(o.user_level===1&&o.levels.every(l=>!l.done),'ilerleme kişiye özel');
  [,r]=await put({action:'reset'}); [,o]=await get('overview=1'); ok(r.reset&&o.user_level===1&&o.levels.every(l=>!l.done),'sıfırlama'); const n1=(await c.query('SELECT count(*) n, md5(string_agg(english||turkish,\'|\' ORDER BY id)) h FROM user_words')).rows[0]; ok(n0.n===n1.n&&n0.h===n1.h,'kelimeler değişmedi'); await c.end();
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close(); process.exit(fails?1:0);
})().catch(e=>{console.log('Error',e.message.replace(/\n/g,' ~ ').slice(0,900));process.exit(1)});
