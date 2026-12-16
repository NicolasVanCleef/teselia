/* TESELIA — renderizado del mapa, cámara y efectos */
'use strict';
(function () {
const TS = window.TS, A = TS.Art;
const R = TS.R = {
  cv: null, ctx: null, dpr: 1, W: 0, H: 0,
  cam: { x: 0, y: 0, z: 1 },
  st: null, viewer: 0,
  sel: null,            // {kind:'unit'|'tile'|'city', i, u}
  hl: { move: new Map(), attack: new Set(), convert: new Set(), preview: new Map() },
  anims: [], floaters: [], particles: [], projectiles: [], ghosts: [],
  unitPos: new Map(), face: new Map(),
  dirty: true, running: false, time: 0,
};

R.init = function (canvas) {
  R.cv = canvas; R.ctx = canvas.getContext('2d');
  R.resize();
  window.addEventListener('resize', () => { R.resize(); R.dirty = true; });
  const loop = t => { R.time = t; R.frame(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};
R.resize = function () {
  R.dpr = Math.min(window.devicePixelRatio || 1, 3);
  R.W = window.innerWidth; R.H = window.innerHeight;
  R.cv.width = Math.round(R.W * R.dpr); R.cv.height = Math.round(R.H * R.dpr);
  R.cv.style.width = R.W + 'px'; R.cv.style.height = R.H + 'px';
  R.dirty = true;
};

/* ---------- coordenadas ---------- */
R.tileCenter = function (i) {
  const n = R.st.n, x = i % n, y = Math.floor(i / n);
  return [(x - y) * A.TW / 2, (x + y) * A.TH / 2];
};
R.tileTopY = function (i) { const [x, y] = R.tileCenter(i); return [x, TS.isLand(R.st, i) ? y - A.LH : y]; };
R.toScreen = function (wx, wy) { const c = R.cam; return [(wx - c.x) * c.z + R.W / 2, (wy - c.y) * c.z + R.H / 2]; };
R.toWorld = function (sx, sy) { const c = R.cam; return [(sx - R.W / 2) / c.z + c.x, (sy - R.H / 2) / c.z + c.y]; };
R.pick = function (sx, sy) {
  const [wx, wy0] = R.toWorld(sx, sy);
  const n = R.st.n, st = R.st, now = performance.now();
  // primero: figuras de unidades y ciudades (sobresalen de su casilla)
  let hit = -1, hy = -1e9;
  for (const u of st.units) {
    if (u.hp <= 0 || !TS.canSeeUnit(st, u, R.viewer)) continue;
    const [ux, uy] = R.unitDrawPos(u, now);
    const big = u.type === 'giant' ? 1.7 : 1;
    if (Math.abs(wx - ux) < 15 * big && wy0 > uy - 42 * big && wy0 < uy + 6 && uy > hy) { hy = uy; hit = u.i; }
  }
  if (hit >= 0) return hit;
  for (const c of st.cities) {
    if (R.viewer >= 0 && !TS.explored(st, R.viewer, c.i)) continue;
    const [cx, cy] = R.tileTopY(c.i);
    if (Math.abs(wx - cx) < 30 && wy0 > cy - 40 && wy0 < cy + 14 && cy > hy) { hy = cy; hit = c.i; }
  }
  if (hit >= 0) return hit;
  let best = -1, bd = 1e9;
  // probar con y desplazada por la altura de la tierra
  for (const off of [A.LH, 0]) {
    const wy = wy0 + off;
    const gx = (wy / (A.TH / 2) + wx / (A.TW / 2)) / 2, gy = (wy / (A.TH / 2) - wx / (A.TW / 2)) / 2;
    const ix = Math.round(gx), iy = Math.round(gy);
    if (ix < 0 || iy < 0 || ix >= n || iy >= n) continue;
    const i = iy * n + ix;
    const land = TS.isLand(R.st, i);
    if ((off > 0) !== land) continue;
    const d = Math.abs(gx - ix) + Math.abs(gy - iy);
    if (d < bd) { bd = d; best = i; }
  }
  if (best < 0) {
    const gx = (wy0 / (A.TH / 2) + wx / (A.TW / 2)) / 2, gy = (wy0 / (A.TH / 2) - wx / (A.TW / 2)) / 2;
    const ix = Math.round(gx), iy = Math.round(gy);
    if (ix >= 0 && iy >= 0 && ix < n && iy < n) best = iy * n + ix;
  }
  return best;
};
R.mapBounds = function () {
  const n = R.st.n;
  return { minX: -n * A.TW / 2, maxX: n * A.TW / 2, minY: -A.TH, maxY: n * A.TH };
};
R.clampCam = function () {
  const b = R.mapBounds(), c = R.cam;
  c.z = Math.max(0.35, Math.min(2.6, c.z));
  c.x = Math.max(b.minX, Math.min(b.maxX, c.x));
  c.y = Math.max(b.minY, Math.min(b.maxY, c.y));
};
R.centerOn = function (i, smooth) {
  const [x, y] = R.tileCenter(i);
  if (smooth) R.anims.push({ kind: 'cam', fx: R.cam.x, fy: R.cam.y, tx: x, ty: y + 20, t0: performance.now(), dur: 450 });
  else { R.cam.x = x; R.cam.y = y + 20; }
  R.dirty = true;
};
R.isOnScreen = function (i, margin = 40) {
  const [x, y] = R.tileCenter(i); const [sx, sy] = R.toScreen(x, y);
  return sx > -margin && sy > -margin && sx < R.W + margin && sy < R.H + margin;
};

/* ---------- bucle ---------- */
R.busy = function () { return R.anims.length || R.floaters.length || R.particles.length || R.projectiles.length || R.ghosts.length; };
R.frame = function (t) {
  const now = performance.now();
  if (!R.st) return;
  const active = R.busy() || R.sel;
  if (!R.dirty && !active) return;
  R.updateAnims(now);
  R.draw(now);
  R.dirty = false;
};

R.updateAnims = function (now) {
  R.anims = R.anims.filter(a => {
    const k = Math.min(1, (now - a.t0) / a.dur);
    if (k < 0) return true;
    if (a.kind === 'cam') { const e = 1 - Math.pow(1 - k, 3); R.cam.x = a.fx + (a.tx - a.fx) * e; R.cam.y = a.fy + (a.ty - a.fy) * e; }
    if (k >= 1) { if (a.done) a.done(); return false; }
    return true;
  });
  R.floaters = R.floaters.filter(f => now - f.t0 < f.dur);
  R.particles = R.particles.filter(p => now - p.t0 < p.life);
  R.projectiles = R.projectiles.filter(p => now - p.t0 < p.dur);
  R.ghosts = R.ghosts.filter(g => now - g.t0 < g.dur);
};

/* posición animada de una unidad */
R.unitDrawPos = function (u, now) {
  const a = R.anims.find(a => a.kind === 'move' && a.u === u.id && now >= a.t0);
  if (a) {
    const k = Math.min(1, (now - a.t0) / a.dur);
    const pts = a.pts, segs = pts.length - 1;
    const f = k * segs, si = Math.min(segs - 1, Math.floor(f)), ft = f - si;
    const p0 = pts[si], p1 = pts[si + 1];
    const hop = Math.sin(ft * Math.PI) * 5;
    return [p0[0] + (p1[0] - p0[0]) * ft, p0[1] + (p1[1] - p0[1]) * ft - hop];
  }
  const pend = R.anims.find(a => a.kind === 'move' && a.u === u.id);
  let [x, y] = pend ? pend.pts[0] : R.unitRest(u.i, !!u.naval);
  const l = R.anims.find(a => a.kind === 'lunge' && a.u === u.id && now >= a.t0);
  if (l) { const k = Math.min(1, (now - l.t0) / l.dur), e = Math.sin(k * Math.PI) * 0.35; x += (l.tx - x) * e; y += (l.ty - y) * e; }
  return [x, y];
};
R.unitRest = function (i, naval) { const [x, y] = R.tileCenter(i); return [x, (TS.isLand(R.st, i) && !naval) ? y - A.LH + 4 : y + 2]; };

/* ---------- dibujo ---------- */
R.draw = function (now) {
  const ctx = R.ctx, st = R.st, n = st.n, c = R.cam;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // fondo océano
  const g = ctx.createLinearGradient(0, 0, 0, R.cv.height);
  g.addColorStop(0, '#2a7fb3'); g.addColorStop(1, '#1d6a99');
  ctx.fillStyle = g; ctx.fillRect(0, 0, R.cv.width, R.cv.height);
  const s = c.z * R.dpr;
  ctx.setTransform(s, 0, 0, s, (R.W / 2 - c.x * c.z) * R.dpr, (R.H / 2 - c.y * c.z) * R.dpr);
  ctx.lineJoin = 'round';

  const V = R.viewer;
  const exp = i => V < 0 || st.players[V].explored[i] === 1;
  // rango visible
  const [wx0, wy0] = R.toWorld(-60, -100), [wx1, wy1] = R.toWorld(R.W + 60, R.H + 140);
  const vis = i => { const [x, y] = R.tileCenter(i); return x > wx0 - 60 && x < wx1 + 60 && y > wy0 - 60 && y < wy1 + 60; };
  const order = [];
  for (let sd = 0; sd <= 2 * (n - 1); sd++) for (let x = Math.max(0, sd - n + 1); x <= Math.min(n - 1, sd); x++) { const i = (sd - x) * n + x; if (vis(i)) order.push(i); }

  // pasada A: suelo
  for (const i of order) {
    const tl = st.tiles[i], [x, y] = R.tileCenter(i);
    const e = exp(i);
    if (e && TS.TERRAIN[tl.t].land) {
      const tx = i % n, ty = Math.floor(i / n);
      const r = tx + 1 >= n || !TS.isLand(st, i + 1), l = ty + 1 >= n || !TS.isLand(st, i + n);
      A.landSides(ctx, x, y, tl.cl, r, l);
    }
    A.tileTop(ctx, x, y, tl.t, tl.cl, tl.v, e);
    if (e && (tl.road || (tl.city != null && st.cities[tl.city].owner >= 0))) {
      const dirs = [];
      TS.neighbors(st, i).forEach(j => { const t2 = st.tiles[j]; if ((t2.road || t2.city != null) && TS.isLand(st, j) && (tl.road || t2.road)) { dirs.push([(j % n) - (i % n), Math.floor(j / n) - Math.floor(i / n)]); } });
      if (tl.road || dirs.length) A.road(ctx, x, y, TS.isLand(st, i), dirs);
    }
  }
  // pasada B: territorio y resaltados
  R.drawTerritory(ctx, order, exp);
  R.drawHighlights(ctx, now);

  // pasada C: elementos + unidades por profundidad
  const unitsByTile = new Map();
  st.units.forEach(u => { if (u.hp > 0) unitsByTile.set(u.i, u); });
  const movingIds = new Set(R.anims.filter(a => a.kind === 'move').map(a => a.u));
  for (const i of order) {
    const tl = st.tiles[i], [x, y] = R.tileCenter(i);
    if (!exp(i)) continue;
    if (tl.t === 'forest') A.forest(ctx, x, y, tl.cl, tl.v);
    if (tl.t === 'mountain') A.mountain(ctx, x, y, tl.cl, tl.v);
    if (tl.res && !tl.bld) A.resource(ctx, x, y, tl.res, tl.cl, tl.v, tl.t);
    if (tl.bld) { const o = TS.tileOwner(st, i); A.building(ctx, x, y, tl.bld, tl.t, tl.cl, o >= 0 ? TS.tribe(st, o).color : '#bbb', tl.lvl); }
    if (tl.ruin) A.ruin(ctx, x, y, tl.t);
    if (tl.city != null) { const cc = st.cities[tl.city]; A.city(ctx, x, y, cc, cc.owner >= 0 ? TS.tribe(st, cc.owner).color : '#aaa', cc.owner >= 0 ? TS.tribe(st, cc.owner).id : null); }
    const u = unitsByTile.get(i);
    if (u && !movingIds.has(u.id)) R.drawUnit(ctx, u, now);
    R.ghosts.forEach(gh => { if (gh.i === i) R.drawGhost(ctx, gh, now); });
  }
  // unidades en movimiento por encima
  st.units.forEach(u => { if (u.hp > 0 && movingIds.has(u.id)) R.drawUnit(ctx, u, now); });
  // nubes
  for (const i of order) if (!exp(i)) { const [x, y] = R.tileCenter(i); A.cloud(ctx, x, y, st.tiles[i].v); }

  // pasada D: etiquetas, barras y efectos
  for (const i of order) {
    const tl = st.tiles[i];
    if (tl.city != null && exp(i)) R.drawCityLabel(ctx, st.cities[tl.city]);
  }
  st.units.forEach(u => { if (u.hp > 0 && exp(u.i) && TS.canSeeUnit(st, u, V)) R.drawUnitBadge(ctx, u, now); });
  R.drawPreview(ctx, now);
  R.drawEffects(ctx, now);
};

R.drawPreview = function (ctx, now) {
  for (const [i, c] of R.hl.preview) {
    const u = TS.unitAt(R.st, i); if (!u) continue;
    const [x, y] = R.unitDrawPos(u, now);
    const txt = c.kill ? '✝ ' + c.dmg : '-' + c.dmg + (c.ret ? '  ↩' + c.ret : '');
    ctx.font = '900 10px ui-rounded, system-ui, sans-serif';
    const w = ctx.measureText(txt).width + 12, by = y - 54 + Math.sin(now / 300) * 1.5;
    roundRect(ctx, x - w / 2, by - 8, w, 16, 8, c.kill ? '#e0413a' : 'rgba(20,28,48,0.92)');
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, by + 0.5);
  }
};

R.drawTerritory = function (ctx, order, exp) {
  const st = R.st, n = st.n;
  const w = A.TW / 2, h = A.TH / 2;
  for (const i of order) {
    if (!exp(i)) continue;
    const o = TS.tileOwner(st, i);
    if (o < 0) continue;
    const col = TS.tribe(st, o).color;
    const [x, y0] = R.tileCenter(i);
    const y = TS.isLand(st, i) ? y0 - A.LH : y0;
    A.diamond(ctx, x, y, w, h, A.rgba(col, 0.1));
    const tx = i % n, ty = Math.floor(i / n);
    const other = (dx, dy) => { const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) return true; return TS.tileOwner(st, ny * n + nx) !== o; };
    ctx.strokeStyle = A.shade(col, 0.25); ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    const k = 0.9;
    if (other(1, 0)) { ctx.moveTo(x + w * k, y); ctx.lineTo(x, y + h * k); }
    if (other(0, 1)) { ctx.moveTo(x, y + h * k); ctx.lineTo(x - w * k, y); }
    if (other(-1, 0)) { ctx.moveTo(x - w * k, y); ctx.lineTo(x, y - h * k); }
    if (other(0, -1)) { ctx.moveTo(x, y - h * k); ctx.lineTo(x + w * k, y); }
    ctx.stroke();
  }
};

R.drawHighlights = function (ctx, now) {
  const st = R.st, w = A.TW / 2, h = A.TH / 2;
  const pulse = 0.5 + 0.5 * Math.sin(now / 260);
  if (R.sel) {
    const [x, y] = R.tileTopY(R.sel.i);
    A.diamond(ctx, x, y, w * 0.96, h * 0.96, null, `rgba(255,255,255,${0.55 + pulse * 0.45})`, 3);
  }
  for (const [i] of R.hl.move) {
    const [x, y] = R.tileTopY(i);
    A.diamond(ctx, x, y, w * 0.9, h * 0.9, 'rgba(255,255,255,0.18)');
    A.ellipse(ctx, x, y, 7, 3.6, 'rgba(255,255,255,0.85)');
  }
  for (const i of R.hl.attack) {
    const [x, y] = R.tileTopY(i);
    A.diamond(ctx, x, y, w * 0.9, h * 0.9, `rgba(240,70,60,${0.25 + pulse * 0.2})`, 'rgba(255,90,80,0.95)', 2.5);
  }
  for (const i of R.hl.convert) {
    const [x, y] = R.tileTopY(i);
    A.diamond(ctx, x, y, w * 0.9, h * 0.9, `rgba(170,90,255,${0.25 + pulse * 0.2})`, 'rgba(190,120,255,0.95)', 2.5);
  }
  void st;
};

R.drawUnit = function (ctx, u, now) {
  const st = R.st, V = R.viewer;
  if (!TS.canSeeUnit(st, u, V)) return;
  const [x, y] = R.unitDrawPos(u, now);
  const tr = TS.tribe(st, u.owner);
  const face = R.face.get(u.id) || (u.owner % 2 ? -1 : 1);
  ctx.save();
  const mine = u.owner === st.current && st.players[u.owner].human;
  const spent = mine && !TS.canMove(st, u) && !TS.canAttack(st, u) && !TS.canCapture(st, u) && !TS.canExplore(st, u);
  if (spent) ctx.globalAlpha = 0.62;
  if (u.type === 'cloak' && TS.isHiddenFrom(st, u, (u.owner + 1) % st.players.length)) ctx.globalAlpha *= 0.7;
  const fl = R.anims.find(a => a.kind === 'flash' && a.u === u.id && now >= a.t0);
  A.unit(ctx, x, y, u.type, u.naval, tr.id, tr.color, face, 1);
  if (fl) { const k = (now - fl.t0) / fl.dur; ctx.globalAlpha = (1 - k) * 0.7; ctx.globalCompositeOperation = 'lighter'; A.unit(ctx, x, y, u.type, u.naval, tr.id, '#ffffff', face, 1); }
  ctx.restore();
};
R.drawGhost = function (ctx, gh, now) {
  const k = (now - gh.t0) / gh.dur;
  ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k);
  const [x, y] = gh.pos;
  A.unit(ctx, x, y - k * 10, gh.type, gh.naval, gh.tribe, gh.color, gh.face, 1);
  ctx.restore();
};

R.drawUnitBadge = function (ctx, u, now) {
  const st = R.st;
  const [x, y] = R.unitDrawPos(u, now);
  const tr = TS.tribe(st, u.owner);
  const bx = x - 15, by = y - 2;
  A.circ(ctx, bx, by, 7.2, '#ffffff');
  A.circ(ctx, bx, by, 6, tr.color);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 8px ui-rounded, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(u.hp), bx, by + 0.5);
  if (u.vet) { ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 8px system-ui'; ctx.fillText('★', bx, by - 10); }
  // indicadores de acción para el jugador actual
  if (u.owner === st.current && st.players[u.owner].human) {
    let mark = null;
    if (TS.canCapture(st, u)) mark = '⚑'; else if (TS.canExplore(st, u)) mark = '?';
    if (mark) {
      const bob = Math.sin(now / 220) * 2;
      A.circ(ctx, x, y - 44 + bob, 7, '#fff');
      ctx.fillStyle = '#e0413a'; ctx.font = 'bold 9px system-ui'; ctx.fillText(mark, x, y - 43.5 + bob);
    }
  }
};

R.drawCityLabel = function (ctx, c) {
  const st = R.st;
  const [x, y] = R.tileCenter(c.i);
  const col = c.owner >= 0 ? TS.tribe(st, c.owner).color : '#7d7466';
  const name = c.owner >= 0 ? c.name : 'Aldea';
  ctx.font = 'bold 9px ui-rounded, system-ui, sans-serif';
  const tw = ctx.measureText(name).width;
  const ly = y + 17;
  const pw = tw + (c.owner >= 0 ? 22 : 12);
  roundRect(ctx, x - pw / 2, ly - 7, pw, 14, 7, A.shade(col, -0.15));
  roundRect(ctx, x - pw / 2, ly - 8, pw, 14, 7, col);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (c.owner >= 0) {
    ctx.fillText(name, x + 6, ly - 0.5);
    A.circ(ctx, x - pw / 2 + 7, ly - 1, 5.2, '#fff');
    ctx.fillStyle = col; ctx.font = 'bold 7.5px system-ui'; ctx.fillText(String(c.level), x - pw / 2 + 7, ly - 0.5);
    if (c.capital) { ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 8px system-ui'; ctx.fillText('♛', x - pw / 2 + 7, ly - 10); }
    // progreso de población
    const need = TS.popNeeded(c), seg = Math.min(need, 9), bw = Math.min(pw - 6, seg * 7);
    const sx = x - bw / 2, sy = ly + 7;
    for (let k = 0; k < seg; k++) {
      const filled = k < Math.round(c.pop * seg / need);
      roundRect(ctx, sx + k * (bw / seg) + 0.6, sy, bw / seg - 1.2, 3.4, 1.5, filled ? '#ffffff' : 'rgba(0,0,0,0.35)');
    }
  } else ctx.fillText(name, x, ly - 0.5);
};
function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
R.roundRect = roundRect;

R.drawEffects = function (ctx, now) {
  // proyectiles
  R.projectiles.forEach(p => {
    const k = (now - p.t0) / p.dur;
    const x = p.fx + (p.tx - p.fx) * k, y = p.fy + (p.ty - p.fy) * k - Math.sin(k * Math.PI) * p.arc;
    if (p.kind === 'stone') { A.circ(ctx, x, y, 3.5, '#6c7783'); A.circ(ctx, x - 1, y - 1, 1.5, '#9aa3ad'); }
    else if (p.kind === 'bolt') { A.circ(ctx, x, y, 3, '#9af0ff'); A.circ(ctx, x, y, 6, 'rgba(154,240,255,0.3)'); }
    else {
      const dx = p.tx - p.fx, dy = (p.ty - p.fy) - Math.cos(k * Math.PI) * p.arc * Math.PI;
      const a = Math.atan2(dy, dx);
      ctx.strokeStyle = '#5a3d26'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 7, y - Math.sin(a) * 7); ctx.lineTo(x, y); ctx.stroke();
    }
  });
  // partículas
  R.particles.forEach(p => {
    const k = (now - p.t0) / p.life;
    const x = p.x + p.vx * k * p.life / 16, y = p.y + p.vy * k * p.life / 16 + (p.g || 0) * k * k * 40;
    ctx.globalAlpha = Math.max(0, 1 - k);
    if (p.star) { ctx.fillStyle = p.color; ctx.font = `bold ${p.size * 2}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('★', x, y); }
    else A.circ(ctx, x, y, p.size * (1 - k * 0.5), p.color);
  });
  ctx.globalAlpha = 1;
  // textos flotantes
  R.floaters.forEach(f => {
    const k = (now - f.t0) / f.dur;
    const y = f.y - k * 26;
    ctx.globalAlpha = k < 0.75 ? 1 : (1 - k) * 4;
    ctx.font = `900 ${f.size || 14}px ui-rounded, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
  });
  ctx.globalAlpha = 1;
};

/* ---------- API de efectos ---------- */
R.floatText = function (i, text, color, delay = 0, size) {
  const [x, y] = R.tileTopY(i);
  R.floaters.push({ x, y: y - 30, text, color, t0: performance.now() + delay, dur: 1100, size });
  R.dirty = true;
};
R.burst = function (i, color, count = 14, opts = {}) {
  const [x, y] = R.tileTopY(i), t0 = performance.now() + (opts.delay || 0);
  for (let k = 0; k < count; k++) {
    const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * (opts.speed || 1.4);
    R.particles.push({ x, y: y - (opts.up || 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - (opts.rise || 0.6), life: opts.life || 700, t0, color: Array.isArray(color) ? color[k % color.length] : color, size: opts.size || 2.6, g: opts.g, star: opts.star });
  }
  R.dirty = true;
};

/* ---------- iconos (para la interfaz) ---------- */
const iconCache = new Map();
R.icon = function (key, size = 56, extra) {
  const ck = key + '|' + size + '|' + (extra || '');
  if (iconCache.has(ck)) return iconCache.get(ck);
  const c = document.createElement('canvas');
  const d = Math.min(3, window.devicePixelRatio || 1);
  c.width = c.height = size * d;
  const ctx = c.getContext('2d');
  ctx.scale(d * size / 64, d * size / 64);
  ctx.lineJoin = 'round';
  const [kind, id] = key.split(':');
  const color = extra || '#3d7be0';
  const tribe = (TS.TRIBES.find(t => t.color === color) || TS.TRIBES[0]).id;
  if (kind === 'u') {
    const naval = TS.UNITS[id] && TS.UNITS[id].naval ? id : null;
    const sc = id === 'giant' ? 0.85 : naval ? 1.25 : 1.45;
    A.unit(ctx, naval ? 30 : 32, naval ? 44 : 56, id, naval, tribe, color, 1, sc * (id === 'giant' ? 0.75 : 1));
  } else if (kind === 'r') {
    const t = TS.RESOURCES[id].terrain[0];
    ctx.save(); ctx.translate(32, 40); ctx.scale(1.15, 1.15);
    A.tileTop(ctx, 0, 0, t, 1, 7, true);
    if (t === 'mountain') A.mountain(ctx, 0, 0, 1, 3);
    A.resource(ctx, id === 'fruit' || id === 'ore' ? -12 : id === 'animal' ? -2 : 0, 0, id, 1, 3, t);
    ctx.restore();
  } else if (kind === 'b') {
    const map = { farm: 'field', mine: 'mountain', lumber: 'forest', port: 'water', windmill: 'field', forge: 'field', sawmill: 'field', market: 'field', temple: 'field', mtemple: 'mountain', ftemple: 'forest', wtemple: 'water', road: 'field' };
    const t = map[id] || 'field';
    ctx.save(); ctx.translate(32, 42); ctx.scale(0.95, 0.95);
    A.tileTop(ctx, 0, 0, t, 0, 11, true);
    if (t === 'mountain' && id !== 'mine') A.mountain(ctx, 0, 0, 0, 2);
    if (id === 'mine') A.mountain(ctx, 0, 0, 0, 2);
    if (id === 'road') A.road(ctx, 0, 0, true, [[1, 0], [-1, 0]]);
    else if (id.startsWith('m_')) A.monument(ctx, 0, -A.LH + 4, id, color);
    else A.building(ctx, id === 'mine' ? -6 : 0, 0, id, t, 0, color, id === 'windmill' || id === 'forge' || id === 'sawmill' ? 0 : 2);
    ctx.restore();
  } else if (kind === 't') {
    ctx.save(); ctx.translate(32, 42); ctx.scale(1.05, 1.05);
    A.tileTop(ctx, 0, 0, id, 0, 5, true);
    if (id === 'forest') A.forest(ctx, 0, 0, 0, 5);
    if (id === 'mountain') A.mountain(ctx, 0, 0, 0, 2);
    ctx.restore();
  } else if (kind === 'a') {
    ctx.save(); ctx.translate(32, 42);
    if (id === 'burn') { A.tileTop(ctx, 0, 0, 'field', 1, 3, true); A.tree(ctx, -6, -8, 1, 0, 1); for (let k = 0; k < 5; k++) A.circ(ctx, -10 + k * 5, -12 - (k % 2) * 6, 4, k % 2 ? '#ff9a3c' : '#ffd36b'); }
    else if (id === 'clear') { A.tileTop(ctx, 0, 0, 'field', 0, 3, true); for (let k = 0; k < 3; k++) { A.ellipse(ctx, -6 + k * 7, -8 - k * 2, 5, 3.4, '#c9955f'); A.ellipse(ctx, -6 + k * 7, -8 - k * 2, 2, 1.4, '#8a5a32'); } }
    else if (id === 'grow') { A.tileTop(ctx, 0, 0, 'forest', 5, 3, true); A.tree(ctx, 0, -8, 1.1, 5, 1); }
    else if (id === 'destroy') { A.tileTop(ctx, 0, 0, 'field', 1, 3, true); A.isoBox(ctx, -4, -6, 8, 4, 6, '#cfc8b8', '#bdb5a3', '#948c7b'); A.poly(ctx, [4, -24, 12, -14, 6, -12, 14, -2, 2, -14, 8, -16], '#ffb040'); }
    ctx.restore();
  } else if (kind === 'relic') {
    A.relic(ctx, 32, 32, 1.6, TS.RELICS[id].icon);
  } else if (kind === 'm') {
    ctx.save(); ctx.translate(32, 52); A.monument(ctx, 0, 0, id, color); ctx.restore();
  } else if (kind === 'city') {
    ctx.save(); ctx.translate(32, 42);
    A.tileTop(ctx, 0, 0, 'field', 0, 3, true);
    A.city(ctx, 0, 0, { owner: 0, level: 3, capital: id === 'cap', wall: id === 'wall' }, color, tribe);
    ctx.restore();
  } else if (kind === 'tribe') {
    const tr = TS.TRIBES.find(t => t.id === id);
    A.circ(ctx, 32, 32, 30, tr.color); A.circ(ctx, 32, 32, 26, A.shade(tr.color, 0.12));
    A.unit(ctx, 32, 54, 'warrior', null, id, tr.color, 1, 1.35);
  }
  const url = c.toDataURL();
  iconCache.set(ck, url);
  return url;
};

})();
