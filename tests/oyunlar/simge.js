// sunucusuz: uygulama bilgisi (manifest) ve simgeler telefona kurulum için eksiksiz mi
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'../../'); let fails=0;
const ok=(v,ad,x)=>{console.log(`${v?'PASS':'FAIL'} ${ad}${v?'':' → '+JSON.stringify(x)}`); if(!v)fails++;};
const m=JSON.parse(fs.readFileSync(R+'manifest.json','utf8')), html=fs.readFileSync(R+'index.html','utf8');
ok(m.id&&m.name&&m.short_name.length<=12&&m.description&&m.lang==='tr'&&m.display==='standalone'&&m.start_url==='/'&&m.scope==='/','uygulama bilgileri tam',m);
const boy=(f)=>{const b=fs.readFileSync(f); return b.readUInt32BE(16)+'x'+b.readUInt32BE(20);};
const kotu=m.icons.filter(i=>{const f=R+i.src.slice(1).split('?')[0]; return !fs.existsSync(f)||boy(f)!==i.sizes;});
ok(!kotu.length,'simge dosyaları var, boyları doğru',kotu);
ok(['any','maskable'].every(p=>m.icons.some(i=>i.purpose===p&&i.sizes==='512x512')),'512 düz ve kesilebilir simge',m.icons);
ok(html.includes(`content="${m.theme_color}"`)&&m.background_color===m.theme_color,'açılış rengi sayfayla aynı');
ok(html.includes(m.icons[0].src)&&/rel="icon"/.test(html),'sekme ve iPhone simgesi yeni sürüm');
process.exit(fails?1:0);
