// sunucusuz
// vendor/tailwind.css ve vendor/ikonlar.js güncel mi? (index.html / app.js'e yeni sınıf ya da simge eklenince yeniden üretilmeli)
const { spawnSync } = require('child_process'), path = require('path');
const r = spawnSync(process.execPath, [path.join(__dirname, '../araclar/stil-uret.js'), '--denetle'], { encoding: 'utf8' });
if (r.status === 0) console.log('PASS stil ve simge dosyaları güncel');
else console.log('FAIL ' + (r.stdout || '') + (r.stderr || '').slice(0, 300) + ' → node tests/araclar/stil-uret.js çalıştırın');
process.exit(r.status ? 1 : 0);
