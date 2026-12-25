// vendor/tailwind.css ve vendor/ikonlar.js dosyalarını üretir (sayfadaki sınıf ve simge adlarından).
// Çalıştırma: cd tests && npm ci && node araclar/stil-uret.js      Yalnızca denetle: node araclar/stil-uret.js --denetle
// index.html ya da app.js'e yeni Tailwind sınıfı ya da data-lucide simgesi ekleyince ÇALIŞTIRIN; yoksa biçim/simge görünmez.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const KOK = path.join(__dirname, '../..'), V = path.join(KOK, 'vendor');

function tailwind() {
  const out = path.join(require('os').tmpdir(), 'tw-' + process.pid + '.css');
  execFileSync(process.execPath, [path.join(__dirname, '../node_modules/tailwindcss/lib/cli.js'), '-c', path.join(__dirname, 'tailwind.config.js'), '-i', path.join(__dirname, 'tailwind.css'), '-o', out, '--minify'], { cwd: KOK, stdio: 'pipe' });
  const css = fs.readFileSync(out, 'utf8'); fs.unlinkSync(out);
  return css.trim() + '\n';
}

function ikonlar() {
  const { icons } = require('../node_modules/lucide/dist/umd/lucide.js');
  const src = fs.readFileSync(path.join(KOK, 'index.html'), 'utf8') + fs.readFileSync(path.join(KOK, 'app.js'), 'utf8');
  const names = [...new Set([...src.matchAll(/data-lucide="([^"]*)"/g)].map(m => m[1]))].sort(), eksik = [], set = {};
  for (const n of names) {
    const node = icons[n.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join('')];
    if (node) set[n] = node; else eksik.push(n);
  }
  if (eksik.length) throw new Error('Bilinmeyen simge: ' + eksik.join(', '));
  return `/* Lucide 1.94.0 simgeleri (ISC, bkz. lucide-LICENSE). tests/araclar/stil-uret.js üretir; elle değiştirmeyin. */
window.lucide = { createIcons() {
  document.querySelectorAll('[data-lucide]').forEach((el) => {
    const name = el.getAttribute('data-lucide'), node = this.nodes[name];
    if (!node || el.tagName.toLowerCase() === 'svg') return;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const attrs = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    [...el.attributes].forEach(a => { attrs[a.name] = a.value; });
    attrs.class = ('lucide lucide-' + name + ' ' + (el.getAttribute('class') || '')).trim();
    Object.entries(attrs).forEach(([k, v]) => svg.setAttribute(k, v));
    node.forEach(([tag, a]) => { const c = document.createElementNS(NS, tag); Object.entries(a).forEach(([k, v]) => c.setAttribute(k, v)); svg.appendChild(c); });
    el.replaceWith(svg);
  });
}, nodes: ${JSON.stringify(set)} };
`;
}

const sonuc = { 'tailwind.css': tailwind(), 'ikonlar.js': ikonlar() };
if (process.argv.includes('--denetle')) {
  const eski = Object.keys(sonuc).filter(f => !fs.existsSync(path.join(V, f)) || fs.readFileSync(path.join(V, f), 'utf8') !== sonuc[f]);
  if (eski.length) { console.log('ESKİ: ' + eski.join(', ')); process.exit(1); }
} else Object.entries(sonuc).forEach(([f, s]) => { fs.writeFileSync(path.join(V, f), s); console.log(f, Math.round(s.length / 1024) + ' KB'); });
