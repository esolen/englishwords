// Ana Menü ve Atölye'nin çizimleri (2D SVG, elle çizildi; dışarıdan görsel yoktur). Renkler süstür, seviye ya da ipucu değildir.
// Yazılar uygulamanın yazı tipini kullanır: sayfanın içine gömülür, <img> ile AÇILMAZ.
window.YolArt = (() => {
  'use strict';
  const N = '#17324d', BG = '#1f4468';
  const GAMES = {
    'flashcards': '<rect x="-26" y="-20" width="32" height="46" rx="6" fill="#6aa5d0" transform="rotate(-14 -10 3)"/><rect x="-14" y="-24" width="34" height="50" rx="6" fill="#fffaf0"/><text x="3" y="7" text-anchor="middle" font-weight="700" font-size="19" fill="' + N + '">Aa</text>',
    'multiple-choice': `<g transform="rotate(-6)"><rect x="-27" y="-23" width="54" height="46" fill="#fffaf0"/><g fill="${BG}">${[-22, -11, 0, 11, 22].map(x => `<circle cx="${x}" cy="-23" r="3.2"/><circle cx="${x}" cy="23" r="3.2"/>`).join('')}${[-11, 0, 11].map(y => `<circle cx="-27" cy="${y}" r="3.2"/><circle cx="27" cy="${y}" r="3.2"/>`).join('')}</g><rect x="-19" y="-15" width="38" height="30" fill="#5fb0a2"/><path d="M-9 0l7 7L11-8" stroke="#fffaf0" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    'fill-blanks': `<path d="M-25-25H25V14L14 25H-25z" fill="#ffe08a"/><path d="M25 14H14V25z" fill="#e0b95a"/><path d="M-16-10H16M-16 5H-9M9 5H14" stroke="${N}" stroke-width="4" stroke-linecap="round"/><rect x="-6" y="-2" width="12" height="13" rx="2" fill="none" stroke="#c25a40" stroke-width="2.5" stroke-dasharray="4 3"/>`,
    'matching': '<path d="M-4 26V0H4V26z" fill="#b07a52"/><circle cx="-13" cy="-3" r="13" fill="#5aa37d"/><circle cx="13" cy="-3" r="13" fill="#4f9470"/><circle cy="-14" r="15" fill="#6cb78f"/><circle cx="-9" cy="-6" r="3.5" fill="#f0b45c"/><circle cx="9" cy="-12" r="3.5" fill="#e98468"/><circle cx="12" cy="2" r="3.5" fill="#fffaf0"/>',
    'time-attack': '<path d="M10-14Q16-26 25-20" stroke="#d9c39a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M27-31l3 7 7 1-5 5 1 7-6-4-6 3 1-7-5-5 7-1z" fill="#ff9d4d"/><circle cx="-3" cy="5" r="20" fill="#101f33" stroke="#6f8cab" stroke-width="2"/><rect x="2" y="-19" width="13" height="9" rx="2" fill="#101f33" transform="rotate(28 8 -14)"/><path d="M-15 0Q-12-8-4-9" stroke="#6f8cab" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
  };
  const EXAMS = {
    Quiz: '<rect x="-27" y="-22" width="40" height="48" rx="6" fill="#6aa5d0" transform="rotate(-10 -8 2)"/><rect x="-15" y="-27" width="40" height="53" rx="6" fill="#9a89cc"/><text x="5" y="12" text-anchor="middle" font-weight="700" font-size="36" fill="#fffaf0">?</text>',
    Deneme: `<rect x="-25" y="-29" width="46" height="55" rx="4" fill="#fffaf0"/><path d="M-25-20v-5a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4v5z" fill="#e98468"/>${[-12, -2, 8, 18].map((y, r) => [-16, -6, 4, 14].map((x, c) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${c === [1, 3, 0, 2][r] ? N : 'none'}" stroke="${N}" stroke-width="1.5"/>`).join('')).join('')}<g transform="translate(24 4) rotate(20)"><path d="M-4-26H4V14L0 23-4 14z" fill="#f0b45c"/><path d="M-4 14H4L0 23z" fill="#fbe9cd"/><path d="M-1.5 19.500H1.500L0 23z" fill="${N}"/><rect x="-4" y="-31" width="8" height="7" rx="2" fill="#e98468"/></g>`,
    Paragraf: '<path d="M0-22Q-14-31-32-26V18Q-14 13 0 22Q14 13 32 18V-26Q14-31 0-22z" fill="#fffaf0"/><path d="M0-22V22" stroke="#cdbf9f" stroke-width="2.5"/><path d="M-26-15Q-14-18-6-13M-26-5Q-14-8-6-3M-26 5Q-14 2-6 7M6-13Q14-18 26-15M6 7Q14 2 26 5" stroke="#8a9bac" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M6-3Q14-8 26-5" stroke="#f0b45c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-32 18Q-14 13 0 22Q14 13 32 18V23Q14 18 0 27Q-14 18-32 23z" fill="#5fb0a2"/>'
  };
  const LOCK = '<g><circle r="10.500" fill="' + BG + '" stroke="#cfdeee" stroke-width="1.6"/><rect x="-4.400" y="-1.200" width="8.800" height="6.400" rx="1.600" fill="#fff"/><path d="M-2.500-1.200v-1.900a2.500 2.500 0 0 1 5 0v1.900" stroke="#fff" stroke-width="1.600" fill="none"/></g>';
  const boat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 12H46L34 36Q0 42-34 36z" fill="#e98468"/><path d="M-46 12H46L43 19H-43z" fill="#fffaf0"/><path d="M0 10V-52" stroke="#8a5a3c" stroke-width="5" stroke-linecap="round"/><path d="M5-50Q42-30 40 4H5z" fill="#fffaf0"/><path d="M-5-38Q-30-20-32 4H-5z" fill="#ffe1b0"/><path d="M0-52L-20-60 0-66z" fill="#9a89cc"/></g>`;
  const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0Q-6-28 4-52" stroke="#8a5a3c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M4-52Q-14-68-30-50Q-14-56 4-52zM4-52Q22-70 38-52Q20-58 4-52zM4-52Q-12-50-20-32Q-8-44 4-52zM4-52Q22-48 28-30Q16-44 4-52zM4-52Q2-72-8-78Q8-72 4-52z" fill="#4f9470"/></g>`;
  const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fffaf0"><circle cx="-18" r="13"/><circle cy="-8" r="18"/><circle cx="20" r="14"/><rect x="-31" y="0" width="65" height="13" rx="6.500"/></g>`;
  const isle = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="52" ry="11" cy="4" fill="#f1d9a6"/><path d="M-38 1Q0-32 38 1z" fill="#6cb78f"/></g>`;
  const tag = (x, y, text, on) => { const w = 34 + text.length * 7.6; return `<g transform="translate(${Math.min(382 - w / 2, Math.max(8 + w / 2, x))} ${y})"><rect x="${-w / 2}" y="-14" width="${w}" height="28" rx="14" fill="${on ? '#fff' : '#2a6b87'}"/><text y="5.500" text-anchor="middle" font-size="16" font-weight="700" fill="${on ? N : '#fff'}">${text}</text></g>`; };
  const DOTS = 'stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 14" fill="none"';
  // Çizim orantılı küçülüp büyür; gök ve deniz kenarlardan taşacak kadar geniştir, boş kenar kalmaz (kap overflow: hidden)
  const scene = (h, back, front) => `<svg class="yol-cizim" viewBox="0 0 390 ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${back}${front}</svg>`;
  const sky = (c) => `<rect x="-1500" y="-1500" width="3400" height="3000" fill="${c}"/>`, band = (y, c) => `<rect x="-1500" y="${y}" width="3400" height="1500" fill="${c}"/>`;
  const swell = (y, c) => `<path d="M-1500 ${y + 30}Q-650 ${y + 30} -200 ${y + 8}Q195 ${y - 14} 590 ${y + 8}Q1050 ${y + 30} 1900 ${y + 30}V2000H-1500z" fill="${c}"/>`;
  const at = (d, f) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const q = p.getPointAtLength(p.getTotalLength() * f); return [Math.round(q.x), Math.round(q.y)]; };

  // Gün gün: fenere giden yol. f: yolun neresinde (0-1), marks: [[yer, yazı]]
  const ROUTE = 'M70 372C150 392 262 372 292 330S196 276 122 268 42 214 104 188 238 196 286 158';
  function route(f, text, marks) {
    const [x, y] = at(ROUTE, Math.min(.93, Math.max(0, f)));
    return scene(474, sky('#f3c9a0') + band(96, '#efb394') + band(146, '#3f86a8') + swell(245, '#37789a') + swell(335, '#2f6a8c'),
      `<path d="M52 146a40 40 0 0 1 80 0z" fill="#fff1cf"/><g stroke="#8cc4d8" stroke-width="4" stroke-linecap="round" opacity=".7"><path d="M20 176h34M150 164h44M338 214h34M196 232h30M20 318h40M330 392h40M150 330h26"/></g>
      <path d="M226 150Q250 116 300 118T400 150z" fill="#5aa37d"/><path d="M262 150Q290 128 330 134T420 146V150z" fill="#4f9470"/>
      <path d="M306 126L313 46H335L342 126z" fill="#fffaf0"/><path d="M308.500 98H339.500L341 114H307zM311 72H337L338 86H310z" fill="#e98468"/><rect x="308" y="38" width="32" height="8" rx="3" fill="${N}"/><rect x="314" y="20" width="20" height="18" fill="#ffe9b5"/><path d="M310 20L324 6 338 20z" fill="#c7634a"/><path d="M314 24L252 10V42zM334 24L390 10V44z" fill="#fff6d8" opacity=".5"/>
      <path d="${ROUTE}" ${DOTS}/>${marks.filter(([m]) => Math.abs(m - f) > .1).map(([m, t]) => { const [a, b] = at(ROUTE, m); return `<circle cx="${a}" cy="${b}" r="18" fill="#37789a" stroke="#fff" stroke-width="3"/><text x="${a}" y="${b + 5.500}" text-anchor="middle" font-size="${String(t).length > 2 ? 13.500 : 16}" font-weight="700" fill="#fff">${t}</text>`; }).join('')}
      ${boat(x, y - 8, .9)}${tag(x, y + 46, text, true)}`);
  }
  // Durak durak: adalar. no: şu anki durak, f: durağın ne kadarı bitti
  const LEG = 'M96 402Q200 424 236 372T300 300';
  function stops(no, f, last) {
    const [x, y] = at(LEG, .14 + Math.min(1, f) * .5);
    return scene(474, sky('#bfe0ea') + band(172, '#4f9fb8') + swell(267, '#4390ac') + swell(371, '#37809c'),
      `${cloud(318, 60, .8)}${cloud(312, 118, .5)}<path d="${LEG}" ${DOTS}/>${no < last ? `<path d="M300 290Q250 250 200 246T112 214 180 186" ${DOTS}/>${isle(98, 214, .85)}${tag(98, 240, `${no + 1}. durak`)}` : ''}
      ${no > 1 ? isle(82, 392, 1.15) + palm(84, 376, .75) + tag(82, 427, `${no - 1}. durak`) : ''}${isle(306, 296, 1.15)}${palm(318, 282, .9)}${tag(306, 331, `${no}. durak`, true)}${boat(x, y - 20, .72)}`);
  }
  // Tamamlanan durak / gün: bayraklı ada
  const done = () => scene(380, sky('#bfe0ea') + band(196, '#4f9fb8') + swell(285, '#4390ac'),
    `${cloud(322, 64, .8)}<ellipse cx="236" cy="262" rx="108" ry="22" fill="#f1d9a6"/><path d="M156 256Q236 188 316 256z" fill="#6cb78f"/>${palm(262, 228, 1.25)}<path d="M206 240V166" stroke="#8a5a3c" stroke-width="5" stroke-linecap="round"/><path d="M208 168H258L246 182 258 196H208z" fill="#e98468"/>${boat(86, 290, 1.05)}`);
  const harbour = () => scene(400, sky('#f3c9a0') + band(150, '#efb394') + band(208, '#3f86a8') + swell(301, '#37789a'),
    `<path d="M150 208Q230 150 300 158T400 180V208z" fill="#5aa37d"/>${[[206, 150, 40, 58, '#fffaf0', '#c7634a'], [250, 132, 46, 76, '#ffe1b0', '#8a5a3c'], [300, 152, 40, 56, '#fffaf0', '#6aa5d0'], [344, 138, 46, 70, '#e9b49a', '#c7634a']].map(([x, y, w, h, c, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><path d="M${x - 5} ${y}L${x + w / 2} ${y - 22} ${x + w + 5} ${y}z" fill="${r}"/><rect x="${x + w / 2 - 6}" y="${y + 16}" width="12" height="14" rx="2" fill="#6b8aa5"/>`).join('')}<rect x="176" y="204" width="240" height="14" fill="#a8744d"/>${[190, 240, 290, 340, 380].map(x => `<rect x="${x - 4}" y="216" width="8" height="30" fill="#7d5437"/>`).join('')}${boat(106, 276, 1.15)}`);
  // Soru sayfalarının üstü: alçak deniz ve fener
  const shore = () => scene(196, sky('#f3c9a0') + band(124, '#efb394') + band(152, '#3f86a8'),
    '<path d="M262 152Q300 120 334 124T400 152z" fill="#5aa37d"/><g transform="translate(318 132) scale(.82)"><path d="M-14 0L-8-62H8L14 0z" fill="#fffaf0"/><path d="M-11.500-24H11.500L12.500-12H-12.500zM-9.500-46H9.500L10.500-34H-10.500z" fill="#e98468"/><rect x="-7" y="-77" width="14" height="15" fill="#ffe9b5"/><path d="M-10-77L0-88 10-77z" fill="#c7634a"/></g>');
  const game = (id) => `<svg viewBox="-38 -36 76 62" aria-hidden="true">${GAMES[id]}</svg>`;
  const exam = (ad, locked = false) => `<svg viewBox="-38 -36 76 63" aria-hidden="true"><g ${locked ? 'opacity=".42"' : ''}>${EXAMS[ad]}</g>${locked ? LOCK : ''}</svg>`;
  return { route, stops, done, harbour, shore, game, exam };
})();
