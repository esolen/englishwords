// sunucusuz: uçları doğrudan çağırır
const R=require('path').join(__dirname,'../../');
process.env.LIBRARY_OWNER_USERNAME='Owner';
const pg=require(R+'node_modules/pg'); const Orig=pg.Pool; pg.Pool=class extends Orig{constructor(c){delete c.ssl;super(c);}};
const h=(p)=>require(R+p);
function call(handler,{method='GET',query={},body={},token,ip}={}){return new Promise(async res=>{const r={statusCode:200,setHeader(){},status(c){this.statusCode=c;return this},json(o){res({status:this.statusCode,body:o});return this}};
 const req={method,query,body,headers:Object.assign({'x-forwarded-for':ip||('10.0.0.'+Math.floor(Math.random()*250))},token?{authorization:'Bearer '+token}:{})};try{await handler(req,r);}catch(e){res({status:'THROW',body:e.message});}});}
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+JSON.stringify(x)));if(!c)fails++;};
(async()=>{
  const {getPool,ensureTables}=h('api/_db.js'); const pool=getPool(); await ensureTables();
  const reg=h('api/auth/register.js'), words=h('api/words.js'), add=h('api/words/add.js'), study=h('api/study-list/index.js'), studyAdd=h('api/study-list/add.js'), wrong=h('api/words/wrong.js'), lessons=h('api/lessons/index.js');
  const mk=async(u)=>{const r=await call(reg,{method:'POST',body:{username:u,password:'guclu1234',email:u+'@x.com'}});return {t:r.body.token,id:r.body.user.id};};
  const owner=await mk('owner'), ali=await mk('ali'), bob=await mk('bob');
  const lib=[['abandon','terk etmek'],['abundant','bol'],['achieve','başarmak'],['brief','kısa'],['cease','durdurmak'],['vague','muğlak'],['fragile','kırılgan'],['scarce','kıt'],['notion','kavram'],['obtain','elde etmek'],['precise','kesin'],['hinder','engellemek']];
  await call(add,{method:'POST',body:{words:lib.map(([e,t])=>({english:e,turkish:t}))},token:owner.t});
  const snap=async()=>JSON.stringify((await pool.query("SELECT id,english,turkish FROM user_words WHERE user_id=$1 ORDER BY id",[owner.id])).rows);
  const before=await snap();
  let r=await call(words,{token:owner.t}); ok(r.body.words.length===12&&r.body.words.every(w=>!w.library),'sahip kendi 12 kelimesini görür (kütüphane işareti yok)');
  r=await call(words,{token:ali.t}); ok(r.body.words.length===12&&r.body.words.every(w=>w.library),'YENİ kullanıcı 12 kütüphane kelimesini görür, hepsi salt okunur işaretli',r.body.words.length);
  // ali kendi kelimesini ekler
  await call(add,{method:'POST',body:{user_id:owner.id,words:[{english:'serendipity',turkish:'mutlu tesadüf'},{english:'brief',turkish:'kısa'}]},token:ali.t});
  r=await call(words,{token:ali.t}); const aw=r.body.words;
  ok(aw.length===13,'ali: 11 kütüphane + 2 kendi (aynı kelime tekrarlanmaz)',aw.length);
  ok(aw.find(w=>w.english==='serendipity'&&!w.library),'ali\'nin eklediği kelime kendine ait');
  r=await call(words,{token:owner.t}); ok(!r.body.words.some(w=>w.english==='serendipity'),'sahip, ali\'nin eklediği kelimeyi GÖRMEZ');
  r=await call(words,{token:bob.t}); ok(r.body.words.length===12&&!r.body.words.some(w=>w.english==='serendipity'),'bob, ali\'nin kelimesini GÖRMEZ');
  ok(await snap()===before,'kütüphane (sahibin) kelimeleri hiç değişmedi');
  // cihazdaki kopya güncelse kütüphane veritabanından okunmaz (aylık okuma sınırı); değişince yeniden gelir
  { const get=async(t,lib)=>{const q=pool.constructor.prototype.query; let n=0; pool.constructor.prototype.query=async function(...a){const s=await q.apply(this,a); if(s&&s.rows&&/FROM user_words/.test(String(a[0]))) n+=s.rows.filter(x=>x.english).length; return s;}; try{const x=await call(words,{query:lib?{lib}:{},token:t}); return {...x.body,okunan:n};}finally{pool.constructor.prototype.query=q;}};
    const b0=await get(bob.t), h=b0.library.hash; ok(b0.words.length===12&&!b0.library.same&&b0.okunan===12,'kopyası olmayana kütüphanenin tamamı gider',[b0.words.length,b0.okunan]);
    let b=await get(bob.t,h); ok(b.library.same&&b.words.length===0&&b.count===12&&b.okunan===0,'kopyası güncel olana hiçbir kelime okunmaz',[b.library,b.okunan]);
    const o=await get(owner.t,h); ok(o.library.same&&o.library.own===true&&o.okunan===0,'sahipte de özet aynıdır ve okunmaz',o.library);
    const a=await get(ali.t,h); ok(!a.library.same&&a.words.length===13,'kendi kelimesi olana kendi listesi gider',[a.library,a.words.length]);
    const a2=await get(ali.t,a.library.hash); ok(a2.library.same&&a2.words.length===2,'onun kopyası da kendi özetiyle tanınır',a2.words.length);
    await pool.query("UPDATE user_words SET turkish='kısa, özlü' WHERE user_id=$1 AND english='brief'",[owner.id]);
    b=await get(bob.t,h); ok(!b.library.same&&b.library.hash!==h&&b.words.find(w=>w.english==='brief').turkish==='kısa, özlü','anlam düzeltilince liste yeniden gelir',b.library);
    await pool.query("UPDATE user_words SET turkish='kısa' WHERE user_id=$1 AND english='brief'",[owner.id]); b=await get(bob.t,h); ok(b.library.same,'eski hâline dönünce özet de aynıdır'); }
  // özel liste gizliliği
  await call(studyAdd,{method:'POST',body:{english:'abandon'},token:owner.t});
  await call(studyAdd,{method:'POST',body:{english:'vague'},token:ali.t});
  r=await call(study,{token:ali.t}); ok(JSON.stringify(r.body.studyList)==='["vague"]','ali yalnızca kendi seçtiğini görür',r.body);
  r=await call(study,{token:owner.t}); ok(JSON.stringify(r.body.studyList)==='["abandon"]','sahip yalnızca kendi seçtiğini görür',r.body);
  r=await call(study,{token:bob.t}); ok(r.body.studyList.length===0,'bob kimsenin seçtiğini görmez');
  // zorlu kelimeler gizliliği
  await call(wrong,{method:'POST',body:{word:'cease'},token:ali.t});
  r=await call(wrong,{token:owner.t}); ok(r.body.wrongWords.length===0,'ali\'nin zorlu kelimesi sahipte görünmez');
  r=await call(wrong,{token:ali.t}); ok(r.body.wrongWords.includes('cease'),'ali kendi zorlu kelimesini görür');
  // dersler kütüphaneyle çalışır
  r=await call(lessons,{query:{level:'1'},token:bob.t}); ok(r.status===200&&r.body.success,'bob için ders kütüphane kelimeleriyle üretildi',r.body&&r.body.error);
  r=await call(lessons,{query:{level:'1',study_only:'true'},token:ali.t}); ok(r.status===200&&r.body.success,'ali "sadece seçtiklerim" dersi (kütüphane kelimesi) çalışır',r.body&&r.body.error);
  ok(await snap()===before,'tüm işlemlerden sonra kütüphane yine değişmedi');
  // değişken tanımlı değilse eski davranış
  delete process.env.LIBRARY_OWNER_USERNAME;
  r=await call(words,{token:bob.t}); ok(r.body.words.length===0,'LIBRARY_OWNER_USERNAME yoksa herkes yalnızca kendi kelimelerini görür');
  console.log(fails?`${fails} HATA`:'TÜM KÜTÜPHANE TESTLERİ GEÇTİ'); await pool.end();
})();
