// Vercel benzeri yerel sunucu: /api/* → api/**.js, diğerleri statik
const R=require('path').join(__dirname,'../');
process.env.LIBRARY_OWNER_USERNAME='owner';
const pg=require(R+'node_modules/pg'); const Orig=pg.Pool; pg.Pool=class extends Orig{constructor(c){delete c.ssl;super(c);}};
// E-postalar gönderilmez, dosyaya yazılır (tests/.cikti/posta-PORT.jsonl)
Object.assign(process.env,{SMTP_USER:'test@example.com',SMTP_PASS:'test',APP_URL:'http://localhost:'+process.env.PORT});
const POSTA=require('path').join(__dirname,'.cikti','posta-'+process.env.PORT+'.jsonl'); require('fs').rmSync(POSTA,{force:true});
require(R+'node_modules/nodemailer').createTransport=()=>({sendMail:async m=>{require('fs').appendFileSync(POSTA,JSON.stringify({to:String(m.to),subject:m.subject,text:m.text,html:m.html})+'\n');}});
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
let DOWN=false, BEKLE=0, BOZ='', YENI='', KARSILAMA=false, GUN=false;   // __karsilama: yalnızca bu açıkken çalışma düzeni sorulur ve karşılama gelir (öbür testler doğrudan ana ekranla başlar; __gun?v=1: gün gün düzeniyle) · __bekle: yerel dosyalar geç gelir; __boz: o adres 500 döner
const routes={'/api/words':'api/words.js','/api/auth/login':'api/auth/login.js','/api/auth/register':'api/auth/register.js','/api/words/add':'api/words/add.js','/api/words/wrong':'api/words/wrong.js','/api/statistics/update':'api/statistics/update.js','/api/statistics/remove-wrong':'api/statistics/remove-wrong.js','/api/study-list':'api/study-list/index.js','/api/study-list/add':'api/study-list/add.js','/api/study-list/remove':'api/study-list/remove.js','/api/lessons':'api/lessons/index.js','/api/admin':'api/admin.js'};
(async()=>{
  const {getPool,ensureTables}=require(R+'api/_db.js'); await ensureTables(); const pool=getPool();
  const legacy=crypto.createHash('sha256').update('1234_englishwords_salt').digest('hex');
  await pool.query("INSERT INTO users(username,password_hash) VALUES('owner',$1)",[legacy]);
  const sample=['abundant:bol','accurate:doğru, kesin','achieve:başarmak','acquire:edinmek','adequate:yeterli','adjust:ayarlamak','brief:kısa','cease:durdurmak','vague:muğlak','hinder:engellemek','notion:kavram','obtain:elde etmek','precise:kesin','scarce:kıt','fragile:kırılgan','abandon:terk etmek','plentiful:bol; çok','ample:yeterli, bol, geniş','consequently:sonuç olarak, bu nedenle, dolayısıyla','carry out:yerine getirmek, uygulamak, gerçekleştirmek','nevertheless:yine de, bununla birlikte','sufficient:yeterli, kâfi','deteriorate:kötüleşmek, bozulmak','stop:durdurmak, durmak','exact:kesin, tam','abundant:bol','accurate:doğru, kesin','achieve:başarmak','acquire:edinmek','adequate:yeterli','adjust:ayarlamak','brief:kısa','cease:durdurmak','vague:muğlak'];
  for(const s of sample){const [e,t]=s.split(':'); await pool.query("INSERT INTO user_words(user_id,english,turkish) VALUES(1,$1,$2)",[e,t]);}
  http.createServer((req,res)=>{
    const u=new URL(req.url,'http://x');
    if(u.pathname==='/__down'){DOWN=u.searchParams.get('v')==='1';return res.end('ok');}
    if(u.pathname==='/__bekle'){BEKLE=+u.searchParams.get('v')||0;return res.end('ok');}
    if(u.pathname==='/__karsilama'){KARSILAMA=u.searchParams.get('v')==='1';return res.end('ok');}
    if(u.pathname==='/__gun'){GUN=u.searchParams.get('v')==='1';return res.end('ok');}
    if(u.pathname==='/__yeni'){YENI=u.searchParams.get('v')||'';return res.end('ok');}   // yeni sürüm yayınlanmış gibi: sw.js ve app.js?v= değişir
    if(u.pathname==='/__boz'){BOZ=u.searchParams.get('f')||'';return res.end('ok');}
    if(u.pathname.startsWith('/api/')){
      if(DOWN){res.statusCode=504;res.setHeader('Content-Type','text/html');return res.end('<html>FUNCTION_INVOCATION_TIMEOUT</html>');}
      const f=routes[u.pathname]; if(!f){res.statusCode=404;return res.end('{}');}
      let raw='';req.setEncoding('utf8');req.on('data',c=>raw+=c);req.on('end',async()=>{
        req.query=Object.fromEntries(u.searchParams); try{req.body=raw?JSON.parse(raw):{};}catch(e){req.body=raw;}
        res.status=(c)=>{res.statusCode=c;return res;}; res.json=(o)=>{if(!KARSILAMA&&o&&o.fresh_account!==undefined){o={...o};delete o.fresh_account;}if(!KARSILAMA&&u.searchParams.get('yds')==='1'&&o&&o.items&&!o.items.some(x=>x[0]==='s:duzen'))o={...o,items:[...o.items,['s:duzen',o.items.some(x=>x[0]==='s:gun')||GUN?'gun':'durak',1]]};res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o));return res;};
        try{await require(R+f)(req,res);}catch(e){console.error(e);res.statusCode=500;res.end('{}');}
      });return;
    }
    if(u.pathname===BOZ){res.statusCode=500;return res.end('bozuk');}
    const fp=path.join(R,u.pathname==='/'?'index.html':u.pathname);
    setTimeout(()=>fs.readFile(fp,(e,d)=>{if(e){res.statusCode=404;return res.end();}res.setHeader('Content-Type',{'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'}[path.extname(fp)]||'application/octet-stream');if(YENI&&/sw\.js$/.test(fp))d+='\n// '+YENI;if(YENI&&/index\.html$/.test(fp))d=String(d).replace(/app\.js\?v=[\d.]+/,'app.js?v='+YENI);res.end(d);}),BEKLE);
  }).listen(+process.env.PORT,()=>console.log('up'));
})();
