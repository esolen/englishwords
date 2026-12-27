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
// Kelime Kartları: tam ekran, seviyeye göre açık renkli kart. Önce "Cevabı gör", sonra karar.
const W=(p)=>p.evaluate(()=>{const g=currentGameInstance, e=g.queue[g.currentIndex]; return {idx:g.currentIndex, len:g.queue.length, en:e&&e.word.en, tr:e&&e.word.tr, id:e&&String(e.word.id), rep:e&&e.repeat, known:g.knownCount, flipped:g.isFlipped};});
const ready=(p)=>p.waitForFunction(()=>!currentGameInstance.busy);
const box=(p)=>p.locator('#wk-scene').boundingBox();
const swipe=async(p,dx)=>{const b=await box(p), x=b.x+b.width/2, y=b.y+b.height*0.62; await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+dx,y,{steps:8}); await p.mouse.up(); await p.waitForTimeout(60); await ready(p);};
const press=async(p,k)=>{await p.keyboard.press(k); await p.waitForTimeout(30); await ready(p);};
const know=async(p)=>{await press(p,' '); await press(p,'ArrowRight');};
const SENT=(p,n)=>p.evaluate(()=>{const g=currentGameInstance; SentenceBank.map=new Map([[normEn(g.entry.word.en),[['_ helps <b>us</b> a lot.','Bize çok yardım eder.',['a','b','c']]]]]); g.entry.sentence=null; g.fillSentence(); const e=document.querySelector('.wk-en'); return {en:e.textContent, b:e.querySelectorAll('b').length, tr:document.querySelector('.wk-tr').textContent, gizli:document.getElementById('wk-tr').hidden, w:g.entry.word.en};});
(async()=>{
  const b=await chromium.launch();
  await Promise.all([masaustu(b),telefon(b)]);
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
  ok(await page.evaluate(()=>{const o=JSON.parse(localStorage.getItem('flashcards_settings_v1')); return o.size===10&&o.autoSpeak===true&&o.dir==='en-tr';}),'ayarlar kaydediliyor');
  await page.evaluate(()=>{window.__spoken=[]; AudioService.speak=(t)=>{__spoken.push(t);};
    window.__rm=[]; window.__rs=[]; const o=WordStore.recordMistake; WordStore.recordMistake=function(id){__rm.push(String(id)); return o.apply(this,arguments)}; const p=WordStore.recordSuccess; WordStore.recordSuccess=function(id,g,sk){__rs.push(id+':'+(sk||'')); return p.apply(this,arguments)};});
  await page.click('#fc-start'); await page.waitForTimeout(500);
  let s=await W(page);
  const f=await page.evaluate(()=>{const q=(x)=>document.querySelector(x); const lv=currentGameInstance.levelOf(currentGameInstance.entry.word); return {word:q('.wk-front .wk-word').textContent, mean:q('.wk-means').textContent, kisa:WkCard.short(currentGameInstance.entry.word.tr).lines.join(''), acik:!q('#wk-more')||q('#wk-more').hidden, front:q('.wk-front').innerText, lv, color:getComputedStyle(q('.wk-front')).backgroundColor, card:q('#wk-card').dataset.level, next:document.querySelectorAll('.wk-next').length, bar:q('.wk-bar').textContent.trim(), inert:q('.wk-back').inert, foot:q('#wk-foot').innerText.trim()};});
  ok(s.len===10&&f.bar==='1/10'&&f.next===2,'deste 10 kart, üstte çubuk ve sayı, arkada 2 kart',{s,f});
  ok(await page.evaluate(()=>{const e=currentGameInstance.queue.map(x=>x.word.en.toLowerCase()); return new Set(e).size===e.length;}),'destede aynı kelime iki kez yok');
  ok(f.word===s.en&&f.mean.replace(/\u2060/g,'')===f.kisa&&f.acik,'EN→TR: ön İngilizce, arka kısa anlam; fazlası kapalı',f);
  ok(f.front.includes('Seviye '+f.lv)&&Number(f.card)===f.lv&&!/Fiil|İsim|Sıfat|Zarf|Bağlaç|Edat/.test(f.front),'seviye yazılı, kelime türü YOK',f);
  const cols=await page.evaluate(()=>{const c=document.getElementById('wk-card'), k=c.dataset.level, face=document.querySelector('.wk-front');
    const rgb=(v)=>v.match(/[\d.]+/g).slice(0,3).map(Number), lum=(v)=>rgb(v).map(x=>{x/=255; return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4);}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
    const cr=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m); return (x+.05)/(y+.05);}, zemin=getComputedStyle(document.getElementById('wk')).backgroundColor;
    const r=[1,2,3,4,5,''].map(l=>{c.dataset.level=l; const bg=getComputedStyle(face).backgroundColor, f=getComputedStyle(face,'::after');
      return {bg, zemin:cr(bg,zemin), yazi:cr(getComputedStyle(face.querySelector('.wk-ask')).color,bg), soluk:cr(getComputedStyle(face.querySelector('.wk-info')).color,bg), cerceve:f.borderTopWidth+' '+f.borderTopStyle, cizgi:f.borderTopColor};});
    c.dataset.level=k; return {r,zemin};});
  const bes=cols.r.slice(0,5);
  ok(new Set(bes.map(x=>x.bg)).size===5&&new Set(bes.map(x=>x.cizgi)).size===5&&cols.r[5].bg===bes[1].bg&&cols.zemin==='rgb(31, 68, 104)','kart rengi seviyeye göre değişir, bilinmeyen seviye 2. rengi alır, zemin deniz mavisi',cols);
  ok(cols.r.every(x=>x.zemin>=7&&x.yazi>=4.5&&x.soluk>=4.5&&x.cerceve==='2px solid'&&x.cizgi!==x.bg),'kart zeminden belirgin ayrışır, iç çerçeve var, yazılar okunur (≥4,5:1)',cols);
  ok(await page.evaluate(()=>[...document.querySelectorAll('.wk-next')].every(n=>n.dataset.level===String(currentGameInstance.colorLevel(currentGameInstance.queue[currentGameInstance.currentIndex+Number(n.style.getPropertyValue('--d'))].word)))),'arkadaki kartlar kendi kelimesinin rengini taşır');
  ok(await page.evaluate(()=>__spoken.length===1),'otomatik seslendirme');
  const boy=()=>page.evaluate(()=>{const s=document.getElementById('wk-scene').getBoundingClientRect(), c=document.getElementById('wk-card').getBoundingClientRect(), b=document.querySelector('.wk-body'); return {oran:c.height/s.height, orta:Math.abs((c.top+c.bottom)/2-(s.top+s.bottom)/2), h:Math.round(c.height), kayar:b.scrollHeight-b.clientHeight};});
  const k0=await boy(); ok(k0.oran<0.88&&k0.h>=330&&k0.h<=470&&k0.orta<2,'kapalı kart ekranı kaplamaz, ortada durur',k0);
  ok(await page.evaluate(()=>WkCard.trOpen===true&&LevelFocus.beginner()),'başlangıç düzeyinde cümlenin Türkçesi açık gelir'); await page.evaluate(()=>{LevelFocus.rung=()=>3});
  const esit=await page.evaluate(()=>{const g=currentGameInstance,o=[];for(let i=0;i<5;i++){g.currentIndex=i;g.render();o.push(document.getElementById('wk-card').offsetHeight)}g.currentIndex=0;g.render();return o}); ok(new Set(esit).size===1,'bütün kartlar aynı boyda',esit); await page.waitForTimeout(500);
  // cevap görülmeden karar yok
  ok(f.foot==='Cevabı gör'&&f.inert,'önce yalnızca "Cevabı gör"',f);
  await press(page,'ArrowRight'); await swipe(page,220); s=await W(page);
  ok(s.idx===0&&!s.flipped&&await page.evaluate(()=>__rs.length+__rm.length===0),'cevap görülmeden ok tuşu ve kaydırma cevap sayılmaz',s);
  let q=await box(page); await page.mouse.click(q.x+q.width/2,q.y+q.height*0.45); await page.waitForTimeout(800);
  ok((await W(page)).flipped&&/Tekrar göster[\s\S]*Sıradaki/.test(await page.textContent('#wk-foot'))&&!/Biliyorum|Zorlandım/.test(await page.textContent('#wk')),'dokunma çeviriyor, karar düğmeleri geliyor');
  const k1=await boy(); ok(k1.h>=k0.h&&k1.oran<1&&k1.orta<2&&k1.kayar<=1,'açılınca içeriği kadar büyür, sığan metin kaymaz',k1);
  const st=await SENT(page); ok(st.en===st.w.charAt(0).toUpperCase()+st.w.slice(1)+' helps <b>us</b> a lot.'&&st.b===1&&/yardım/.test(st.tr)&&st.gizli,'örnek cümle: kelime vurgulu, çevirisi var, HTML kaçışlı',st);
  await page.screenshot({path:OUT+'fc_back.png'});
  await swipe(page,200); s=await W(page);
  ok(s.idx===1&&s.known===1&&!s.flipped,'sağa kaydırma = Sıradaki',s);
  // HATA 1: geri dönüp aynı kararı vermek ikinci kez kaydediyordu
  await press(page,'b'); await know(page);
  ok(await page.evaluate(()=>__rs.length===1),'geri + tekrar Sıradaki: kayıt 1 kez',await page.evaluate(()=>__rs));
  // HATA 2 ve 3: basılı tuş ve kısayollar
  await press(page,' ');
  await page.evaluate(()=>{for(const o of [{repeat:true},{ctrlKey:true},{altKey:true},{metaKey:true}]) window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',...o}));}); await page.waitForTimeout(60);
  ok((await W(page)).idx===1&&await page.evaluate(()=>!currentGameInstance.busy),'basılı tutulan tuş ve Ctrl/Alt/Cmd+ok cevap sayılmaz');
  // iptal edilen dokunma cevap sayılmaz
  await page.evaluate(()=>{const c=document.getElementById('wk-card'), e=(t,x)=>c.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:300,bubbles:true,button:0})); e('pointerdown',300); e('pointermove',600); e('pointercancel',600);});
  ok((await W(page)).idx===1&&await page.evaluate(()=>!currentGameInstance.busy),'yarıda kesilen dokunma cevap sayılmaz');
  // sola = Tekrar göster → 4 kart sonra tekrar
  const hardId=(await W(page)).id;
  await swipe(page,-200); s=await W(page);
  const rq=await page.evaluate((id)=>currentGameInstance.queue.map((e,i)=>String(e.word.id)===id?i+':'+e.repeat:null).filter(Boolean),hardId);
  ok(s.idx===2&&s.len===11&&rq.join(',')==='1:0,6:1','tekrar göster: kart 4 kart sonra tekrar kuyruğa girer',{s,rq});
  await press(page,'b'); await press(page,' '); await press(page,'ArrowLeft');
  s=await W(page); ok(s.len===11&&await page.evaluate((id)=>__rm.length===0&&__rs.filter(x=>x===id+':again').length===1,hardId),'geri + yine Tekrar göster: kayıt 1 kez, tekrar 1 kez, hata yazılmaz',s);
  ok(await page.evaluate((id)=>{const w=WordStore.getAllWords().find(x=>String(x.id)===id), p=WordProgress.get(w); return p.lapses===0&&p.wrong===0&&p.stage>=1&&p.due<=Date.now()+WordProgress.RELEARN_MS;},hardId),'tekrar istenen kelime Zorlu sayılmaz, aşaması düşmez, birazdan yine sorulur');
  // kart bilgi ölçmez: Zorlu listesinden çıkarmaz, seri ve aralık kazandırmaz
  const kart=await page.evaluate(()=>{const P=WordProgress, D=86400000, w={en:'zz kart'}, t=Date.now(), o=[]; P.map.set('zz kart',{...P._blank(),stage:2,interval:60,due:t-D,streak:1,seen:t-60*D});
    P.record(w,true,'flashcards','card',t); let p=P.get(w); o.push(p.stage,p.interval,p.streak,p.correct,Math.round((p.due-t)/D)); P.record(w,true,'flashcards','again',t+5); p=P.get(w); o.push(p.stage,p.lapses,p.due<=t+5+P.RELEARN_MS); P.map.delete('zz kart'); P.dirty.delete('zz kart');
    const h=WordStore.getAllWords()[0], eski=h.wrongCount; h.wrongCount=2; for(let i=0;i<3;i++) WordStore.recordSuccess(h.id,'flashcards','card'); o.push(h.wrongCount); h.wrongCount=eski; __rs.length=__rs.length-3; return o;});
  ok(kart.join()==='2,60,1,0,1,2,0,true,2','Sıradaki: aşama ve seri değişmez, en çok yarına kalır, Zorlu listesinden çıkarmaz',kart);
  for(let i=0;i<4;i++) await know(page);
  s=await W(page);
  ok(s.id===hardId&&s.rep===1&&/Tekrar/.test(await page.textContent('.wk-front')),'tekrar kartı geldi ("Tekrar" yazısıyla)',s);
  await know(page);
  ok(await page.evaluate(()=>/:practice$/.test(__rs[__rs.length-1]) && currentGameInstance.learned.size===1),'tekrarda geçmek hafıza motorunu ilerletmez (practice), öğrenildi işaretlenir');
{ // hareketler: yeni kart ekran boyuna sıçramaz; Tekrar göster kartı destenin arkasına sokar
    await press(page,' '); const boylar=await page.evaluate(()=>new Promise(r=>{const o=[], t=performance.now(); let alt=false; currentGameInstance.answer('hard'); const f=()=>{const c=document.getElementById('wk-card'), s=document.getElementById('wk-scene'); if(c){o.push(c.offsetHeight/s.clientHeight); alt=alt||c.classList.contains('wk-under');} performance.now()-t<1000?requestAnimationFrame(f):r({en:Math.max(...o),alt,busy:currentGameInstance.busy});}; f();}));
    ok(boylar.en<0.88&&boylar.alt&&!boylar.busy,'Tekrar göster: kart destenin arkasına girer, geçişte boy sıçramaz',boylar); }
ok(await page.evaluate(()=>{const g=currentGameInstance; return document.querySelector('.wk-bar').textContent.trim()===(g.currentIndex+1)+'/'+g.queue.length;}),'üstteki sayı kartla birlikte ilerler');
  // hepsini bitir
  await page.evaluate(async()=>{const g=currentGameInstance; g.reduced=true; while(document.getElementById('wk-card')){ const kind=g.entry.repeat?'known':'hard'; g.flip(); g.answer(kind); await new Promise(r=>setTimeout(r,150)); }});
  const end=await page.evaluate(()=>({t:document.getElementById('wk').innerText, rows:document.querySelectorAll('.wk-row').length}));
  ok(/Deste bitti/.test(end.t)&&/Yeni tanıştığınız/.test(end.t)&&/Yarına kadar/.test(end.t)&&end.rows===10,'bitiş: özet ve 10 kelime',end);
  ok(/Tekrar gösterildi/.test(end.t)&&/kelimeye baktınız/.test(end.t)&&!/[Bb]ildi|Zorlan/.test(end.t),'bitiş: tekrar gösterilenler; bilgi yargısı yok',end.t.slice(0,300));
  await page.screenshot({path:OUT+'fc_end.png'});
  await page.waitForTimeout(450); await page.click('#fc-retry-hard'); ok(await page.evaluate(()=>!!document.getElementById('wk-card')&&currentGameInstance.queue.length>0&&currentGameInstance.isRetry),'Tekrar et: yalnızca o kelimelerle yeni deste');
  await page.evaluate(()=>currentGameInstance.renderComplete());
  // TR→EN
  await page.waitForTimeout(450); await page.click('#fc-settings'); ok(!!(await page.$('.fc-setup')),'Ayarlar → ayar ekranı');
  await page.waitForTimeout(450); await page.click('.fc-opt[data-group="dir"][data-value="tr-en"]'); await page.click('#fc-start'); await page.waitForTimeout(500);
  const t=await page.evaluate(()=>({front:document.querySelector('.wk-front').textContent, mean:document.querySelector('.wk-front .wk-mean').parentElement.textContent.replace(/\u2060/g,''), kisa:WkCard.short(currentGameInstance.entry.word.tr).lines.join(''), back:document.querySelector('.wk-strip b').textContent, say:!!document.querySelector('.wk-front [data-say]'), w:currentGameInstance.entry.word, sp:__spoken.length}));
  ok(t.mean===t.kisa&&t.back===t.w.en&&!t.front.includes(t.w.en)&&!t.say,'TR→EN: ön Türkçe, arka İngilizce; ön yüz cevabı vermiyor',t);
  await press(page,'s'); ok(await page.evaluate((n)=>__spoken.length===n,t.sp),'TR→EN: cevap görülmeden S tuşu söylemez');
  await press(page,' '); await page.waitForTimeout(500);
  ok(await page.evaluate((n)=>__spoken.length===n+1,t.sp),'TR→EN: çevirince İngilizceyi seslendirir');
  // sadeleşen anlam: hiçbir şey kaybolmaz, tek tanım bölünmez
  const kisa=await page.evaluate(()=>Object.fromEntries(Object.entries({not:'başarmak, (zorlu bir uğraştan sonra) elde etmek, kazanmak',uzun:'yıkmak (bir yapının ya da düzenin tamamen ortadan kaldırılması)',kisaNot:'(para) toplamak',cok:'bir, iki; üç; dört; beş',dort:'yöre, bölge, alan, çevre',tanim:'sadece enerji veren, ancak, besleyici değeri olmayan madde',ing:'Kesin, inandırıcı = decisive, definitive',ek:'(bir şey)’den dolayı, için',bozuk:'yarım (parantez',cogul:'(çoğul: foxes) tilki',bos:null}).map(([k,v])=>[k,WkCard.short(v)])));
  ok(kisa.not.lines[0]==='başarmak, elde etmek, kazanmak'&&kisa.not.more&&kisa.uzun.lines[0]==='yıkmak'&&kisa.kisaNot.lines[0]==='(para) toplamak'&&!kisa.kisaNot.more&&kisa.cok.lines.join('|')==='bir, iki|üç|dört|beş'&&!kisa.cok.more&&kisa.dort.lines[0]==='yöre, bölge, alan, çevre'&&!kisa.tanim.more&&kisa.ing.lines[0]==='Kesin, inandırıcı'&&kisa.ing.more&&!kisa.ek.more&&kisa.ek.lines[0].startsWith('(bir şey)')&&!kisa.bozuk.more&&kisa.cogul.lines[0]==='tilki'&&kisa.bos.lines[0]==='','kısa anlam kuralları',kisa);
  const TR='başarmak, (zorlu bir uğraştan sonra) elde etmek; ulaşmak; varmak; erişmek';
  await page.evaluate((tr)=>{const g=currentGameInstance; g.isFlipped=false; g.entry.dir='en-tr'; g.entry.hint=false; g.entry.word={...g.entry.word,tr,synonyms:[],antonyms:[]}; g.entry.sentence={text:'We _ our goals.',tr:'Hedeflerimize ulaşırız.',answer:g.entry.word.en}; g.render();},TR); await page.waitForTimeout(450);
  const once=await W(page); await page.click('#wk-hint-btn'); let h=await page.evaluate(()=>({t:document.getElementById('wk-hint').textContent,en:currentGameInstance.entry.word.en,f:currentGameInstance.isFlipped}));
  ok(h.t.includes(h.en)&&!/Hedef/.test(h.t)&&!h.f,'"Cümlede gör": ön yüzde İngilizce cümle, çevirisiz; kart çevrilmez',h);
  await page.click('#flip-card-btn'); await page.waitForTimeout(700); await page.click('#wk-more-btn'); await page.click('#wk-tr-btn');
  h=await page.evaluate(()=>{const n=__spoken.length; document.getElementById('wk-sent-say').click(); return {full:document.querySelector('.wk-full').textContent.replace(/\u2060/g,''),tr:document.querySelector('#wk-tr').offsetParent!==null,say:__spoken.slice(n)[0],exp:document.getElementById('wk-more-btn').getAttribute('aria-expanded'),f:currentGameInstance.isFlipped,boy:[...document.querySelectorAll('.wk-back .wk-open,.wk-back .wk-sound')].every(e=>e.offsetHeight>=44)};});
  ok(h.full===TR&&h.tr&&/^We .+ our goals\.$/.test(h.say)&&!h.say.includes('_')&&h.exp==='true'&&h.f&&h.boy&&(await W(page)).idx===once.idx,'"Daha fazla" anlamın tamamını açar, çeviri açılır, cümle dinlenir; kart geçilmez',h);
  let d=await page.locator('#wk-tr-btn').boundingBox(); await page.mouse.move(d.x+20,d.y+20); await page.mouse.down(); await page.mouse.move(d.x+60,d.y+20,{steps:4}); await page.mouse.up(); await page.waitForTimeout(300);
  ok(await page.evaluate((i)=>!document.getElementById('wk-tr').hidden&&currentGameInstance.currentIndex===i&&currentGameInstance.isFlipped,once.idx),'düğme üstünden kısa kaydırma: ne düğme çalışır ne kart geçer');
  await page.evaluate(()=>{const g=currentGameInstance; g.isFlipped=false; g.render(); g.flip();}); ok(await page.evaluate(()=>!document.getElementById('wk-tr').hidden&&document.getElementById('wk-more').hidden),'çeviri tercihi hatırlanır, "Daha fazla" yeniden kapalı');
  await page.evaluate(()=>{document.getElementById('wk-tr-btn').click(); const g=currentGameInstance; g.isFlipped=false; g.entry.dir='tr-en'; g.entry.hint=true; g.render();}); h=await page.evaluate(()=>[document.querySelector('.wk-front').textContent,currentGameInstance.entry.word.en]); ok(!h[0].includes(h[1])&&h[0].includes('our goals'),'TR→EN ipucu cümlesinde cevap boşluktur',h);
  // eş anlamlılar
  await page.evaluate(()=>{const g=currentGameInstance, w=g.entry.word; w.synonyms=['profuse','copious',''+w.en]; g.meaningOf.set('profuse','bol; çok'); g.render(); g.flip();}); await page.waitForTimeout(750);
  ok(await page.evaluate(()=>!document.querySelector('.wk-chip').offsetParent),'eş anlamlılar istenene kadar kapalı');
  await page.click('#wk-more-btn'); await page.waitForTimeout(450); await page.click('.wk-chip[data-en="profuse"]');
  const syn=await page.evaluate(()=>({chips:[...document.querySelectorAll('.wk-chip')].map(x=>x.textContent), tr:document.getElementById('wk-syn-tr').textContent, self:currentGameInstance.entry.word.en, f:currentGameInstance.isFlipped}));
  ok(syn.chips.includes('profuse')&&syn.chips.includes('copious')&&!syn.chips.includes(syn.self)&&syn.tr==='profuse: bol; çok'&&syn.f,'eş anlamlıya dokununca anlamların tamamı kartta',syn);
  // yıldız kartı kapatmaz
  await page.waitForTimeout(450); await page.click('#fc-star-btn'); ok(await page.evaluate(()=>document.getElementById('fc-star-btn').classList.contains('on')&&currentGameInstance.isFlipped),'yıldız: işaretlenir, kart açık kalır');
  await page.waitForTimeout(450); await page.click('#fc-star-btn');
  // karışık + uzun deste
  await page.evaluate(()=>{FlashcardSettings.dir='mixed'; FlashcardSettings.size=50; FlashcardSettings.save(); currentGameInstance.restart(null,{skipSetup:true});});
  ok(await page.evaluate(()=>new Set(currentGameInstance.queue.map(e=>e.dir)).size===2),'karışık: iki yön de var');
  ok(await page.evaluate(()=>{const n=currentGameInstance.queue.length; return document.querySelector('.wk-bar').textContent.trim()==='1/'+n;}),'uzun destede çubuk + sayı');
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
  await p.click('#fc-start'); await p.waitForTimeout(400);
  await p.screenshot({path:OUT+'fc_phone.png'});
  const cdp=await p.context().newCDPSession(p);
  const tp=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await p.waitForTimeout(450); await p.click('#flip-card-btn'); await p.waitForTimeout(800); await SENT(p);
  const c=await box(p), x=c.x+c.width/2, y=c.y+c.height/2;
  await tp('touchStart',x,y); for(let i=1;i<=8;i++) await tp('touchMove',x+i*20,y+i); await tp('touchEnd'); await p.waitForTimeout(60); await ready(p);
  ok(await p.evaluate(()=>currentGameInstance.currentIndex===1&&currentGameInstance.knownCount===1),'telefonda parmakla kaydırma');
  // "-e bağlı" gibi ekler satır sonunda "-" / "e" diye bölünmez; veri değişmez
  const ek=await p.evaluate(()=>{ const T='kesinlikle -ecek olmak; -e bağlı olmak, -den dolayı, -i sevmek', d=document.createElement('div'), broken=(html)=>{ d.innerHTML=html; const n=d.firstChild; return [...n.textContent.matchAll(/-[^\s,;]+/g)].some(m=>{ const r=document.createRange(); r.setStart(n,m.index); r.setEnd(n,m.index+m[0].length); return new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top))).size>1; }); };
    d.style.cssText='position:absolute;left:0;top:0;font:20px sans-serif'; document.body.append(d); let raw=0, fixed=0;
    for(let w=120;w<420;w+=3){ d.style.width=w+'px'; raw+=broken(escapeHtml(T)); fixed+=broken(trHtml(T)); } d.remove();
    return {raw,fixed,plain:keepSuffix('well-known, a - b'),data:askTr({en:'x',tr:T})===T}; });
  ok(ek.raw>0&&ek.fixed===0&&ek.plain==='well-known, a - b'&&ek.data,'Türkçe ek satır sonunda bölünmüyor',ek);
  // taşma: kısa/uzun kelime ve anlamlar, iki yön, küçük ve normal telefon
  for(const [w,h] of [[390,664],[320,568]]){
    await p.setViewportSize({width:w,height:h});
    const bad=await p.evaluate(async()=>{const g=currentGameInstance, out=[], L='ağırbaşlı, ölçülü; bir işi sonuna kadar götürmekte kararlı olan, '; g.meaningOf.set('steadfast','sadık'); SentenceBank.map=null;
      for(const [en,tr] of [['a','bir'],['commitment','bağlılık'],['misunderstanding','yanlış anlama'],['internationalization','uluslararasılaştırma'],['take something into consideration','göz önünde bulundurmak'],['put up with, come to terms with someone','katlanmak'],['resolute',L.repeat(5)]])
        for(const dir of ['en-tr','tr-en']){ g.entry.word={id:'x1',en,tr,ydsLevel:3,synonyms:['steadfast','determined','unwavering','steady','firm'],antonyms:['weak','hesitant']}; g.entry.dir=dir; g.entry.sentence={text:'She was _ in her decision to leave the company after ten long years.',tr:'On uzun yılın ardından şirketten ayrılma kararında kararlıydı.',answer:en}; g.render(); await new Promise(r=>requestAnimationFrame(r));
          const say=(m)=>out.push([innerWidth,en.slice(0,20),dir,m]);
          for(const q of ['.wk-word','.wk-ask','.wk-body','.wk-strip b','.wk-front','.wk']) { const e=document.querySelector(q); if(e&&e.scrollWidth>e.clientWidth+1) say(q+' yana taşıyor'); }
          const f=document.querySelector('.wk-ask'); if(tr.length<200&&f.scrollHeight>f.clientHeight+1) say('ön yüz sığmıyor');
          for(const id of ['flip-card-btn','wk-exit','fc-star-btn']){const r=document.getElementById(id).getBoundingClientRect(); if(r.bottom>innerHeight||r.top<0||r.right>innerWidth||r.height<44) say(id);}
          const s=document.getElementById('wk-scene').getBoundingClientRect(); if(s.height<300) say('kart '+s.height); } return out;});
    ok(!bad.length,`${w}x${h}: kelime ve anlamlar taşmıyor, düğmeler ekranda`,bad);
    // uzun arka yüz parmakla kayar, kayınca cevap verilmez
    await p.waitForTimeout(450); await p.click('#flip-card-btn'); await p.waitForTimeout(800); await p.evaluate(()=>{document.getElementById('wk-more-btn').click(); document.getElementById('wk-tr-btn').click();}); await p.waitForTimeout(900); await p.evaluate(()=>{document.querySelector('.wk-body').scrollTop=0;});
    const r=await p.locator('.wk-body').boundingBox(), cx=r.x+r.width/2, i0=(await W(p)).idx;
    await tp('touchStart',cx,r.y+r.height-20); for(let i=1;i<=8;i++) await tp('touchMove',cx,r.y+r.height-20-i*18); await tp('touchEnd'); await p.waitForTimeout(400);
    const sc=await p.evaluate(()=>({top:document.querySelector('.wk-body').scrollTop, idx:currentGameInstance.currentIndex, f:currentGameInstance.isFlipped}));
    ok(sc.top>20&&sc.idx===i0&&sc.f,`${w}x${h}: uzun arka yüz kayıyor`,sc);
    await p.screenshot({path:OUT+`fc_uzun_${w}.png`});
  }
  ok(await p.evaluate(async()=>{await document.fonts.load('700 20px "Atkinson Next"','aığ'); return document.fonts.check('700 20px "Atkinson Next"','ığşçöüİ');}),'yazı tipi sitenin kendi dosyasından yükleniyor');
  ok(errs.length===0,'telefonda sayfa hatası yok',errs);
}
