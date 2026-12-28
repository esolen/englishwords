// Kelime Kartları'ndaki eş/zıt anlamlıların, listede kendi başına bulunmayanlarının Türkçesi → vendor/ek-anlam.json.
// Kullanım: node tests/araclar/ek-anlam-uret.js karsiliklar.json [liste.json]   ({ingilizce: türkçe}; liste {words:[{en,syn,ant}]})
// İki girdi de repoya KONMAZ. Çıktıda İngilizce kelime açık yazılmaz: anahtar api/_levels.js'teki özetin aynısıdır, sıra özete göredir.
// Liste verilirse: listede olan kelime çıktıya girmez, karşılığı hiç olmayan eş/zıt anlamlılar bildirilir.
// Dosya değişince app.js'teki `ek-anlam.json?v=` artırılır (service worker sürümlü dosyayı depodan verir).
const fs = require('fs'), path = require('path');
const [girdi, liste] = process.argv.slice(2);
if (!girdi) { console.error('Karşılık dosyası verilmedi'); process.exit(1); }
const key = (s) => String(s || '').toLowerCase().replace(/[‘’´`]/g, "'").replace(/\(\s+/g, '(').split(/\s+/).filter(Boolean).join(' ');
const hash = (t) => { let h = 2166136261; for (const b of Buffer.from(t, 'utf8')) h = Math.imul(h ^ b, 16777619) >>> 0; return h.toString(36).padStart(7, '0'); };
const words = liste ? JSON.parse(fs.readFileSync(liste, 'utf8')).words : [];
const listed = new Set(words.map(w => key(w.en))), byHash = new Map(), out = {};
const add = (k) => { const h = hash(k); if (byHash.has(h) && byHash.get(h) !== k) { console.error('Özet çakışması: ' + byHash.get(h) + ' / ' + k); process.exit(1); } byHash.set(h, k); return h; };
listed.forEach(add);
for (const [en, tr] of Object.entries(JSON.parse(fs.readFileSync(girdi, 'utf8')))) {
  const k = key(en), v = String(tr || '').trim();
  if (k && v && !listed.has(k)) out[add(k)] = v;
}
const eksik = new Set(words.flatMap(w => [...(w.syn || []), ...(w.ant || [])]).map(key).filter(k => k && !listed.has(k) && !out[hash(k)]));
fs.writeFileSync(path.join(__dirname, '../../vendor/ek-anlam.json'), '{\n' + Object.keys(out).sort().map(h => `"${h}":${JSON.stringify(out[h])}`).join(',\n') + '\n}\n');
console.log(`${Object.keys(out).length} karşılık yazıldı, çakışma yok, karşılığı olmayan ${eksik.size}`, [...eksik].slice(0, 20));
