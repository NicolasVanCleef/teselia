/* TESELIA — reglas del juego (sin dependencias de interfaz) */
'use strict';
(function () {
const TS = (typeof window !== 'undefined' ? window : globalThis).TS;

/* ---------- utilidades ---------- */
TS.rng = function (st) { // mulberry32 sobre st.rng
  let t = (st.rng = (st.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
TS.ri = (st, a, b) => a + Math.floor(TS.rng(st) * (b - a + 1));
TS.pick = (st, arr) => arr[Math.floor(TS.rng(st) * arr.length)];
TS.shuffle = (st, arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(TS.rng(st) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

const idx = (st, x, y) => y * st.n + x;
const xy = (st, i) => [i % st.n, Math.floor(i / st.n)];
const inb = (st, x, y) => x >= 0 && y >= 0 && x < st.n && y < st.n;
const dist = (st, a, b) => { const [ax, ay] = xy(st, a), [bx, by] = xy(st, b); return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); };
TS.idx = idx; TS.xy = xy; TS.inb = inb; TS.dist = dist;

TS.neighbors = function (st, i, r = 1) {
  const [x, y] = xy(st, i), out = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (inb(st, nx, ny)) out.push(idx(st, nx, ny));
  }
  return out;
};

TS.emit = (st, ev) => { st.events.push(ev); };

/* ---------- consultas ---------- */
TS.player = (st, p) => st.players[p];
TS.tribe = (st, p) => TS.TRIBES.find(t => t.id === st.players[p].tribe);
TS.hasTech = (st, p, t) => !t || !!st.players[p].techs[t];
TS.hasRelic = (st, p, r) => st.players[p].relics.includes(r);
TS.hasPerk = (st, p, k) => TS.tribe(st, p).perk === k;
TS.cityAt = (st, i) => { const c = st.tiles[i].city; return c == null ? null : st.cities[c]; };
TS.unitAt = (st, i) => st.units.find(u => u.i === i && u.hp > 0) || null;
TS.unitById = (st, id) => st.units.find(u => u.id === id && u.hp > 0) || null;
TS.tileOwner = (st, i) => { const c = st.tiles[i].terr; if (c == null) return -1; return st.cities[c].owner; };
TS.citiesOf = (st, p) => st.cities.filter(c => c.owner === p);
TS.unitsOf = (st, p) => st.units.filter(u => u.owner === p && u.hp > 0);
TS.isLand = (st, i) => TS.TERRAIN[st.tiles[i].t].land;
TS.explored = (st, p, i) => st.players[p].explored[i] === 1;

TS.unitStats = function (st, u) {
  const base = TS.UNITS[u.type];
  const p = u.owner;
  let s = { atk: base.atk, def: base.def, mov: base.mov, rng: base.rng, maxhp: base.hp + (u.vet ? 5 : 0), sk: base.sk.slice(), naval: false };
  if (u.naval) {
    const nb = TS.UNITS[u.naval];
    s.atk = nb.atk; s.def = nb.def; s.mov = nb.mov; s.rng = nb.rng; s.sk = nb.sk.slice(); s.naval = true;
    if (TS.hasPerk(st, p, 'mareas')) s.mov += 1;
    if (TS.hasRelic(st, p, 'compass')) { s.mov += 1; s.def += 1; }
  } else {
    if (u.type === 'warrior' && TS.hasPerk(st, p, 'furia')) s.atk += 0.5;
    if (TS.hasRelic(st, p, 'boots') && ['warrior', 'defender', 'swordsman'].includes(u.type)) s.mov += 1;
  }
  return s;
};

TS.unitCost = function (st, p, type) {
  let c = TS.UNITS[type].cost;
  if (type === 'rider' && TS.hasPerk(st, p, 'estepa')) c -= 1;
  if (TS.hasRelic(st, p, 'anvil')) c -= 1;
  return Math.max(1, c);
};

TS.actionCost = function (st, p, a) {
  let c = TS.ACTIONS[a].cost;
  if ((a === 'mine' || a === 'forge') && TS.hasPerk(st, p, 'canteros')) c -= 2;
  return Math.max(0, c);
};

TS.techCost = function (st, p, t) {
  const tier = TS.TECHS[t].tier;
  const n = Math.max(1, TS.citiesOf(st, p).length);
  let c = tier * n + 4;
  if (st.players[p].techs.philosophy) c = Math.ceil(c * 0.67);
  if (TS.hasRelic(st, p, 'scroll')) c = Math.ceil(c * 0.8);
  return c;
};

TS.canResearch = function (st, p, t) {
  const pl = st.players[p], T = TS.TECHS[t];
  if (pl.techs[t]) return false;
  if (T.parent && !pl.techs[T.parent]) return false;
  return true;
};

TS.cityIncome = function (st, c) {
  if (c.owner < 0) return 0;
  const occ = TS.unitAt(st, c.i);
  if (occ && occ.owner !== c.owner) return 0; // sitiada
  if (c.sabotage && c.sabotage >= st.turn) return 0;
  let inc = c.level + (c.capital ? 1 : 0) + (c.workshop ? 1 : 0) + (c.park ? 1 : 0);
  // mercados
  st.tiles.forEach((tl, i) => {
    if (tl.bld === 'market' && tl.terr === c.id) {
      let m = 0;
      TS.neighbors(st, i).forEach(j => { const b = st.tiles[j].bld; if (b === 'windmill' || b === 'forge' || b === 'sawmill') m += Math.max(1, st.tiles[j].lvl || 1); });
      inc += Math.min(8, m);
    }
  });
  if (TS.hasRelic(st, c.owner, 'crown')) inc += 1;
  return inc;
};

TS.income = function (st, p) {
  let s = 0;
  TS.citiesOf(st, p).forEach(c => s += TS.cityIncome(st, c));
  const pl = st.players[p];
  if (!pl.human) s += TS.DIFFICULTY[pl.diff].bonus;
  return s;
};

TS.cityUnits = (st, c) => st.units.filter(u => u.hp > 0 && u.home === c.id && u.owner === c.owner).length;
TS.cityCap = c => c.level + 1;
TS.popNeeded = c => c.level + 1;

/* ---------- visibilidad ---------- */
TS.reveal = function (st, p, center, r) {
  const pl = st.players[p], out = [];
  const list = [center].concat(TS.neighbors(st, center, r));
  for (const i of list) if (!pl.explored[i]) { pl.explored[i] = 1; out.push(i); }
  if (out.length) TS.emit(st, { t: 'reveal', p, idxs: out });
  return out;
};
TS.unitVision = function (st, u) {
  let r = 1;
  if (st.tiles[u.i].t === 'mountain') r = 2;
  if (TS.hasRelic(st, u.owner, 'hawk')) r += 1;
  return r;
};
TS.isHiddenFrom = function (st, u, viewer) {
  if (u.owner === viewer) return false;
  if (!TS.UNITS[u.type].sk.includes('hide') || u.naval) return false;
  // visible si una unidad del observador está adyacente
  return !TS.neighbors(st, u.i).some(j => { const o = TS.unitAt(st, j); return o && o.owner === viewer; });
};
TS.canSeeUnit = (st, u, viewer) => viewer < 0 || (TS.explored(st, viewer, u.i) && !TS.isHiddenFrom(st, u, viewer));

/* ---------- territorio ---------- */
TS.claimTerritory = function (st, c, r) {
  const list = [c.i].concat(TS.neighbors(st, c.i, r));
  for (const i of list) {
    const tl = st.tiles[i];
    if (tl.terr == null || i === c.i) tl.terr = c.id;
  }
  if (c.owner >= 0) TS.reveal(st, c.owner, c.i, r + 1);
};

/* ---------- movimiento ---------- */
function canEnter(st, u, i, stats) {
  const tl = st.tiles[i], p = u.owner;
  if (!st.players[p].explored[i]) return false;
  const land = TS.TERRAIN[tl.t].land;
  if (stats.naval) {
    if (land) return tl.t !== 'mountain' || TS.hasTech(st, p, 'climbing'); // desembarcar
    if (tl.t === 'ocean' && !TS.hasTech(st, p, 'sailing')) return false;
    return true;
  }
  if (!land) return tl.bld === 'port' && TS.tileOwner(st, i) === p; // embarcar
  if (tl.t === 'mountain' && !TS.hasTech(st, p, 'climbing')) return false;
  return true;
}

TS.enemyZoc = function (st, p, i) {
  return TS.neighbors(st, i).some(j => { const o = TS.unitAt(st, j); return o && o.owner !== p && !TS.isHiddenFrom(st, o, p); });
};

function hasRoad(st, i) { const tl = st.tiles[i]; return tl.road || tl.city != null; }

// devuelve Map idx -> {prev, left}
TS.moveRange = function (st, u) {
  const stats = TS.unitStats(st, u);
  const res = new Map();
  const startLeft = stats.mov;
  res.set(u.i, { prev: -1, left: startLeft, stop: false });
  const open = [u.i];
  const sneak = stats.sk.includes('sneak');
  while (open.length) {
    // tomar el de mayor "left"
    let bi = 0; for (let k = 1; k < open.length; k++) if (res.get(open[k]).left > res.get(open[bi]).left) bi = k;
    const cur = open.splice(bi, 1)[0];
    const cn = res.get(cur);
    if (cn.stop || cn.left <= 0) continue;
    for (const j of TS.neighbors(st, cur)) {
      if (!canEnter(st, u, j, stats)) continue;
      const occ = TS.unitAt(st, j);
      if (occ && occ.owner !== u.owner && !TS.isHiddenFrom(st, occ, u.owner)) continue;
      const tl = st.tiles[j];
      const fromLand = TS.TERRAIN[st.tiles[cur].t].land, toLand = TS.TERRAIN[tl.t].land;
      const enemyTerr = (() => { const o = TS.tileOwner(st, j); return o >= 0 && o !== u.owner; })();
      let cost = 1;
      if (!stats.naval && hasRoad(st, cur) && hasRoad(st, j) && !enemyTerr) cost = 0.5;
      if (cost > cn.left + 1e-9) continue;
      let left = cn.left - cost;
      let stop = false;
      if (!stats.naval && toLand && cost === 1 && (tl.t === 'forest' || tl.t === 'mountain')) stop = true;
      if (stats.naval === toLand) stop = true; // (des)embarco
      if (!sneak && TS.enemyZoc(st, u.owner, j)) stop = true;
      if (stop) left = 0;
      const prev = res.get(j);
      if (!prev || prev.left < left) {
        res.set(j, { prev: cur, left, stop, occ: !!occ });
        open.push(j);
      }
    }
  }
  // quitar casillas ocupadas por aliados (se puede pasar pero no terminar)
  const out = new Map();
  for (const [k, v] of res) if (k !== u.i && !TS.unitAt(st, k)) out.set(k, v);
  return out;
};

TS.pathTo = function (range, from, to) {
  const path = [to]; let c = range.get(to);
  while (c && c.prev !== -1 && c.prev !== from) { path.push(c.prev); c = range.get(c.prev); }
  path.push(from);
  return path.reverse();
};

TS.canMove = (st, u) => !u.moved && (!u.attacked || (u.escape && TS.unitStats(st, u).sk.includes('escape')));
TS.canAttack = function (st, u) {
  if (u.attacked) return false;
  const s = TS.unitStats(st, u);
  if (s.atk <= 0) return false;
  if (u.moved && !s.sk.includes('dash')) return false;
  return true;
};

TS.attackTargets = function (st, u) {
  if (!TS.canAttack(st, u)) return [];
  const s = TS.unitStats(st, u);
  return st.units.filter(o => o.hp > 0 && o.owner !== u.owner && dist(st, u.i, o.i) <= s.rng && TS.canSeeUnit(st, o, u.owner));
};

TS.moveUnit = function (st, u, to) {
  const range = TS.moveRange(st, u);
  if (!range.has(to)) return false;
  const path = TS.pathTo(range, u.i, to);
  const wasNaval = !!u.naval;
  u.i = to;
  const toLand = TS.isLand(st, to);
  if (wasNaval && toLand) { u.naval = null; u.moved = true; u.attacked = true; }
  else if (!wasNaval && !toLand) { u.naval = 'boat'; u.moved = true; u.attacked = true; }
  if (u.attacked && u.escape) { u.escape = false; }
  u.moved = true;
  u.arrived = st.turn;
  TS.emit(st, { t: 'move', u: u.id, path, naval: u.naval, wasNaval });
  for (const i of path) TS.reveal(st, u.owner, i, TS.unitVision(st, Object.assign({}, u, { i })));
  return true;
};

/* ---------- combate ---------- */
TS.defenseBonus = function (st, u) {
  const s = TS.unitStats(st, u), p = u.owner, tl = st.tiles[u.i];
  let b = 1;
  const fort = s.sk.includes('fortify') || s.naval;
  if (tl.city != null && st.cities[tl.city].owner === p) {
    if (fort) b = st.cities[tl.city].wall ? 4 : 1.5;
  } else if (fort) {
    if (tl.t === 'forest' && TS.hasTech(st, p, 'archery')) b = 1.5;
    if (tl.t === 'mountain' && TS.hasTech(st, p, 'climbing')) b = 1.5;
    if (!TS.isLand(st, u.i) && TS.hasTech(st, p, 'aquatism')) b = 1.5;
  }
  return b;
};

TS.calcCombat = function (st, a, d) {
  const sa = TS.unitStats(st, a), sd = TS.unitStats(st, d);
  let def = sd.def;
  if (TS.hasRelic(st, d.owner, 'oak') && TS.tileOwner(st, d.i) === d.owner) def += 0.5;
  const aF = sa.atk * (a.hp / sa.maxhp);
  const dF = def * (d.hp / sd.maxhp) * TS.defenseBonus(st, d);
  const tot = aF + dF || 1;
  let dmg = Math.round((aF / tot) * sa.atk * 4.5);
  if (TS.hasRelic(st, a.owner, 'horn')) dmg = Math.round(dmg * 1.15);
  let ret = 0;
  const kill = dmg >= d.hp;
  if (!kill && dist(st, a.i, d.i) <= sd.rng && sd.atk > 0) ret = Math.round((dF / tot) * def * 4.5);
  return { dmg: Math.max(dmg, sa.atk > 0 ? 1 : 0), ret, kill };
};

TS.killUnit = function (st, u, by) {
  u.hp = 0;
  TS.emit(st, { t: 'die', u: u.id, i: u.i, owner: u.owner, type: u.type, naval: u.naval });
  if (TS.hasRelic(st, u.owner, 'drum')) st.players[u.owner].stars += 3;
  if (by != null && by >= 0) st.players[by].kills++;
};

TS.attack = function (st, a, d) {
  const c = TS.calcCombat(st, a, d);
  const sa = TS.unitStats(st, a);
  d.hp -= c.dmg;
  let moveIn = -1, retKill = false;
  st.players[a.owner].lastAttack = st.turn;
  if (d.hp <= 0) {
    d.hp = 0;
    const di = d.i;
    TS.killUnit(st, d, a.owner);
    a.kills++;
    if (TS.hasRelic(st, a.owner, 'idol')) a.hp = Math.min(sa.maxhp, a.hp + 4);
    if (!a.vet && a.kills >= 3 && !TS.UNITS[a.type].special) { a.vet = true; a.hp = TS.unitStats(st, a).maxhp; TS.emit(st, { t: 'vet', u: a.id }); }
    // cuerpo a cuerpo entra a la casilla
    if (sa.rng === 1 && !TS.unitAt(st, di)) {
      const landA = !a.naval, landD = TS.isLand(st, di);
      if (landA === landD && (landD ? (st.tiles[di].t !== 'mountain' || TS.hasTech(st, a.owner, 'climbing')) : (st.tiles[di].t !== 'ocean' || TS.hasTech(st, a.owner, 'sailing')))) {
        moveIn = di; a.i = di; a.arrived = st.turn;
        TS.reveal(st, a.owner, di, TS.unitVision(st, a));
      }
    }
  } else if (c.ret > 0) {
    a.hp -= c.ret;
    if (a.hp <= 0) { retKill = true; a.hp = 0; }
  }
  TS.emit(st, { t: 'attack', a: a.id, d: d.id, ai: a.i, di: d.i, dmg: c.dmg, ret: d.hp > 0 ? c.ret : 0, kill: d.hp <= 0, retKill, moveIn, ranged: sa.rng > 1, atype: a.naval || a.type });
  if (retKill) TS.killUnit(st, a, d.owner);
  a.attacked = true;
  if (moveIn >= 0) a.moved = true;
  if (a.hp > 0) {
    if (d.hp <= 0 && sa.sk.includes('persist')) a.attacked = false;
    if (sa.sk.includes('escape') && !a.moved) a.escape = true;
    if (!sa.sk.includes('escape') || a.moved) a.moved = true;
  }
  return c;
};

/* ---------- acciones de unidad ---------- */
TS.canRecover = (st, u) => !u.moved && !u.attacked && u.hp < TS.unitStats(st, u).maxhp;
TS.recover = function (st, u) {
  const p = u.owner;
  let amt = TS.tileOwner(st, u.i) === p ? 4 : 2;
  if (TS.hasPerk(st, p, 'raices') && st.tiles[u.i].t === 'forest') amt += 2;
  if (TS.hasRelic(st, p, 'chalice')) amt *= 2;
  const mx = TS.unitStats(st, u).maxhp;
  const real = Math.min(amt, mx - u.hp);
  u.hp += real; u.moved = u.attacked = true;
  TS.emit(st, { t: 'heal', u: u.id, amt: real });
};

TS.canHealOthers = (st, u) => TS.unitStats(st, u).sk.includes('heal') && !u.moved && !u.attacked &&
  TS.neighbors(st, u.i).some(j => { const o = TS.unitAt(st, j); return o && o.owner === u.owner && o.hp < TS.unitStats(st, o).maxhp; });
TS.healOthers = function (st, u) {
  TS.neighbors(st, u.i).forEach(j => {
    const o = TS.unitAt(st, j);
    if (o && o.owner === u.owner) {
      const mx = TS.unitStats(st, o).maxhp, amt = Math.min(4, mx - o.hp);
      if (amt > 0) { o.hp += amt; TS.emit(st, { t: 'heal', u: o.id, amt }); }
    }
  });
  u.moved = u.attacked = true;
};

TS.convertTargets = function (st, u) {
  if (!TS.unitStats(st, u).sk.includes('convert') || u.attacked || u.moved) return [];
  return st.units.filter(o => o.hp > 0 && o.owner !== u.owner && dist(st, u.i, o.i) <= 1 && TS.canSeeUnit(st, o, u.owner) && o.type !== 'giant');
};
TS.convert = function (st, u, o) {
  const from = o.owner;
  o.owner = u.owner; o.home = u.home; o.moved = o.attacked = true;
  u.moved = u.attacked = true;
  st.players[u.owner].lastAttack = st.turn;
  TS.emit(st, { t: 'convert', u: u.id, o: o.id, from });
};

TS.canCapture = function (st, u) {
  const c = TS.cityAt(st, u.i);
  if (!c || c.owner === u.owner || u.naval) return false;
  if (u.moved || u.attacked) return false;
  if (u.arrived >= st.turn) return false; // hay que empezar el turno sobre la ciudad
  return true;
};

TS.capture = function (st, u) {
  const c = TS.cityAt(st, u.i), p = u.owner, from = c.owner;
  const village = from < 0;
  c.owner = p;
  if (village) {
    c.level = 1; c.pop = 0;
    c.name = TS.nextCityName(st, p);
    TS.claimTerritory(st, c, 1);
  } else {
    if (c.capital) c.capital = false;
    // las unidades que dependían de esta ciudad quedan sin hogar
    st.units.forEach(o => { if (o.home === c.id && o.owner === from) o.home = -1; });
    TS.reveal(st, p, c.i, 2);
  }
  u.moved = u.attacked = true;
  TS.emit(st, { t: 'capture', c: c.id, p, from, village });
  if (from >= 0) TS.checkElimination(st, from, p);
  TS.checkAchievements(st, p);
};

TS.nextCityName = function (st, p) {
  const tr = TS.tribe(st, p), used = new Set(st.cities.map(c => c.name));
  for (const n of tr.cityNames) if (!used.has(n)) return n;
  let k = 2; while (used.has(tr.cityNames[0] + ' ' + k)) k++;
  return tr.cityNames[0] + ' ' + k;
};

TS.checkElimination = function (st, p, by) {
  const pl = st.players[p];
  if (!pl.alive) return;
  if (TS.citiesOf(st, p).length === 0) {
    pl.alive = false;
    st.units.forEach(u => { if (u.owner === p && u.hp > 0) { u.hp = 0; TS.emit(st, { t: 'die', u: u.id, i: u.i, owner: p, quiet: true }); } });
    TS.emit(st, { t: 'eliminated', p, by });
    TS.checkVictory(st);
  }
};

TS.canDisband = (st, u) => TS.hasTech(st, u.owner, 'freespirit') && !u.attacked && !TS.UNITS[u.type].special;
TS.disband = function (st, u) {
  const refund = Math.floor(TS.UNITS[u.type].cost / 2);
  st.players[u.owner].stars += refund;
  u.hp = 0;
  TS.emit(st, { t: 'die', u: u.id, i: u.i, owner: u.owner, disband: true });
};

TS.upgradeOptions = function (st, u) {
  if (!u.naval || u.attacked) return [];
  return Object.keys(TS.UNITS).filter(k => TS.UNITS[k].from === u.naval && TS.hasTech(st, u.owner, TS.UNITS[k].tech));
};
TS.upgrade = function (st, u, to) {
  const c = TS.UNITS[to].cost;
  if (st.players[u.owner].stars < c) return false;
  st.players[u.owner].stars -= c;
  u.naval = to;
  TS.emit(st, { t: 'upgrade', u: u.id, to });
  return true;
};

TS.infiltrateTargets = function (st, u) {
  if (!TS.unitStats(st, u).sk.includes('infiltrate') || u.attacked) return [];
  return TS.neighbors(st, u.i).map(j => TS.cityAt(st, j)).filter(c => c && c.owner >= 0 && c.owner !== u.owner);
};
TS.infiltrate = function (st, u, c) {
  const gain = c.level * 3;
  st.players[u.owner].stars += gain;
  const victim = st.players[c.owner];
  victim.stars = Math.max(0, victim.stars - Math.min(victim.stars, c.level * 2));
  c.sabotage = st.turn + 1;
  u.hp = 0;
  TS.emit(st, { t: 'infiltrate', u: u.id, c: c.id, gain, i: u.i });
  TS.emit(st, { t: 'die', u: u.id, i: u.i, owner: u.owner, quiet: true });
};

/* ---------- ruinas ---------- */
TS.canExplore = (st, u) => st.tiles[u.i].ruin && !u.attacked;
TS.ruinOffers = function (st, p) {
  const pl = st.players[p];
  const pool = ['stars', 'tech', 'explorer', 'vet', 'pop', 'map'];
  const avail = Object.keys(TS.RELICS).filter(r => !pl.relics.includes(r));
  const offers = [];
  if (avail.length) offers.push({ k: 'relic', relic: TS.pick(st, avail) });
  TS.shuffle(st, pool);
  for (const k of pool) {
    if (offers.length >= 3) break;
    if (k === 'tech') {
      const opts = Object.keys(TS.TECHS).filter(t => TS.canResearch(st, p, t));
      if (!opts.length) continue;
      offers.push({ k, tech: TS.pick(st, opts) });
    } else offers.push({ k });
  }
  if (avail.length > 1 && offers.length < 3) {
    const r2 = avail.filter(r => r !== offers[0].relic);
    offers.push({ k: 'relic', relic: TS.pick(st, r2) });
  }
  return TS.shuffle(st, offers);
};
TS.describeOffer = function (o) {
  switch (o.k) {
    case 'relic': return { title: TS.RELICS[o.relic].name, desc: TS.RELICS[o.relic].desc, kind: 'Reliquia' };
    case 'stars': return { title: 'Cofre de oro', desc: 'Ganás 12★ al instante.', kind: 'Tesoro' };
    case 'tech': return { title: TS.TECHS[o.tech].name, desc: 'Aprendés esta tecnología gratis.', kind: 'Saber' };
    case 'explorer': return { title: 'Explorador', desc: 'Un explorador recorre tierras desconocidas.', kind: 'Aliado' };
    case 'vet': return { title: 'Espadachín veterano', desc: 'Un guerrero de élite se une a tu tribu.', kind: 'Aliado' };
    case 'pop': return { title: 'Familias errantes', desc: '+3 de población en tu ciudad más cercana.', kind: 'Pueblo' };
    case 'map': return { title: 'Mapa antiguo', desc: 'Revela una gran región alrededor.', kind: 'Saber' };
  }
};
TS.exploreRuin = function (st, u) {
  st.tiles[u.i].ruin = false;
  u.attacked = true; u.moved = true;
  const offers = TS.ruinOffers(st, u.owner);
  st.players[u.owner].pendingRuin = { i: u.i, offers };
  TS.emit(st, { t: 'ruin', p: u.owner, i: u.i });
  return offers;
};
TS.chooseRuin = function (st, p, k) {
  const pl = st.players[p], pr = pl.pendingRuin;
  if (!pr) return;
  const o = pr.offers[k];
  pl.pendingRuin = null;
  const i = pr.i;
  switch (o.k) {
    case 'relic': pl.relics.push(o.relic); TS.emit(st, { t: 'relic', p, relic: o.relic }); break;
    case 'stars': pl.stars += 12; TS.emit(st, { t: 'stars', p, amt: 12, i }); break;
    case 'tech': TS.grantTech(st, p, o.tech); break;
    case 'explorer': TS.runExplorer(st, p, i); break;
    case 'vet': {
      const spot = [i].concat(TS.neighbors(st, i)).find(j => TS.isLand(st, j) && !TS.unitAt(st, j) && (st.tiles[j].t !== 'mountain' || TS.hasTech(st, p, 'climbing')));
      if (spot != null) { const nu = TS.spawnUnit(st, p, 'swordsman', spot, -1); nu.vet = true; nu.hp = TS.unitStats(st, nu).maxhp; }
      else pl.stars += 10;
      break;
    }
    case 'pop': {
      const cs = TS.citiesOf(st, p).sort((a, b) => dist(st, a.i, i) - dist(st, b.i, i));
      if (cs[0]) TS.addPop(st, cs[0], 3);
      break;
    }
    case 'map': TS.reveal(st, p, i, 4); break;
  }
  TS.checkAchievements(st, p);
};

TS.runExplorer = function (st, p, start) {
  let cur = start; const path = [cur];
  for (let s = 0; s < 18; s++) {
    const nb = TS.neighbors(st, cur).filter(j => TS.isLand(st, j) || st.tiles[j].t === 'water');
    if (!nb.length) break;
    // preferir casillas con vecinos sin explorar
    nb.sort((a, b) => unexploredAround(st, p, b) - unexploredAround(st, p, a) + (TS.rng(st) - 0.5) * 2);
    cur = nb[0]; path.push(cur);
    TS.reveal(st, p, cur, 1);
  }
  TS.emit(st, { t: 'explorer', p, path });
};
function unexploredAround(st, p, i) { return TS.neighbors(st, i, 1).filter(j => !st.players[p].explored[j]).length; }

/* ---------- unidades / ciudades ---------- */
TS.spawnUnit = function (st, p, type, i, home) {
  const s = TS.UNITS[type];
  const u = { id: st.nextId++, type, owner: p, i, hp: s.hp, home: home == null ? -1 : home, moved: true, attacked: true, arrived: st.turn, kills: 0, vet: false, naval: null };
  if (!TS.isLand(st, i)) u.naval = 'boat';
  st.units.push(u);
  TS.emit(st, { t: 'spawn', u: u.id, i });
  TS.reveal(st, p, i, TS.unitVision(st, u));
  return u;
};

TS.canTrain = function (st, c, type) {
  const p = c.owner, U = TS.UNITS[type];
  if (!TS.hasTech(st, p, U.tech)) return 'tech';
  if (TS.unitAt(st, c.i)) return 'occupied';
  if (TS.cityUnits(st, c) >= TS.cityCap(c)) return 'cap';
  if (st.players[p].stars < TS.unitCost(st, p, type)) return 'stars';
  return true;
};
TS.train = function (st, c, type) {
  if (TS.canTrain(st, c, type) !== true) return null;
  st.players[c.owner].stars -= TS.unitCost(st, c.owner, type);
  const u = TS.spawnUnit(st, c.owner, type, c.i, c.id);
  TS.emit(st, { t: 'train', u: u.id, c: c.id });
  return u;
};

TS.addPop = function (st, c, n) {
  if (!c || c.owner < 0) return;
  c.pop += n;
  TS.emit(st, { t: 'pop', c: c.id, n });
  TS.checkLevelUp(st, c);
};
TS.checkLevelUp = function (st, c) {
  const pl = st.players[c.owner];
  while (c.pop >= TS.popNeeded(c)) {
    c.pop -= TS.popNeeded(c);
    c.level++;
    pl.pendingLevels.push({ c: c.id, level: c.level });
    TS.emit(st, { t: 'levelup', c: c.id, level: c.level });
  }
  if (c.pop < 0 && c.level > 1) { /* sin bajadas de nivel */ }
  TS.checkAchievements(st, c.owner);
};
TS.rewardsFor = level => TS.LEVEL_REWARDS[Math.min(5, level)];
TS.chooseReward = function (st, p, k) {
  const pl = st.players[p];
  const pend = pl.pendingLevels.shift();
  if (!pend) return;
  const c = st.cities[pend.c];
  if (c.owner !== p) return;
  const r = TS.rewardsFor(pend.level)[k];
  switch (r.id) {
    case 'workshop': c.workshop = true; break;
    case 'explorer': TS.runExplorer(st, p, c.i); break;
    case 'wall': c.wall = true; break;
    case 'stars': pl.stars += 5; break;
    case 'growth': TS.addPop(st, c, 3); break;
    case 'border': c.border = 2; TS.claimTerritory(st, c, 2); break;
    case 'park': c.park = (c.park || 0) + 1; break;
    case 'giant': {
      const spot = [c.i].concat(TS.neighbors(st, c.i)).find(j => TS.isLand(st, j) && !TS.unitAt(st, j) && (st.tiles[j].t !== 'mountain' || TS.hasTech(st, p, 'climbing')));
      if (spot != null) TS.spawnUnit(st, p, 'giant', spot, c.id); else pl.stars += 10;
      break;
    }
  }
  TS.emit(st, { t: 'reward', c: c.id, r: r.id });
};

/* ---------- investigación ---------- */
TS.research = function (st, p, t) {
  if (!TS.canResearch(st, p, t)) return false;
  const c = TS.techCost(st, p, t);
  if (st.players[p].stars < c) return false;
  st.players[p].stars -= c;
  TS.grantTech(st, p, t);
  return true;
};
TS.grantTech = function (st, p, t) {
  const pl = st.players[p];
  const T = TS.TECHS[t];
  if (T.parent && !pl.techs[T.parent]) pl.techs[T.parent] = true;
  pl.techs[t] = true;
  TS.emit(st, { t: 'tech', p, tech: t });
  TS.checkAchievements(st, p);
};

/* ---------- acciones de casilla ---------- */
function adjCount(st, i, bld) { return TS.neighbors(st, i).filter(j => st.tiles[j].bld === bld && st.tiles[j].terr != null).length; }

TS.tileActions = function (st, p, i) {
  const tl = st.tiles[i], out = [];
  const own = TS.tileOwner(st, i) === p;
  const occ = TS.unitAt(st, i);
  const enemyOn = occ && occ.owner !== p;
  if (tl.city != null) return out;
  for (const [k, a] of Object.entries(TS.ACTIONS)) {
    if (a.kind === 'road') {
      if (!TS.isLand(st, i) || tl.road || tl.city != null) continue;
      const o = TS.tileOwner(st, i);
      if (o >= 0 && o !== p) continue;
      if (!own && !TS.neighbors(st, i).some(j => TS.tileOwner(st, j) === p || st.tiles[j].road)) continue;
    } else {
      if (!own) continue;
      if (a.kind === 'destroy') { if (!tl.bld || String(tl.bld).startsWith('m_')) continue; }
      else if (a.kind === 'harvest') { if (tl.res !== a.res || tl.bld) continue; }
      else if (a.kind === 'build') {
        if (tl.bld) continue;
        if (a.terrain && tl.t !== a.terrain) continue;
        if (a.res ? tl.res !== a.res : !!tl.res) continue;
        if (a.unique) {
          const cid = tl.terr;
          if (st.tiles.some(t2 => t2.bld === k && t2.terr === cid)) continue;
        }
        if (k === 'port' && !TS.neighbors(st, i).some(j => TS.isLand(st, j) && TS.tileOwner(st, j) === p)) continue;
      } else if (a.kind === 'terra') {
        if (tl.t !== a.terrain || tl.bld) continue;
        if (k === 'grow' && tl.res) continue;
      }
    }
    if (enemyOn) continue;
    const locked = !TS.hasTech(st, p, a.tech);
    out.push({ k, a, cost: TS.actionCost(st, p, k), locked });
  }
  return out;
};

TS.bldPop = function (st, i) {
  const tl = st.tiles[i], b = tl.bld;
  if (!b) return 0;
  if (String(b).startsWith('m_')) return 3;
  const a = TS.ACTIONS[b];
  if (!a) return 0;
  if (a.adj) return (tl.lvl || 0) * a.per;
  return a.pop || 0;
};

TS.doTileAction = function (st, p, i, k) {
  const a = TS.ACTIONS[k], tl = st.tiles[i];
  const cost = TS.actionCost(st, p, k);
  const pl = st.players[p];
  if (pl.stars < cost || !TS.hasTech(st, p, a.tech)) return false;
  pl.stars -= cost;
  const city = tl.terr != null ? st.cities[tl.terr] : null;
  const seed = TS.hasRelic(st, p, 'seed') ? 1 : 0;
  switch (a.kind) {
    case 'harvest': {
      tl.res = null;
      if (a.stars) pl.stars += a.stars;
      let pop = a.pop + (a.pop ? seed : 0);
      if (k === 'fruit' && TS.hasPerk(st, p, 'festin')) pop += 1;
      if (pop) TS.addPop(st, city, pop);
      break;
    }
    case 'build': {
      tl.bld = k;
      if (a.res) tl.res = null;
      let pop = 0;
      if (a.adj) { tl.lvl = adjCount(st, i, a.adj); pop = tl.lvl * a.per; }
      else pop = a.pop || 0;
      if (a.temple) { tl.lvl = 1; tl.built = st.turn; }
      if (pop) TS.addPop(st, city, pop + seed);
      // mejora productores vecinos
      for (const [prod, base] of [['windmill', 'farm'], ['forge', 'mine'], ['sawmill', 'lumber']]) {
        if (k !== base) continue;
        TS.neighbors(st, i).forEach(j => {
          const t2 = st.tiles[j];
          if (t2.bld === prod && t2.terr != null) { t2.lvl = (t2.lvl || 0) + 1; TS.addPop(st, st.cities[t2.terr], TS.ACTIONS[prod].per); }
        });
      }
      break;
    }
    case 'terra': {
      tl.t = a.to;
      if (a.addRes) tl.res = a.addRes;
      else if (tl.res && !TS.RESOURCES[tl.res].terrain.includes(a.to)) tl.res = null;
      if (a.stars) pl.stars += a.stars;
      break;
    }
    case 'road': tl.road = true; break;
    case 'destroy': {
      const lost = TS.bldPop(st, i);
      const b = tl.bld;
      tl.bld = null; tl.lvl = 0;
      if (city && lost) { city.pop -= lost; }
      for (const [prod, base] of [['windmill', 'farm'], ['forge', 'mine'], ['sawmill', 'lumber']]) {
        if (b !== base) continue;
        TS.neighbors(st, i).forEach(j => { const t2 = st.tiles[j]; if (t2.bld === prod && t2.terr != null && t2.lvl > 0) { t2.lvl--; st.cities[t2.terr].pop -= TS.ACTIONS[prod].per; } });
      }
      break;
    }
  }
  TS.emit(st, { t: 'build', i, k, p });
  TS.checkAchievements(st, p);
  return true;
};

TS.canBuildMonument = (st, p, i, m) => {
  const tl = st.tiles[i];
  return st.players[p].monAvail.includes(m) && TS.tileOwner(st, i) === p && tl.t === 'field' && !tl.bld && !tl.res && tl.city == null;
};
TS.buildMonument = function (st, p, i, m) {
  const tl = st.tiles[i], pl = st.players[p];
  tl.bld = m;
  pl.monAvail = pl.monAvail.filter(x => x !== m);
  pl.monBuilt.push(m);
  TS.addPop(st, st.cities[tl.terr], 3);
  TS.emit(st, { t: 'build', i, k: m, p });
};

/* ---------- logros ---------- */
TS.checkAchievements = function (st, p) {
  const pl = st.players[p];
  if (!pl || !pl.alive) return;
  const got = m => pl.monAvail.includes(m) || pl.monBuilt.includes(m);
  const give = m => { if (!got(m)) { pl.monAvail.push(m); TS.emit(st, { t: 'monument', p, m }); } };
  if (Object.keys(TS.TECHS).every(t => pl.techs[t])) give('m_wisdom');
  if (pl.explored.every(v => v)) give('m_eye');
  if (pl.kills >= 10) give('m_power');
  if (pl.stars >= 100) give('m_tomb');
  if (st.turn >= 10 && st.turn - pl.lastAttack >= 5) give('m_peace');
  if (TS.citiesOf(st, p).length >= 6) give('m_bazaar');
  if (TS.citiesOf(st, p).some(c => c.level >= 6)) give('m_garden');
};

/* ---------- puntaje ---------- */
TS.score = function (st, p) {
  const pl = st.players[p];
  let s = 0;
  s += pl.explored.reduce((a, v) => a + v, 0) * 5;
  for (const t in pl.techs) s += TS.TECHS[t].tier * 100;
  TS.citiesOf(st, p).forEach(c => { s += 100 + c.level * 50 + c.pop * 5 + (c.park || 0) * 250; });
  TS.unitsOf(st, p).forEach(u => { s += Math.max(2, TS.UNITS[u.type].cost) * 5; });
  st.tiles.forEach(tl => {
    if (tl.terr == null || st.cities[tl.terr].owner !== p || !tl.bld) return;
    if (TS.ACTIONS[tl.bld] && TS.ACTIONS[tl.bld].temple) s += 100 * (tl.lvl || 1);
    if (String(tl.bld).startsWith('m_')) s += 400;
  });
  s += pl.relics.length * 150;
  return s;
};

/* ---------- turnos ---------- */
TS.alivePlayers = st => st.players.filter(p => p.alive);

TS.startTurn = function (st) {
  const p = st.current, pl = st.players[p];
  if (!(st.turn === 1 && !pl.started)) pl.stars += TS.income(st, p);
  pl.started = true;
  st.units.forEach(u => { if (u.owner === p && u.hp > 0) { u.moved = false; u.attacked = false; u.escape = false; } });
  // templos suben de nivel cada 3 turnos
  st.tiles.forEach(tl => {
    if (tl.bld && TS.ACTIONS[tl.bld] && TS.ACTIONS[tl.bld].temple && tl.terr != null && st.cities[tl.terr].owner === p) {
      const lv = Math.min(5, 1 + Math.floor((st.turn - tl.built) / 3));
      if (lv > tl.lvl) tl.lvl = lv;
    }
  });
  TS.checkAchievements(st, p);
  TS.emit(st, { t: 'turnstart', p, turn: st.turn });
};

TS.endTurn = function (st) {
  const p = st.current;
  TS.checkAchievements(st, p);
  // resolver recompensas pendientes de forma automática si quedaron (bots)
  const pl = st.players[p];
  while (pl.pendingLevels.length) TS.chooseReward(st, p, 0);
  if (pl.pendingRuin) TS.chooseRuin(st, p, 0);
  TS.emit(st, { t: 'turnend', p });
  if (st.over) return;
  // siguiente jugador vivo
  let n = p, wrapped = false;
  do {
    n = (n + 1) % st.players.length;
    if (n === 0) wrapped = true;
  } while (!st.players[n].alive && n !== p);
  if (wrapped) {
    st.turn++;
    if (st.mode === 'perfection' && st.turn > TS.MAX_TURNS) { TS.finishByScore(st); return; }
  }
  st.current = n;
  TS.startTurn(st);
};

TS.finishByScore = function (st) {
  const alive = st.players.map((pl, i) => i).filter(i => st.players[i].alive);
  alive.sort((a, b) => TS.score(st, b) - TS.score(st, a));
  st.over = true; st.winner = alive[0];
  st.turn = Math.min(st.turn, TS.MAX_TURNS);
  TS.emit(st, { t: 'gameover', winner: st.winner, reason: 'score' });
};

TS.checkVictory = function (st) {
  if (st.over) return;
  const alive = TS.alivePlayers(st);
  const humansAlive = alive.filter(p => p.human);
  const anyHuman = st.players.some(p => p.human);
  if (alive.length === 1) {
    st.over = true; st.winner = st.players.indexOf(alive[0]);
    TS.emit(st, { t: 'gameover', winner: st.winner, reason: 'domination' });
  } else if (anyHuman && humansAlive.length === 0) {
    st.over = true; st.winner = -1;
    TS.emit(st, { t: 'gameover', winner: -1, reason: 'defeat' });
  }
};

/* ---------- serialización ---------- */
TS.serialize = st => JSON.stringify(Object.assign({}, st, { events: [] }));
TS.deserialize = s => { const st = JSON.parse(s); st.events = []; return st; };

})();
