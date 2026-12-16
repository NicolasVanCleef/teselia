/* TESELIA — inteligencia artificial de los bots */
'use strict';
(function () {
const TS = (typeof window !== 'undefined' ? window : globalThis).TS;

const RELIC_RANK = ['crown', 'horn', 'scroll', 'seed', 'idol', 'anvil', 'oak', 'boots', 'chalice', 'hawk', 'compass', 'drum'];

function chooseLevelReward(st, p, pend) {
  const c = st.cities[pend.c], lv = Math.min(5, pend.level);
  const threat = enemiesNear(st, p, c.i, 3).length;
  const d = TS.DIFFICULTY[st.players[p].diff];
  if (lv === 2) return exploredRatio(st, p) < 0.35 ? 1 : 0;
  if (lv === 3) return threat ? 0 : (c.capital ? 0 : 1);
  if (lv === 4) return 0;
  if (lv >= 5) return d.aggro >= 0.8 || threat ? 1 : 0;
  return 0;
}
function chooseRuin(st, p) {
  const offers = st.players[p].pendingRuin.offers;
  let best = 0, bs = -1;
  offers.forEach((o, k) => {
    let s = 0;
    if (o.k === 'relic') s = 60 - RELIC_RANK.indexOf(o.relic) * 3;
    else if (o.k === 'tech') s = 45; else if (o.k === 'vet') s = 50; else if (o.k === 'stars') s = 40;
    else if (o.k === 'pop') s = 42; else if (o.k === 'explorer') s = 30; else s = 25;
    if (s > bs) { bs = s; best = k; }
  });
  return best;
}

function exploredRatio(st, p) { const e = st.players[p].explored; return e.reduce((a, v) => a + v, 0) / e.length; }
function enemiesNear(st, p, i, r) { return st.units.filter(u => u.hp > 0 && u.owner !== p && TS.dist(st, u.i, i) <= r && TS.canSeeUnit(st, u, p)); }

// BFS genérico con costo por casilla
function bfs(st, u, src) {
  const p = u.owner, N = st.n * st.n, d = new Float32Array(N).fill(Infinity);
  const hasPort = st.tiles.some((t, i) => t.bld === 'port' && TS.tileOwner(st, i) === p);
  const naval = !!u.naval;
  const cost = j => {
    const t = st.tiles[j];
    if (!st.players[p].explored[j]) return 3; // territorio desconocido: transitable pero caro
    if (TS.TERRAIN[t.t].land) {
      if (t.t === 'mountain' && !TS.hasTech(st, p, 'climbing')) return Infinity;
      return t.t === 'field' || t.city != null ? 1 : 1.6;
    }
    if (t.t === 'ocean' && !TS.hasTech(st, p, 'sailing')) return Infinity;
    if (naval) return 1;
    return TS.hasTech(st, p, 'fishing') && hasPort ? 2.2 : Infinity;
  };
  // dijkstra simple con cubetas
  d[src] = 0;
  const q = [src];
  while (q.length) {
    let bi = 0; for (let k = 1; k < q.length; k++) if (d[q[k]] < d[q[bi]]) bi = k;
    const c = q.splice(bi, 1)[0];
    for (const j of TS.neighbors(st, c)) {
      const w = cost(j);
      if (w === Infinity) continue;
      const nd = d[c] + w;
      if (nd < d[j]) { d[j] = nd; q.push(j); }
    }
  }
  return d;
}

function danger(st, p, i) {
  let dmg = 0;
  for (const e of st.units) {
    if (e.hp <= 0 || e.owner === p || !TS.canSeeUnit(st, e, p)) continue;
    const s = TS.unitStats(st, e);
    if (s.atk <= 0) continue;
    if (TS.dist(st, e.i, i) <= s.mov + s.rng) dmg += s.atk * 2.2;
  }
  return dmg;
}

function attackScore(st, a, d) {
  const c = TS.calcCombat(st, a, d);
  const valD = Math.max(3, TS.UNITS[d.type].cost) + (d.naval ? 2 : 0);
  const valA = Math.max(3, TS.UNITS[a.type].cost);
  let s = c.kill ? valD * 3 + 8 : c.dmg * valD / TS.unitStats(st, d).maxhp * 6;
  s -= c.ret * valA / TS.unitStats(st, a).maxhp * 5;
  if (c.ret >= a.hp) s -= valA * 4;
  // proteger ciudades propias
  const cd = TS.cityAt(st, d.i);
  if (cd && cd.owner === a.owner) s += 12;
  if (TS.citiesOf(st, a.owner).some(cc => TS.dist(st, cc.i, d.i) <= 1)) s += 6;
  return s;
}

function pickTargets(st, p) {
  const T = [];
  const d = TS.DIFFICULTY[st.players[p].diff];
  const war = st.turn >= Math.round(8 / d.aggro) || TS.citiesOf(st, p).length >= 4;
  st.cities.forEach(c => {
    if (!TS.explored(st, p, c.i)) return;
    if (c.owner === p) {
      if (enemiesNear(st, p, c.i, 2).length) T.push({ i: c.i, w: 30, kind: 'defend', once: true });
      return;
    }
    if (c.owner < 0) T.push({ i: c.i, w: 26, kind: 'village', once: true });
    else if (war) T.push({ i: c.i, w: 14 + (6 - c.level) + d.aggro * 6, kind: 'city', once: false });
  });
  st.tiles.forEach((t, i) => { if (t.ruin && TS.explored(st, p, i)) T.push({ i, w: 16, kind: 'ruin', once: true }); });
  if (war) st.units.forEach(u => { if (u.hp > 0 && u.owner !== p && TS.canSeeUnit(st, u, p) && TS.tileOwner(st, u.i) === p) T.push({ i: u.i, w: 18, kind: 'hunt', once: false }); });
  // frontera de exploración
  const ex = st.players[p].explored;
  const front = [];
  for (let i = 0; i < ex.length; i++) if (ex[i] && TS.isLand(st, i) && TS.neighbors(st, i).some(j => !ex[j])) front.push(i);
  TS.shuffle(st, front).slice(0, 12).forEach(i => T.push({ i, w: 8, kind: 'explore', once: true }));
  return T;
}

function unitGoal(st, u, claimed) {
  const p = u.owner;
  const targets = st.ai.targets;
  const df = bfs(st, u, u.i);
  let best = null, bs = -Infinity;
  for (const t of targets) {
    if (t.once && claimed.has(t.i)) continue;
    const dd = df[t.i];
    if (!isFinite(dd)) continue;
    let w = t.w;
    const s = TS.unitStats(st, u);
    if (t.kind === 'city' || t.kind === 'hunt') w *= (s.atk >= 2 ? 1.2 : 0.4);
    if (t.kind === 'village' && s.atk <= 0 && u.type !== 'cloak') w *= 0.3;
    if (u.type === 'catapult' && t.kind === 'village') w *= 0.2;
    const sc = w - dd * 2.2;
    if (sc > bs) { bs = sc; best = t; }
  }
  void p;
  return best;
}

function stepTowards(st, u, goal) {
  const range = TS.moveRange(st, u);
  if (!range.size) return -1;
  const fake = Object.assign({}, u, { i: goal });
  const field = bfs(st, fake, goal);
  const s = TS.unitStats(st, u);
  let best = -1, bs = field[u.i] - 0.01; // sólo moverse si mejora
  const hpRatio = u.hp / s.maxhp;
  for (const [j] of range) {
    let v = field[j];
    if (!isFinite(v)) continue;
    const dg = danger(st, u.owner, j);
    v += dg * (hpRatio < 0.5 ? 0.35 : 0.08);
    // preferir no bloquear la propia ciudad salvo defensa
    const c = TS.cityAt(st, j);
    if (c && c.owner === u.owner && goal !== j) v += 0.6;
    if (v < bs) { bs = v; best = j; }
  }
  return best;
}

function bestAttack(st, u) {
  let best = null, bs = 0.5;
  for (const d of TS.attackTargets(st, u)) {
    const s = attackScore(st, u, d);
    if (s > bs) { bs = s; best = d; }
  }
  return best;
}

/* ---------- economía ---------- */
function econCandidates(st, p) {
  const pl = st.players[p], C = [];
  const d = TS.DIFFICULTY[pl.diff];
  const cities = TS.citiesOf(st, p);
  const units = TS.unitsOf(st, p);
  const villagesKnown = st.cities.filter(c => c.owner < 0 && TS.explored(st, p, c.i)).length;
  const unexplored = 1 - exploredRatio(st, p);
  const enemiesKnown = st.units.filter(u => u.hp > 0 && u.owner !== p && TS.canSeeUnit(st, u, p)).length;
  const war = st.turn >= Math.round(8 / d.aggro) || cities.length >= 4;
  // acciones de casilla
  st.tiles.forEach((tl, i) => {
    if (TS.tileOwner(st, i) !== p || tl.city != null) return;
    for (const a of TS.tileActions(st, p, i)) {
      if (a.locked) continue;
      const A = a.a; let v = 0;
      if (A.kind === 'harvest') v = (A.pop || 0) * 11 + (A.stars ? 8 : 0);
      else if (A.kind === 'build') {
        if (A.adj) v = (Math.max(0, TS.neighbors(st, i).filter(j => st.tiles[j].bld === A.adj).length) * A.per) * 9;
        else if (A.market) v = 10;
        else if (A.temple) v = st.turn > 12 ? 7 : 0;
        else if (a.k === 'port') v = TS.neighbors(st, i).some(j => st.tiles[j].res === 'fish') ? 9 : (villagesKnown === 0 && unexplored > 0.3 ? 8 : 2);
        else v = (A.pop || 0) * 9;
      } else if (a.k === 'burn') v = TS.hasTech(st, p, 'farming') ? 5 : 0;
      if (v <= 0) continue;
      const c = st.cities[tl.terr];
      if (c && A.pop && c.pop + A.pop >= TS.popNeeded(c)) v += 10;
      C.push({ kind: 'tile', i, k: a.k, cost: a.cost, v });
    }
  });
  // tecnologías
  Object.keys(TS.TECHS).forEach(t => {
    if (!TS.canResearch(st, p, t)) return;
    let v = 2;
    // acciones habilitadas en territorio
    for (const [k, A] of Object.entries(TS.ACTIONS)) {
      if (A.tech !== t) continue;
      st.tiles.forEach((tl, i) => {
        if (TS.tileOwner(st, i) !== p || tl.city != null || tl.bld) return;
        if (A.res && tl.res === A.res) v += (A.pop || 1) * 4;
        else if (A.adj && tl.t === 'field') v += 0.5;
      });
      void k;
    }
    const unitT = { riding: 9, archery: 7, strategy: enemiesKnown ? 7 : 3, smithery: war ? 9 : 4, mathematics: war ? 8 : 2, chivalry: war ? 10 : 3, philosophy: 7, sailing: villagesKnown === 0 && unexplored > 0.25 ? 9 : 3, fishing: 4, climbing: 3, ramming: 2, navigation: 3, diplomacy: 2, freespirit: 3, roads: 2, trade: 4, meditation: 3, aquatism: 2, spiritualism: 2 };
    v += unitT[t] || 0;
    if (t === 'fishing' && villagesKnown === 0 && unexplored > 0.3) v += 8;
    v *= 1 / TS.TECHS[t].tier ** 0.3;
    C.push({ kind: 'tech', t, cost: TS.techCost(st, p, t), v });
  });
  // entrenar unidades
  const myMil = units.filter(u => TS.unitStats(st, u).atk > 0).length;
  cities.forEach(c => {
    const threat = enemiesNear(st, p, c.i, 3).length;
    for (const type of TS.TRAINABLE) {
      if (TS.canTrain(st, c, type) === 'tech' || TS.canTrain(st, c, type) === 'cap' || TS.canTrain(st, c, type) === 'occupied') continue;
      let v = 0;
      const U = TS.UNITS[type];
      const expand = villagesKnown + (unexplored > 0.2 ? 2 : 0);
      if (expand > 0 && myMil < cities.length * 2 + 1) v += (type === 'rider' ? 16 : type === 'warrior' ? 13 : type === 'archer' ? 8 : 0);
      if (threat) v += (type === 'defender' ? 15 : type === 'archer' ? 13 : type === 'swordsman' ? 15 : type === 'warrior' ? 9 : 4) * Math.min(3, threat);
      if (war && enemiesKnown) v += { swordsman: 12, knight: 14, catapult: 11, archer: 8, rider: 7, defender: 4, warrior: 4, mindbender: 6 }[type] * d.aggro || 0;
      if (type === 'cloak') v = enemiesKnown && TS.rng(st) < 0.2 ? 6 : 0;
      if (type === 'mindbender') v = Math.min(v, 8);
      if (U.atk > 0 && myMil > cities.length * 4) v *= 0.4;
      if (v > 0) C.push({ kind: 'train', c: c.id, type, cost: TS.unitCost(st, p, type), v });
    }
  });
  return C;
}

function econStep(st, p) {
  const pl = st.players[p];
  const d = TS.DIFFICULTY[pl.diff];
  const C = econCandidates(st, p);
  if (!C.length) return false;
  C.forEach(c => { c.r = c.v / (c.cost + 1.5) * (1 + (TS.rng(st) - 0.5) * (1 - d.think)); });
  C.sort((a, b) => b.r - a.r);
  const inc = TS.income(st, p);
  for (const c of C) {
    if (c.cost <= pl.stars) {
      doEcon(st, p, c);
      return true;
    }
    // ahorrar para algo mucho mejor
    if (c.r > 2.2 && c.cost <= pl.stars + inc && C.indexOf(c) === 0) return false;
  }
  return false;
}
function doEcon(st, p, c) {
  if (c.kind === 'tile') TS.doTileAction(st, p, c.i, c.k);
  else if (c.kind === 'tech') TS.research(st, p, c.t);
  else if (c.kind === 'train') TS.train(st, st.cities[c.c], c.type);
}

/* ---------- paso de IA: hace UNA acción; false = terminó ---------- */
TS.aiStep = function (st) {
  const p = st.current, pl = st.players[p];
  if (!st.ai || st.ai.turn !== st.turn || st.ai.p !== p) {
    st.ai = { turn: st.turn, p, done: [], claimed: [], phase: 'units', targets: pickTargets(st, p), econTries: 0 };
  }
  const A = st.ai;
  if (pl.pendingLevels.length) { TS.chooseReward(st, p, chooseLevelReward(st, p, pl.pendingLevels[0])); return true; }
  if (pl.pendingRuin) { TS.chooseRuin(st, p, chooseRuin(st, p)); return true; }

  if (A.phase === 'econ1') {
    if (econStep(st, p)) return true;
    A.phase = 'units';
  }
  if (A.phase === 'units') {
    const claimed = new Set(A.claimed);
    for (const u of st.units) {
      if (u.hp <= 0 || u.owner !== p || A.done.includes(u.id)) continue;
      const r = unitStep(st, u, claimed);
      if (r) { A.claimed = Array.from(claimed); return true; }
      A.done.push(u.id);
    }
    A.phase = 'econ';
  }
  if (A.phase === 'econ') {
    if (A.econTries++ < 40 && econStep(st, p)) return true;
    A.phase = 'done';
  }
  return false;
};

function unitStep(st, u, claimed) {
  const s = TS.unitStats(st, u);
  // capturar
  if (TS.canCapture(st, u)) { TS.capture(st, u); return true; }
  // ruinas
  if (TS.canExplore(st, u)) { TS.exploreRuin(st, u); return true; }
  // quedarse sobre una ciudad ajena para capturarla el turno siguiente
  const onCity = TS.cityAt(st, u.i);
  if (onCity && onCity.owner !== u.owner && !u.naval) {
    claimed.add(u.i);
    const t = bestAttack(st, u);
    if (t && !u.moved) { TS.attack(st, u, t); return true; }
    return false;
  }
  // infiltrar
  const inf = TS.infiltrateTargets(st, u);
  if (inf.length) { TS.infiltrate(st, u, inf[0]); return true; }
  // convertir
  const conv = TS.convertTargets(st, u);
  if (conv.length) { conv.sort((a, b) => TS.UNITS[b.type].cost - TS.UNITS[a.type].cost); TS.convert(st, u, conv[0]); return true; }
  if (TS.canHealOthers(st, u)) { TS.healOthers(st, u); return true; }
  // atacar si conviene
  const t = bestAttack(st, u);
  if (t) { TS.attack(st, u, t); return true; }
  // mejorar barco
  const up = TS.upgradeOptions(st, u);
  if (up.length && st.players[u.owner].stars >= TS.UNITS[up[up.length - 1]].cost + 4) { TS.upgrade(st, u, up[up.length - 1]); return true; }
  // curarse
  const hpR = u.hp / s.maxhp;
  if (hpR < 0.45 && TS.canRecover(st, u) && !enemiesNear(st, u.owner, u.i, 1).length) { TS.recover(st, u); return true; }
  // moverse
  if (TS.canMove(st, u)) {
    const g = unitGoal(st, u, claimed);
    if (g) {
      if (g.once) claimed.add(g.i);
      let to;
      if (u.i === g.i) to = -1;
      else {
        const range = TS.moveRange(st, u);
        to = range.has(g.i) ? g.i : stepTowards(st, u, g.i);
      }
      if (to >= 0 && TS.moveUnit(st, u, to)) return true;
    }
  }
  if (TS.canRecover(st, u) && hpR < 0.9) { TS.recover(st, u); return true; }
  return false;
}

/* turno completo sin animación (simulaciones) */
TS.aiRunTurn = function (st) {
  let guard = 0;
  while (TS.aiStep(st) && guard++ < 500) { st.events = []; }
  st.events = [];
};

})();
