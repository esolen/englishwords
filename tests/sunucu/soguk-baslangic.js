// sunucusuz: uykudan aynı anda uyanan sunucular tabloları kurarken birbirini kilitlemez
const path=require('path'),R=path.join(__dirname,'../../'),{spawn}=require('child_process');
const pg=require(R+'node_modules/pg'),pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+JSON.stringify(x)));if(!c)fails++;};
// Her süreç hazır olunca bekler, "başla" gelince hepsi aynı anda ister
const KOD=`const pg=require(${JSON.stringify(R+'node_modules/pg')}),O=pg.Pool;pg.Pool=class extends O{constructor(c){delete c.ssl;super(c);}};
const w=require(${JSON.stringify(R+'api/words.js')}),l=require(${JSON.stringify(R+'api/auth/login.js')});
const cagir=(h,q)=>new Promise(s=>{const r={setHeader(){},status(c){this.k=c;return this},json(){s(this.k)}};Promise.resolve(h(Object.assign({headers:{},query:{},body:{}},q),r)).catch(()=>s(599));});
process.stdin.once('data',async()=>{const k=await Promise.all([...Array(6)].map((_,i)=>i%3===2?cagir(l,{method:'POST',body:{action:'wake'}}):cagir(w,{method:'GET',query:i%3?{yds:'1'}:{}})));console.log(JSON.stringify(k));process.exit();});console.log('hazir');`;
const tur=async(n)=>{const s=[...Array(n)].map(()=>{const c=spawn(process.execPath,['-e',KOD],{env:process.env}); c.cikti=''; c.stderr.on('data',d=>{c.hata=(c.hata||'')+d;}); c.stdout.on('data',d=>c.cikti+=d); c.bitti=new Promise(r=>c.on('exit',r)); return c;});
  while(!s.every(c=>c.cikti.includes('hazir'))) await new Promise(r=>setTimeout(r,20)); s.forEach(c=>c.stdin.write('x')); await Promise.all(s.map(c=>c.bitti)); return s.map(c=>[c.cikti.split('\n')[1],(c.hata||'').slice(0,120)]);};
(async()=>{
  const iyi=(r)=>r.every(([k])=>k&&JSON.parse(k).every(x=>x<500));
  let r=await tur(5); ok(iyi(r),'boş veritabanında aynı anda uyanan 5 sunucu, 30 istek: sunucu hatası yok',r);
  for(let i=0;i<4;i++){ await pool.query("UPDATE schema_mark SET mark='eski'"); r=await tur(5); ok(iyi(r),`tablolar değişirken aynı anda uyanan 5 sunucu (${i+1})`,r); }
  const once=(await pool.query('SELECT xmin::text x, mark FROM schema_mark')).rows[0]; r=await tur(2); const sonra=(await pool.query('SELECT xmin::text x, mark FROM schema_mark')).rows[0];
  ok(iyi(r)&&once.x===sonra.x&&once.mark.length===40,'tablolar güncelse betik yeniden çalışmaz',[once,sonra]);
  await pool.end(); console.log('hata:',fails); process.exit(fails?1:0);
})();
