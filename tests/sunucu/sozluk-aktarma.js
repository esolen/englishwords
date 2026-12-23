const B='http://localhost:'+process.env.PORT+'/api/';
let fails=0; const ok=(c,m,d)=>{ if(c) console.log('PASS',m); else {fails++; console.log('FAIL',m,'→',String(JSON.stringify(d)).slice(0,400));} };
const post=async(p,b,t)=>{const r=await fetch(B+p,{method:'POST',headers:Object.assign({'Content-Type':'application/json'},t?{Authorization:'Bearer '+t}:{}),body:JSON.stringify(b)});let j=null;try{j=await r.json();}catch(e){};return [r.status,j||{}];};
const get=async(p,t)=>{const r=await fetch(B+p,{headers:{Authorization:'Bearer '+t}});return r.json();};
const adm=(b,t)=>post('admin',b,t);
const dict=require('../ornek-sozluk').entries;
const map=e=>({english:e.en,turkish:e.tr,synonyms:e.syn,antonyms:e.ant});
async function runAll(list,dry,A){const sum={added:0,enriched:0,unchanged:0,invalid:0}; for(let i=0;i<list.length;i+=400){const [s,d]=await adm({action:'library_import',entries:list.slice(i,i+400),dry_run:dry},A); if(s!==200) return {err:d}; for(const k in sum) sum[k]+=d[k];} return sum;}
(async()=>{
  let s,d;
  await post('auth/register',{username:'yonetici',password:'Yonetim2026',email:'y@x.com'});
  [s,d]=await post('auth/login',{username:'yonetici',password:'Yonetim2026'}); const A=d.token;
  await post('auth/register',{username:'ali',password:'Ali12345x',email:'ali@x.com'});
  [s,d]=await post('auth/login',{username:'ali',password:'Ali12345x'}); const U=d.token;
  [s,d]=await adm({action:'library_import',entries:[map(dict[0])]},U); ok(s===403,'normal kullanıcı içe aktaramaz',d);
  const lib0=(await adm({action:'library_list'},A))[1].words; const ab0=lib0.find(w=>w.english==='abandon');
  const core=dict.filter(e=>e.core).map(map);
  const t0=Date.now(); const dry=await runAll(core,true,A); console.log('dry',dry,(Date.now()-t0)+'ms');
  ok(dry.added>3000&&dry.enriched>0,'önizleme sayıları',dry);
  ok((await adm({action:'library_list'},A))[1].words.length===lib0.length,'önizleme veritabanını değiştirmez');
  const t1=Date.now(); const real=await runAll(core,false,A); console.log('real',real,(Date.now()-t1)+'ms');
  ok(real.added===dry.added&&real.enriched===dry.enriched,'içe aktarma önizlemeyle aynı',{dry,real});
  const lib1=(await adm({action:'library_list'},A))[1].words; const ab1=lib1.find(w=>w.english==='abandon');
  ok(lib1.length===lib0.length+real.added,'yeni kelimeler eklendi',[lib0.length,lib1.length]);
  ok(ab1.turkish===ab0.turkish&&ab1.id===ab0.id,'mevcut kelimenin anlamı DEĞİŞMEDİ',[ab0,ab1]);
  ok(ab1.synonyms.includes('discontinue')&&ab1.synonyms.includes('stop')&&ab1.antonyms.includes('pursue'),'mevcut kelimeye eksik eş/zıt anlamlılar eklendi',ab1);
  const ha=lib1.find(w=>w.english==='hamper'); ok(ha&&ha.turkish==='zorlaştırmak, köstek olmak'&&ha.synonyms.includes('impede')&&ha.yds_level>=1&&!ha.example_en,'yeni kelime: anlam + eş anlamlılar + YDS seviyesi, otomatik örnek cümle yok',ha);
  const aim=lib1.filter(w=>w.english==='aim'||w.english==='aim (at)').map(w=>w.english+'='+w.turkish);
  ok(aim.length===2&&aim.some(x=>/^aim \(at\)=nişan almak/.test(x))&&aim.some(x=>/^aim=erek, niyet/.test(x)),'"aim" ve "aim (at)" ayrı kelimeler olarak eklendi',aim);
  { const eski=new Set(lib0.map(w=>w.id)), kop=lib1.filter(w=>!eski.has(w.id)&&lib1.some(x=>x.id!==w.id&&x.english.toLowerCase()===w.english.toLowerCase())).map(w=>w.english); ok(!kop.length,'eklenenler arasında kopya yok',kop); };
  const again=await runAll(core,false,A); ok(again.added===0&&again.enriched===0&&again.unchanged===core.length,'tekrar içe aktarma hiçbir şey değiştirmez',again);
  // teknik terimler: 255'ten uzun anlam
  const terms=dict.filter(e=>!e.core).map(map); const long=terms.filter(e=>e.turkish.length>255);
  const tr=await runAll(terms,false,A); ok(tr.added>4000&&!tr.err,'teknik terimler de eklenebilir',tr);
  const lib2=(await adm({action:'library_list'},A))[1].words; const lw=lib2.find(w=>w.english===long[0].english);
  ok(lw&&lw.turkish===long[0].turkish,'255 karakterden uzun anlam kesilmeden saklanır',[long[0].turkish.length, lw&&lw.turkish.length]);
  // kullanıcı tarafı
  const wl=await get('words',U); const aw=wl.words.find(w=>w.english==='abandon');
  ok(aw&&aw.antonyms.includes('pursue')&&aw.synonyms.includes('stop')&&aw.library,'kullanıcı kütüphane kelimesinde eş/zıt anlamlıları görür',aw);
  // backfill eş anlamlıları silmez
  
  const pg=require(require('path').join(__dirname,'../../')+'node_modules/pg'); const Orig=pg.Pool; pg.Pool=class extends Orig{constructor(c){delete c.ssl;super(c);}};
  const {getPool,backfillYdsLevels}=require(require('path').join(__dirname,'../../')+'api/_db.js');
  await backfillYdsLevels(getPool(),{userId:1,force:true,maxRows:400});
  const ab3=(await adm({action:'library_list'},A))[1].words.find(w=>w.english==='abandon');
  ok(ab3.synonyms.includes('discontinue')&&ab3.turkish===ab0.turkish,'YDS yeniden sınıflandırma sözlük eş anlamlılarını silmez',ab3);
  [s,d]=await adm({action:'log'},A); ok(d.log.some(l=>l.action==='library_import'),'işlem kaydına yazıldı');
  console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
