const {chromium,devices}=require('playwright');
const V=require('path').join(__dirname,'../node_modules/'), OUT=require('path').join(__dirname,'../.cikti/');
let fails=0; const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' → '+String(JSON.stringify(x)).slice(0,300)));if(!c)fails++;};
async function setup(b,opts){const ctx=await b.newContext(opts); const page=await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>{if(!/tailwind is not defined/.test(e.message))errs.push(e.message)});
  await page.route(/fonts\.|jsdelivr/,r=>r.fulfill({body:''}));
  await page.goto('http://localhost:'+process.env.PORT+'/'); await page.waitForTimeout(600); await page.addStyleTag({content:'.hidden{display:none !important}'});
  await page.fill('#gate-username','owner'); await page.fill('#gate-password','1234'); await page.click('#gate-auth-submit-btn'); await page.waitForTimeout(1500);
  await page.evaluate(()=>{const m=document.getElementById('change-password-modal'); if(m) m.close();});
  await page.waitForTimeout(200);
  return {page,errs};}
// Kelime Kartları: önde yalnızca kelime; karta dokununca (çift dokunuş da) döner, arkada anlamlar dallarda ve "Cümlede gör".
const W=(p)=>p.evaluate(()=>{const g=currentGameInstance, e=g.queue[g.currentIndex]; return {idx:g.currentIndex, len:g.queue.length, en:e&&e.word.en, tr:e&&e.word.tr, id:e&&String(e.word.id), rep:e&&e.repeat, known:g.knownCount, flipped:g.isFlipped, view:g.view};});
const ready=(p)=>p.waitForFunction(()=>!currentGameInstance.busy);
const box=(p)=>p.locator('#wk-scene').boundingBox();
const swipe=async(p,dx)=>{await p.waitForTimeout(450); const b=await box(p), x=b.x+b.width/2, y=b.y+b.height*0.2; await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+dx,y,{steps:8}); await p.mouse.up(); await p.waitForTimeout(200); await ready(p);};
const press=async(p,k)=>{await p.keyboard.press(k); await p.waitForTimeout(180); await ready(p);};
const tik=async(p,s)=>{await p.waitForTimeout(450); await p.click(s); await p.waitForTimeout(220); await ready(p);};
// Kayda geçen çağrılar ve sesler
const IZLE=(p)=>p.evaluate(()=>{window.__spoken=[]; AudioService.speak=(t)=>{__spoken.push(t);};
  window.__rm=[]; window.__rs=[]; const o=WordStore.recordMistake; WordStore.recordMistake=function(id){__rm.push(String(id)); return o.apply(this,arguments)}; const q=WordStore.recordSuccess; WordStore.recordSuccess=function(id,g,sk){__rs.push(id+':'+(sk||'')); return q.apply(this,arguments)};});
// Sırayı bozmadan şimdiki karta belli bir kelime koy
const KART=async(p,word,extra)=>{await p.evaluate(([w,x])=>{const g=currentGameInstance, e=g.entry; e.word={...e.word,id:'t'+Math.random(),synonyms:[],antonyms:[],...w}; e.sentence=x.sentence||null; e.dir=x.dir||'en-tr'; e.repeat=0; SentenceBank.map=new Map(); g.render();},[word,extra||{}]); await p.waitForTimeout(450);};
(async()=>{
  const b=await chromium.launch();
  await Promise.all([masaustu(b),telefon(b),ekAnlam(b)]);
  await b.close();
  console.log(fails?`${fails} HATA`:'TÜM TESTLER GEÇTİ'); process.exit(fails?1:0);
})();
async function masaustu(b){
  const {page,errs}=await setup(b,{viewport:{width:1000,height:950}});
  await page.evaluate(()=>localStorage.removeItem('flashcards_settings_v1'));
  await page.evaluate(()=>launchGame('flashcards'));
  ok(await page.$('.fc-setup')&&!(await page.$('#wk-card')),'açılışta ayar ekranı');
  ok(await page.evaluate(()=>{const r=document.getElementById('wk').getBoundingClientRect(); return r.top===0&&r.height===innerHeight&&!!document.elementFromPoint(500,8).closest('#wk');}),'oyun ekranın tamamını kaplıyor (üst menü altta kalıyor)');
  await page.screenshot({path:OUT+'fc_setup.png'});
  // modlar: yalnızca o seviyelerin kelimeleri
  const md=await page.evaluate(async()=>{const out={}; for(const m of FlashcardSettings.MODES){ document.querySelector('.fc-mode[data-value="'+m.id+'"]').click(); const g=currentGameInstance; g.startDeck();
    out[m.id]={lv:[...new Set(g.queue.map(e=>g.levelOf(e.word)))].sort().join(''), n:g.queue.length, pool:g.modeWords(m).length, ok:g.queue.every(e=>m.levels.includes(g.levelOf(e.word))), saved:JSON.parse(localStorage.getItem('flashcards_settings_v1')).mode===m.id}; g.renderSetup(); } return out;});
  ok(Object.values(md).every(x=>x.ok&&x.saved&&x.n>0&&x.n<=x.pool)&&/^1?2?$/.test(md.isinma.lv)&&md.tempo.lv==='3'&&/^4?5?$/.test(md.zirve.lv)&&md.rastgele.lv.length>=4,'modlar: Isınma 1-2, Tempo 3, Zirve 4-5, Rastgele; seçim kaydediliyor',md);
  ok(md.isinma.pool+md.tempo.pool+md.zirve.pool===md.rastgele.pool,'üç mod birlikte bütün kelimeleri kapsıyor',md);
  const bos=await page.evaluate(()=>{const o=WordStore.getWords; WordStore.getWords=function(){return o.apply(this,arguments).filter(w=>Number(w.ydsLevel)!==3)}; const g=currentGameInstance; g.settings.mode='tempo'; g.renderSetup(); const r={dis:document.querySelector('.fc-mode[data-value="tempo"]').disabled, act:document.querySelector('.fc-mode.active').dataset.value}; g.startDeck(); r.n=g.queue.length; WordStore.getWords=o; g.settings.mode='rastgele'; g.settings.save(); g.renderSetup(); return r;});
  ok(bos.dis&&bos.act==='rastgele'&&bos.n>0,'o seviyeden kelime yoksa mod kapalı, deste boş kalmaz',bos);
  await page.waitForTimeout(450); await page.click('.fc-opt[data-group="size"][data-value="10"]'); await page.click('#fc-auto-speak');
  ok(await page.evaluate(()=>{const o=JSON.parse(localStorage.getItem('flashcards_settings_v1')); return o.size===10&&o.say===true&&o.dir==='en-tr';}),'ayarlar kaydediliyor');
  await IZLE(page);
  await page.click('#fc-start'); await page.waitForTimeout(600);
  let s=await W(page);
  const f=await page.evaluate(()=>{const q=(x)=>document.querySelector(x), g=currentGameInstance, lv=g.levelOf(g.entry.word); return {word:q('#kd-head .wk-word').textContent, front:q('#wk-card').classList.contains('front'), hint:q('#fc-turn-btn').textContent.trim(), rows:document.querySelectorAll('.kd-r').length, all:q('#wk-card').innerText, top:q('.kd-top').textContent, lv, card:q('#wk-card').dataset.level, next:document.querySelectorAll('.wk-next').length, bar:q('.wk-bar').textContent.trim(), foot:[...document.querySelectorAll('.wk-foot button')].map(b=>b.textContent.trim()||b.getAttribute('aria-label')), prev:q('#prev-card-btn').disabled, meaning:g.entry.word.tr};});
  ok(s.len===10&&f.bar==='1/10'&&f.next===2,'deste 10 kart, üstte çubuk ve sayı, arkada 2 kart',{s,f});
  ok(await page.evaluate(()=>{const e=currentGameInstance.queue.map(x=>x.word.en.toLowerCase()); return new Set(e).size===e.length;}),'destede aynı kelime iki kez yok');
  ok(f.word===s.en&&f.front&&f.rows===0&&f.hint==='Karta dokunun'&&!f.all.includes(f.meaning)&&!/[Aa]nlam/.test(f.all),'ön yüz: yalnızca kelime; anlam ve "anlam" yazısı yok',f);
  ok(f.top.includes('Seviye '+f.lv)&&Number(f.card)===f.lv&&!/Fiil|İsim|Sıfat|Zarf|Bağlaç|Edat/.test(f.top),'seviye yazılı, kelime türü YOK',f);
  ok(f.foot.join('|')==='Önceki kart|Sıradaki kart|Favorilere ekle'&&f.prev,'ön yüzde altta oklar ve favori; ilk kartta ← kapalı',f.foot);
  const olcu=()=>page.evaluate(()=>{const s=document.getElementById('wk-scene').getBoundingClientRect(), c=document.getElementById('wk-card').getBoundingClientRect(); return {oran:c.height/c.width, h:Math.round(c.height), w:Math.round(c.width), sh:Math.round(s.height), boylar:[...document.querySelectorAll('.wk-foot button')].map(b=>b.offsetWidth+'x'+b.offsetHeight)};});
  const o=await olcu();
  ok((Math.abs(o.oran-1.618)<0.01||o.h===o.sh)&&o.h<=o.sh,'kart altın oranlı (yer yetmezse sığdığı kadar)',o);
  ok(o.boylar[0]===o.boylar[1]&&new Set(o.boylar.map(x=>x.split('x')[1])).size===1,'oklar eşit, düğmeler aynı yükseklikte',o);
  const cols=await page.evaluate(()=>{const c=document.getElementById('wk-card'), k=c.dataset.level;
    const rgb=(v)=>v.match(/[\d.]+/g).slice(0,3).map(Number), lum=(v)=>rgb(v).map(x=>{x/=255; return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4);}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
    const cr=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m); return (x+.05)/(y+.05);}, zemin=getComputedStyle(document.getElementById('wk')).backgroundColor;
    const r=[1,2,3,4,5].map(l=>{c.dataset.level=l; const bg=getComputedStyle(c).backgroundColor; return {bg, zemin:cr(bg,zemin), yazi:cr(getComputedStyle(c.querySelector('.wk-word')).color,bg), soluk:cr(getComputedStyle(c.querySelector('#fc-turn-btn')).color,bg)};});
    c.dataset.level=k; return r;});
  ok(new Set(cols.map(x=>x.bg)).size===5&&cols.every(x=>x.zemin>=7&&x.yazi>=4.5&&x.soluk>=4.5),'kart rengi seviyeye göre; yazılar okunur (≥4,5:1)',cols);
  ok(await page.evaluate(()=>__spoken.length===1),'otomatik seslendirme');

  // anlamı açılmadan geçmek hiçbir şey kaydetmez
  await press(page,'ArrowRight'); s=await W(page);
  ok(s.idx===1&&s.known===0&&await page.evaluate(()=>__rs.length+__rm.length===0),'anlamı açılmadan geçilen kart kaydedilmez',s);
  await press(page,'ArrowLeft'); s=await W(page); ok(s.idx===0&&!s.flipped,'← önceki kart, kapalı gelir',s);
  await press(page,'ArrowRight');
  ok((await olcu()).h===o.h,'bütün kartlar aynı boyda');

  // anlam grupları: her biri kendi dalında, sırayla açılır, hiçbir şey kaybolmaz
  const TR='sorun, mesele; (dergi için) sayı; yayımlamak';
  await KART(page,{en:'issue',tr:TR});
  const i1=(await W(page)).idx;
  await tik(page,'#wk-card .kd-top'); s=await W(page);
  ok(s.flipped&&await page.evaluate(()=>document.querySelectorAll('.kd-mean').length===3),'karta dokununca arka yüz: bütün anlamlar',s);
  await tik(page,'#wk-card .kd-top'); ok(!(await W(page)).flipped&&await page.evaluate(()=>!document.querySelector('.kd-mean')),'yeniden dokununca ön yüz');
  const kx=await box(page); await page.waitForTimeout(450); await page.mouse.dblclick(kx.x+kx.width/2,kx.y+80); await page.waitForTimeout(600); ok((await W(page)).flipped,'çift tıklama kartı bir kez çevirir');
  const all=await page.evaluate(()=>({rows:[...document.querySelectorAll('.kd-mean')].map(e=>e.textContent.replace(/\u2060/g,'')), tag:!!document.querySelector('.kd-mean .mn-e'), border:getComputedStyle(document.querySelector('.kd-mean .mn-e')).borderTopWidth, gizli:getComputedStyle(document.querySelector('.kd-mean .mn-x')).position}));
  ok(all.rows.join('; ')===TR&&all.tag&&all.border==='0px'&&all.gizli==='absolute','bütün anlamlar eksiksiz; parantez küçük etiket',all);
  await page.screenshot({path:OUT+'fc_back.png'});
  ok(await page.evaluate(()=>__rs.length===0),'anlam açmak tek başına kayıt yazmaz');
  await swipe(page,-220); s=await W(page);
  ok(s.idx===i1+1&&await page.evaluate(()=>__rs.length===1&&/:card$/.test(__rs[0])),'sola kaydırma = sıradaki; açılan kart "card" olarak kaydedilir',await page.evaluate(()=>__rs));
  await swipe(page,220); s=await W(page); ok(s.idx===i1,'sağa kaydırma = önceki',s);
  await press(page,' '); await press(page,'ArrowRight');
  ok(await page.evaluate(()=>__rs.length===1),'geri dönüp yeniden geçmek ikinci kez kaydetmez',await page.evaluate(()=>__rs));

  // klavye: boşluk açar/kapatır; basılı tuş ve kısayollar sayılmaz
  await press(page,' '); s=await W(page); ok(s.flipped,'boşluk çevirir',s);
  await press(page,' '); ok(!(await W(page)).flipped,'boşluk yeniden kapatır');
  const i2=(await W(page)).idx;
  await page.evaluate(()=>{for(const o of [{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true}]) window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',...o}));}); await page.waitForTimeout(200);
  ok((await W(page)).idx===i2,'basılı tutulan tuş ve Ctrl/Alt/Cmd+ok sayılmaz');
  await page.evaluate(()=>{const c=document.getElementById('wk-card'), e=(t,x)=>c.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:300,bubbles:true,button:0})); e('pointerdown',600); e('pointermove',300); e('pointercancel',300);}); await page.waitForTimeout(200);
  ok((await W(page)).idx===i2&&!(await W(page)).flipped,'yarıda kesilen dokunma sayılmaz');

  ok(await page.evaluate(()=>[...document.querySelectorAll('.kd-r')].every(r=>{const c=getComputedStyle(r,'::before'),h=r.clientHeight; return parseFloat(c.left)>=8&&parseFloat(c.height)<h&&c.borderLeftWidth==='0px'&&r.offsetLeft-r.parentElement.offsetLeft<=1;})),'renkli şerit kutunun içinde, kutunun dışına çizgi çıkmaz');
  // cümle: anlamların yerine iki dal
  await KART(page,{en:'issue',tr:TR},{sentence:{text:'The _ is <b>not</b> closed.',tr:'Konu kapanmadı.',answer:'issue'}});
  ok(await page.$('#fc-sent-btn')===null,'anlam görülmeden "Cümlede gör" yok');
  await press(page,' '); await tik(page,'#fc-sent-btn'); await page.waitForTimeout(1800);
  const c=await page.evaluate(()=>({rows:document.querySelectorAll('.kd-sent .kd-r').length, mean:!!document.querySelector('.kd-mean'), labels:[...document.querySelectorAll('.kd-label span')].map(x=>x.textContent).join('|'), en:document.querySelector('.wk-en').textContent, b:document.querySelectorAll('.wk-en b').length, mark:getComputedStyle(document.querySelector('.wk-en b')).backgroundImage!=='none', tr:document.querySelector('.wk-tr').textContent, size:[getComputedStyle(document.querySelector('.wk-en')).fontSize,getComputedStyle(document.querySelector('.wk-tr')).fontSize], font:getComputedStyle(document.querySelector('.wk-en')).fontFamily, word:document.querySelector('#kd-head .wk-word').textContent, btn:document.getElementById('fc-sent-btn').textContent}));
  ok(c.rows===2&&!c.mean&&c.labels==='İngilizce cümle|Türkçe karşılığı'&&c.word==='issue'&&c.btn==='Cümleyi gizle','cümle görünümü: anlamlar kalkar, kelime kalır, iki başlıklı dal',c);
  ok(c.en==='The issue is <b>not</b> closed.'&&c.b===1&&c.mark&&c.tr==='Konu kapanmadı.'&&c.size[0]===c.size[1]&&/Literata/.test(c.font),'kelime fosforlu, çevirisi aynı boyda, HTML kaçışlı',c);
  ok(await page.evaluate(async()=>{await document.fonts.load('500 20px Literata','ığş'); return document.fonts.check('500 20px Literata','ığşİ');}),'cümle yazı tipi sitenin kendi dosyasından');
  await tik(page,'#wk-sent-say'); ok(await page.evaluate(()=>/^The issue is .*closed\.$/.test(__spoken[__spoken.length-1]))&&(await W(page)).view==='sent','cümle dinlenir, görünüm değişmez');
  await page.screenshot({path:OUT+'fc_cumle.png'});
  // uzun cümle: iki dil aynı boyda küçülür, telefonda kesilmez
  await page.setViewportSize({width:390,height:780}); await page.evaluate(()=>{const g=currentGameInstance; g.size(); g.entry.sentence={text:'Rain is so _ in this region that farmers never need to water their fields.',tr:'Bu bölgede yağmur o kadar bol ki çiftçilerin tarlalarını sulaması hiç gerekmez.',answer:'abundant'}; g.draw(true);}); await page.waitForTimeout(700);
  const uzc=await page.evaluate(()=>{const a=document.getElementById('kd-area'),z=q=>parseFloat(getComputedStyle(document.querySelector(q)).fontSize); return [a.scrollHeight-a.clientHeight,z('.wk-en'),z('.wk-tr'),a.classList.contains('more')];}); ok(uzc[0]<=1&&uzc[1]>=16&&uzc[1]===uzc[2]&&!uzc[3],'uzun cümle telefonda sığar, iki dil aynı boyda',uzc); await page.setViewportSize({width:1100,height:900}); await page.waitForTimeout(150);
  // uzun kelime / uzun soru / uzun eş anlamlı: küçük telefonda hiçbir şey kesilmez, üst üste binmez
  for(const [w,h] of [[360,640],[320,568]]){ await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(100);
    const kotu=await page.evaluate(()=>{const g=currentGameInstance,q=s=>document.querySelector(s),out=[],eski={...g.entry};
      for(const [en,tr,syn] of [['on the grounds that','gerekçesiyle',['because']],['essay','deneme, kompozisyon; makale',['paper']],['support','destek; desteklemek; geçindirmek',['dissatisfaction']],['magnanimous commander','yüce gönüllü komutan',['dissatisfaction']],['magnanimous','ayrımcılık',['because']]]) for(const dir of ['en-tr','tr-en']) for(const v of ['mean','sent','syn']){
        g.meaningOf.set('dissatisfaction','karmaşıklaştırmak, zorlaştırmak'); g.entry.dir=dir; g.entry.word={id:'k'+en,en,tr,ydsLevel:2,synonyms:syn,antonyms:[]}; g.entry.sentence={text:'We _ it.',tr:'Biz.',answer:en}; g.render(); g.isFlipped=true; g.view=v; g.draw();
        const hd=q('#kd-head'),e=hd.firstElementChild.getBoundingClientRect(),a=q('#kd-area').getBoundingClientRect(),z=q('#fc-say');
        if(hd.scrollHeight>hd.clientHeight+1) out.push([en,dir,v,'soru sığmıyor']); if(e.bottom>a.top+1||e.top<hd.getBoundingClientRect().top-1) out.push([en,dir,v,'üst üste']);
        if(hd.firstElementChild.scrollWidth>hd.firstElementChild.clientWidth+1) out.push([en,dir,v,'kelime taşıyor']); if(parseFloat(getComputedStyle(hd.firstElementChild).fontSize)<16) out.push([en,dir,v,'yazı küçük']);
        if(z&&hd.contains(z)){const r=z.getBoundingClientRect(); if(r.top>e.bottom||r.left<e.right-1) out.push([en,dir,v,'dinle yanında değil']);}
        for(const r of document.querySelectorAll('.kd-r')) if(r.scrollWidth>r.clientWidth+1) out.push([en,dir,v,'kutu yana taşıyor']); }
      Object.assign(g.entry,eski); g.render(); g.isFlipped=true; g.view='sent'; g.draw(); return out;});
    ok(!kotu.length,`${w}: uzun kelime ve soru kesilmez, dinle düğmesi yanında, eş anlamlı taşmaz`,kotu); }
  await page.setViewportSize({width:1100,height:900}); await page.waitForTimeout(150);
  // Türkçe karşılığı da boyanır; bulunamazsa hiçbir yer boyanmaz
  const tm=await page.evaluate(()=>[['sorun, mesele','En acil sorundur.'],['(dergi) sayı; yemek','Kahvaltı bir öğündür.'],['kitap','Kitabını <b> unuttu.'],['ters tepmek','Hilesi ters tepip kaçırdı.'],['başlamak','Film başlıyor.'],['öğrenci yurdu, yatakhane','Birinci sınıf öğrencilerinin çoğu orada.'],['ani artış','Ani bir artış oldu.']].map(x=>TrMark.html(...x)));
  ok(JSON.stringify(tm)===JSON.stringify(['En acil <b>sorundur</b>.','Kahvaltı bir öğündür.','<b>Kitabını</b> &lt;b&gt; unuttu.','Hilesi <b>ters tepip</b> kaçırdı.','Film <b>başlıyor</b>.','Birinci sınıf öğrencilerinin çoğu orada.','<b>Ani</b> bir <b>artış</b> oldu.']),'Türkçe cümlede kelimenin karşılığı boyanır, emin değilse boyanmaz',tm);
  const tm2=await page.evaluate(()=>[['(yılan, böcek) zehir','Yılan avına zehir verir.'],['(form, boşluk) doldurmak','Bu formu doldurun.'],['silmek','Tahtayı bu silgiyle silin.'],['hibe, ödenek; (izin, hak) vermek','Ona bir hibe verdi.'],['(ödül, unvan) vermek','Ona bir madalya verdi.']].map(x=>TrMark.html(...x)));
  ok(JSON.stringify(tm2)===JSON.stringify(['Yılan avına <b>zehir</b> verir.','Bu formu <b>doldurun</b>.','Tahtayı bu silgiyle <b>silin</b>.','Ona bir <b>hibe</b> verdi.','Ona bir madalya <b>verdi</b>.']),'parantez içindeki örnek değil, kelimenin kendi karşılığı boyanır',tm2);
  await tik(page,'#fc-sent-btn'); ok(await page.evaluate(()=>!document.querySelector('.kd-sent')&&document.querySelectorAll('.kd-mean').length===3),'"Cümleyi gizle" anlamları geri getirir');
  ok(await page.evaluate(()=>{const b=[...document.querySelectorAll('.wk-foot button')]; return b.length===4&&b[2].textContent==='Cümlede gör'&&new Set(b.map(x=>x.offsetWidth+'x'+x.offsetHeight)).size===1;}),'arka yüzde dört düğme aynı boyda');
  await KART(page,{en:'qqq',tr:'deneme'}); await press(page,' ');
  ok(await page.evaluate(()=>document.getElementById('fc-sent-btn').disabled),'cümlesi olmayan kelimede düğme kapalı');

  // tahmin kaldırıldı (kullanıcı kararı): kartta yazı kutusu yok, deste uzamaz
  ok(await page.evaluate(()=>!document.querySelector('#wk input,#fc-guess-btn')&&!/[Tt]ahmin/.test(document.getElementById('wk').textContent)),'kartta tahmin ve yazı kutusu yok');
  let m;

  // favori, eş anlamlılar, zorlu kelime
  await KART(page,{en:'abundant',tr:'bol',synonyms:['profuse','copious'],antonyms:['scarce']}); await page.evaluate(()=>{const g=currentGameInstance; g.meaningOf.set('profuse','bol; çok'); const w=WordStore.getAllWords()[0]; w.wrongCount=2; g.entry.word.en=w.en; g.render();});
  await tik(page,'#fc-star-btn'); ok(await page.evaluate(()=>{const b=document.getElementById('fc-star-btn'); return b.textContent.trim()==='Favorilerde'&&b.getAttribute('aria-pressed')==='true'&&WordStore.isInStudyList(currentGameInstance.entry.word.en)&&!currentGameInstance.isFlipped;}),'favoriye ekler, kart kapalı kalır');
  await tik(page,'#fc-star-btn'); ok(await page.evaluate(()=>document.getElementById('fc-star-btn').textContent.trim()==='Favorilere ekle'&&!WordStore.isInStudyList(currentGameInstance.entry.word.en)),'favoriden çıkarır');
  const syn=()=>page.evaluate(()=>{const b=document.getElementById('fc-syn-btn'); return {btn:b&&getComputedStyle(b).visibility, name:b&&b.textContent.trim(), top:b&&Math.round(b.getBoundingClientRect().top), heads:[...document.querySelectorAll('.kd-syn h3')].map(x=>x.textContent).join(), rows:[...document.querySelectorAll('.kd-w')].map(x=>[x.querySelector('b').textContent,...[...x.querySelectorAll('i')].map(y=>y.textContent.replace(/\u2060/g,''))].join('|')).join(), dal:document.querySelectorAll('.kd-syn .kd-r').length, mean:document.querySelectorAll('.kd-mean').length, foot:[...document.querySelectorAll('#wk-foot button')].map(x=>x.textContent.trim()).join()};});
  let sy=await syn(); ok(sy.top===0&&await page.$('.learned-hard-btn')===null,'kapalı kartta eş anlamlı ve listeden çıkarma yok',sy);
  await press(page,' '); sy=await syn(); ok(sy.top>0&&sy.name==='Eş ve zıt anlamlılar'&&!sy.rows&&await page.$('.kd-area .learned-hard-btn')!==null,'açılınca: bağlantı görünür, zorlu kelimede listeden çıkarma var',sy); const foot0=sy.foot;
  await tik(page,'#fc-syn-btn'); sy=await syn();
  ok(sy.heads==='Eş anlamlıları,Zıt anlamlıları'&&sy.rows==='profuse|bol|çok,copious,scarce|kıt'&&sy.dal===2&&!sy.mean&&sy.foot===foot0&&sy.name==='Anlamlara dön','eş ve zıt anlamlılar iki dalda, Türkçesi bilinen tam yazılır, bilinmeyen uydurulmaz',sy);
  await tik(page,'#fc-syn-btn'); sy=await syn(); ok(!sy.rows&&sy.mean===1,'anlamlara döner',sy);
  sy=await page.evaluate(()=>{const g=currentGameInstance,o=[],ara=()=>!!document.querySelector('.kd-head .kd-en'); Object.defineProperty(g,'toTr',{get:()=>false,configurable:true}); g.draw(); o.push(ara()); g.show('syn'); o.push(document.querySelector('.kd-en').textContent===g.entry.word.en); g.show('mean'); o.push(ara()); g.isFlipped=false; g.view='syn'; g.renderHead(); o.push(ara()); return o.join();}); ok(sy==='false,true,false,false','Türkçeden İngilizceye: eş anlamlılar açıkken asıl kelime yukarıda kalır, çevrilmeden görünmez',sy);
  await KART(page,{en:'abundant',tr:'bol',synonyms:['profuse','copious'],antonyms:[]}); await press(page,' '); await tik(page,'#fc-syn-btn'); sy=await syn();
  ok(sy.heads==='Eş anlamlıları'&&sy.dal===2,'zıddı yoksa her eş anlamlı kendi dalında',sy);
  await KART(page,{en:'inhibit',tr:'engellemek',synonyms:['hinder','suppress','restrain'],antonyms:['encourage']}); await page.evaluate(()=>{['hinder','suppress','restrain','encourage'].forEach(k=>currentGameInstance.meaningOf.set(k,'engellemek, aksatmak, güçleştirmek; bastırmak, gizlemek; zapt etmek, dizginlemek; geri tutmak'));}); await press(page,' '); await tik(page,'#fc-syn-btn');
  const uz=()=>page.evaluate(()=>{const a=document.getElementById('kd-area'); return [a.classList.contains('more'),a.scrollWidth-a.clientWidth,Math.max(...[...document.querySelectorAll('.kd-w b')].map(b=>b.getClientRects().length&&b.offsetHeight))];});
  let u=await uz(); ok(u[0]&&u[1]<=0&&u[2]<30,'uzun anlamda İngilizce kelime bölünmez, aşağıda devamı olduğu görünür',u);
  await page.evaluate(()=>{const a=document.getElementById('kd-area'); a.scrollTop=9999;}); await page.waitForTimeout(150); ok(!(await uz())[0],'sona inince solma kalkar');
  await KART(page,{en:'abundant',tr:'bol',synonyms:[],antonyms:[]}); await press(page,' '); ok((await syn()).btn===null,'ikisi de yoksa bağlantı yok');

  // Türkçeden İngilizceye
  await KART(page,{en:'liberty',tr:'özgürlük; (liberty ile) serbestlik'},{dir:'tr-en',sentence:{text:'We value _.',tr:'Özgürlüğe değer veririz.',answer:'liberty'}});
  const n0=await page.evaluate(()=>__spoken.length);
  m=await page.evaluate(()=>({t:document.getElementById('wk-card').textContent, say:!!document.getElementById('fc-say')}));
  ok(/özgürlük/.test(m.t)&&!/liberty/i.test(m.t)&&!m.say,'TR→EN: kapalıyken İngilizce hiçbir yerde yok',m);
  await press(page,'s'); ok(await page.evaluate((n)=>__spoken.length===n,n0),'TR→EN: cevap görülmeden S söylemez');
  await press(page,' '); await page.waitForTimeout(500);
  m=await page.evaluate((n)=>({t:document.querySelector('.kd-mean').textContent, say:!!document.getElementById('fc-say'), s:__spoken.slice(n), auto:FlashcardSettings.autoSpeak}),n0);
  ok(m.t==='liberty'&&m.say&&m.s.join()==='liberty','TR→EN: açınca İngilizce gelir ve seslendirilir',m);

  // bitiş
  ok(await page.evaluate(()=>{const g=currentGameInstance, w=WordStore.words.find(x=>!(WordProgress.get(x)||{}).seen), z=WordStore.words.find(x=>x!==w&&!(WordProgress.get(x)||{}).seen), eski=g.fresh, k=[w,z].map(x=>WordProgress.key(x)); g.fresh=new Set([String(w.id)]); k.forEach(x=>WordProgress.map.set(x,{stage:1,seen:Date.now(),due:0})); const n=g.progressSummary([w,z]).moved; k.forEach(x=>WordProgress.map.delete(x)); g.fresh=eski; return n===1;}),'"Yeni tanıştığınız": önceden görülmüş kelime sayılmaz');
  await page.evaluate(()=>{FlashcardSettings.autoSpeak=false; currentGameInstance.restart(null,{skipSetup:true}); currentGameInstance.reduced=true;});
  const bitir=await page.evaluate(async()=>{const g=currentGameInstance, bekle=()=>new Promise(r=>setTimeout(r,170)); let i=0; const n=g.queue.length;
    while(document.getElementById('wk-card')){ if(i<3) g.turn(); g.pendingTurn&&g.pendingTurn(); g.next(); i++; await bekle(); } return {n,i,t:document.getElementById('wk').innerText, rows:document.querySelectorAll('.wk-row').length, h:document.querySelector('.wk-end h2').textContent, dl:[...document.querySelectorAll('.wk-end dd')].map(x=>+x.textContent), num:document.querySelector('.wk-num').textContent};});
  ok(bitir.i===bitir.n&&bitir.rows===3&&bitir.num==='3'&&bitir.h==='Baktığınız kelimeler'&&bitir.dl.every(x=>x<=3)&&/kelimeye baktınız/.test(bitir.t)&&!/[Tt]ahmin/.test(bitir.t)&&!/[Bb]ildi|Zorlan|[Yy]anlış/.test(bitir.t),'bitiş: yalnızca anlamı açılanlar sayılır ve listelenir, yargı yok',bitir);
  await page.screenshot({path:OUT+'fc_end.png'});
  ok(await page.evaluate(()=>[...document.querySelectorAll('#wk .ls-foot button')].map(b=>b.id+(b.matches('.wk-main')?'*':'')).join()==='fc-home*,fc-new-deck'),'bitişte tek ana düğme: Bitir, altında Yeni deste');
  ok(await page.evaluate(()=>{const g=currentGameInstance,l=g.looked; g.looked=new Set(); g.renderComplete(); const t=document.getElementById('wk').innerText, r=!document.querySelector('.wk-row')&&!document.querySelector('.wk-end dl')&&!document.querySelector('.wk-num')&&/Kartları çevirmediniz/.test(t)&&!/gösterildi|baktınız/.test(t)&&document.querySelector('#wk .wk-main').id==='fc-new-deck'; g.looked=l; return r;}),'hiç anlam açılmadıysa liste ve sayılar yazılmaz, nedeni ve yeniden açma düğmesi var');
  const ayri=await page.evaluate(()=>['yemek, yemek yemek','sipariş vermek, sipariş','kalan, geriye kalan, artık','almak, satın alma','özgürlük, hürriyet','(olumsuzda) hiç, hiç de','bir (şey, kişi) için, için'].map(x=>Meanings.apart(x).join(' | ')));
  ok(ayri.join('\n')===['yemek | yemek yemek','sipariş vermek | sipariş','kalan, artık | geriye kalan','almak, satın alma','özgürlük, hürriyet','(olumsuzda) hiç | hiç de','bir (şey, kişi) için | için'].join('\n'),'iç içe geçen karşılıklar ayrı satırda, hiçbiri eksilmez',ayri);
  const soru=await page.evaluate(()=>{const g=currentGameInstance,q=g.queue,i=g.currentIndex; g.queue=[{word:{...q[0].word,en:'zzeat',tr:'yemek, yemek yemek'},dir:'tr-en'}]; g.currentIndex=0; g.render(); const r=[...document.querySelectorAll('.kd-ask .mn-r')].map(e=>e.textContent.replace(/[;\s\u2060]+$/,'')); g.queue=q; g.currentIndex=i; return r;});
  ok(soru.join('|')==='yemek|yemek yemek','Türkçe soruda da iç içe karşılıklar ayrı satırda',soru);
  await page.evaluate(()=>currentGameInstance.renderComplete());
  await tik(page,'#fc-settings'); ok(!!(await page.$('.fc-setup')),'Ayarlar → ayar ekranı');
  // karışık + uzun deste
  await page.evaluate(()=>{FlashcardSettings.dir='mixed'; FlashcardSettings.size=50; FlashcardSettings.save(); currentGameInstance.restart(null,{skipSetup:true});});
  ok(await page.evaluate(()=>new Set(currentGameInstance.queue.map(e=>e.dir)).size===2),'karışık: iki yön de var');
  // sadeleşen anlam: hiçbir şey kaybolmaz, tek tanım bölünmez
  const kisa=await page.evaluate(()=>Object.fromEntries(Object.entries({not:'başarmak, (zorlu bir uğraştan sonra) elde etmek, kazanmak',uzun:'yıkmak (bir yapının ya da düzenin tamamen ortadan kaldırılması)',kisaNot:'(para) toplamak',cok:'bir, iki; üç; dört; beş',dort:'yöre, bölge, alan, çevre',tanim:'sadece enerji veren, ancak, besleyici değeri olmayan madde',ing:'Kesin, inandırıcı = decisive, definitive',ek:'(bir şey)’den dolayı, için',bozuk:'yarım (parantez',cogul:'(çoğul: foxes) tilki',bos:null}).map(([k,v])=>[k,WkCard.short(v)])));
  ok(kisa.not.lines[0]==='başarmak, elde etmek, kazanmak'&&kisa.not.more&&kisa.uzun.lines[0]==='yıkmak'&&kisa.kisaNot.lines[0]==='(para) toplamak'&&!kisa.kisaNot.more&&kisa.cok.lines.join('|')==='bir, iki|üç|dört|beş'&&!kisa.cok.more&&kisa.dort.lines[0]==='yöre, bölge, alan, çevre'&&!kisa.tanim.more&&kisa.ing.lines[0]==='Kesin, inandırıcı'&&kisa.ing.more&&!kisa.ek.more&&kisa.ek.lines[0].startsWith('(bir şey)')&&!kisa.bozuk.more&&kisa.cogul.lines[0]==='tilki'&&kisa.bos.lines[0]==='','kısa anlam kuralları',kisa);
  await page.click('#wk-exit'); ok(await page.evaluate(()=>!document.getElementById('wk')&&!document.getElementById('dashboard-view').classList.contains('hidden')&&getComputedStyle(document.body).overflowY!=='hidden'),'geri düğmesi ana ekrana döner, sayfa yine kayar');
  await page.keyboard.press('ArrowRight');
  ok(errs.length===0,'sayfa hatası yok',errs);
}
async function telefon(b){
  const {page:p,errs}=await setup(b,{...devices['iPhone 13']});
  await p.evaluate(()=>{FlashcardSettings.load(); FlashcardSettings.dir='en-tr'; FlashcardSettings.autoSpeak=false; FlashcardSettings.save(); launchGame('flashcards');});
  for(const [w,h] of [[320,568],[390,664]]){ await p.setViewportSize({width:w,height:h}); const k=await p.evaluate(()=>[...document.querySelectorAll('.fc-opt,.wk-page')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.trim().slice(0,30))); ok(!k.length,`${w}: ayar ekranında yazı taşmıyor`,k); }
  ok(await p.evaluate(()=>{const e=document.querySelector('.wk-page'); return e.scrollHeight<=e.clientHeight+1;}),'telefonda ayar ekranı kaydırmadan sığıyor',await p.evaluate(()=>{const e=document.querySelector('.wk-page'); return [e.scrollHeight,e.clientHeight]}));
  await p.screenshot({path:OUT+'fc_phone_setup.png'});
  await p.click('#fc-start'); await p.waitForTimeout(600);
  await p.screenshot({path:OUT+'fc_phone.png'});
  const cdp=await p.context().newCDPSession(p);
  const tp=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await p.tap('#fc-turn-btn'); await p.waitForTimeout(500); ok((await W(p)).flipped,'telefonda dokunuş anlamı açar');
  const c=await box(p), x=c.x+c.width/2, y=c.y+c.height*0.2;
  await tp('touchStart',x,y); for(let i=1;i<=8;i++) await tp('touchMove',x-i*20,y+i); await tp('touchEnd'); await p.waitForTimeout(400); await ready(p);
  ok(await p.evaluate(()=>currentGameInstance.currentIndex===1&&currentGameInstance.knownCount===1),'telefonda parmakla kaydırma');
  // "-e bağlı" gibi ekler satır sonunda "-" / "e" diye bölünmez; veri değişmez
  const ek=await p.evaluate(()=>{ const T='kesinlikle -ecek olmak; -e bağlı olmak, -den dolayı, -i sevmek', d=document.createElement('div'), broken=(html)=>{ d.innerHTML=html; const n=d.firstChild; return [...n.textContent.matchAll(/-[^\s,;]+/g)].some(m=>{ const r=document.createRange(); r.setStart(n,m.index); r.setEnd(n,m.index+m[0].length); return new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top))).size>1; }); };
    d.style.cssText='position:absolute;left:0;top:0;font:20px sans-serif'; document.body.append(d); let raw=0, fixed=0;
    for(let w=120;w<420;w+=3){ d.style.width=w+'px'; raw+=broken(escapeHtml(T)); fixed+=broken(trHtml(T)); } d.remove();
    return {raw,fixed,plain:keepSuffix('well-known, a - b'),data:askTr({en:'x',tr:T})===T}; });
  ok(ek.raw>0&&ek.fixed===0&&ek.plain==='well-known, a - b'&&ek.data,'Türkçe ek satır sonunda bölünmüyor',ek);
  // geçiş sakin: kart boyu, yeri, çubuk ve düğmeler kımıldamaz
  await p.waitForTimeout(500);
  const sars=await p.evaluate(()=>new Promise(r=>{const g=currentGameInstance,H=new Set(),t=performance.now(); g.next(); const k=()=>{const c=document.getElementById('wk-card'); if(c) H.add([c.offsetHeight,c.offsetTop,document.querySelector('.wk-foot').getBoundingClientRect().top,document.querySelector('.wk-bar').getBoundingClientRect().top].join()); performance.now()-t<600?requestAnimationFrame(k):r([...H]);}; k();}));
  ok(sars.length===1,'kart değişirken ekran sarsılmaz',sars);
  // geçişte boşluk yok: yeni kart ilk andan itibaren tam görünür, eskisi üstünden solar ve arkasında iz bırakmaz
  const gec=await p.evaluate(async()=>{const g=currentGameInstance,bekle=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s); g.next(); const a=[q('#wk-card')&&getComputedStyle(q('#wk-card')).opacity,document.querySelectorAll('.kd-ghost').length,document.querySelectorAll('.kd-ghost[id],.kd-ghost [id]').length]; g.next(); g.next(); await bekle(500); a.push(document.querySelectorAll('.kd-ghost').length); g.turn(); await bekle(500); g.entry.sentence={text:'We _ it.',tr:'Biz.',answer:'x'}; g.show('sent','fc-sent-btn'); a.push(getComputedStyle(q('.kd-sent .kd-r')).animationName); g.show('mean','fc-sent-btn'); a.push(getComputedStyle(q('.kd-list .kd-r')).animationName); await bekle(400); a.push(q('#kd-head').style.overflow); g.next(); await bekle(400); return a;});
  ok(JSON.stringify(gec)===JSON.stringify(['1',1,0,0,'kd-in','kd-in','']),'geçişler kesintisiz: boş an yok, iz kalmaz, cümle ve anlam aynı yumuşaklıkta gelir',gec);
  // taşma: kısa/uzun kelime ve anlamlar, iki yön, kapalı / açık / cümle, küçük ve normal telefon
  for(const [w,h] of [[390,664],[320,568]]){
    await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(150);
    const bad=await p.evaluate(async()=>{const g=currentGameInstance, out=[], L='ağırbaşlı, ölçülü; bir işi sonuna kadar götürmekte kararlı olan, '; SentenceBank.map=new Map();
      for(const [en,tr] of [['a','bir'],['commitment','bağlılık'],['internationalization','uluslararasılaştırma'],['take something into consideration','göz önünde bulundurmak'],['put up with, come to terms with someone','(bir şey)’e katlanmak; ...den ...e kadar'],['resolute',L.repeat(5)],['many','bir; iki; üç; dört; beş; altı; yedi']])
        for(const dir of ['en-tr','tr-en']) for(const view of ['kapali','acik','cumle']){ g.entry.word={id:'x'+en+dir+view,en,tr,ydsLevel:3,synonyms:['steadfast','determined','unwavering','steady','firm'],antonyms:['weak','hesitant']}; g.entry.dir=dir; g.entry.sentence={text:'She was _ in her decision to leave the company after ten long years.',tr:'On uzun yılın ardından şirketten ayrılma kararında kararlıydı.',answer:en}; g.busy=false; g.render();
          if(view==='acik'||view==='cumle') g.turn(); g.pendingTurn&&g.pendingTurn(); if(view==='cumle'){g.view='sent'; g.draw(true);}
          await new Promise(r=>requestAnimationFrame(r));
          const say=(m)=>out.push([innerWidth,en.slice(0,20),dir,view,m]);
          for(const q of ['#kd-head','.kd-top','.kd-area','#wk-card','.wk']) { const e=document.querySelector(q); if(e&&e.scrollWidth>e.clientWidth+1) say(q+' yana taşıyor'); }
          for(const e of document.querySelectorAll('.wk-foot button')){const r=e.getBoundingClientRect(); if(r.bottom>innerHeight||r.right>innerWidth||r.left<0||r.height<44||e.scrollWidth>e.clientWidth+1) say(e.id);}
          const cr=document.getElementById('wk-card').getBoundingClientRect(); if(cr.height<290) say('kart '+cr.height); const alt=Math.max(cr.bottom,...[...document.querySelectorAll('.wk-next')].map(e=>e.getBoundingClientRect().bottom)); if(alt>document.querySelector('.wk-foot').getBoundingClientRect().top-5) say('kart ya da deste düğmelere biniyor'); } return out;});
    ok(!bad.length,`${w}x${h}: her durumda taşma yok, düğmeler ekranda`,bad.slice(0,8));
    // uzun anlam parmakla kayar, kayınca kart geçmez
    await p.evaluate(()=>{const g=currentGameInstance; g.entry.word={id:'y',en:'resolute',tr:Array(8).fill('ağırbaşlı, ölçülü, bir işi sonuna kadar götüren').join('; '),ydsLevel:3,synonyms:[],antonyms:[]}; g.entry.dir='en-tr'; g.render(); g.turn(); g.pendingTurn&&g.pendingTurn();}); await p.waitForTimeout(600);
    const r=await p.locator('.kd-area').boundingBox(), cx=r.x+r.width/2, i0=(await W(p)).idx;
    await tp('touchStart',cx,r.y+r.height-20); for(let i=1;i<=8;i++) await tp('touchMove',cx,r.y+r.height-20-i*18); await tp('touchEnd'); await p.waitForTimeout(400);
    const sc=await p.evaluate(()=>({top:document.querySelector('.kd-area').scrollTop, idx:currentGameInstance.currentIndex}));
    ok(sc.top>20&&sc.idx===i0,`${w}x${h}: uzun anlam kayıyor`,sc);
    await p.screenshot({path:OUT+`fc_uzun_${w}.png`});
  }
  ok(await p.evaluate(async()=>{await document.fonts.load('700 20px "Atkinson Next"','aığ'); return document.fonts.check('700 20px "Atkinson Next"','ığşçöüİ');}),'yazı tipi sitenin kendi dosyasından yükleniyor');
  ok(errs.length===0,'telefonda sayfa hatası yok',errs);
}
// Listede olmayan eş/zıt anlamlının Türkçesi ek dosyadan gelir (uydurma veri); dosya geç gelse, hiç inmese, internet olmasa da kart çalışır
async function ekAnlam(b){
  const ozet=t=>{let h=2166136261; for(const x of Buffer.from(t)) h=Math.imul(h^x,16777619)>>>0; return h.toString(36).padStart(7,'0');};
  const dosya=require('../../vendor/ek-anlam.json'); ok(Object.entries(dosya).every(([k,v])=>/^[0-9a-z]{7}$/.test(k)&&typeof v==='string'&&v.trim())&&Object.keys(dosya).length>2000,'ek dosya: anahtarlar özet, karşılıklar dolu');
  const {page:p,errs}=await setup(b,{viewport:{width:390,height:780},serviceWorkers:'block'});
  let istek=0, birak, mod='bekle'; const kapi=new Promise(r=>birak=r);
  await p.route(/ek-anlam\.json/,async r=>{istek++; if(mod==='yok') return r.fulfill({status:500,body:'x'}); await kapi; await r.fulfill({json:{[ozet('zorbik')]:'lomur, tapi; çelbe',[ozet("dalp o'mir")]:'-e vuçmak',[ozet('scarce')]:'YANLIŞ',[ozet('plentiful|scarce')]:'az, yetersiz'}});});
  const satir=()=>p.evaluate(()=>[...document.querySelectorAll('.kd-w')].map(x=>[x.querySelector('b').textContent,...[...x.querySelectorAll('i')].map(y=>y.textContent.replace(/\u2060/g,''))].join('|')).join(' # '));
  const ac=async()=>{await p.evaluate(()=>{launchGame('flashcards'); currentGameInstance.startDeck();}); await KART(p,{en:'abundant',tr:'bol',synonyms:['Zorbik','bilinmez'],antonyms:['scarce','dalp  o’mir']}); await press(p,' '); await tik(p,'#fc-syn-btn');};
  await p.waitForTimeout(300); ok(istek===0,'ek dosya açılışta inmez',istek);
  mod='yok'; await ac(); let s=await satir(); ok(istek===1&&s==='Zorbik # bilinmez # scarce|kıt # dalp  o’mir','ek dosya inmezse satırlar eskisi gibi, kart çalışır',[istek,s]);
  await p.evaluate(()=>closeGame()); mod='bekle'; await ac(); s=await satir(); const n0=await p.evaluate(()=>JSON.stringify(WordStore.getAllWords()));
  ok(istek===2&&s==='Zorbik # bilinmez # scarce|kıt # dalp  o’mir','inmediyse yeniden denenir; gelene kadar İngilizcesi durur',[istek,s]);
  birak(); await p.waitForFunction(()=>ExtraMeanings.map); await p.waitForTimeout(100); s=await satir();
  ok(s==='Zorbik|lomur, tapi|çelbe # bilinmez # scarce|kıt # dalp  o’mir|-e vuçmak','sonradan inince açık satırlar dolar; listedeki anlam önceliklidir, bilinmeyen uydurulmaz',s);
  ok(await p.evaluate(n=>JSON.stringify(WordStore.getAllWords())===n&&!WordStore.getAllWords().some(w=>/zorbik/i.test(w.en)),n0),'kelime listesi değişmez');
  ok(await p.evaluate(()=>{const w={en:'abundant',tr:'bol'}; return synonymExplainText({word:w,correct:'zorbik',correctTr:''})==='abundant ≈ zorbik (lomur, tapi; çelbe) · abundant = bol'&&synonymExplainText({word:w,correct:'zorbik',correctTr:'kıt'})==='abundant ≈ zorbik (kıt) · abundant = bol'&&synonymExplainText({word:w,correct:'bilinmez',correctTr:''})==='abundant ≈ bilinmez · abundant = bol';}),'eş anlamlı modunun açıklaması da aynı karşılığı yazar');
  // Başlığa özel karşılık: listedeki anlam o ilişkiye uymuyorsa yalnızca o kartta değişir
  await KART(p,{en:'Plentiful',tr:'bol',synonyms:['zorbik'],antonyms:['Scarce']}); await press(p,' '); await tik(p,'#fc-syn-btn'); s=await satir(); ok(s==='zorbik|lomur, tapi|çelbe # Scarce|az, yetersiz','başlığa özel karşılık o kartta listedeki anlamın önüne geçer',s);
  await KART(p,{en:'abundant',tr:'bol',synonyms:['plentiful'],antonyms:['scarce']}); await press(p,' '); await tik(p,'#fc-syn-btn'); s=await satir(); ok(/scarce\|kıt$/.test(s),'başka başlıkta listedeki anlam aynen kalır',s);
  ok(await p.evaluate(()=>{const f=(en)=>synonymPairText({word:{en,tr:'bol'},correct:'scarce',correctTr:'kıt'}); return f('plentiful')==='plentiful ≈ scarce (az, yetersiz)'&&f('abundant')==='abundant ≈ scarce (kıt)';}),'eş anlamlı modunun açıklaması da başlığa bakar');
  ok(await p.evaluate(n=>JSON.stringify(WordStore.getAllWords())===n,n0),'başlığa özel karşılık listeyi değiştirmez');
  await p.evaluate(()=>closeGame()); await ac(); ok(istek===2&&/lomur/.test(await satir()),'ikinci açılışta yeniden inmez',istek); ok(errs.length===0,'ek dosya: sayfa hatası yok',errs);
  // Çevrilen kartta çıkılınca o kelimeye de bakılmış sayılır (bir kez); çevrilmeden çıkılan kart kaydedilmez
  await p.evaluate(()=>closeGame()); s=await p.evaluate(async()=>{const k=[],o=WordStore.recordSuccess; WordStore.recordSuccess=(id,g,sk)=>{k.push(sk);}; const n=[]; const ac=async(cevir,sonra)=>{launchGame('flashcards'); currentGameInstance.startDeck&&document.querySelector('.fc-setup')&&currentGameInstance.startDeck(); await new Promise(r=>setTimeout(r,500)); if(cevir){document.getElementById('fc-turn-btn').click(); await new Promise(r=>setTimeout(r,400));} if(sonra){currentGameInstance.next(); await new Promise(r=>setTimeout(r,500));} closeGame(); n.push(k.splice(0).join()); await new Promise(r=>setTimeout(r,200));}; await ac(0); await ac(1); await ac(1,1); await ac(0,()=>{const g=currentGameInstance;g.next();}); const g2=async()=>{launchGame('flashcards'); currentGameInstance.startDeck(); await new Promise(r=>setTimeout(r,500)); currentGameInstance.next(); await new Promise(r=>setTimeout(r,500)); document.getElementById('fc-turn-btn').click(); await new Promise(r=>setTimeout(r,400)); currentGameInstance.back(); await new Promise(r=>setTimeout(r,500)); closeGame(); n.push(k.splice(0).join());}; await g2(); const u=AuthStore.user; launchGame('flashcards'); currentGameInstance.startDeck(); await new Promise(r=>setTimeout(r,500)); document.getElementById('fc-turn-btn').click(); await new Promise(r=>setTimeout(r,400)); AuthStore.user=null; currentGameInstance.destroy(); AuthStore.user=u; closeGame(); n.push(k.splice(0).join()); WordStore.recordSuccess=o; return n;});
  ok(JSON.stringify(s)==='["","card","card","","card",""]','çevrilen kartta çıkılınca ya da geri dönülünce kelime bir kez kaydedilir; oturum düştüyse yazılmaz',s);
  // Gerçek dosya service worker'ın deposunda kalır: internet kesikken de okunur
  const {page:q}=await setup(b,{viewport:{width:390,height:780}}); await q.waitForFunction(()=>navigator.serviceWorker.controller);
  await q.evaluate(()=>launchGame('flashcards')); for(let i=0;i<80&&!await q.evaluate(async()=>ExtraMeanings.map&&!!(await caches.match('/'+ExtraMeanings.URL)));i++) await q.waitForTimeout(100);
  await q.context().setOffline(true); ok(await q.evaluate(async()=>{ExtraMeanings.map=null; const m=await ExtraMeanings.load(); return !!m&&Object.keys(m).length>2000;}),'internet kesikken ek dosya depodan okunur'); await q.context().close();
}
