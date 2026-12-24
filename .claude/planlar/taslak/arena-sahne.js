class ArenaScene3D {
  constructor(T, wrap, game) {
    this.T = T; this.game = game; this.wrap = wrap;
    this.t = 0; this.shake = 0; this.shift = 0; this.frames = []; this.low = false; this.disposables = [];
    this.mobile = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    const r = this.renderer = new T.WebGLRenderer({ antialias: !this.mobile, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.outputColorSpace = T.SRGBColorSpace;
    r.shadowMap.enabled = true;
    this.canvas = r.domElement;
    this.canvas.className = 'ar3d-canvas';
    wrap.insertBefore(this.canvas, wrap.firstChild);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x3d5a86);
    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 160);
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.v = new T.Vector3(); this.s = new T.Vector3();
    this.e = new T.Euler(); this.c = new T.Color();
    this.wind = { value: 0 };
    this._light();
    this._world();
    this._enemies();
    this._items();
    this._pads();
    this._hero();
    this._effects();
    try {
      this.composer = new T.EffectComposer(r);
      this.composer.addPass(new T.RenderPass(this.scene, this.camera));
      this.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.22, 0.5, 1);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new T.OutputPass());
    } catch (e) { this.composer = null; }
  }

  _keep(o) { this.disposables.push(o); return o; }

  _tex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = this._keep(new this.T.CanvasTexture(c));
    t.colorSpace = this.T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Her açılışta aynı ada: sabit tohumlu rastgele
  _rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  _light() {
    const T = this.T, sc = this.scene;
    sc.add(new T.HemisphereLight(0xbfd2ff, 0x6b6a45, 1.15));
    const sun = this.sun = new T.DirectionalLight(0xffd9a0, 2.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
    sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    sc.add(sun, sun.target);
    // Küçük gökyüzü yansıması: kristal ve metaller düz plastik görünmesin
    const env = new T.Scene(), g = new T.SphereGeometry(10, 16, 12), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; this.c.set(y > 0 ? 0xffe9c9 : 0x5a6b52).lerp(new T.Color(y > 0 ? 0x86a9e8 : 0x2b3547), Math.abs(y)); col.push(this.c.r, this.c.g, this.c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }), pm = new T.PMREMGenerator(this.renderer);
    env.add(new T.Mesh(g, mat));
    const rt = this._keep(pm.fromScene(env, 0.04));
    sc.environment = rt.texture; sc.environmentIntensity = 0.45;
    pm.dispose(); g.dispose(); mat.dispose();
  }

  // --- Biçim araçları -------------------------------------------------------
  _rock(r, seed, detail = 1, rough = 0.22) {
    const g = new this.T.IcosahedronGeometry(r, detail), p = g.attributes.position;
    const h = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + seed * 9.17) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * rough;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.userData.flat = true;
    return g;
  }
  _lathe(pts, seg = 16) { return new this.T.LatheGeometry(pts.map(p => new this.T.Vector2(p[0], p[1])), seg); }

  // Parçaları tek geometride birleştirir: renk köşelerde durur, alt kısımlar hafif koyulaşır (dip gölgesi).
  // parça = [geometri, renk, konum, ölçek, dönüş, { limb: [tür, yan, eksenY], ao }]
  _merge(parts) {
    const T = this.T, pos = [], nor = [], col = [], limb = [];
    for (const [geo, color, at = [0, 0, 0], sc = 1, rot, o = {}] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (geo.userData.flat) g.computeVertexNormals();
      g.computeBoundingBox();
      const y0 = g.boundingBox.min.y, yh = Math.max(1e-4, g.boundingBox.max.y - y0), src = g.attributes.position.array.slice();
      this.m.compose(this.v.set(...at), this.q.setFromEuler(this.e.set(...(rot || [0, 0, 0]))), this.s.set(...(Array.isArray(sc) ? sc : [sc, sc, sc])));
      g.applyMatrix4(this.m);
      const c = Array.isArray(color) ? color : this.c.set(color).toArray(), ao = o.ao == null ? 0.38 : o.ao, l = o.limb || [0, 0, 0];
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        const k = 1 - ao * (1 - Math.min(1, (src[i + 1] - y0) / yh * 1.3));
        pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c[0] * k, c[1] * k, c[2] * k); limb.push(...l);
      }
      g.dispose(); geo.dispose();
    }
    const out = this._keep(new T.BufferGeometry());
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.setAttribute('limb', new T.Float32BufferAttribute(limb, 3));
    return out;
  }

  // --- Ada ------------------------------------------------------------------
  _world() {
    const T = this.T, R = WordArenaGame.R, RO = this.RO = R + 3.4, sc = this.scene, rnd = this._rng(4242), TAU = Math.PI * 2;
    // Yerleşim önce belirlenir; dip gölgeleri ve ışık lekeleri zemin dokusuna boyanır
    const props = [], ring = (n, off, d, kind, size, jit = 0) => { for (let i = 0; i < n; i++) props.push({ kind, a: (i + off) / n * TAU + (rnd() - 0.5) * jit, d: d + (rnd() - 0.5) * jit * 2, s: size * (0.85 + rnd() * 0.35), k: rnd() }); };
    ring(8, 0.5, R + 0.95, 'lamp', 1);
    ring(8, 0, R + 1.5, 'pillar', 1);
    ring(15, 0.3, R + 2.2, 'tree', 1, 0.24);
    ring(22, 0.7, R + 2.2, 'bush', 0.55, 0.3);
    ring(16, 0.15, R + 2.3, 'rock', 0.6, 0.3);
    ring(8, 0.24, R + 1.2, 'crystal', 0.8, 0.1);
    props.forEach(p => { p.x = Math.cos(p.a) * p.d; p.z = Math.sin(p.a) * p.d; });
    const S = 2048, U = S / (RO * 2), px = v => S / 2 + v * U;
    const map = this._tex(S, S, (c) => {
      const blob = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + a + ')'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
      c.fillStyle = '#5f8f4e'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 420; i++) blob(rnd() * S, rnd() * S, 50 + rnd() * 150, ['rgba(126,170,86,', 'rgba(58,108,70,', 'rgba(160,178,92,'][i % 3], 0.16);
      c.lineWidth = 2;
      for (let i = 0; i < 9000; i++) { const x = rnd() * S, y = rnd() * S; c.strokeStyle = i % 2 ? 'rgba(172,204,112,.28)' : 'rgba(38,82,52,.28)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 6, y - 5 - rnd() * 7); c.stroke(); }
      // Taş meydan: halkalar hâlinde, kenarı aşınmış, araları yosunlu
      const stone = (r0, r1, a0, a1, tone) => {
        const g = 1.8, P = []; const seg = Math.max(2, Math.ceil((a1 - a0) * r1 / 0.5));
        const j = () => (rnd() - 0.5) * 2.4;
        for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; P.push([a, r1 * U - g]); }
        for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; P.push([a, r0 * U + g]); }
        c.beginPath();
        P.forEach(([a, r], i) => { const edge = i % (seg + 1) === 0 ? 1 : i % (seg + 1) === seg ? -1 : 0, up = i <= seg ? 1 : -1, aa = a + edge * up * g / r; c.lineTo(S / 2 + Math.cos(aa) * r + j(), S / 2 + Math.sin(aa) * r + j()); });
        c.closePath();
        const [h, s, l] = tone;
        c.fillStyle = `hsl(${h + (rnd() - 0.5) * 12} ${s}% ${l + (rnd() - 0.5) * 9}%)`;
        c.shadowColor = 'rgba(34,40,28,.6)'; c.shadowBlur = 5; c.shadowOffsetY = 3; c.fill();
        c.shadowColor = 'transparent'; c.save(); c.clip();
        c.strokeStyle = 'rgba(255,240,206,.2)'; c.lineWidth = 4; c.stroke();
        const am = (a0 + a1) / 2, rm = (r0 + r1) / 2 * U;
        for (let i = 0; i < 5; i++) blob(S / 2 + Math.cos(am) * rm + (rnd() - 0.5) * 90, S / 2 + Math.sin(am) * rm + (rnd() - 0.5) * 90, 12 + rnd() * 36, rnd() > 0.45 ? 'rgba(54,56,66,' : 'rgba(250,236,204,', 0.17);
        if (rnd() < 0.2) blob(S / 2 + Math.cos(am) * rm, S / 2 + Math.sin(am) * rm, 44, 'rgba(92,134,72,', 0.6);
        c.restore();
      };
      blob(S / 2, S / 2, 14.6 * U, 'rgba(84,86,66,', 0.9);
      const band = (r0, r1, n, tone, miss = 0) => { const o = rnd(); for (let i = 0; i < n; i++) if (rnd() >= miss) stone(r0, r1, (i + o) / n * TAU, (i + 1 + o) / n * TAU, tone); };
      const A = [32, 9, 47], B = [34, 26, 50];
      band(0.02, 1.5, 6, B); band(1.5, 2.3, 16, A); band(3.4, 4.7, 18, A); band(4.7, 6.1, 24, A); band(6.1, 6.8, 40, B); band(6.8, 8.3, 30, A); band(8.3, 9.8, 36, A, 0.03); band(9.8, 11.2, 42, A, 0.12); band(11.2, 12.6, 48, A, 0.42); band(12.6, 14, 52, A, 0.78);
      // Pusula yıldızı (altın kakma)
      band(2.3, 3.4, 14, [215, 16, 37]);
      c.save(); c.translate(S / 2, S / 2);
      for (let i = 0; i < 16; i++) { c.save(); c.rotate(i / 16 * TAU); const L = (i % 4 === 0 ? 5.6 : i % 2 === 0 ? 3.3 : 2.4) * U, w = (i % 4 === 0 ? 0.42 : 0.26) * U; for (const k of [1, -1]) { c.beginPath(); c.moveTo(0, -L); c.lineTo(w * k, -w * 1.6); c.lineTo(0, 0); c.closePath(); c.fillStyle = k > 0 ? 'rgba(214,168,84,.7)' : 'rgba(146,102,46,.7)'; c.fill(); } c.restore(); }
      c.strokeStyle = 'rgba(222,176,88,.75)'; c.lineWidth = 5; [3.4, 2.32].forEach(r => { c.beginPath(); c.arc(0, 0, r * U, 0, TAU); c.stroke(); });
      c.restore();
      // Çiçekler
      for (let i = 0; i < 520; i++) { const a = rnd() * TAU, d = (13 + rnd() * 7) * U, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d; c.fillStyle = ['#fff6dc', '#f7c8d8', '#ffe08a', '#c9d4ff'][i % 4]; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.57) * 3, y + Math.sin(k * 1.57) * 3, 2.6, 0, TAU); c.fill(); } c.fillStyle = '#e0a03c'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
      props.forEach(p => { const r = { tree: 1.7, pillar: 1.25, bush: 0.9, rock: 1, lamp: 0.7, crystal: 0.9 }[p.kind]; blob(px(p.x) + 6, px(p.z) + 6, r * U, 'rgba(18,34,30,', 0.6); if (p.kind === 'lamp') { const q = (p.d - 1.4) / p.d; blob(px(p.x * q), px(p.z * q), 3.1 * U, 'rgba(255,196,96,', 0.34); } });
      const g = c.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S / 2); g.addColorStop(0, 'rgba(30,54,44,0)'); g.addColorStop(1, 'rgba(30,54,44,.45)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    });
    const top = new T.Mesh(this._keep(new T.CircleGeometry(RO, 96)), this._keep(new T.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0 })));
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    // Kıyı: çim sarkması + katmanlı kaya
    const wob = (g, amp, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i); if (Math.hypot(p.getX(i), p.getZ(i)) < 0.2) continue; const k = 1 + amp * (Math.sin(a * 5 + seed + y) * 0.5 + Math.sin(a * 11 + seed * 2 - y * 2) * 0.35 + Math.sin(a * 23 + y * 5) * 0.25); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.userData.flat = true; return g; };
    const P = [];
    P.push([wob(new T.CylinderGeometry(RO, RO + 0.1, 0.7, 96, 1, true), 0.004, 1), '#5c8a49', [0, -0.35, 0]]);
    P.push([wob(new T.CylinderGeometry(RO + 0.05, RO * 0.93, 1.8, 72, 2, true), 0.02, 2), '#8a6f54', [0, -1.5, 0]]);
    P.push([wob(new T.CylinderGeometry(RO * 0.93, RO * 0.7, 4, 60, 3, true), 0.045, 3), '#6b6470', [0, -4.3, 0]]);
    P.push([wob(new T.CylinderGeometry(RO * 0.7, RO * 0.22, 6, 44, 4, true), 0.08, 4), '#565468', [0, -9.2, 0]]);
    // Oyun sınırı: alçak taş bordür
    for (let i = 0; i < 88; i++) if (rnd() > 0.07) { const a = i / 88 * TAU, h = 0.26 + rnd() * 0.12; P.push([this._box(1.12, h, 0.46, 0.06), rnd() > 0.5 ? '#a9a597' : '#97968f', [Math.cos(a) * (R + 0.22), h / 2 - 0.03, Math.sin(a) * (R + 0.22)], 1, [0, -a + Math.PI / 2 + (rnd() - 0.5) * 0.06, 0]]); }
    const glow = [], crys = [], leafs = [], leafCol = ['#5f9e54', '#74ae58', '#4b8a57', '#e2a24a', '#d97a4e'];
    const place = (p, parts, out) => parts.forEach(([g, col, at, s = 1, rot = [0, 0, 0], o]) => { const ca = Math.cos(p.r), sa = Math.sin(p.r); out.push([g, col, [p.x + (at[0] * ca + at[2] * sa) * p.s, at[1] * p.s, p.z + (-at[0] * sa + at[2] * ca) * p.s], Array.isArray(s) ? s.map(v => v * p.s) : s * p.s, [rot[0], rot[1] + p.r, rot[2]], o]); });
    props.forEach((p, i) => {
      p.r = p.kind === 'pillar' || p.kind === 'lamp' ? -p.a - Math.PI / 2 : p.k * 6.28;
      if (p.kind === 'tree') {
        place(p, [[this._lathe([[0.3, 0], [0.18, 0.35], [0.14, 1.1], [0.1, 1.7]], 7), '#7a5638', [0, 0, 0]]], P);
        const c = leafCol[i % 7 === 0 ? 3 : i % 9 === 0 ? 4 : i % 3];
        place(p, [[this._rock(0.95, i, 2, 0.1), c, [0, 2.05, 0], [1, 0.86, 1]], [this._rock(0.62, i + 9, 2, 0.1), c, [0.62, 1.75, 0.2], [1, 0.85, 1]], [this._rock(0.58, i + 5, 2, 0.1), c, [-0.5, 1.72, 0.38], [1, 0.85, 1]], [this._rock(0.6, i + 3, 2, 0.1), c, [-0.05, 2.75, -0.1], [1, 0.9, 1]]].map(x => { x[4] = [0, 0, 0]; x[5] = { ao: 0.5 }; return x; }), leafs);
      } else if (p.kind === 'bush') place(p, [[this._rock(0.8, i, 1, 0.12), leafCol[i % 3], [0, 0.4, 0], [1, 0.75, 1]], [this._rock(0.55, i + 4, 1, 0.12), leafCol[(i + 1) % 3], [0.72, 0.28, 0.1], [1, 0.75, 1]]], leafs);
      else if (p.kind === 'rock') place(p, [[this._rock(0.8, i, 1, 0.2), '#8d8b90', [0, 0.3, 0], [1.1, 0.8, 0.95]], [this._rock(0.4, i + 3, 1, 0.2), '#7b7a82', [0.85, 0.12, 0.3]], [this._rock(0.5, i + 6, 1, 0.16), '#6f9a55', [-0.08, 0.72, 0], [1, 0.36, 0.95], [0, 0, 0], { ao: 0.1 }]], P);
      else if (p.kind === 'pillar') {
        const h = [2.5, 1.2, 2.5, 1.7][i % 4], tall = h === 2.5, st = '#c4bda8';
        const parts = [[this._box(1.15, 0.28, 1.15, 0.05), '#a8a292', [0, 0.14, 0]], [this._lathe([[0.48, 0], [0.5, 0.1], [0.4, 0.2], [0.37, 0.3]], 14), st, [0, 0.28, 0]]];
        const flute = new T.CylinderGeometry(0.34, 0.38, h, 14, 1); flute.userData.flat = true; parts.push([flute, st, [0, 0.55 + h / 2, 0]]);
        if (tall) parts.push([this._lathe([[0.34, 0], [0.46, 0.14], [0.5, 0.24], [0, 0.24]], 14), st, [0, 0.55 + h, 0]], [this._box(1.05, 0.2, 1.05, 0.04), '#b3ad9b', [0, 0.89 + h, 0]], [this._rock(0.42, i, 1, 0.16), '#6f9a55', [0.12, 1 + h, 0], [1.1, 0.3, 1], [0, 0, 0], { ao: 0.1 }]);
        else { parts.push([this._rock(0.36, i, 1, 0.25), st, [0, 0.55 + h, 0], [1, 0.6, 1]]); const dr = new T.CylinderGeometry(0.34, 0.34, 1, 14); dr.userData.flat = true; parts.push([dr, '#b8b19d', [1.05, 0.32, 0.15], 1, [0.3, 0, Math.PI / 2]]); }
        place(p, parts, P);
      } else if (p.kind === 'lamp') {
        place(p, [[this._box(0.4, 0.22, 0.4, 0.04), '#8f8a7e', [0, 0.11, 0]], [this._lathe([[0.09, 0], [0.055, 0.2], [0.05, 1.5]], 8), '#3d4152', [0, 0.2, 0]], [this._lathe([[0, 0], [0.2, 0], [0.24, 0.08], [0.17, 0.1]], 6), '#3d4152', [0, 1.68, 0]], [this._lathe([[0.32, 0], [0.12, 0.2], [0.05, 0.34], [0, 0.36]], 6), '#4b5068', [0, 2.12, 0]]], P);
        place(p, [[this._lathe([[0, 0], [0.13, 0.02], [0.19, 0.2], [0.14, 0.36], [0, 0.38]], 6), [2.3, 1.42, 0.55], [0, 1.77, 0], 1, [0, 0, 0], { ao: 0 }]], glow);
      } else [[0, 0, 0, 1.5, 0, 0], [0.34, 0, 0.1, 0.95, 0.1, -0.35], [-0.3, 0, 0.16, 1.1, 0.12, 0.3], [0.05, 0, -0.32, 0.8, -0.35, 0]].forEach(([x, y, z, h, rx, rz], k) => { const g = this._lathe([[0.001, 0], [0.2, 0.05], [0.23, 0.62], [0.001, 1]], 6); g.userData.flat = true; place(p, [[g, k % 2 ? '#6fd3e8' : '#8fb6ff', [x, y, z], [1, h, 1], [rx, k, rz], { ao: 0.55 }]], crys); });
    });
    // Uzakta süzülen küçük adalar
    [[-30, -13, -20, 4.6], [27, -9, -27, 3.4], [34, -17, 6, 5.4], [-33, -18, 14, 5], [4, -15, -38, 6], [20, -20, 30, 4.4], [-16, -19, 33, 3.6]].forEach(([x, y, z, r], i) => {
      P.push([wob(new T.CylinderGeometry(r, r * 0.96, 0.5, 22), 0.05, i), '#6a9a55', [x, y, z]], [wob(new T.CylinderGeometry(r * 0.96, r * 0.12, r * 1.3, 20, 3), 0.12, i), '#6a6272', [x, y - r * 0.65 - 0.2, z]]);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, d = r * 0.5; P.push([new T.CylinderGeometry(0.12, 0.2, 1.3, 6), '#7a5638', [x + Math.cos(a) * d, y + 0.8, z + Math.sin(a) * d]]); leafs.push([this._rock(1.05, i * 3 + k, 2, 0.1), leafCol[(i + k) % 5], [x + Math.cos(a) * d, y + 2, z + Math.sin(a) * d], 1, [0, 0, 0], { ao: 0.5 }]); }
    });
    const solid = (parts, mat, cast) => { const m = new T.Mesh(this._merge(parts), this._keep(mat)); m.castShadow = cast; m.receiveShadow = cast; sc.add(m); return m; };
    solid(P, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
    solid(leafs, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true);
    solid(glow, new T.MeshBasicMaterial({ vertexColors: true }), false);
    solid(crys, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.15, emissive: 0x2a5f8a, emissiveIntensity: 0.5 }), true);
    // Çim tutamları
    const blade = [-0.5, 0, 0.5].map((k, i) => { const g = new T.ConeGeometry(0.05, 0.4 + (i === 1 ? 0.14 : 0), 3); return [g, '#86b45c', [k * 0.16, 0.2, Math.abs(k) * 0.08], 1, [0, 0, -k * 0.7], { ao: 0.6 }]; });
    const tufts = new T.InstancedMesh(this._merge(blade), this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), 460);
    for (let i = 0; i < 460; i++) { const a = rnd() * TAU, d = i < 250 ? R + 0.7 + rnd() * 2.4 : 11.6 + rnd() * 5; this.m.compose(this.v.set(Math.cos(a) * d, 0, Math.sin(a) * d), this.q.setFromEuler(this.e.set(0, rnd() * 6, 0)), this.s.setScalar(0.7 + rnd() * 0.7)); tufts.setMatrixAt(i, this.m); }
    tufts.receiveShadow = true;
    sc.add(top, tufts);
    // Bulut denizi
    const cloud = this._tex(1024, 1024, (c, w) => {
      const r2 = this._rng(77); c.clearRect(0, 0, w, w);
      for (let i = 0; i < 46; i++) { const cx = r2() * w, cy = r2() * w, big = 40 + r2() * 90; for (let k = 0; k < 9; k++) { const x = cx + (r2() - 0.5) * big * 3, y = cy + (r2() - 0.5) * big * 0.9, r = big * (0.35 + r2() * 0.5); for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { if (x + ox < -r || x + ox > w + r || y + oy < -r || y + oy > w + r) continue; const g = c.createRadialGradient(x + ox, y + oy - r * 0.2, 0, x + ox, y + oy, r); g.addColorStop(0, 'rgba(255,238,224,.34)'); g.addColorStop(0.6, 'rgba(214,214,240,.2)'); g.addColorStop(1, 'rgba(190,200,236,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }
    });
    cloud.wrapS = cloud.wrapT = T.RepeatWrapping;
    this.clouds = [[-24, 3, 0.9, 0xb9c6ea], [-15, 2.2, 0.55, 0xffffff]].map(([y, rep, op, col], i) => {
      const map = i ? this._keep(cloud.clone()) : cloud; map.repeat.set(rep, rep); map.needsUpdate = true;
      const m = new T.Mesh(this._keep(new T.CircleGeometry(95, 40)), this._keep(new T.MeshBasicMaterial({ map, color: col, transparent: true, opacity: op, depthWrite: false })));
      m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -2 + i; sc.add(m); return map;
    });
  }

  // Köşeleri kırılmış kutu
  _box(w, h, d, b) {
    const T = this.T, s = new T.Shape(), x = w / 2 - b, z = d / 2 - b;
    s.moveTo(-x, -z); s.lineTo(x, -z); s.lineTo(x, z); s.lineTo(-x, z); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, b - h / 2, 0);
    return g;
  }

  _inst(geo, mat, n, shadow) {
    const m = new this.T.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(this.T.DynamicDrawUsage);
    m.setColorAt(0, this.c.set(0xffffff));
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = !!shadow;
    this.scene.add(m);
    return m;
  }

  // Kanat/kol/bacak hareketi ekran kartında: limb = [tür, yan, eksen yüksekliği]; tür 1 kanat, 2 kol-bacak
  _moving(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.wind;
      const head = 'attribute vec3 limb; uniform float uT;\n';
      const body = `
        float ph = uT + float(gl_InstanceID) * 1.7;
        if (limb.x > 1.5) { float a = sin(ph * 6.0 + limb.y * 1.57) * 0.55; float y = transformed.y - limb.z; float z = transformed.z; transformed.y = limb.z + y * cos(a) - z * sin(a); transformed.z = y * sin(a) + z * cos(a); }
        else if (limb.x > 0.5) { float a = sin(ph * 15.0) * 0.6 * limb.y; float x = transformed.x - limb.y * 0.45; float y = transformed.y - limb.z; transformed.x = limb.y * 0.45 + x * cos(a) - y * sin(a); transformed.y = limb.z + x * sin(a) + y * cos(a); }`;
      sh.vertexShader = head + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + body);
    };
    return mat;
  }

  _enemies() {
    const T = this.T, S = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n);
    const N = { ao: 0 };
    // Gözler +Z yönüne bakar
    const eyes = (y, z, dx, r, brow) => [-1, 1].flatMap(k => [
      [S(r, 12, 10), [0.92, 0.92, 0.95], [k * dx, y, z], [1, 1.12, 0.6], null, N],
      [S(r * 0.58, 10, 8), '#1b1030', [k * dx * 0.9, y - r * 0.04, z + r * 0.42], [1, 1.15, 0.6], null, N],
      [S(r * 0.2, 6, 6), [1.3, 1.3, 1.3], [k * dx * 0.9 + r * 0.2, y + r * 0.32, z + r * 0.72], 1, null, N],
      ...(brow ? [[this._box(r * 2.1, r * 0.5, r * 0.6, r * 0.1), brow, [k * dx, y + r * 1.02, z + r * 0.2], 1, [0, 0, k * 0.42], N]] : [])]);
    const mat = this._keep(this._moving(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.02 })));
    const jelly = this._keep(this._moving(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2, metalness: 0 })));
    const slime = this._merge([
      [this._lathe([[0, 0], [1.08, 0], [1.2, 0.1], [1.12, 0.3], [1.02, 0.62], [0.82, 1.05], [0.52, 1.36], [0.24, 1.6], [0.08, 1.92], [0, 2]], 26), '#9b5de5', [0, 0, 0], 1, null, { ao: 0.45 }],
      ...[[1.02, 0.5], [0.95, 2.1], [1.04, 3.6], [0.98, 5.1]].map(([d, a]) => [S(0.26, 10, 8), '#8447cf', [Math.cos(a) * d, 0.1, Math.sin(a) * d], [1.3, 0.55, 1.3]]),
      ...eyes(0.86, 0.8, 0.33, 0.25, '#5b2aa0'), [new T.TorusGeometry(0.17, 0.045, 6, 12, Math.PI), '#3b1670', [0, 0.52, 1.03], 1, [-0.2, 0, Math.PI], N],
      [S(0.16, 8, 6), '#e6cfff', [-0.42, 1.28, 0.42], [1.2, 0.7, 0.6], [0, -0.6, 0.6], N]]);
    const wing = (k) => { const s = new T.Shape(); s.moveTo(0, 0.1); s.quadraticCurveTo(0.7, 0.75, 1.75, 0.42); s.quadraticCurveTo(1.5, 0.12, 1.42, -0.28); s.quadraticCurveTo(1.08, -0.08, 0.92, -0.5); s.quadraticCurveTo(0.6, -0.2, 0.36, -0.52); s.quadraticCurveTo(0.2, -0.2, 0, -0.22); const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-1.15);
      if (k < 0) { const n = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g, p = n.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [0, 1, 2].map(j => [-p.getX(i + j), p.getY(i + j), p.getZ(i + j)]); p.setXYZ(i, ...a[0]); p.setXYZ(i + 1, ...a[2]); p.setXYZ(i + 2, ...a[1]); } n.computeVertexNormals(); return n; }
      return g; };
    const bat = this._merge([[S(0.72), '#e5566d', [0, 1.1, 0], [0.95, 0.92, 1]], [S(0.5), '#f6a5a9', [0, 0.95, 0.32], [0.8, 0.8, 0.7]],
      ...[-1, 1].flatMap(k => [[wing(k), '#a62a4b', [k * 0.45, 1.2, -0.1], 1, null, { ao: 0.2, limb: [1, k, 1.2] }], [cone(0.2, 0.62, 5), '#a62a4b', [k * 0.4, 1.86, 0], 1, [0, 0, -k * 0.3]], [cone(0.1, 0.4, 5), '#f6a5a9', [k * 0.4, 1.84, 0.1], 1, [0, 0, -k * 0.3], N], [cone(0.055, 0.17, 5), [0.95, 0.93, 0.88], [k * 0.12, 0.76, 0.72], 1, [Math.PI, 0, 0], N], [cone(0.09, 0.24, 5), '#7e1d38', [k * 0.2, 0.42, 0.05], 1, [Math.PI, 0, 0]]]),
      ...eyes(1.2, 0.62, 0.25, 0.2, '#7e1d38')]);
    const G = (r, s) => this._rock(r, s, 1, 0.13);
    const golem = this._merge([[G(0.86, 1), '#8b8a93', [0, 1.28, 0], [1.12, 0.95, 0.85]], [G(0.46, 2), '#9a99a2', [0, 2.05, 0.2], [1.1, 0.85, 1]], [G(0.5, 3), '#6f6d79', [0, 0.72, 0], [1.1, 0.7, 0.9]],
      ...[-1, 1].flatMap(k => [[G(0.42, 4 + k), '#7d7b87', [k * 1.02, 1.62, 0], 1], [G(0.3, 6 + k), '#6f6d79', [k * 1.2, 1.08, 0.08], [0.9, 1.3, 0.9], null, { limb: [2, k, 1.6] }], [G(0.42, 8 + k), '#8b8a93', [k * 1.24, 0.6, 0.14], 1, null, { limb: [2, k, 1.6] }], [G(0.34, 10 + k), '#6f6d79', [k * 0.42, 0.28, 0], [1, 1, 1.2], null, { limb: [2, -k, 0.8] }], [G(0.36, 12 + k), '#6f9a55', [k * 1.02, 1.93, -0.04], [1.05, 0.4, 1], null, N],
        [this._rock(0.1, 1, 0, 0), [2.4, 1.1, 0.3], [k * 0.19, 2.08, 0.63], [1.3, 0.9, 0.6], null, N]]),
      [G(0.3, 15), '#6f9a55', [0.05, 2.4, 0.1], [1.2, 0.4, 1.1], null, N], [this._rock(0.24, 2, 0, 0), [2.2, 0.95, 0.25], [0, 1.36, 0.72], [1, 1.2, 0.5], null, N]]);
    const horn = (k) => { const c = new T.CatmullRomCurve3([[0, 0, 0], [k * 0.4, 0.12, 0], [k * 0.68, 0.45, 0.05], [k * 0.62, 0.86, 0.16]].map(p => new T.Vector3(...p))); const g = new T.TubeGeometry(c, 10, 0.17, 8), p = g.attributes.position; for (let i = 0; i <= 10; i++) { const ctr = c.getPointAt(i / 10), f = 1 - i / 10 * 0.92; for (let j = 0; j <= 8; j++) { const n = i * 9 + j; p.setXYZ(n, ctr.x + (p.getX(n) - ctr.x) * f, ctr.y + (p.getY(n) - ctr.y) * f, ctr.z + (p.getZ(n) - ctr.z) * f); } } g.computeVertexNormals(); return g; };
    const spikes = []; for (let i = 0; i < 11; i++) { const a = Math.PI * (0.62 + i / 10 * 1.76) + Math.PI / 2 - 0.62 * 0; spikes.push([cone(0.15, 0.5, 6), '#f3d9b8', [Math.cos(a) * 1.02, 0.62, Math.sin(a) * 1.02], 1, [0, -a, -Math.PI / 2]]); }
    const boss = this._merge([[this._lathe([[0, 0], [0.95, 0.02], [1.14, 0.3], [1.12, 0.8], [0.95, 1.3], [0.6, 1.66], [0, 1.8]], 30), '#c2334d', [0, 0, 0], 1, null, { ao: 0.5 }], [S(0.72), '#f0a08a', [0, 0.68, 0.52], [0.95, 0.8, 0.8]], ...spikes,
      ...[-1, 1].flatMap(k => [[horn(k), '#f3d9b8', [k * 0.6, 1.42, 0]], [G(0.3, 3), '#8f1f38', [k * 0.5, 0.12, 0.35], [1, 0.6, 1.4]], [cone(0.07, 0.2, 5), [0.95, 0.93, 0.88], [k * 0.2, 0.86, 1.08], 1, null, N]]),
      ...eyes(1.22, 0.83, 0.33, 0.22, '#6e1429'), [new T.TorusGeometry(0.3, 0.05, 6, 16, Math.PI), '#4c0f1d', [0, 0.78, 1.06], 1, [0, 0, 0], N],
      [this._lathe([[0.42, 0], [0.46, 0.05], [0.42, 0.24]], 16), [0.95, 0.62, 0.16], [0, 1.68, 0], 1, null, N], ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283; return [cone(0.1, 0.34, 4), [1.05, 0.7, 0.2], [Math.cos(a) * 0.42, 2.06, Math.sin(a) * 0.42], 1, null, N]; })]);
    this.kinds = { slime: this._inst(slime, jelly, 170, true), bat: this._inst(bat, mat, 170, true), golem: this._inst(golem, this._keep(this._moving(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }))), 170, true), boss: this._inst(boss, jelly, 8, true) };
  }

  _items() {
    const T = this.T, dia = (r, h) => { const g = this._lathe([[0.001, -h], [r, -h * 0.12], [r * 0.72, h * 0.3], [0.001, h * 0.42]], 6); g.userData.flat = true; return this._keep(g.toNonIndexed()); };
    const flat = (g) => { g.computeVertexNormals(); return g; };
    this.bullets = this._inst(this._keep(new T.SphereGeometry(0.1, 10, 8)), this._keep(new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.05, 0.3) })), 260);
    this.gems = this._inst(flat(dia(0.2, 0.36)), this._keep(new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x1b7fa0, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.1, flatShading: true })), 240);
    this.orbs = this._inst(flat(dia(0.32, 0.6)), this._keep(new T.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x2a86c8, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1, flatShading: true })), 4);
  }

  _pads() {
    const T = this.T, PR = WordArenaGame.PAD_R;
    const beamTex = this._tex(4, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.7)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    // Taş kaide + işlemeli halka
    const rune = this._tex(256, 256, (c, w) => { c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 118, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 88, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, -110); c.lineTo(i % 3 ? 5 : 11, -101); c.lineTo(0, -92); c.lineTo(i % 3 ? -5 : -11, -101); c.closePath(); c.fill(); } });
    const base = this._merge([[this._lathe([[0, 0], [PR + 0.22, 0], [PR + 0.2, 0.09], [PR + 0.08, 0.14], [0, 0.14]], 40), '#4a4c5e', [0, 0, 0], 1, null, { ao: 0.3 }], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.283; return [this._box(0.34, 0.2, 0.2, 0.03), '#c9b27a', [Math.cos(a) * (PR + 0.13), 0.1, Math.sin(a) * (PR + 0.13)], 1, [0, -a + Math.PI / 2, 0]]; })]);
    const bm = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }));
    const face = this._keep(new T.CircleGeometry(PR, 40)), disc = this._keep(new T.CircleGeometry(PR * 0.93, 40)), beam = this._keep(new T.CylinderGeometry(PR * 1.02, PR * 0.98, 2.6, 32, 1, true));
    this.pads = WordArenaGame.COLORS.map(col => {
      const c = new T.Color(col), g = new T.Group();
      const b = new T.Mesh(base, bm); b.receiveShadow = true;
      const f = new T.Mesh(face, this._keep(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false }))); f.rotation.x = -Math.PI / 2; f.position.y = 0.15;
      const r = new T.Mesh(face, this._keep(new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.25), map: rune, transparent: true, depthWrite: false }))); r.rotation.x = -Math.PI / 2; r.position.y = 0.17; r.renderOrder = 2;
      const d = new T.Mesh(disc, this._keep(new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, depthWrite: false }))); d.rotation.x = -Math.PI / 2; d.position.y = 0.16; d.renderOrder = 1;
      const l = new T.Mesh(beam, this._keep(new T.MeshBasicMaterial({ color: c, map: beamTex, transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))); l.position.y = 1.45;
      g.add(b, f, d, r, l); g.visible = false; this.scene.add(g);
      return { g, disc: d, beam: l, rune: r };
    });
  }

  // Kâşif: kapüşonlu pelerin, atkı, kristal asa. Eklemli: bacaklar, pelerin, atkı ve asa ayrı oynar.
  _hero() {
    const T = this.T, h = this.hero = new T.Group(), S = (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b), N = { ao: 0 };
    const cloth = this._keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: T.DoubleSide }));
    const part = (parts, y = 0) => { const m = new T.Mesh(this._merge(parts), cloth); m.castShadow = true; m.position.y = y; return m; };
    const blue = '#2f6fd0', deep = '#1f4a96', gold = '#e8b44c', skin = '#f3c8a0', coat = '#efe6d2';
    this.bodyG = new T.Group();
    const torso = part([
      [this._lathe([[0, 0.34], [0.36, 0.34], [0.4, 0.42], [0.34, 0.7], [0.27, 0.95], [0.18, 1.04], [0, 1.05]], 18), coat],
      [this._lathe([[0.37, 0], [0.385, 0.03], [0.37, 0.1], [0.34, 0.12]], 18), '#7a4a2a', [0, 0.52, 0]], [this._box(0.15, 0.13, 0.08, 0.02), gold, [0, 0.58, 0.37], 1, null, N],
      ...[-1, 1].flatMap(k => [[new T.CapsuleGeometry(0.095, 0.24, 4, 8), coat, [k * 0.37, 0.82, 0.08], 1, [-0.5, 0, k * 0.5]], [S(0.105, 10, 8), '#7a4a2a', [k * 0.47, 0.68, 0.2]]])]);
    const head = this.head = part([
      [S(0.38), skin, [0, 0, 0.05], [1, 0.95, 0.92], null, { ao: 0.2 }],
      [this._lathe([[0.36, -0.32], [0.45, -0.18], [0.47, 0.04], [0.4, 0.26], [0.24, 0.42], [0.1, 0.52], [0, 0.55]], 20), blue, [0, 0.02, -0.11], [1.02, 1, 1.02], [-0.78, 0, 0], { ao: 0.25 }],
      [new T.ConeGeometry(0.17, 0.5, 10), blue, [0, 0.3, -0.58], 1, [-1.7, 0, 0]], [S(0.075, 10, 8), gold, [0, 0.27, -0.84], 1, null, N],
      [new T.TorusGeometry(0.36, 0.05, 8, 26), gold, [0, 0.1, 0.1], [1.06, 1.06, 1], [-0.62, 0, 0], N],
      ...[-1, 1].flatMap(k => [[S(0.058, 10, 8), '#2a1a16', [k * 0.13, 0.09, 0.35], [1.15, 1.5, 0.6], null, N], [S(0.05, 8, 6), '#f09a86', [k * 0.23, -0.05, 0.33], [1.2, 0.7, 0.4], null, N]]),
      [S(0.2, 10, 8), '#6b3f22', [0.03, 0.27, 0.2], [1.3, 0.5, 0.62], [-0.5, 0, 0.12], N]], 1.32);
    const cw = 14, ch = 5, cg = new T.PlaneGeometry(1, 1, cw, ch), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) { const u = cp.getX(i) + 0.5, v = 0.5 - cp.getY(i), a = Math.PI * (0.94 + u * 1.12), r = 0.27 + v * 0.36 + Math.sin(u * Math.PI * 5) * 0.03 * v; cp.setXYZ(i, Math.cos(a) * r, -v * 0.88, Math.sin(a) * r * 0.92); }
    cg.computeVertexNormals();
    this.cape = part([[cg, blue, [0, 0, 0], 1, null, { ao: 0.45 }], [new T.TorusGeometry(0.28, 0.09, 8, 22), '#e8694a', [0, 0.02, 0.03], [1, 0.95, 1], [Math.PI / 2, 0, 0], N]], 1.04);
    const sc = new T.BoxGeometry(0.17, 0.045, 0.62, 1, 1, 4); sc.translate(0, 0, -0.31);
    this.scarf = part([[sc, '#e8694a', [0.14, 0, -0.2], 1, [0.35, 0.25, 0], N]], 1.06);
    this.legs = [-1, 1].map(k => { const m = part([[new T.CapsuleGeometry(0.1, 0.16, 4, 8), deep, [0, -0.12, 0]], [S(0.135, 12, 8), '#6b3f22', [0, -0.29, 0.05], [1, 0.72, 1.4]]], 0.4); m.position.x = k * 0.16; return m; });
    this.bodyG.add(torso, head, this.cape, this.scarf, ...this.legs);
    this.gun = new T.Group();
    const staff = part([[new T.CylinderGeometry(0.035, 0.05, 1.5, 8), '#7a5230', [0, 0, 0], 1, null, { ao: 0.2 }], [new T.TorusGeometry(0.15, 0.032, 8, 18, 4.6), gold, [0, 0.9, 0], 1, [0, 0, -0.75], N], [this._lathe([[0.05, 0], [0.075, 0.04], [0.05, 0.1]], 10), gold, [0, 0.68, 0], 1, null, N]]);
    const cr = this._lathe([[0.001, -0.17], [0.1, 0], [0.001, 0.19]], 6); cr.userData.flat = true;
    this.tip = new T.Mesh(this._merge([[cr, [1, 1, 1], [0, 0, 0], 1, null, N]]), this._keep(new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.5, 0.75) })));
    this.tip.position.y = 0.92; staff.add(this.tip);
    staff.position.set(0.5, 0.86, 0.26); staff.rotation.x = 0.42;
    this.gun.add(staff);
    h.add(this.bodyG, this.gun);
    this.shield = new T.Mesh(this._keep(new T.SphereGeometry(1.12, 28, 18)), this._keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec3 n; varying vec3 e; void main(){ vec4 m = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-m.xyz); gl_Position = projectionMatrix*m; }',
      fragmentShader: 'varying vec3 n; varying vec3 e; void main(){ float f = pow(1.-abs(dot(n,e)), 2.4); gl_FragColor = vec4(vec3(.45,.82,1.)*(.06+f*.75), 1.); }' })));
    this.shield.position.y = 0.85; h.add(this.shield);
    // Ayak altı halkası: kalabalıkta kâşif kaybolmasın
    this.mark = new T.Mesh(this._keep(new T.RingGeometry(0.6, 0.7, 40)), this._keep(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })));
    this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = 0.03; h.add(this.mark);
    this.scene.add(h);
    h.scale.setScalar(1.12);
  }

  _effects() {
    const T = this.T;
    const rt = this._tex(256, 256, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,.55)'); g.addColorStop(0.93, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const geo = this._keep(new T.PlaneGeometry(2, 2));
    this.rings = Array.from({ length: 6 }, () => {
      const m = new T.Mesh(geo, this._keep(new T.MeshBasicMaterial({ map: rt, color: 0xfbbf24, transparent: true, depthWrite: false })));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.2; m.visible = false; m.userData.life = 0; this.scene.add(m); return m;
    });
    const N = this.N = 420;
    this.p = { pos: new Float32Array(N * 3).fill(-99), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), life: new Float32Array(N), i: 0 };
    const g = this._keep(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(this.p.pos, 3)); g.setAttribute('color', new T.BufferAttribute(this.p.col, 3));
    const dot = this._tex(64, 64, (c, w) => { const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, '#fff'); q.addColorStop(0.45, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    this.pts = new T.Points(g, this._keep(new T.PointsMaterial({ map: dot, size: 0.3, vertexColors: true, transparent: true, depthWrite: false })));
    this.pts.frustumCulled = false; this.scene.add(this.pts);
  }

  _set(mesh, i, x, y, z, ry, sx, sy, light, sz = sx, rx = 0) {
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, 0, 'YXZ')), this.s.set(sx, sy, sz));
    mesh.setMatrixAt(i, this.m);
    mesh.setColorAt(i, light == null ? this.c.setRGB(1, 1, 1) : typeof light === 'number' ? this.c.setRGB(light, light, light) : this.c.set(light));
  }

  render(dt, raw) {
    const g = this.game, p = g.player, still = g.reducedMotion;
    this.t += dt;
    if (!still) { this.wind.value = this.t; this.clouds.forEach((c, i) => { c.offset.x = this.t * (0.0012 + i * 0.0016); }); }
    const t = this.t, n = { slime: 0, bat: 0, golem: 0, boss: 0 };
    for (const e of g.enemies) {
      if (e.dead) continue;
      const m = this.kinds[e.kind], hop = still ? 0 : Math.abs(Math.sin(t * 6 * e.pace + e.seed)), grow = Math.min(1, e.age * 3);
      const y = e.kind === 'bat' ? 0.35 + hop * 0.25 : e.kind === 'golem' ? hop * 0.05 : hop * e.r * 0.4, sq = e.kind === 'slime' ? 0.88 + hop * 0.22 : 1;
      this._set(m, n[e.kind]++, e.x, y, e.z, Math.atan2(p.x - e.x, p.z - e.z), e.r * grow * (2 - sq) * 1.06, e.r * grow * sq * 1.06, e.flash > 0 ? 2 : 1);
    }
    for (const k in this.kinds) this._flush(this.kinds[k], n[k]);
    g.bullets.forEach((b, i) => this._set(this.bullets, i, b.x, 0.9, b.z, Math.atan2(b.vx, b.vz), 0.85, 0.85, null, 2.6));
    this._flush(this.bullets, Math.min(260, g.bullets.length));
    g.gems.forEach((b, i) => this._set(this.gems, i, b.x, 0.5 + (still ? 0 : Math.sin(t * 3 + i) * 0.08), b.z, t * 1.4 + i, b.v > 1 ? 1.35 : 1, b.v > 1 ? 1.35 : 1, b.v > 1 ? '#cbb2ff' : '#8fe6ff'));
    this._flush(this.gems, g.gems.length);
    const orb = g.orbitPoints(); orb.forEach((o, i) => this._set(this.orbs, i, o.x, 0.9, o.z, t * 3, 1, 1)); this._flush(this.orbs, orb.length);
    this.pads.forEach((pad, i) => {
      const d = g.wave && g.wave.pads[i]; pad.g.visible = !!d; if (!d) return;
      pad.g.position.set(d.x, 0, d.z); pad.disc.scale.setScalar(Math.max(0.001, d.charge)); pad.rune.rotation.z = still ? 0 : t * 0.25;
      pad.beam.material.opacity = 0.34 + d.charge * 0.35;
    });
    const h = this.hero; h.position.set(p.x, 0, p.z);
    const turn = (o, a, k) => { let d = a - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * k); };
    turn(this.bodyG, Math.atan2(p.dirX, p.dirZ), 12); turn(this.gun, p.aim, 18);
    const run = this.run = (this.run || 0) + ((p.moving ? 1 : 0) - (this.run || 0)) * Math.min(1, dt * 9), st = Math.sin(t * 13) * run;
    this.legs[0].rotation.x = st * 0.8; this.legs[1].rotation.x = -st * 0.8;
    this.bodyG.position.y = still ? 0 : Math.abs(Math.cos(t * 13)) * 0.07 * run + Math.sin(t * 2.4) * 0.012;
    this.bodyG.rotation.x = 0.14 * run; this.head.rotation.x = -0.2 - 0.12 * run; this.cape.rotation.x = 0.42 * run + (still ? 0 : Math.sin(t * 5) * 0.05); this.scarf.rotation.x = -0.35 * run + (still ? 0 : Math.sin(t * 7) * 0.12);
    this.shield.visible = p.grace > 0;
    this.sun.position.set(p.x - 9, 15, p.z + 4); this.sun.target.position.set(p.x, 0, p.z);
    const cam = this.camera, k = this.placed ? Math.min(1, dt * 5) : 1; this.placed = true;
    this.fx0 = (this.fx0 || 0) + (p.x - (this.fx0 || 0)) * k; this.fz0 = (this.fz0 || 0) + (p.z - (this.fz0 || 0)) * k;
    cam.position.set(this.fx0, this.dist * 0.8, this.fz0 + this.dist * 0.6); cam.lookAt(this.fx0, 0, this.fz0);
    this.shift = g.panelPx; cam.setViewOffset(this.W, this.H, 0, -this.shift / 2, this.W, this.H); cam.updateMatrixWorld();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, cam);
  }
  resize(w, h) {
    this.W = w; this.H = h; this.renderer.setSize(w, h, false); this.canvas.style.height = h + 'px'; this.camera.aspect = w / h;
    const half = Math.tan(this.camera.fov * Math.PI / 360); this.dist = Math.max(20, 7.4 / half / (w / h));
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  }
  _flush(mesh, n) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
  fx() {}
}
