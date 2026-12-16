/* TESELIA — generación de mapas y creación de partidas */
'use strict';
(function () {
const TS = (typeof window !== 'undefined' ? window : globalThis).TS;

function valueNoise(st, n, scale) {
  const g = Math.ceil(n / scale) + 2;
  const grid = [];
  for (let i = 0; i < g * g; i++) grid.push(TS.rng(st));
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / scale, fy = y / scale;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = grid[y0 * g + x0], b = grid[y0 * g + x0 + 1], c = grid[(y0 + 1) * g + x0], d = grid[(y0 + 1) * g + x0 + 1];
    out[y * n + x] = (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  }
  return out;
}

/* opts: { size, type, players: [{tribe, human, diff, name}], mode, seed } */
TS.newGame = function (opts) {
  const n = TS.MAP_SIZES[opts.size].n;
  const st = {
    v: TS.VERSION, seed: opts.seed >>> 0, rng: opts.seed >>> 0, n, mapType: opts.type, mode: opts.mode,
    tiles: [], cities: [], units: [], players: [], turn: 1, current: 0, over: false, winner: null, nextId: 1, events: [],
  };
  const k = opts.players.length;
  const N = n * n;

  // ---- capitales bien repartidas ----
  let best = null, bestScore = -1;
  for (let attempt = 0; attempt < 400; attempt++) {
    const pts = [];
    for (let p = 0; p < k; p++) pts.push([TS.ri(st, 2, n - 3), TS.ri(st, 2, n - 3)]);
    let md = 1e9;
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) md = Math.min(md, Math.max(Math.abs(pts[a][0] - pts[b][0]), Math.abs(pts[a][1] - pts[b][1])));
    if (md > bestScore) { bestScore = md; best = pts; }
  }
  const caps = best.map(([x, y]) => y * n + x);

  // ---- tierra / agua ----
  const wf = TS.MAP_TYPES[opts.type].water;
  const n1 = valueNoise(st, n, 4), n2 = valueNoise(st, n, 2);
  const landScore = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const [x, y] = TS.xy(st, i);
    let s = n1[i] * 0.65 + n2[i] * 0.35;
    // atracción hacia las capitales
    let near = 1e9;
    for (const c of caps) near = Math.min(near, TS.dist(st, i, c));
    if (opts.type === 'archipelago') s += Math.max(0, 1 - near / 4) * 0.7;
    else if (opts.type === 'continents') s += Math.max(0, 1 - near / 6) * 0.55;
    else s += Math.max(0, 1 - near / 8) * 0.3;
    // bordes con más agua
    const edge = Math.min(x, y, n - 1 - x, n - 1 - y);
    if (opts.type !== 'lakes') s -= Math.max(0, 2 - edge) * 0.12;
    landScore[i] = s;
  }
  const sorted = Array.from(landScore).sort((a, b) => a - b);
  const thr = sorted[Math.floor(N * wf)];
  const isLand = new Uint8Array(N);
  for (let i = 0; i < N; i++) isLand[i] = landScore[i] >= thr ? 1 : 0;
  for (const c of caps) { isLand[c] = 1; TS.neighbors(st, c).forEach(j => isLand[j] = 1); }

  // ---- clima por cercanía a capitales ----
  const climate = new Int8Array(N), owner = new Int8Array(N);
  for (let i = 0; i < N; i++) {
    let bd = 1e9, bp = 0;
    caps.forEach((c, p) => { const d = TS.dist(st, i, c) + TS.rng(st) * 0.9; if (d < bd) { bd = d; bp = p; } });
    owner[i] = bp;
    climate[i] = TS.TRIBES.find(t => t.id === opts.players[bp].tribe).climate;
  }

  // ---- terreno ----
  const mtnNoise = valueNoise(st, n, 3);
  for (let i = 0; i < N; i++) {
    const tr = TS.TRIBES.find(t => t.id === opts.players[owner[i]].tribe);
    let t;
    if (!isLand[i]) {
      t = TS.neighbors(st, i).some(j => isLand[j]) ? 'water' : 'ocean';
    } else {
      const wF = 0.5 * tr.bias.field, wW = 0.34 * tr.bias.forest, wM = 0.16 * tr.bias.mountain * (0.5 + mtnNoise[i]);
      const r = TS.rng(st) * (wF + wW + wM);
      t = r < wF ? 'field' : r < wF + wW ? 'forest' : 'mountain';
    }
    st.tiles.push({ t, res: null, bld: null, road: false, city: null, terr: null, ruin: false, cl: climate[i], v: Math.floor(TS.rng(st) * 1000), lvl: 0 });
  }
  // agua extra cerca de tribus marinas
  caps.forEach((c, p) => {
    const tr = TS.TRIBES.find(t => t.id === opts.players[p].tribe);
    if (tr.bias.water > 1.2) TS.neighbors(st, c, 3).forEach(j => { if (TS.dist(st, j, c) >= 2 && st.tiles[j].t === 'field' && TS.rng(st) < 0.12) st.tiles[j].t = 'water'; });
  });
  // océano junto a tierra -> poco profundo
  for (let i = 0; i < N; i++) if (st.tiles[i].t === 'ocean' && TS.neighbors(st, i).some(j => TS.isLand(st, j))) st.tiles[i].t = 'water';

  // ---- jugadores ----
  opts.players.forEach((po, p) => {
    const tr = TS.TRIBES.find(t => t.id === po.tribe);
    const techs = {};
    techs[tr.tech] = true;
    if (TS.TECHS[tr.tech].parent) techs[TS.TECHS[tr.tech].parent] = true;
    st.players.push({
      id: p, tribe: po.tribe, name: po.name || tr.name, human: !!po.human, diff: po.diff || 'normal',
      stars: 5, techs, explored: new Array(N).fill(0), alive: true, kills: 0, relics: [], monAvail: [], monBuilt: [],
      lastAttack: 0, pendingLevels: [], pendingRuin: null, started: false,
    });
  });

  // ---- capitales ----
  const addCity = (i, p) => {
    const tl = st.tiles[i];
    tl.t = 'field'; tl.res = null;
    const c = { id: st.cities.length, i, owner: p, name: '', level: 1, pop: 0, capital: false, workshop: false, wall: false, park: 0, border: 1 };
    st.cities.push(c); tl.city = c.id;
    return c;
  };
  caps.forEach((ci, p) => {
    const c = addCity(ci, p);
    c.capital = true; c.name = TS.nextCityName(st, p);
    TS.claimTerritory(st, c, 1);
    st.events = [];
  });

  // ---- aldeas ----
  const farEnough = i => st.cities.every(c => TS.dist(st, c.i, i) >= 3);
  const okVillage = i => { const [x, y] = TS.xy(st, i); return TS.isLand(st, i) && x > 0 && y > 0 && x < n - 1 && y < n - 1 && farEnough(i); };
  // al menos 2 aldeas cerca de cada capital
  caps.forEach(ci => {
    let placed = 0;
    const ring = TS.neighbors(st, ci, 4).filter(j => TS.dist(st, j, ci) >= 3);
    TS.shuffle(st, ring);
    for (const j of ring) { if (placed >= 2) break; if (okVillage(j)) { addCity(j, -1); placed++; } }
  });
  const order = TS.shuffle(st, Array.from({ length: N }, (_, i) => i));
  const target = Math.round(st.tiles.filter(t => TS.TERRAIN[t.t].land).length / 10);
  for (const i of order) { if (st.cities.length - k >= target) break; if (okVillage(i)) addCity(i, -1); }

  // ---- recursos ----
  for (let i = 0; i < N; i++) {
    const tl = st.tiles[i];
    if (tl.city != null) continue;
    const near = st.cities.some(c => TS.dist(st, c.i, i) <= 1);
    const near2 = st.cities.some(c => TS.dist(st, c.i, i) <= 2);
    const f = near ? 1 : near2 ? 0.55 : 0.25;
    const r = TS.rng(st);
    if (tl.t === 'field') { if (r < 0.2 * f) tl.res = 'fruit'; else if (r < 0.38 * f) tl.res = 'crop'; }
    else if (tl.t === 'forest') { if (r < 0.32 * f) tl.res = 'animal'; }
    else if (tl.t === 'mountain') { if (r < 0.36 * f) tl.res = 'ore'; }
    else if (tl.t === 'water') { if (r < 0.4 * f) tl.res = 'fish'; }
    else if (tl.t === 'ocean') { if (r < 0.08) tl.res = 'whale'; }
  }
  // garantizar recursos iniciales básicos junto a la capital
  caps.forEach((ci, p) => {
    const tr = TS.TRIBES.find(t => t.id === opts.players[p].tribe);
    const want = { climbing: ['mountain', 'ore'], organization: ['field', 'fruit'], hunting: ['forest', 'animal'], riding: ['field', 'fruit'], fishing: ['water', 'fish'], archery: ['forest', 'animal'] }[tr.tech];
    const nb = TS.neighbors(st, ci);
    if (!nb.some(j => st.tiles[j].res === want[1])) {
      const cand = nb.filter(j => st.tiles[j].city == null && !st.tiles[j].res && (want[0] !== 'water' || st.tiles[j].t !== 'mountain'));
      if (cand.length) { const j = TS.pick(st, cand); st.tiles[j].t = want[0]; st.tiles[j].res = want[1]; }
    }
    if (!nb.some(j => st.tiles[j].res === 'fruit')) {
      const cand = nb.filter(j => st.tiles[j].city == null && st.tiles[j].t === 'field' && !st.tiles[j].res);
      if (cand.length) st.tiles[TS.pick(st, cand)].res = 'fruit';
    }
  });

  // ---- ruinas ----
  const ruins = Math.max(3, Math.round(N / 30));
  let placedR = 0;
  for (const i of TS.shuffle(st, Array.from({ length: N }, (_, i) => i))) {
    if (placedR >= ruins) break;
    const tl = st.tiles[i];
    if (tl.city != null || tl.res) continue;
    if (st.cities.some(c => TS.dist(st, c.i, i) <= 1)) continue;
    if (caps.some(c => TS.dist(st, c, i) <= 2)) continue;
    if (tl.t === 'water') continue;
    tl.ruin = true; placedR++;
  }

  // ---- unidades iniciales ----
  caps.forEach((ci, p) => {
    const tr = TS.TRIBES.find(t => t.id === opts.players[p].tribe);
    const type = tr.id === 'kethari' ? 'rider' : tr.id === 'selvari' ? 'archer' : 'warrior';
    const u = TS.spawnUnit(st, p, type, ci, st.tiles[ci].city);
    u.moved = u.attacked = false; u.arrived = 0;
    TS.reveal(st, p, ci, 2);
  });
  st.events = [];
  st.current = 0;
  TS.startTurn(st);
  st.events = [];
  return st;
};

})();
