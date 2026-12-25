// Yerleştirme motoru. Seviye = henüz oturmamış İLK düzey (1-5). Kişinin kendi tahmini yalnızca başlangıçtır; kararı cevaplar verir.
const Motor = {
  N: 7,
  // Seviyesi L olanın d düzeyindeki soruyu gerçekten anlama olasılığı
  bilir: (L, d) => d < L ? .93 : d === L ? .5 : d === L + 1 ? .22 : .08,
  SANS: .4 / 3,                                       // bilmeyen: %60 "emin değilim", %40 üç şıktan birini tahmin eder
  olasilik(L, d, r) { const k = this.bilir(L, d); return r === 'ok' ? k + (1 - k) * this.SANS : r === 'idk' ? (1 - k) * .6 : (1 - k) * (.4 - this.SANS); },
  // secim: "rahatça anladığım en zor cümle" (0-5). İnsanlar kendini yüksek görür: ağırlık bir aşağıya verilir
  on(secim) { const m = Math.max(1, secim); return this.norm([1, 2, 3, 4, 5].map(L => L === m ? .36 : L === m + 1 ? .22 : L === m - 1 ? .24 : .09)); },
  norm(p) { const t = p.reduce((a, b) => a + b, 0); return p.map(x => x / t); },
  son(secim, log) { return this.norm(this.on(secim).map((p, i) => log.reduce((a, x) => a * this.olasilik(i + 1, x.d, x.r), p))); },
  // Fazla yükseğe koymak, fazla aşağıya koymaktan 2 kat zararlı sayılır
  karar(p) { const z = [1, 2, 3, 4, 5].map(S => p.reduce((a, x, i) => a + x * (S > i + 1 ? 2 * (S - i - 1) : i + 1 - S), 0)); return z.indexOf(Math.min(...z)) + 1; },
  belirsiz: p => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0),
  // Kararı en çok netleştirecek düzey; ilk soru her zaman tahminin bir altından (rahat başlangıç)
  sonraki(secim, log) {
    if (!log.length) return Math.min(4, Math.max(1, secim - 1));
    const p = this.son(secim, log); let en = 9, d0 = 1;
    for (let d = 1; d <= 5; d++) {
      if (log.filter(x => x.d === d).length >= 4) continue;
      let h = 0;
      for (const r of ['ok', 'idk', 'bad']) { const q = p.map((x, i) => x * this.olasilik(i + 1, d, r)), t = q.reduce((a, b) => a + b, 0); h += t * this.belirsiz(q.map(x => x / t)); }
      if (h < en - 1e-9) { en = h; d0 = d; }
    }
    return d0;
  }
};
if (typeof module !== 'undefined') module.exports = Motor;
