// app.js'teki ses efektlerini (AudioService.NOTES) hoparlörsüz WAV'a çevirir; sunucu ve internet istemez.
// node .claude/skills/sound-ear/bin/uygulama-sesleri.js <çıktı klasörü>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2];
  if (!out) { console.error('çıktı klasörü verin'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true });
  const app = fs.readFileSync(path.join(__dirname, '../../../../app.js'), 'utf8');
  const a = app.indexOf('const AudioService = {'), b = app.indexOf('\n};', a) + 3;
  if (a < 0 || b < 3) throw new Error('AudioService bulunamadı');
  const browser = await chromium.launch(), page = await browser.newPage();
  const wav = await page.evaluate(async (src) => {
    const S = new Function(src + '\nreturn AudioService;')(), R = 48000, kinds = Object.keys(S.NOTES), res = {};
    const render = async (list, sec) => {
      const c = new OfflineAudioContext(1, R * sec, R);
      list.forEach(([k, t]) => S.NOTES[k].forEach(n => S._strike(c, c.destination, t, n)));
      return Array.from((await c.startRendering()).getChannelData(0), v => Math.round(Math.max(-1, Math.min(1, v)) * 32767));
    };
    for (const k of kinds) res[k] = await render([[k, 0.05]], 1.5);
    res.hepsi = await render(kinds.map((k, i) => [k, 0.3 + i * 1.5]), 0.3 + kinds.length * 1.5);
    return res;
  }, app.slice(a, b));
  for (const [k, d] of Object.entries(wav)) {
    const h = Buffer.alloc(44), body = Buffer.from(Int16Array.from(d).buffer);
    h.write('RIFF', 0); h.writeUInt32LE(36 + body.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
    h.writeUInt32LE(48000, 24); h.writeUInt32LE(96000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(body.length, 40);
    fs.writeFileSync(path.join(out, k + '.wav'), Buffer.concat([h, body]));
  }
  console.log(Object.keys(wav).join(' '));
  await browser.close();
})();
