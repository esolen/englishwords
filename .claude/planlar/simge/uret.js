// Uygulama simgesi: node .claude/planlar/simge/uret.js  → icon-192/512.png, icon-maskable-512.png
const R=require('path').join(__dirname,'../../..')+'/',fs=require('fs');
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const font=fs.readFileSync(R+'vendor/atkinson-latin.woff2').toString('base64');
// olcek: maskeli sürümde (telefon simgeyi daire/kare keser) çizim ortadaki güvenli alanda kalır
const svg=(olcek)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%" style="display:block"><rect width="512" height="512" fill="#1f4468"/>
<g transform="translate(256 262) scale(${olcek})">
<rect x="-128" y="-158" width="256" height="316" rx="36" fill="#8db4dd" transform="rotate(14) translate(26 0)"/>
<rect x="-128" y="-158" width="256" height="316" rx="36" fill="#a9cfb4" transform="rotate(4) translate(8 0)"/>
<g transform="rotate(-6) translate(-14 0)"><rect x="-134" y="-164" width="268" height="328" rx="38" fill="#fdf3d8"/>
<rect x="-104" y="6" width="208" height="54" rx="12" fill="#ffd062"/>
<text x="0" y="46" text-anchor="middle" font-family="A" font-weight="800" font-size="176" letter-spacing="-4" fill="#1b3350">Aa</text></g></g></svg>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage();
 for(const [ad,n,s] of [['icon-512.png',512,1.12],['icon-192.png',192,1.12],['icon-maskable-512.png',512,.96]]){
  await p.setViewportSize({width:n,height:n}); await p.setContent(`<style>@font-face{font-family:A;font-weight:200 800;src:url(data:font/woff2;base64,${font})}body{margin:0;height:100vh}</style>${svg(s)}`); await p.evaluate(()=>document.fonts.load('800 20px A')); await p.waitForTimeout(150); await p.screenshot({path:R+ad});}
 const u=(f)=>`data:image/png;base64,${fs.readFileSync(R+f).toString('base64')}`;
 await p.setViewportSize({width:980,height:300}); await p.setContent(`<body style="margin:0;background:#dfe6ee;display:flex;gap:34px;align-items:center;padding:20px"><img src="${u('icon-512.png')}" width=240 style="border-radius:52px"><img src="${u('icon-maskable-512.png')}" width=200 style="border-radius:50%"><img src="${u('icon-maskable-512.png')}" width=110 style="border-radius:28px"><img src="${u('icon-192.png')}" width=60 style="border-radius:13px"><img src="${u('icon-192.png')}" width=36 style="border-radius:8px">`); await p.waitForTimeout(200); await p.screenshot({path:process.argv[2]||'/tmp/simge-onizleme.png'}); await b.close();})();
