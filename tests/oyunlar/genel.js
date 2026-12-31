const {chromium}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,400)));if(!c)fails++;};
(async()=>{
  const b=await chromium.launch(); const page=await (await b.newContext({viewport:{width:1000,height:900}})).newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.close();});
  await page.waitForTimeout(200);

  { const r=await page.evaluate(()=>{const W=[['consa','sonuç olarak',['accora']],['accora','buna göre',[]],['tersa','dolayısıyla',['consa']],['yana','yarın',[]],['yanb','dün',[]],['yanc','bugün',[]]].map(([en,tr,synonyms],i)=>({id:'z'+i,en,tr,synonyms})); const o=new Set(); for(let i=0;i<30;i++) for(const s of ['tr','en']) pickDistractorWords(W,W[0],3,s).forEach(w=>o.add(w.en)); const t=performance.now(); for(let i=0;i<20;i++) pickDistractorWords(WordStore.getAllWords(),WordStore.getAllWords()[i],3,'tr'); return [[...o].sort().join(),(performance.now()-t)/20];}); ok(r[0]==='yana,yanb,yanc','eş anlamlısı yanlış şık olmaz (iki yönde)',r); }
  { const r=await page.evaluate(()=>{const W=Array.from({length:6000},(_,i)=>({id:'h'+i,en:'hiz'+i,tr:'anlam'+i,ydsLevel:1+i%5,synonyms:[]})), f=isSafeDistractor; let n=0,en=0; isSafeDistractor=function(){n++; return f.apply(this,arguments);}; try{ for(let i=0;i<20;i++){n=0; if(pickDistractorWords(W,W[i],3,'tr').length!==3) return 'eksik'; en=Math.max(en,n);} }finally{isSafeDistractor=f;} return en;}); ok(r<600,'yeterli şık bulununca bütün liste taranmaz',r); }
  // Bağlaç, edat ve ekle başlayan anlamlar: yanlış şıklar da aynı gruptan gelir (cevap biçiminden belli olmaz), aynı anlama gelen iki söz birlikte çıkmaz
  { const r=await page.evaluate(()=>{let n=0; const w=(en,tr)=>({id:'g'+n++,en,tr,ydsLevel:2,synonyms:[]}), ad=Array.from({length:200},(_,i)=>w('noun'+i,'nesne'+i)), ek=[w('although','-e rağmen, -se de'),w('despite','-e karşın'),w('even if','-se bile'),w('until','-e kadar'),w('without','-sız, olmadan'),w('such as','... gibi'),w('due to','-den dolayı'),w('rather than','-mektense')], bag=[w('never','asla'),w('because','çünkü'),w('among','arasında'),w('hence','bu nedenle'),w('often','sık sık'),w('perhaps','belki'),w('everyone','herkes')], fiil=[w('rely on','-e güvenmek'),w('belong to','-e ait olmak'),w('refrain from','-den kaçınmak'),w('cope with','-le başa çıkmak'),w('object to','-e itiraz etmek')], P=[...ad,...ek,...bag,...fiil], out=[];
    const sor=(q,g)=>{for(let i=0;i<30;i++)for(const side of ['tr','en']){const d=pickDistractorWords(P,q,3,side); if(d.length!==3||!d.every(x=>g.includes(x)))out.push(q.en+':'+d.map(x=>x.en)); if(q===ek[0]&&d.some(x=>x===ek[1]||x===ek[2]))out.push('iki doğru:'+d.map(x=>x.en)); if(q===bag[1]&&d.includes(bag[3]))out.push('neden:'+d.map(x=>x.en));}}; sor(ek[0],ek); sor(bag[1],bag); sor(fiil[0],fiil); sor(ad[0],ad); return out;}); { const c=await page.evaluate(()=>[['dissuade from','-den vazgeçirmek','deter from','-den caydırmak'],['act on','-e etki etmek','have an effect on','-i etkilemek'],['on the point of','-mek üzere','on the threshold of','-in eşiğinde']].filter(([a,b,c,d])=>isSafeDistractor({id:'x',en:c,tr:d,synonyms:[]},{id:'y',en:a,tr:b,synonyms:[]},quizMeanings(b))).join()); ok(!c,'yakın anlamlı ekli çiftler birlikte çıkmaz',c); } ok(!r.length,'bağlaç ve ekle başlayan anlamda şıklar aynı gruptan, iki doğru şık yok',r.slice(0,4)); }
  // 1) Ortak çeldirici seçici: 400 rastgele soru
  const r1=await page.evaluate(()=>{const all=WordStore.getAllWords(); let bad=[],short=0;
    for(let i=0;i<400;i++){const w=all[i%all.length]; const side=i%2?'tr':'en'; const d=pickDistractorWords(WordStore.getQuizDistractorPool(),w,3,side);
      if(d.length<3) short++; const cm=meaningSet(w.tr);
      d.forEach(x=>{ if(normEn(x.en)===normEn(w.en) || meaningsOverlap(meaningSet(x.tr),cm)) bad.push(w.en+'/'+x.en); });}
    return {bad:bad.slice(0,5),nbad:bad.length,short};});
  ok(r1.nbad===0&&r1.short===0,'çeldiriciler: ortak anlamlı / aynı kelime yok, şık eksik yok (400 soru)',r1);
  ok(await page.evaluate(()=>{const s=meaningSet('yeterli, bol; geniş (alan)');return s.size===3&&s.has('geniş')&&s.has('bol');}),'anlam ayrıştırma: virgül, noktalı virgül, parantez');

  // 3) Boşluk Doldurma
  await page.evaluate(()=>launchGame('fill-blanks')); await page.waitForTimeout(300);
  const fb=await page.evaluate(()=>{const g=currentGameInstance; const w=WordStore.getWords().find(x=>!SentenceBank.get(x)); if(!w) return null; g.queue[0]={word:w,repeat:0}; g.render(); return {tr:w.tr,en:w.en,txt:document.getElementById('game-stage').innerText,opts:g.q.options.map(o=>o.text),slot:(()=>{const L=WordStore.getWords().filter(x=>/^[a-z]+$/.test(x.en)).sort((a,b)=>a.en.length-b.en.length), get=SentenceBank.get;   // iki kelime de anlamdan sorulsun
    SentenceBank.get=()=>null; try{ return [L[0],L[L.length-1]].map(w=>{g.queue[0]={word:w,repeat:0}; g.render(); const e=document.querySelector('#game-stage .ls-gap'); return [w.en.length,e.textContent,Math.round(e.getBoundingClientRect().width),g.q.kind];}); } finally{ SentenceBank.get=get; }})()};});
  ok(fb&&fb.txt.includes(fb.tr)&&fb.opts.length===4&&fb.opts.includes(fb.en)&&fb.slot[0][0]<fb.slot[1][0]&&fb.slot.every(x=>x[1]===''&&x[2]>40&&x[3]==='meaning')&&fb.slot[0][2]===fb.slot[1][2],'Boşluk Doldurma: cümlesi olmayan kelime tüm anlamıyla sorulur, boşluk ipucu vermez',fb);
  await page.screenshot({path:OUT+'g_fill.png'});
  await page.evaluate(()=>closeGame());

  // Sıfatın yanına önce sıfat gelir ("psikolojik" yanında "sebze" durursa cevap eleyerek bulunur); biçim yalnızca Türkçesinden tahmin edilir
  const sifat=await page.evaluate(()=>{const W=[['sa','psikolojik, ruhsal'],['sb','renkli'],['sc','etkisiz'],['sd','göze çarpan'],['se','bölgesel'],['i1','sebze'],['i2','konserve'],['i3','insan'],['i4','tarafsızlık'],['i5','masa']].map(([en,tr],i)=>({id:'s'+i,en,tr,ydsLevel:3})); let s=true,n=true; for(let i=0;i<20;i++){s=s&&pickDistractorWords(W,W[0],3,'tr').every(x=>x.en[0]==='s'); n=n&&pickDistractorWords(W,W[5],3,'tr').every(x=>x.en[0]==='i');} return [s,n];});
  const ekli=await page.evaluate(()=>[['natural','doğal'],['current','güncel'],['legal','yasal'],['tribal','kabileye ait'],['animal','hayvan'],['event','etkinlik'],['table','masa'],['thief','hırsız'],['constantly','sürekli, durmadan'],['deadly','ölümcül']].map(([en,tr])=>resolveWordPos({en,tr})).join());
  ok(ekli==='Adj,Adj,Adj,Adj,Noun,Noun,Noun,Noun,Adv,Adj','eki belli olmayan sıfat (doğal, güncel) sıfat sayılır; hayvan, masa, hırsız sayılmaz',ekli);
  ok(sifat.join()==='true,true','sıfatın yanına sıfat, ismin yanına isim öncelikle gelir',sifat);
  // Doğru şık ekinden (-mak/-mek) belli olmaz: fiil anlamın yanında fiil, ötekinin yanında fiil olmayan
  const bicim=await page.evaluate(()=>{const W=[['fv1','koşmak, kaçmak'],['fv2','silmek'],['fv3','yıkmak; bozmak'],['fv4','(suyu) dökmek'],['fn1','masa'],['fn2','ekmek'],['fn3','hızlı'],['fn4','deniz'],['fk','sorun; yayımlamak'],['fy','yemek']].map(([en,tr],i)=>({id:'f'+i,en,tr,ydsLevel:2}));
    const ek=(w)=>pickDistractorWords(W,w,3,'tr').map(x=>x.en); let v=true,n=true,k=0; for(let i=0;i<20;i++){v=v&&ek(W[0]).every(x=>/^f[vky]/.test(x)); n=n&&ek(W[4]).every(x=>/^f[nky]/.test(x)); k+=ek(W[0]).filter(x=>/^f[ky]/.test(x)).length;} return [v,n,k>0,...W.slice(5).map(w=>verbForm(w.tr))];});
  ok(JSON.stringify(bicim)==='[true,true,true,0,0,0,-1,-1]','şıkların biçimi eşlenir: fiilin yanında fiil, ismin yanında fiil yok; karışık anlamlı her ikisinde de çıkar (yoksa cevabı ele verirdi)',bicim);
  ok(await page.evaluate(()=>{const a={id:1,en:'ago1',tr:'önce'},q=(tr)=>isSafeDistractor({id:2,en:'z',tr},a,quizMeanings(a.tr)); return !q('-den önce; daha önce')&&q('önceki')&&q('sonra')&&!meaningsOverlap(meaningSet('-den önce'),meaningSet('önce'));}),'"önce" ile "-den önce" aynı soruda şık olmaz; panelin karşılaştırması değişmez');
  { const r=await page.evaluate(()=>{const pub={id:1,en:'pubz',tr:'yayımlamak'},air={id:2,en:'airz',tr:'hava; (TV/radyoda) yayımlamak'}; return [isSafeDistractor(air,pub,quizMeanings(pub.tr)),isSafeDistractor(pub,air,quizMeanings(air.tr)),verbForm('(para, yardım) istemek; aramak'),[...meaningSet('(a, b) c')].length];}); ok(r.join()==='false,false,1,2','parantez içindeki virgül ve / anlamı bölmez: aynı anlamlı iki şık çıkmaz, fiil fiil sayılır; panelin ayıklaması değişmez',r); }
  // 4) Eşleştirme: 30 turda ortak anlamlı çift yok
  let mBad=0;
  for(let i=0;i<30;i++){ mBad+=await page.evaluate(()=>{launchGame('matching'); const g=currentGameInstance; const ws=g._pickPairs(14).map(c=>c.word); let bad=0;
      for(let a=0;a<ws.length;a++)for(let c=a+1;c<ws.length;c++){ if(normEn(ws[a].en)===normEn(ws[c].en)||meaningsOverlap(meaningSet(ws[a].tr),meaningSet(ws[c].tr))) bad++; } closeGame(); return bad;}); }
  ok(mBad===0,'Eşleştirme: 30 turda ortak anlamlı/aynı kelime çifti yok');

  // 5) İnfilak
  const cards=['flashcards','multiple-choice','fill-blanks','review-center','matching','time-attack'];
  await page.evaluate(()=>launchGame('time-attack')); await page.waitForTimeout(300);
  await page.waitForTimeout(450); await page.click('.ta-dur[data-duration="30"]'); await page.click('#ta-start'); await page.waitForTimeout(400);
  const ta1=await page.evaluate(()=>{const g=currentGameInstance; return {phase:g.phase, opts:g.q.options.length, left:g.timeLeftMs()};});
  ok(ta1.phase==='play'&&ta1.opts===4&&ta1.left>27000,'İnfilak: hemen başladı, 4 şık',ta1);
  // yanlış cevap
  const wrong=await page.evaluate(async()=>{const g=currentGameInstance; const i=g.q.options.findIndex(o=>!o.correct); const w=g.q.word; const before=g.timeLeftMs(); const wc=w.wrongCount||0; g.answer(i); await new Promise(r=>setTimeout(r,700));
    return {en:w.en,tr:w.tr,before,after:g.timeLeftMs(),paused:g.pausedLeft!=null,fb:document.getElementById('mq').textContent,wcDelta:(w.wrongCount||0)-wc};});
  ok(wrong.before-wrong.after<100&&wrong.paused&&wrong.fb.includes(wrong.tr),'yanlış: sayaç duruyor, doğru cevap tüm anlamlarıyla gösterildi',wrong);
  await page.screenshot({path:OUT+'g_ta_wrong.png'});
  const pausedA=await page.evaluate(()=>currentGameInstance.timeLeftMs()); await page.waitForTimeout(700);
  ok(Math.abs(await page.evaluate(()=>currentGameInstance.timeLeftMs())-pausedA)<5,'öğrenme anında süre akmıyor');
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  // doğru cevaplar (klavye ile) ve kaçırılan kelimenin geri gelmesi
  let returned=false;
  for(let k=0;k<6;k++){ const st=await page.evaluate(()=>{const g=currentGameInstance; return {en:g.q.word.en, i:g.q.options.findIndex(o=>o.correct)};});
    if(st.en===wrong.en) returned=true; await page.keyboard.press(String(st.i+1)); await page.waitForTimeout(560);}
  ok(returned,'kaçırılan kelime aynı turda birkaç soru sonra geri geldi');
  ok(await page.evaluate(()=>currentGameInstance.correctCount)>=5,'klavye (1-4) ile cevaplama çalışıyor');
  // aynı kelimeye ikinci yanlış: tekrar kaydedilmemeli
  const dup=await page.evaluate(async()=>{const g=currentGameInstance; const w=WordStore.getAllWords().find(x=>x.en===[...g.missed.values()][0].en); const before=w.wrongCount; g.q={word:w,dir:'en-to-tr',options:[{text:'x',correct:false},{text:w.tr,correct:true}],locked:false}; g.render(); g.answer(0); return w.wrongCount-before;});
  ok(dup===0,'aynı turda aynı kelimenin ikinci yanlışı tekrar kaydedilmedi',await page.evaluate(()=>{const g=currentGameInstance; const m=[...g.missed.values()][0]; return {en:m.en,id:m.id,ayni:WordStore.getAllWords().filter(x=>x.en===m.en).map(x=>x.id)};}));
  await page.waitForTimeout(600); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await page.evaluate(()=>{const g=currentGameInstance; g.lives=1; g.q.from=1; g.endTime=Date.now()-1;}); await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const end=await page.evaluate(()=>document.getElementById('game-stage').innerText);
  ok(/kez elden ele/.test(end)&&end.includes(wrong.tr),'bitiş ekranı: kaçırılan kelimeler tüm anlamlarıyla');
  await page.screenshot({path:OUT+'g_ta_end.png'});
  ok(await page.evaluate(()=>!!JSON.parse(localStorage.getItem('time_attack_best_v1')||'{}').bomba30),'rekor kaydedildi');
  await page.waitForTimeout(450); await page.click('#ta-study'); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>currentGameInstance instanceof ReviewCenterGame && currentGameInstance.words.length===1),'"Kaçırdıklarımı Çalış" Tekrar Merkezini yalnızca kaçırılanlarla açtı');
  await page.evaluate(()=>closeGame());

  await page.evaluate(()=>{});

  // 7) Tüm oyunlar hatasız açılıyor
  for(const g of cards){ await page.evaluate(g=>launchGame(g),g); await page.waitForTimeout(300); await page.evaluate(()=>closeGame()); }
  ok(errs.length===0,'sayfa hatası yok',errs);
  console.log(fails?fails+' HATA':'TÜM TESTLER GEÇTİ'); await b.close();
})();
