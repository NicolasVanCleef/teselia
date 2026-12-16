/* TESELIA — interfaz, entrada táctil y flujo de turnos */
'use strict';
(function () {
const TS = window.TS, R = TS.R, S = TS.Sound;
const UI = TS.UI = { st: null, busy: false, settings: { sound: true, speed: 'normal' } };
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const SAVE_KEY = 'teselia.save.v1', SET_KEY = 'teselia.settings.v1';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } },
};

const ICON = {
  star: '<svg viewBox="0 0 24 24"><path fill="#f2c14e" stroke="#b8862a" stroke-width="1.2" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path stroke="#fff" stroke-width="2.6" stroke-linecap="round" d="M5 7h14M5 12h14M5 17h14"/></svg>',
  tech: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="#9af0ff"/><g stroke="#9af0ff" stroke-width="2" fill="none"><circle cx="12" cy="12" r="8.5" stroke-dasharray="3 3"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/></g></svg>',
  next: '<svg viewBox="0 0 24 24"><path fill="#4a3200" d="M7 4l12 8-12 8z"/></svg>',
  close: '✕',
};
const starTxt = n => `${n}<span style="color:#f2c14e">★</span>`;

/* =================== arranque =================== */
UI.init = function () {
  try { Object.assign(UI.settings, JSON.parse(store.get(SET_KEY) || '{}')); } catch (e) { /* nada */ }
  S.on = UI.settings.sound;
  R.init($('#map'));
  $('#btnMenu').innerHTML = ICON.menu;
  $('#btnTech').innerHTML = ICON.tech;
  $('#hStarIcon').innerHTML = ICON.star;
  $('#btnMenu').onclick = () => { S.play('tap'); UI.gameMenu(); };
  $('#btnTech').onclick = () => { S.play('tap'); UI.techTree(); };
  $('#btnEnd').onclick = () => UI.endTurn();
  $('#btnNext').onclick = () => UI.nextUnit();
  UI.bindInput();
  document.addEventListener('visibilitychange', () => { if (document.hidden) UI.save(); });
  document.addEventListener('pointerdown', () => S.unlock(), { once: false });
  UI.showMain();
};

/* =================== entrada =================== */
UI.bindInput = function () {
  const cv = $('#map');
  const pts = new Map();
  let start = null, moved = false, pinch = null, lastTap = 0;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y, t: performance.now() }; moved = false; }
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: R.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: R.cam.x, cy: R.cam.y };
      moved = true;
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const z = Math.max(0.35, Math.min(2.6, pinch.z * d / pinch.d));
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // mantener fijo el punto medio
      const wx = (pinch.mx - R.W / 2) / pinch.z + pinch.cx, wy = (pinch.my - R.H / 2) / pinch.z + pinch.cy;
      R.cam.z = z; R.cam.x = wx - (mx - R.W / 2) / z; R.cam.y = wy - (my - R.H / 2) / z;
      R.clampCam(); R.dirty = true;
    } else if (pts.size === 1 && start) {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) > 8) moved = true;
      if (moved) { R.cam.x = start.cx - dx / R.cam.z; R.cam.y = start.cy - dy / R.cam.z; R.clampCam(); R.dirty = true; }
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 0) {
      if (!moved && start && performance.now() - start.t < 600) {
        const now = performance.now();
        if (now - lastTap > 120) UI.onTap(e.clientX, e.clientY);
        lastTap = now;
      }
      start = null;
    } else if (pts.size === 1) {
      const p = [...pts.values()][0];
      start = { x: p.x, y: p.y, cx: R.cam.x, cy: R.cam.y, t: 0 };
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const f = Math.exp(-e.deltaY * 0.0015);
    const [wx, wy] = R.toWorld(e.clientX, e.clientY);
    R.cam.z = Math.max(0.35, Math.min(2.6, R.cam.z * f));
    R.cam.x = wx - (e.clientX - R.W / 2) / R.cam.z; R.cam.y = wy - (e.clientY - R.H / 2) / R.cam.z;
    R.clampCam(); R.dirty = true;
  }, { passive: false });
};

const human = () => UI.st && !UI.st.over && UI.st.players[UI.st.current].human && !UI.busy;
const me = () => UI.st.current;

UI.onTap = function (sx, sy) {
  const st = UI.st;
  if (!st || UI.mode !== 'game') return;
  const i = R.pick(sx, sy);
  if (i < 0) { UI.deselect(); return; }
  const V = R.viewer;
  if (!TS.explored(st, V, i)) { UI.deselect(); return; }
  const sel = R.sel;
  const unit = TS.unitAt(st, i);
  const visUnit = unit && TS.canSeeUnit(st, unit, V) ? unit : null;
  if (human() && sel && sel.kind === 'unit') {
    const su = TS.unitById(st, sel.u);
    if (su && su.owner === me()) {
      if (R.hl.attack.has(i) && visUnit) { UI.doAttack(su, visUnit); return; }
      if (R.hl.convert.has(i) && visUnit) { TS.convert(st, su, visUnit); UI.after(); return; }
      if (R.hl.move.has(i)) { UI.doMove(su, i); return; }
    }
  }
  // ciclar: unidad -> casilla/ciudad
  if (sel && sel.i === i) {
    if (sel.kind === 'unit') { UI.select(i, st.tiles[i].city != null ? 'city' : 'tile'); return; }
    if (visUnit && sel.kind !== 'unit') { UI.select(i, 'unit'); return; }
    UI.deselect(); return;
  }
  if (visUnit) UI.select(i, 'unit');
  else if (st.tiles[i].city != null) UI.select(i, 'city');
  else UI.select(i, 'tile');
};

UI.select = function (i, kind) {
  const st = UI.st;
  S.play('select');
  R.sel = { kind, i, u: kind === 'unit' ? (TS.unitAt(st, i) || {}).id : null };
  UI.updateHighlights();
  UI.renderPanel();
  R.dirty = true;
};
UI.deselect = function () {
  R.sel = null; UI.clearHL(); UI.closePanel(); R.dirty = true;
};
UI.clearHL = function () { R.hl.move = new Map(); R.hl.attack = new Set(); R.hl.convert = new Set(); R.hl.preview = new Map(); };
UI.updateHighlights = function () {
  const st = UI.st; UI.clearHL();
  const sel = R.sel;
  if (!sel || sel.kind !== 'unit' || !human()) return;
  const u = TS.unitById(st, sel.u);
  if (!u || u.owner !== me()) return;
  if (TS.canMove(st, u)) R.hl.move = TS.moveRange(st, u);
  TS.attackTargets(st, u).forEach(o => { R.hl.attack.add(o.i); R.hl.preview.set(o.i, TS.calcCombat(st, u, o)); });
  TS.convertTargets(st, u).forEach(o => R.hl.convert.add(o.i));
};

/* =================== acciones del jugador =================== */
UI.doMove = function (u, i) {
  TS.moveUnit(UI.st, u, i);
  R.sel = { kind: 'unit', i: u.i, u: u.id };
  UI.after();
};
UI.doAttack = function (u, d) {
  TS.attack(UI.st, u, d);
  if (u.hp > 0) R.sel = { kind: 'unit', i: u.i, u: u.id }; else R.sel = null;
  UI.after();
};
UI.after = function () {
  const st = UI.st;
  UI.drain(st.events.splice(0));
  if (R.sel && R.sel.kind === 'unit' && !TS.unitById(st, R.sel.u)) R.sel = null;
  UI.updateHighlights();
  UI.renderPanel();
  UI.refreshHUD();
  UI.saveSoon();
  R.dirty = true;
  // recompensas pendientes
  const pl = st.players[st.current];
  if (pl.human && !st.over) {
    if (pl.pendingLevels.length) setTimeout(() => UI.levelReward(), 650);
    else if (pl.pendingRuin) setTimeout(() => UI.ruinPick(), 500);
  }
  if (st.over) setTimeout(() => UI.gameOver(), 1200);
};

/* =================== eventos -> animaciones =================== */
UI.drain = function (events, fast) {
  const st = UI.st, V = R.viewer, now = performance.now();
  const spd = fast ? 0.55 : 1;
  let t = now, end = now;
  const seen = i => i == null || V < 0 || TS.explored(st, V, i);
  const relevant = ev => ev.p === V || ev.owner === V;
  for (const ev of events) {
    switch (ev.t) {
      case 'move': {
        if (!ev.path.some(seen)) break;
        const u = TS.unitById(st, ev.u);
        const pts = ev.path.map((i, k) => R.unitRest(i, k === ev.path.length - 1 ? !!ev.naval : (k === 0 ? ev.wasNaval : !TS.isLand(st, i))));
        const dur = Math.min(700, 120 * (pts.length - 1)) * spd;
        R.anims.push({ kind: 'move', u: ev.u, pts, t0: t, dur });
        const dx = pts[pts.length - 1][0] - pts[0][0];
        if (u && Math.abs(dx) > 1) R.face.set(u.id, dx > 0 ? 1 : -1);
        setTimeout(() => S.play('move'), t - now);
        t += dur; end = Math.max(end, t);
        break;
      }
      case 'attack': {
        if (!seen(ev.ai) && !seen(ev.di)) break;
        const [ax, ay] = R.unitRest(ev.ai, false), [dx, dy] = R.unitRest(ev.di, false);
        R.face.set(ev.a, dx >= ax ? 1 : -1);
        const hitT = t + (ev.ranged ? 380 : 200) * spd;
        if (ev.ranged) {
          const kind = ev.atype === 'catapult' ? 'stone' : ev.atype === 'mindbender' ? 'bolt' : 'arrow';
          R.projectiles.push({ fx: ax, fy: ay - 18, tx: dx, ty: dy - 14, t0: t, dur: 380 * spd, arc: kind === 'stone' ? 50 : 26, kind });
          setTimeout(() => S.play(kind === 'stone' ? 'attack' : 'arrow'), t - now);
        } else if (ev.moveIn < 0) {
          R.anims.push({ kind: 'lunge', u: ev.a, tx: dx, ty: dy, t0: t, dur: 360 * spd });
          setTimeout(() => S.play('attack'), t - now + 120);
        } else setTimeout(() => S.play('attack'), t - now + 120);
        R.anims.push({ kind: 'flash', u: ev.d, t0: hitT, dur: 260 });
        setTimeout(() => { R.floatText(ev.di, '-' + ev.dmg, '#ff6a5e'); S.play('hit'); }, hitT - now);
        if (ev.ret > 0) {
          R.anims.push({ kind: 'flash', u: ev.a, t0: hitT + 250 * spd, dur: 260 });
          setTimeout(() => R.floatText(ev.ai, '-' + ev.ret, '#ff9a5e'), hitT + 250 * spd - now);
        }
        t = hitT + (ev.ret ? 300 : 120) * spd;
        if (ev.moveIn >= 0) {
          const pts = [R.unitRest(ev.ai, false), R.unitRest(ev.di, false)];
          R.anims.push({ kind: 'move', u: ev.a, pts, t0: t, dur: 180 * spd });
          t += 180 * spd;
        }
        end = Math.max(end, t + 150);
        break;
      }
      case 'die': {
        if (!seen(ev.i)) break;
        const tr = TS.tribe(st, ev.owner);
        const delay = Math.max(0, t - now - (ev.disband ? 0 : 60));
        setTimeout(() => {
          R.ghosts.push({ i: ev.i, pos: R.unitRest(ev.i, !!ev.naval), type: ev.type || 'warrior', naval: ev.naval, tribe: tr.id, color: tr.color, face: R.face.get(ev.u) || 1, t0: performance.now(), dur: 650 });
          R.burst(ev.i, ['#ffffff', '#c9d6e3', tr.color], 12, { rise: 0.9 });
          if (!ev.quiet) S.play('die');
          R.dirty = true;
        }, delay);
        end = Math.max(end, t + 500);
        break;
      }
      case 'spawn': case 'train': {
        const u = TS.unitById(st, ev.u);
        if (!u || !seen(u.i)) break;
        if (ev.t === 'train') { R.burst(u.i, ['#fff', TS.tribe(st, u.owner).color, '#f2c14e'], 16, { star: false }); S.play('train'); }
        end = Math.max(end, t + 250);
        break;
      }
      case 'capture': {
        const c = st.cities[ev.c];
        if (!seen(c.i)) break;
        const col = TS.tribe(st, ev.p).color;
        setTimeout(() => { R.burst(c.i, [col, '#ffffff', '#f2c14e', A_shade(col)], 34, { speed: 2.2, life: 1000, size: 3, g: 1, rise: 1.4 }); S.play('capture'); }, t - now);
        R.floatText(c.i, ev.village ? '¡Nueva ciudad!' : '¡Capturada!', '#ffffff', t - now, 13);
        if (ev.p === V) UI.toast(ev.village ? `Fundaste ${c.name}` : `¡Conquistaste ${c.name}!`, R.icon('city:x', 56, col));
        else if (ev.from === V) UI.toast(`${TS.tribe(st, ev.p).name} tomó ${c.name}`, R.icon('city:x', 56, col), true);
        t += 500 * spd; end = Math.max(end, t + 300);
        break;
      }
      case 'levelup': {
        const c = st.cities[ev.c];
        if (!seen(c.i)) break;
        setTimeout(() => { R.burst(c.i, ['#f2c14e', '#fff3c4'], 18, { star: true, size: 4, life: 1100, rise: 1.2 }); if (c.owner === V) S.play('level'); }, t - now + 150);
        R.floatText(c.i, 'Nivel ' + ev.level, '#ffe27a', t - now + 150, 13);
        end = Math.max(end, t + 600);
        break;
      }
      case 'pop': {
        const c = st.cities[ev.c];
        if (c.owner === V && seen(c.i)) R.floatText(c.i, '+' + ev.n + ' 👤', '#c9f2ff', t - now + 80, 12);
        break;
      }
      case 'tech':
        if (ev.p === V) { UI.toast(`Aprendiste ${TS.TECHS[ev.tech].name}`, R.icon(TS.TECHS[ev.tech].icon, 56, TS.tribe(st, ev.p).color)); S.play('tech'); }
        break;
      case 'build': {
        if (!seen(ev.i)) break;
        setTimeout(() => { R.burst(ev.i, ['#e8dcc2', '#c9b48e', '#ffffff'], 12, { rise: 0.5, speed: 1 }); S.play('build'); }, t - now);
        end = Math.max(end, t + 300);
        break;
      }
      case 'heal': {
        const u = TS.unitById(st, ev.u);
        if (u && seen(u.i)) { R.floatText(u.i, '+' + ev.amt, '#7dffa0', t - now); R.burst(u.i, ['#7dffa0', '#ffffff'], 10, { rise: 1.2, speed: 0.6 }); S.play('heal'); }
        break;
      }
      case 'convert': {
        const u = TS.unitById(st, ev.u), o = TS.unitById(st, ev.o);
        if (!u || !o || (!seen(u.i) && !seen(o.i))) break;
        const [ax, ay] = R.unitRest(u.i), [dx, dy] = R.unitRest(o.i);
        R.projectiles.push({ fx: ax, fy: ay - 26, tx: dx, ty: dy - 14, t0: t, dur: 350, arc: 10, kind: 'bolt' });
        R.anims.push({ kind: 'flash', u: o.id, t0: t + 350, dur: 400 });
        setTimeout(() => R.burst(o.i, ['#c9a2ff', '#9af0ff', '#fff'], 18), t - now + 350);
        if (ev.from === V) UI.toast('¡Un místico convirtió a una de tus unidades!', R.icon('u:mindbender', 56, TS.tribe(st, u.owner).color), true);
        t += 500; end = Math.max(end, t);
        break;
      }
      case 'infiltrate': {
        if (seen(ev.i)) { R.burst(ev.i, ['#3b2f4a', '#9b59d6', '#fff'], 20); R.floatText(ev.i, '+' + ev.gain + '★', '#f2c14e', t - now); }
        const c = st.cities[ev.c];
        if (c.owner === V) UI.toast(`¡Infiltración en ${c.name}! Perdiste estrellas.`, R.icon('u:cloak', 56, '#3b2f4a'), true);
        end = Math.max(end, t + 500);
        break;
      }
      case 'stars': if (ev.p === V) { R.floatText(ev.i, '+' + ev.amt + '★', '#f2c14e', t - now, 15); S.play('coin'); } break;
      case 'relic': if (ev.p === V) { UI.toast(`Reliquia: ${TS.RELICS[ev.relic].name}`, R.icon('relic:' + ev.relic, 56)); S.play('relic'); } break;
      case 'monument': if (ev.p === V) { UI.toast(`¡Monumento disponible: ${TS.MONUMENTS[ev.m].name}!`, R.icon('m:' + ev.m, 56, TS.tribe(st, ev.p).color)); S.play('relic'); } break;
      case 'vet': { const u = TS.unitById(st, ev.u); if (u && seen(u.i)) R.floatText(u.i, '¡Veterano!', '#f2c14e', t - now + 300, 12); break; }
      case 'upgrade': { const u = TS.unitById(st, ev.u); if (u && seen(u.i)) { R.burst(u.i, ['#fff', '#9af0ff'], 14); S.play('build'); } break; }
      case 'explorer': {
        if (ev.p !== V) break;
        ev.path.forEach((i, k) => setTimeout(() => R.burst(i, ['#f3e6c4', '#ffffff'], 5, { speed: 0.5, life: 500 }), k * 70));
        UI.toast('Un explorador recorre la región', R.icon('u:explorer', 56, TS.tribe(st, ev.p).color));
        end = Math.max(end, t + ev.path.length * 70);
        break;
      }
      case 'eliminated': UI.toast(`${st.players[ev.p].name} fue eliminada`, R.icon('tribe:' + st.players[ev.p].tribe, 56), ev.p === V); break;
      case 'reward': break;
    }
    void relevant;
  }
  R.dirty = true;
  return new Promise(res => setTimeout(res, Math.max(0, end - now)));
};
function A_shade(c) { return TS.Art.shade(c, 0.4); }

/* =================== HUD =================== */
UI.refreshHUD = function () {
  const st = UI.st; if (!st) return;
  const V = R.viewer >= 0 ? R.viewer : 0;
  const pl = st.players[V];
  const tr = TS.tribe(st, V);
  $('#hStars').textContent = pl.stars;
  $('#hIncome').textContent = '+' + TS.income(st, V);
  $('#hTurn').textContent = st.mode === 'perfection' ? `Turno ${st.turn}/${TS.MAX_TURNS}` : `Turno ${st.turn}`;
  $('#tribeBadge').style.backgroundImage = `url(${R.icon('tribe:' + tr.id, 80)})`;
  $('#hScoreBox').textContent = TS.score(st, V).toLocaleString('es') + ' pts';
  const rb = $('#relicBar'); rb.innerHTML = '';
  pl.relics.forEach(r => { const im = el('img'); im.src = R.icon('relic:' + r, 60); im.onclick = () => UI.toast(`${TS.RELICS[r].name}: ${TS.RELICS[r].desc}`, im.src); rb.appendChild(im); });
  const isHuman = st.players[st.current].human && !UI.busy && !st.over;
  const be = $('#btnEnd');
  be.classList.toggle('wait', !isHuman);
  be.innerHTML = isHuman ? `${ICON.next}<span>Terminar</span>` : `<div class="spin"></div><span>${TS.tribe(st, st.current).name}</span>`;
  // botón de próxima unidad
  const idle = isHuman ? UI.idleUnits() : [];
  const bn = $('#btnNext');
  bn.classList.toggle('hidden', !idle.length);
  if (idle.length) bn.innerHTML = `<img src="${R.icon('u:' + idle[0].type, 56, tr.color)}"><span>${idle.length}</span>`;
};
UI.idleUnits = function () {
  const st = UI.st, p = st.current;
  return TS.unitsOf(st, p).filter(u => TS.canCapture(st, u) || TS.canExplore(st, u) || (TS.canMove(st, u) && TS.moveRange(st, u).size) || TS.attackTargets(st, u).length);
};
UI.nextUnit = function () {
  const list = UI.idleUnits(); if (!list.length) return;
  const cur = R.sel && R.sel.kind === 'unit' ? list.findIndex(u => u.id === R.sel.u) : -1;
  const u = list[(cur + 1) % list.length];
  R.centerOn(u.i, true);
  UI.select(u.i, 'unit');
};

/* =================== panel inferior =================== */
UI.closePanel = function () { $('#panel').classList.remove('open'); document.body.classList.remove('sheet-open'); };
UI.openPanel = function () {
  const p = $('#panel'); p.classList.add('open'); document.body.classList.add('sheet-open');
  requestAnimationFrame(() => document.body.style.setProperty('--sheet-h', p.offsetHeight + 'px'));
};
UI.renderPanel = function () {
  const st = UI.st, sel = R.sel, p = $('#panel');
  if (!sel) { UI.closePanel(); return; }
  p.innerHTML = '';
  if (sel.kind === 'unit') { const u = TS.unitById(st, sel.u); if (!u) { UI.closePanel(); return; } UI.panelUnit(p, u); }
  else if (sel.kind === 'city') UI.panelCity(p, TS.cityAt(st, sel.i));
  else UI.panelTile(p, sel.i);
  UI.openPanel();
};
function header(img, title, sub) {
  const h = el('div', 'ph');
  h.innerHTML = `<img src="${img}"><div class="t"><h3>${title}</h3><div class="sub">${sub}</div></div>`;
  const x = el('button', 'x', ICON.close); x.onclick = () => UI.deselect();
  h.appendChild(x);
  return h;
}
function card(img, name, cost, opts = {}) {
  const c = el('button', 'card' + (opts.cls ? ' ' + opts.cls : ''));
  c.innerHTML = `<img src="${img}"><div class="n">${name}</div>${cost != null ? `<div class="c">${cost}★</div>` : ''}${opts.why ? `<div class="why">${opts.why}</div>` : ''}`;
  if (opts.onclick) c.onclick = opts.onclick;
  return c;
}
const skName = { dash: 'Embestida', escape: 'Huida', persist: 'Persistencia', fortify: 'Fortificar', convert: 'Convertir', heal: 'Sanar', hide: 'Sigilo', infiltrate: 'Infiltrar', sneak: 'Escurridizo', carry: 'Transporte' };
const skDesc = { dash: 'Puede atacar después de moverse', escape: 'Puede moverse después de atacar', persist: 'Ataca otra vez si derrota a alguien', fortify: 'Bonus de defensa en ciudades y terreno', convert: 'Convierte enemigos adyacentes', heal: 'Cura a los aliados vecinos', hide: 'Invisible si no hay enemigos al lado', infiltrate: 'Sabotea ciudades enemigas', sneak: 'Ignora las zonas de control', carry: 'Transporta una unidad' };

UI.panelUnit = function (p, u) {
  const st = UI.st, s = TS.unitStats(st, u), tr = TS.tribe(st, u.owner);
  const nm = u.naval ? `${TS.UNITS[u.naval].name} (${TS.UNITS[u.type].name})` : TS.UNITS[u.type].name;
  const own = u.owner === me() && human();
  p.appendChild(header(R.icon('u:' + (u.naval || u.type), 64, tr.color), nm + (u.vet ? ' ★' : ''), `${tr.name}${u.kills ? ' · ' + u.kills + ' derrotas' : ''}`));
  const ch = el('div', 'chips');
  ch.innerHTML = `<span class="chip">❤️ ${u.hp}/${s.maxhp}</span><span class="chip">⚔️ ${fmt(s.atk)}</span><span class="chip">🛡️ ${fmt(s.def)}${TS.defenseBonus(st, u) > 1 ? ' ×' + TS.defenseBonus(st, u) : ''}</span><span class="chip">👣 ${s.mov}</span><span class="chip">🎯 ${s.rng}</span>`;
  s.sk.forEach(k => { const c = el('span', 'chip sk', skName[k]); c.onclick = () => UI.toast(`${skName[k]}: ${skDesc[k]}`); ch.appendChild(c); });
  p.appendChild(ch);
  if (!own) { if (u.owner !== me()) p.appendChild(el('div', 'note', 'Unidad de otra tribu.')); return; }
  const row = el('div', 'row');
  const add = (img, name, cost, fn, opts = {}) => row.appendChild(card(img, name, cost, Object.assign({ onclick: fn }, opts)));
  if (TS.canCapture(st, u)) {
    const c = TS.cityAt(st, u.i);
    add(R.icon('city:x', 56, tr.color), c.owner < 0 ? 'Fundar ciudad' : 'Capturar', null, () => { TS.capture(st, u); UI.after(); }, { cls: 'hot' });
  } else {
    const c = TS.cityAt(st, u.i);
    if (c && c.owner !== u.owner && !u.naval) p.appendChild(el('div', 'note', 'Esperá al próximo turno sobre la ciudad para capturarla.'));
  }
  if (TS.canExplore(st, u)) add(R.icon('relic:compass', 56), 'Explorar ruinas', null, () => { TS.exploreRuin(st, u); UI.after(); }, { cls: 'hot' });
  TS.infiltrateTargets(st, u).forEach(c => add(R.icon('u:cloak', 56, '#3b2f4a'), 'Infiltrar ' + c.name, null, () => { TS.infiltrate(st, u, c); R.sel = null; UI.after(); }, { cls: 'hot' }));
  if (TS.canHealOthers(st, u)) add(R.icon('u:mindbender', 56, tr.color), 'Sanar aliados', null, () => { TS.healOthers(st, u); UI.after(); });
  if (TS.canRecover(st, u)) add(heartIcon(), 'Curarse', null, () => { TS.recover(st, u); UI.after(); });
  TS.upgradeOptions(st, u).forEach(k => {
    const c = TS.UNITS[k].cost, ok = st.players[u.owner].stars >= c;
    add(R.icon('u:' + k, 56, tr.color), 'Mejorar a ' + TS.UNITS[k].name, c, () => { if (TS.upgrade(st, u, k)) UI.after(); else S.play('error'); }, { cls: ok ? '' : 'off' });
  });
  if (TS.canDisband(st, u)) add(R.icon('a:destroy', 56), 'Disolver', null, () => { TS.disband(st, u); R.sel = null; UI.after(); }, { why: '+' + Math.floor(TS.UNITS[u.type].cost / 2) + '★' });
  if (row.children.length) p.appendChild(row);
  const hint = [];
  if (TS.canMove(st, u) && R.hl.move.size) hint.push('Tocá una casilla marcada para moverte');
  if (R.hl.attack.size) hint.push('tocá un enemigo en rojo para atacar');
  if (R.hl.convert.size) hint.push('tocá un enemigo violeta para convertirlo');
  if (hint.length) p.appendChild(el('div', 'note', hint.join(' · ') + '.'));
  if (!row.children.length && !hint.length) p.appendChild(el('div', 'note', 'Esta unidad ya actuó en este turno.'));
};
const fmt = n => String(n).replace('.', ',');
function heartIcon() {
  return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 54 C10 38 6 26 12 18 C18 10 28 12 32 20 C36 12 46 10 52 18 C58 26 54 38 32 54Z" fill="#ef5a4f" stroke="#a8302a" stroke-width="3"/><path d="M20 22 C23 18 27 19 28 22" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></svg>');
}

UI.panelCity = function (p, c) {
  const st = UI.st;
  if (c.owner < 0) {
    p.appendChild(header(R.icon('city:x', 64, '#9a8a6a'), 'Aldea', 'Neutral · llevá una unidad para fundar una ciudad'));
    UI.tileExtras(p, c.i);
    return;
  }
  const tr = TS.tribe(st, c.owner);
  const own = c.owner === me() && human();
  const need = TS.popNeeded(c);
  p.appendChild(header(R.icon(c.capital ? 'city:cap' : 'city:x', 64, tr.color), c.name, `${tr.name} · Nivel ${c.level}${c.capital ? ' · Capital' : ''}`));
  const ch = el('div', 'chips');
  const popbar = Array.from({ length: need }, (_, k) => `<i class="${k < c.pop ? 'f' : ''}"></i>`).join('');
  ch.innerHTML = `<span class="chip g">+${TS.cityIncome(st, c)}★ / turno</span><span class="chip">👤 <span class="pop">${popbar}</span> ${c.pop}/${need}</span><span class="chip">⚔️ ${TS.cityUnits(st, c)}/${TS.cityCap(c)} unidades</span>`;
  const extras = [c.wall && 'Muralla', c.workshop && 'Taller', c.park && 'Parque', c.border > 1 && 'Fronteras amplias'].filter(Boolean);
  extras.forEach(x => ch.appendChild(el('span', 'chip sk', x)));
  p.appendChild(ch);
  if (!own) return;
  p.appendChild(el('div', 'sec', 'Entrenar unidades'));
  const row = el('div', 'row');
  TS.TRAINABLE.forEach(type => {
    const r = TS.canTrain(st, c, type), U = TS.UNITS[type];
    const cost = TS.unitCost(st, c.owner, type);
    let why = '', cls = '';
    if (r === 'tech') { why = TS.TECHS[U.tech].name; cls = 'lock'; }
    else if (r === 'occupied') { why = 'Ciudad ocupada'; cls = 'off'; }
    else if (r === 'cap') { why = 'Sin espacio'; cls = 'off'; }
    else if (r === 'stars') { why = `Faltan ${cost - st.players[c.owner].stars}★`; cls = 'off'; }
    row.appendChild(card(R.icon('u:' + type, 56, tr.color), U.name, cost, {
      cls, why, onclick: () => {
        if (r === true) { TS.train(st, c, type); UI.after(); }
        else if (r === 'tech') { S.play('error'); UI.techTree(U.tech); }
        else { S.play('error'); UI.toast(why); }
      },
    }));
  });
  p.appendChild(row);
  const stats = TS.UNITS;
  void stats;
};

UI.panelTile = function (p, i) {
  const st = UI.st, tl = st.tiles[i];
  const T = TS.TERRAIN[tl.t];
  const o = TS.tileOwner(st, i);
  const ownerTxt = o >= 0 ? 'Territorio de ' + TS.tribe(st, o).name : 'Sin dueño';
  const resTxt = tl.res ? ' · ' + TS.RESOURCES[tl.res].name : '';
  const bldTxt = tl.bld ? ' · ' + (TS.BUILDINGS[tl.bld] || (TS.MONUMENTS[tl.bld] || {}).name) : '';
  const icon = tl.bld ? (String(tl.bld).startsWith('m_') ? R.icon('m:' + tl.bld, 64, o >= 0 ? TS.tribe(st, o).color : '#999') : R.icon('b:' + tl.bld, 64, o >= 0 ? TS.tribe(st, o).color : '#999')) : tl.res ? R.icon('r:' + tl.res, 64) : R.icon('t:' + tl.t, 64);
  p.appendChild(header(icon, T.name + resTxt + bldTxt, ownerTxt + (tl.ruin ? ' · Ruinas antiguas' : '')));
  UI.tileExtras(p, i);
};
UI.tileExtras = function (p, i) {
  const st = UI.st, tl = st.tiles[i];
  if (!human()) return;
  const pl = st.players[me()], tr = TS.tribe(st, me());
  const acts = TS.tileActions(st, me(), i);
  const row = el('div', 'row');
  acts.forEach(a => {
    const ok = !a.locked && pl.stars >= a.cost;
    let why = a.locked ? TS.TECHS[a.a.tech].name : (pl.stars < a.cost ? `Faltan ${a.cost - pl.stars}★` : actionGain(st, me(), i, a.k));
    row.appendChild(card(a.a.icon.startsWith('b:') || a.a.icon.startsWith('a:') || a.a.icon.startsWith('r:') ? R.icon(a.a.icon, 56, tr.color) : R.icon(a.a.icon, 56), a.a.name, a.cost, {
      cls: a.locked ? 'lock' : ok ? '' : 'off', why,
      onclick: () => {
        if (a.locked) { S.play('error'); UI.techTree(a.a.tech); return; }
        if (!ok) { S.play('error'); UI.toast(why); return; }
        TS.doTileAction(st, me(), i, a.k); UI.after();
      },
    }));
  });
  // monumentos
  pl.monAvail.forEach(m => {
    if (TS.canBuildMonument(st, me(), i, m)) row.appendChild(card(R.icon('m:' + m, 56, tr.color), TS.MONUMENTS[m].name, 0, { cls: 'hot', why: '+3 👤', onclick: () => { TS.buildMonument(st, me(), i, m); UI.after(); } }));
  });
  if (row.children.length) { p.appendChild(el('div', 'sec', 'Acciones')); p.appendChild(row); }
  else if (TS.tileOwner(st, i) !== me() && tl.city == null) p.appendChild(el('div', 'note', 'Esta casilla no está en tu territorio.'));
  else if (tl.city == null) p.appendChild(el('div', 'note', 'No hay acciones disponibles en esta casilla.'));
};
function actionGain(st, p, i, k) {
  const A = TS.ACTIONS[k];
  if (A.stars) return '+' + A.stars + '★';
  if (A.adj) { const n = TS.neighbors(st, i).filter(j => st.tiles[j].bld === A.adj).length; return '+' + n * A.per + ' 👤'; }
  if (A.market) return '★ por talleres';
  if (A.pop) return '+' + A.pop + ' 👤';
  if (A.kind === 'road') return 'Mov. ×2';
  return '';
}

/* =================== flujo de turnos =================== */
UI.beginHumanTurn = async function () {
  const st = UI.st;
  const humans = st.players.filter(p => p.human && p.alive);
  R.viewer = st.current;
  if (humans.length > 1) await UI.handoff(st.current);
  R.viewer = st.current;
  UI.busy = false;
  UI.refreshHUD();
  S.play('turn');
  // centrar en la capital o primera ciudad
  const cs = TS.citiesOf(st, st.current);
  if (cs.length && (UI.firstTurnShown !== st.turn + ':' + st.current)) {
    const cap = cs.find(c => c.capital) || cs[0];
    if (humans.length > 1 || st.turn === 1) R.centerOn(cap.i, true);
  }
  UI.firstTurnShown = st.turn + ':' + st.current;
  const pl = st.players[st.current];
  if (pl.pendingLevels.length) UI.levelReward();
  UI.save();
  R.dirty = true;
};

UI.endTurn = async function () {
  const st = UI.st;
  if (!st || st.over) return;
  if (!human()) return;
  const pl = st.players[st.current];
  if (pl.pendingLevels.length) { UI.levelReward(); return; }
  if (pl.pendingRuin) { UI.ruinPick(); return; }
  S.play('tap');
  UI.deselect();
  UI.busy = true;
  TS.endTurn(st);
  await UI.drain(st.events.splice(0));
  UI.refreshHUD();
  // turnos de los bots
  let guard = 0;
  while (!st.over && !st.players[st.current].human && guard++ < 50) {
    UI.refreshHUD();
    await UI.runBotTurn();
    if (st.over) break;
    TS.endTurn(st);
    await UI.drain(st.events.splice(0), true);
  }
  UI.refreshHUD();
  if (st.over) { UI.busy = false; UI.save(); setTimeout(() => UI.gameOver(), 600); return; }
  await UI.beginHumanTurn();
};

UI.runBotTurn = async function () {
  const st = UI.st;
  const fast = UI.settings.speed === 'fast';
  let n = 0;
  while (TS.aiStep(st) && n++ < 400) {
    const evs = st.events.splice(0);
    const visible = evs.some(e => e.t === 'move' || e.t === 'attack' || e.t === 'capture' || e.t === 'train' || e.t === 'die' || e.t === 'build' || e.t === 'convert');
    const p = UI.drain(evs, fast);
    if (visible && evs.some(e => (e.path && e.path.some(i => TS.explored(st, R.viewer, i))) || (e.ai != null && TS.explored(st, R.viewer, e.ai)) || (e.di != null && TS.explored(st, R.viewer, e.di)) || (e.c != null && TS.explored(st, R.viewer, st.cities[e.c].i)))) {
      await p;
      await sleep(fast ? 30 : 90);
    }
    if (st.over) break;
  }
  UI.refreshHUD();
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* =================== modales =================== */
UI.overlay = function (inner, cls) {
  const o = el('div', 'overlay ' + (cls || ''));
  o.appendChild(inner);
  document.body.appendChild(o);
  return o;
};

UI.levelReward = function () {
  const st = UI.st, p = st.current, pl = st.players[p];
  if (!pl.pendingLevels.length || document.querySelector('.overlay.lvl')) return;
  const pend = pl.pendingLevels[0], c = st.cities[pend.c];
  const tr = TS.tribe(st, p);
  const box = el('div', 'mbox');
  box.innerHTML = `<h2>¡${c.name} creció!</h2><div class="lead">Ahora es nivel ${pend.level}. Elegí una mejora.</div>`;
  const ch = el('div', 'choices');
  const icons = { workshop: R.icon('b:sawmill', 80, tr.color), explorer: R.icon('u:explorer', 80, tr.color), wall: R.icon('city:wall', 80, tr.color), stars: starImg(), growth: R.icon('r:fruit', 80), border: R.icon('b:road', 80, tr.color), park: R.icon('m:m_garden', 80, tr.color), giant: R.icon('u:giant', 80, tr.color) };
  TS.rewardsFor(pend.level).forEach((r, k) => {
    const b = el('button', 'choice', `<img src="${icons[r.id]}"><b>${r.name}</b><span>${r.desc}</span>`);
    b.onclick = () => { S.play('level'); o.remove(); TS.chooseReward(st, p, k); UI.after(); };
    ch.appendChild(b);
  });
  box.appendChild(ch);
  const o = UI.overlay(box, 'lvl');
  R.centerOn(c.i, true);
};
function starImg() { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#f2c14e" stroke="#b8862a" stroke-width="1" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>'); }

UI.ruinPick = function () {
  const st = UI.st, p = st.current, pl = st.players[p];
  if (!pl.pendingRuin || document.querySelector('.overlay.ruin')) return;
  const tr = TS.tribe(st, p);
  const box = el('div', 'mbox');
  box.innerHTML = `<h2>Ruinas antiguas</h2><div class="lead">Entre el polvo encontrás tres hallazgos. Sólo podés llevarte uno.</div>`;
  const row = el('div', 'cards3');
  pl.pendingRuin.offers.forEach((of, k) => {
    const d = TS.describeOffer(of);
    let img;
    if (of.k === 'relic') img = R.icon('relic:' + of.relic, 80);
    else if (of.k === 'tech') img = R.icon(TS.TECHS[of.tech].icon, 80, tr.color);
    else if (of.k === 'explorer') img = R.icon('u:explorer', 80, tr.color);
    else if (of.k === 'vet') img = R.icon('u:swordsman', 80, tr.color);
    else if (of.k === 'pop') img = R.icon('r:fruit', 80);
    else if (of.k === 'map') img = R.icon('relic:scroll', 80);
    else img = starImg();
    const c = el('button', 'rcard' + (of.k === 'relic' ? ' relic' : ''), `<div class="k">${d.kind}</div><img src="${img}"><b>${d.title}</b><span>${d.desc}</span>`);
    c.onclick = () => {
      if (c.dataset.done) return;
      row.querySelectorAll('.rcard').forEach(x => { x.dataset.done = 1; if (x !== c) x.classList.add('gone'); });
      c.classList.add('chosen');
      S.play(of.k === 'relic' ? 'relic' : 'coin');
      setTimeout(() => { o.remove(); TS.chooseRuin(st, p, k); UI.after(); }, 650);
    };
    row.appendChild(c);
  });
  box.appendChild(row);
  const o = UI.overlay(box, 'ruin');
};

UI.toast = function (text, img, bad) {
  const t = el('div', 'toast', `${img ? `<img src="${img}">` : ''}<span>${text}</span>`);
  if (bad) t.style.borderColor = 'rgba(239,90,79,.6)';
  const box = $('#toasts');
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), 2800);
};

/* =================== árbol tecnológico =================== */
UI.techTree = function (focus) {
  const st = UI.st, p = R.viewer >= 0 ? R.viewer : st.current, pl = st.players[p], tr = TS.tribe(st, p);
  const canAct = human() && p === st.current;
  const wrap = el('div'); wrap.id = 'tech';
  wrap.innerHTML = `<div class="top"><h2>Tecnologías</h2><div class="pill stars">${ICON.star.replace('<svg', '<svg width="18" height="18"')}<b>${pl.stars}</b></div><button class="icon-btn" id="tclose">${ICON.close}</button></div>`;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-235 -228 470 462');
  const pos = {};
  TS.TECH_ROOTS.forEach((r, k) => {
    const th = -Math.PI / 2 + k * Math.PI * 2 / 5;
    pos[r] = [Math.cos(th) * 72, Math.sin(th) * 72];
    const kids = Object.keys(TS.TECHS).filter(t => TS.TECHS[t].parent === r);
    kids.forEach((c, j) => {
      const a2 = th + (j ? 1 : -1) * 0.34;
      pos[c] = [Math.cos(a2) * 140, Math.sin(a2) * 140];
      const g = Object.keys(TS.TECHS).find(t => TS.TECHS[t].parent === c);
      const a3 = th + (j ? 1 : -1) * 0.38;
      if (g) pos[g] = [Math.cos(a3) * 205, Math.sin(a3) * 205];
    });
  });
  // líneas
  Object.keys(TS.TECHS).forEach(t => {
    const T = TS.TECHS[t];
    const [x2, y2] = pos[t], [x1, y1] = T.parent ? pos[T.parent] : [0, 0];
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', pl.techs[t] ? tr.color : 'rgba(255,255,255,0.18)'); l.setAttribute('stroke-width', pl.techs[t] ? 4 : 2.5); l.setAttribute('stroke-linecap', 'round');
    svg.appendChild(l);
  });
  const center = document.createElementNS(NS, 'image');
  center.setAttribute('href', R.icon('tribe:' + tr.id, 120)); center.setAttribute('x', -28); center.setAttribute('y', -28); center.setAttribute('width', 56); center.setAttribute('height', 56);
  svg.appendChild(center);
  const detail = el('div', 'detail');
  const show = t => {
    const T = TS.TECHS[t], cost = TS.techCost(st, p, t), owned = !!pl.techs[t], can = TS.canResearch(st, p, t);
    const units = Object.keys(TS.UNITS).filter(k => TS.UNITS[k].tech === t).map(k => TS.UNITS[k].name);
    const acts = Object.keys(TS.ACTIONS).filter(k => TS.ACTIONS[k].tech === t).map(k => TS.ACTIONS[k].name);
    const extra = { climbing: ['Mover por montañas'], fishing: ['Embarcar desde puertos'], sailing: ['Cruzar el océano'], philosophy: ['Tecnologías −33%'], freespirit: ['Disolver unidades'], aquatism: ['Defensa en el agua'], archery: ['Defensa en bosques'] }[t] || [];
    const list = units.concat(acts, extra);
    detail.innerHTML = `<div class="ph"><img src="${R.icon(T.icon, 64, tr.color)}"><div class="t"><h3>${T.name}</h3><div class="sub">${T.desc}</div></div></div>
      <div class="chips">${list.map(x => `<span class="chip sk">${x}</span>`).join('')}</div>`;
    const b = el('button', 'btn primary block');
    if (owned) { b.textContent = 'Ya la conocés'; b.disabled = true; }
    else if (!can) { b.textContent = `Primero: ${TS.TECHS[T.parent].name}`; b.disabled = true; }
    else if (!canAct) { b.innerHTML = `Cuesta ${starTxt(cost)}`; b.disabled = true; }
    else if (pl.stars < cost) { b.innerHTML = `Faltan ${cost - pl.stars}★ (cuesta ${cost}★)`; b.disabled = true; }
    else { b.innerHTML = `Investigar · ${cost}★`; b.onclick = () => { TS.research(st, p, t); wrap.remove(); UI.after(); }; }
    detail.appendChild(b);
  };
  Object.keys(TS.TECHS).forEach(t => {
    const T = TS.TECHS[t], [x, y] = pos[t];
    const owned = !!pl.techs[t], can = TS.canResearch(st, p, t), cost = TS.techCost(st, p, t);
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'tnode');
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 20);
    c.setAttribute('fill', owned ? tr.color : can ? '#f4f7fb' : 'rgba(255,255,255,0.14)');
    c.setAttribute('stroke', owned ? '#fff' : can && pl.stars >= cost ? '#5fd07a' : 'rgba(255,255,255,0.35)');
    c.setAttribute('stroke-width', can && pl.stars >= cost && !owned ? 3.5 : 2);
    g.appendChild(c);
    const im = document.createElementNS(NS, 'image');
    im.setAttribute('href', R.icon(T.icon, 64, tr.color)); im.setAttribute('x', x - 17); im.setAttribute('y', y - 17); im.setAttribute('width', 34); im.setAttribute('height', 34);
    if (!owned && !can) im.setAttribute('opacity', 0.45);
    g.appendChild(im);
    const lb = document.createElementNS(NS, 'text'); lb.setAttribute('class', 'tlabel'); lb.setAttribute('x', x); lb.setAttribute('y', y + 30); lb.textContent = T.name;
    g.appendChild(lb);
    if (!owned) { const cb = document.createElementNS(NS, 'text'); cb.setAttribute('class', 'tcost'); cb.setAttribute('x', x); cb.setAttribute('y', y + 40); cb.textContent = cost + '★'; g.appendChild(cb); }
    g.addEventListener('click', () => { S.play('tap'); show(t); });
    svg.appendChild(g);
  });
  wrap.appendChild(svg);
  wrap.appendChild(detail);
  const firstAvail = focus || Object.keys(TS.TECHS).find(t => TS.canResearch(st, p, t)) || 'riding';
  show(firstAvail);
  document.body.appendChild(wrap);
  wrap.querySelector('#tclose').onclick = () => { S.play('tap'); wrap.remove(); };
};

/* =================== menús =================== */
UI.gameMenu = function () {
  const box = el('div', 'mbox');
  box.innerHTML = `<h2>Pausa</h2><div class="lead">${UI.st.mode === 'perfection' ? 'Perfección · ' + TS.MAX_TURNS + ' turnos' : 'Dominación'}</div>`;
  const b = el('div', 'mbtns'); b.style.margin = '0 auto';
  const add = (txt, cls, fn) => { const x = el('button', 'btn ' + cls, txt); x.onclick = () => { S.play('tap'); fn(); }; b.appendChild(x); };
  add('Continuar', 'primary', () => o.remove());
  add('Puntajes', '', () => { o.remove(); UI.scores(); });
  add('Cómo jugar', '', () => { o.remove(); UI.help(); });
  add('Sonido: ' + (UI.settings.sound ? 'sí' : 'no'), '', () => { UI.settings.sound = !UI.settings.sound; S.on = UI.settings.sound; UI.saveSettings(); o.remove(); UI.gameMenu(); });
  add('Velocidad de los bots: ' + (UI.settings.speed === 'fast' ? 'rápida' : 'normal'), '', () => { UI.settings.speed = UI.settings.speed === 'fast' ? 'normal' : 'fast'; UI.saveSettings(); o.remove(); UI.gameMenu(); });
  add('Menú principal', '', () => { UI.save(); o.remove(); UI.showMain(); });
  box.appendChild(b);
  const o = UI.overlay(box);
  o.addEventListener('click', e => { if (e.target === o) o.remove(); });
};
UI.saveSettings = () => store.set(SET_KEY, JSON.stringify(UI.settings));

UI.scores = function (final) {
  const st = UI.st;
  const box = el('div', 'mbox');
  box.innerHTML = `<h2>Puntajes</h2>`;
  const tb = el('table', 'scoret');
  st.players.map((p, i) => ({ p, i, s: TS.score(st, i) })).sort((a, b) => b.s - a.s).forEach(r => {
    const known = r.i === R.viewer || r.p.explored.length; void known;
    tb.innerHTML += `<tr style="opacity:${r.p.alive ? 1 : 0.45}"><td><img src="${R.icon('tribe:' + r.p.tribe, 56)}">${r.p.name}${r.p.human ? '' : ' <span style="color:#9fb0cc;font-size:11px">(' + TS.DIFFICULTY[r.p.diff].name + ')</span>'}${r.p.alive ? '' : ' ✝'}</td><td>${r.s.toLocaleString('es')}</td></tr>`;
  });
  box.appendChild(tb);
  const x = el('button', 'btn block', 'Cerrar'); x.onclick = () => o.remove(); box.appendChild(x);
  const o = UI.overlay(box);
  void final;
};

UI.help = function () {
  const box = el('div', 'mbox help');
  box.innerHTML = `<h2>Cómo jugar</h2>
  <h3>Objetivo</h3><p>En <b>Perfección</b> gana quien tenga más puntos al terminar el turno ${TS.MAX_TURNS}. En <b>Dominación</b> gana la última tribu en pie.</p>
  <h3>Estrellas ★</h3><p>Cada ciudad produce estrellas al empezar tu turno. Las usás para investigar, entrenar unidades y mejorar tus tierras.</p>
  <h3>Ciudades</h3><p>Llevá una unidad a una aldea y, en el turno siguiente, tocala para fundar una ciudad. Recolectá recursos en tu territorio para sumar población: al llenar la barra, la ciudad sube de nivel y elegís una mejora.</p>
  <h3>Unidades</h3><p>Tocá una unidad para ver adónde puede ir (blanco) y a quién atacar (rojo). Bosques y montañas frenan el movimiento, pero dan defensa. Junto a un enemigo, tu unidad se detiene (zona de control). Tras 3 victorias, una unidad se vuelve veterana.</p>
  <h3>Combate</h3><p>El daño depende del ataque, la defensa y la vida que les queda a ambos. Si el defensor sobrevive y te tiene a su alcance, contraataca. En una ciudad propia, las unidades defienden ×1,5 (×4 con muralla).</p>
  <h3>Ruinas y reliquias</h3><p>Explorá ruinas para elegir uno de tres hallazgos. Las <b>reliquias</b> dan bonificaciones permanentes que se acumulan durante toda la partida.</p>
  <h3>Monumentos</h3><p>Cumplí logros (explorar todo, derrotar 10 enemigos, acumular 100★…) para construir monumentos que dan población y muchos puntos.</p>
  <h3>Consejos</h3><p>Expandite rápido: más ciudades significan más estrellas. Tocá una unidad dos veces para ver la casilla de abajo. El botón de abajo a la izquierda te lleva a las unidades que todavía pueden actuar.</p>`;
  const x = el('button', 'btn primary block', 'Entendido'); x.style.marginTop = '12px'; x.onclick = () => o.remove(); box.appendChild(x);
  const o = UI.overlay(box);
};

UI.handoff = function (p) {
  return new Promise(res => {
    const st = UI.st, tr = TS.tribe(st, p);
    const s = el('div', 'screen handoff');
    s.style.setProperty('--hc', tr.color);
    s.innerHTML = `<img src="${R.icon('tribe:' + tr.id, 200)}"><h1>${st.players[p].name}</h1><div class="note" style="font-size:15px;margin-bottom:22px">Turno ${st.turn} · Pasale el teléfono a este jugador</div>`;
    const b = el('button', 'btn primary', 'Empezar mi turno');
    b.onclick = () => { S.unlock(); S.play('turn'); s.remove(); res(); };
    s.appendChild(b);
    document.body.appendChild(s);
  });
};

UI.gameOver = function () {
  const st = UI.st;
  if (document.querySelector('.overlay.go')) return;
  const V = R.viewer;
  const humansWon = st.winner >= 0 && st.players[st.winner].human;
  const box = el('div', 'mbox');
  const w = st.winner >= 0 ? st.players[st.winner] : null;
  const title = st.winner < 0 ? 'Derrota' : humansWon ? (st.players.filter(p => p.human).length > 1 ? `¡Victoria de ${w.name}!` : '¡Victoria!') : 'Derrota';
  const reason = st.winner < 0 ? 'Tu tribu fue eliminada.' : st.mode === 'perfection' ? `Fin de los ${TS.MAX_TURNS} turnos · ganó ${w.name} por puntos` : `${w.name} dominó el mundo`;
  box.innerHTML = `<div style="text-align:center"><img src="${R.icon('tribe:' + (w ? w.tribe : st.players[V].tribe), 160)}" style="width:96px;height:96px"></div><h2>${title}</h2><div class="lead">${reason}</div>`;
  const tb = el('table', 'scoret');
  st.players.map((p, i) => ({ p, i, s: TS.score(st, i) })).sort((a, b) => b.s - a.s).forEach(r => {
    tb.innerHTML += `<tr style="opacity:${r.p.alive ? 1 : 0.5}"><td><img src="${R.icon('tribe:' + r.p.tribe, 56)}">${r.p.name}</td><td>${r.s.toLocaleString('es')}</td></tr>`;
  });
  box.appendChild(tb);
  const b = el('div', 'mbtns'); b.style.margin = '0 auto';
  const n = el('button', 'btn primary', 'Nueva partida'); n.onclick = () => { o.remove(); store.del(SAVE_KEY); UI.showSetup(); };
  const v = el('button', 'btn', 'Ver el mapa'); v.onclick = () => { o.remove(); R.viewer = -1; R.dirty = true; };
  b.appendChild(n); b.appendChild(v);
  box.appendChild(b);
  const o = UI.overlay(box, 'go');
  S.play(humansWon ? 'win' : 'lose');
  store.del(SAVE_KEY);
};

/* =================== pantalla principal y configuración =================== */
UI.clearScreens = function () { document.querySelectorAll('.screen,.overlay,#tech').forEach(e => e.remove()); };
UI.setGameChrome = function (on) {
  ['#hud', '#btnEnd', '#relicBar', '#hScoreBox'].forEach(s => $(s).classList.toggle('hidden', !on));
  if (!on) { $('#btnNext').classList.add('hidden'); UI.closePanel(); }
};

UI.showMain = function () {
  UI.clearScreens();
  UI.mode = 'menu';
  UI.setGameChrome(false);
  R.sel = null; UI.clearHL();
  // mapa de fondo
  const demo = TS.newGame({ size: 'normal', type: 'continents', mode: 'perfection', seed: (Date.now() & 0xffff) + 7, players: ['valdor', 'ixtali', 'norrak', 'marenai'].map(t => ({ tribe: t, human: false, diff: 'normal' })) });
  for (let k = 0; k < 4 * 6; k++) { TS.aiRunTurn(demo); TS.endTurn(demo); demo.events = []; }
  demo.players.forEach(p => p.explored.fill(1));
  UI.st = demo; R.st = demo; R.viewer = -1;
  R.cam.z = Math.min(1.1, R.W / 700 + 0.25); R.centerOn(Math.floor(demo.n * demo.n / 2) + Math.floor(demo.n / 2), false);
  const drift = () => { if (UI.mode !== 'menu') return; R.cam.x += 0.15; R.cam.y += 0.04; R.clampCam(); R.dirty = true; requestAnimationFrame(drift); };
  drift();
  const s = el('div', 'screen menu');
  s.innerHTML = `<h1 class="logo">TESELIA</h1><div class="tag">Reinos de bolsillo</div>`;
  const b = el('div', 'mbtns');
  const saved = store.get(SAVE_KEY);
  if (saved) { const c = el('button', 'btn primary', 'Continuar partida'); c.onclick = () => { S.unlock(); S.play('tap'); UI.loadGame(); }; b.appendChild(c); }
  const nw = el('button', 'btn ' + (saved ? 'blue' : 'primary'), 'Nueva partida'); nw.onclick = () => { S.unlock(); S.play('tap'); UI.showSetup(); }; b.appendChild(nw);
  const h = el('button', 'btn', 'Cómo jugar'); h.onclick = () => { S.unlock(); S.play('tap'); UI.help(); }; b.appendChild(h);
  s.appendChild(b);
  const ver = el('div', 'note', 'v' + TS.VERSION + ' · funciona sin conexión'); ver.style.marginTop = '26px'; ver.style.textShadow = '0 1px 4px #000';
  s.appendChild(ver);
  document.body.appendChild(s);
};

UI.setup = { players: [{ tribe: 'valdor', human: true }, { tribe: 'norrak', human: false, diff: 'normal' }, { tribe: 'ixtali', human: false, diff: 'normal' }], size: 'normal', type: 'continents', mode: 'perfection' };
UI.showSetup = function () {
  UI.clearScreens();
  try { const sv = JSON.parse(store.get('teselia.setup') || 'null'); if (sv && sv.players) UI.setup = sv; } catch (e) { /* nada */ }
  const cfg = UI.setup;
  const s = el('div', 'screen setup');
  const w = el('div', 'wrap');
  s.appendChild(w);
  const draw = () => {
    w.innerHTML = '<h2>Nueva partida</h2>';
    // tribu del jugador 1
    w.appendChild(el('div', 'sec', 'Tu tribu'));
    const tg = el('div', 'tribes');
    TS.TRIBES.forEach(t => {
      const c = el('button', 'tcard' + (cfg.players[0].tribe === t.id ? ' on' : ''), `<img src="${R.icon('tribe:' + t.id, 80)}"><b>${t.name}</b><span>${t.perkName}</span>`);
      c.onclick = () => {
        S.play('tap');
        const prev = cfg.players[0].tribe;
        const clash = cfg.players.findIndex((p, k) => k > 0 && p.tribe === t.id);
        if (clash > 0) cfg.players[clash].tribe = prev;
        cfg.players[0].tribe = t.id; draw();
      };
      tg.appendChild(c);
    });
    w.appendChild(tg);
    const tr0 = TS.TRIBES.find(t => t.id === cfg.players[0].tribe);
    const desc = el('div', 'note', `<b style="color:#fff">${tr0.name}:</b> ${tr0.lore} Empieza con <b style="color:#fff">${TS.TECHS[tr0.tech].name}</b>. ${tr0.perkDesc}`);
    desc.style.margin = '8px 2px 4px';
    w.appendChild(desc);
    // jugadores
    w.appendChild(el('div', 'sec', 'Jugadores'));
    cfg.players.forEach((p, k) => {
      const t = TS.TRIBES.find(x => x.id === p.tribe);
      const r = el('div', 'prow');
      const im = el('img'); im.src = R.icon('tribe:' + t.id, 80);
      r.appendChild(im);
      const pn = el('div', 'pn', `<b>${t.name}</b><span>${p.human ? (k === 0 ? 'Vos' : 'Humano en este celular') : 'Bot · ' + TS.DIFFICULTY[p.diff].name}</span>`);
      r.appendChild(pn);
      if (k > 0) {
        const tb = el('button', 'mini', 'Tribu'); tb.onclick = () => {
          const used = new Set(cfg.players.map(x => x.tribe));
          const free = TS.TRIBES.filter(x => !used.has(x.id));
          if (free.length) { const idx = TS.TRIBES.findIndex(x => x.id === p.tribe); let j = idx; do { j = (j + 1) % 6; } while (used.has(TS.TRIBES[j].id)); p.tribe = TS.TRIBES[j].id; }
          S.play('tap'); draw();
        };
        const hb = el('button', 'mini', p.human ? 'Humano' : 'Bot'); hb.onclick = () => { p.human = !p.human; if (!p.diff) p.diff = 'normal'; S.play('tap'); draw(); };
        r.appendChild(tb); r.appendChild(hb);
        if (!p.human) {
          const db = el('button', 'mini', TS.DIFFICULTY[p.diff].name); db.onclick = () => { const ks = Object.keys(TS.DIFFICULTY); p.diff = ks[(ks.indexOf(p.diff) + 1) % ks.length]; S.play('tap'); draw(); };
          r.appendChild(db);
        }
        if (cfg.players.length > 2) { const x = el('button', 'mini del', '✕'); x.onclick = () => { cfg.players.splice(k, 1); S.play('tap'); draw(); }; r.appendChild(x); }
      }
      w.appendChild(r);
    });
    if (cfg.players.length < 6) {
      const add = el('button', 'btn block', '+ Agregar rival');
      add.onclick = () => { const used = new Set(cfg.players.map(x => x.tribe)); const t = TS.TRIBES.find(x => !used.has(x.id)); cfg.players.push({ tribe: t.id, human: false, diff: 'normal' }); S.play('tap'); draw(); };
      w.appendChild(add);
    }
    const segRow = (label, opts, key) => {
      w.appendChild(el('div', 'sec', label));
      const sg = el('div', 'seg');
      Object.entries(opts).forEach(([k, v]) => { const b = el('button', cfg[key] === k ? 'on' : '', v); b.onclick = () => { cfg[key] = k; S.play('tap'); draw(); }; sg.appendChild(b); });
      w.appendChild(sg);
    };
    segRow('Tamaño del mapa', Object.fromEntries(Object.entries(TS.MAP_SIZES).map(([k, v]) => [k, v.name])), 'size');
    segRow('Tipo de mapa', Object.fromEntries(Object.entries(TS.MAP_TYPES).map(([k, v]) => [k, v.name])), 'type');
    segRow('Modo de juego', { perfection: `Perfección (${TS.MAX_TURNS} turnos)`, domination: 'Dominación' }, 'mode');
    const go = el('button', 'btn primary block', 'Comenzar');
    go.style.margin = '18px 0 10px'; go.style.padding = '16px'; go.style.fontSize = '17px';
    go.onclick = () => { S.unlock(); S.play('capture'); store.set('teselia.setup', JSON.stringify(cfg)); UI.startGame(); };
    w.appendChild(go);
    const back = el('button', 'btn block', 'Volver'); back.onclick = () => { S.play('tap'); UI.showMain(); };
    w.appendChild(back);
  };
  draw();
  document.body.appendChild(s);
};

UI.startGame = function () {
  const cfg = UI.setup;
  const seed = (Math.random() * 2 ** 31) | 0;
  const st = TS.newGame({ size: cfg.size, type: cfg.type, mode: cfg.mode, seed, players: cfg.players.map(p => ({ tribe: p.tribe, human: p.human, diff: p.diff || 'normal' })) });
  UI.enterGame(st);
};
UI.enterGame = async function (st) {
  UI.clearScreens();
  UI.st = st; R.st = st; UI.mode = 'game';
  R.sel = null; UI.clearHL(); R.anims = []; R.ghosts = []; R.face = new Map();
  UI.setGameChrome(true);
  R.cam.z = 1.15;
  const hp = st.players.findIndex(p => p.human);
  R.viewer = st.players[st.current].human ? st.current : hp;
  const cap = TS.citiesOf(st, R.viewer)[0];
  if (cap) R.centerOn(cap.i, false);
  UI.refreshHUD();
  if (!st.players[st.current].human) { UI.busy = true; UI.refreshHUD(); await sleep(300); UI.busy = false; await UI.continueBots(); }
  else await UI.beginHumanTurn();
};
UI.continueBots = async function () {
  const st = UI.st;
  UI.busy = true;
  let guard = 0;
  while (!st.over && !st.players[st.current].human && guard++ < 50) {
    await UI.runBotTurn();
    if (st.over) break;
    TS.endTurn(st);
    await UI.drain(st.events.splice(0), true);
  }
  UI.busy = false;
  if (st.over) { UI.gameOver(); return; }
  await UI.beginHumanTurn();
};

/* =================== guardado =================== */
let saveT = 0;
UI.saveSoon = function () { clearTimeout(saveT); saveT = setTimeout(UI.save, 600); };
UI.save = function () {
  const st = UI.st;
  if (!st || UI.mode !== 'game' || st.over) return;
  store.set(SAVE_KEY, TS.serialize(st));
};
UI.loadGame = function () {
  try {
    const st = TS.deserialize(store.get(SAVE_KEY));
    UI.enterGame(st);
  } catch (e) {
    store.del(SAVE_KEY);
    UI.toast('No se pudo cargar la partida guardada');
    UI.showMain();
  }
};

})();
