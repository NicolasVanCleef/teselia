/* TESELIA — arte low-poly procedural (coordenadas de mundo) */
'use strict';
(function () {
const TS = window.TS;
const A = TS.Art = {};

A.TW = 96; A.TH = 48; A.LH = 9;

/* ---------- color ---------- */
const hexToRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const shadeCache = new Map();
A.shade = function (hex, f) {
  const k = hex + f; let v = shadeCache.get(k); if (v) return v;
  const [r, g, b] = hexToRgb(hex);
  v = f >= 0 ? rgbToHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : rgbToHex(r * (1 + f), g * (1 + f), b * (1 + f));
  shadeCache.set(k, v); return v;
};
A.mix = function (h1, h2, t) { const a = hexToRgb(h1), b = hexToRgb(h2); return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); };
A.rgba = function (hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };
A.hash = function (v, k) { let x = (v * 374761393 + k * 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177 | 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

/* ---------- primitivas ---------- */
function poly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
A.poly = poly;
function circ(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
A.circ = circ;
function ellipse(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
A.ellipse = ellipse;
function diamond(ctx, x, y, w, h, fill, stroke, lw) { poly(ctx, [x, y - h, x + w, y, x, y + h, x - w, y], fill, stroke, lw); }
A.diamond = diamond;

// caja isométrica: base en (x,y), semiancho w, semialto d (≈w/2), alto h
function isoBox(ctx, x, y, w, d, h, top, left, right) {
  poly(ctx, [x - w, y, x, y + d, x, y + d - h, x - w, y - h], left);
  poly(ctx, [x, y + d, x + w, y, x + w, y - h, x, y + d - h], right);
  poly(ctx, [x - w, y - h, x, y - d - h, x + w, y - h, x, y + d - h], top);
}
A.isoBox = isoBox;
function pyramidRoof(ctx, x, y, w, d, rh, c) {
  poly(ctx, [x - w, y, x, y + d, x, y - rh], A.shade(c, 0.12));
  poly(ctx, [x, y + d, x + w, y, x, y - rh], A.shade(c, -0.18));
}
function gableRoof(ctx, x, y, w, d, rh, c) {
  // techo a dos aguas con cumbrera paralela al eje x de pantalla
  poly(ctx, [x - w, y, x, y + d, x + w * 0.1, y + d - rh, x - w * 0.9, y - rh], A.shade(c, 0.12));
  poly(ctx, [x, y + d, x + w, y, x + w * 1.0, y - rh * 0.9, x + w * 0.1, y + d - rh], A.shade(c, -0.2));
}

/* ---------- terreno ---------- */
A.tileTop = function (ctx, x, y, t, cl, v, explored) {
  const C = TS.CLIMATES[cl];
  const { TW, TH, LH } = A, w = TW / 2, h = TH / 2;
  if (!explored) {
    diamond(ctx, x, y, w, h, '#dfe9f3');
    return;
  }
  if (t === 'water' || t === 'ocean') {
    const base = t === 'water' ? '#5cc7e0' : '#2f8fc4';
    const tint = cl === 4 ? 0.05 : 0;
    poly(ctx, [x - w, y, x, y - h, x, y + h], A.shade(base, 0.06 + tint));
    poly(ctx, [x, y - h, x + w, y, x, y + h], A.shade(base, -0.02 + tint));
    // reflejos
    ctx.strokeStyle = A.rgba('#ffffff', t === 'water' ? 0.35 : 0.18);
    ctx.lineWidth = 1.6;
    const r1 = A.hash(v, 1), r2 = A.hash(v, 2);
    ctx.beginPath();
    ctx.moveTo(x - 16 + r1 * 10, y - 4 + r2 * 6); ctx.lineTo(x - 4 + r1 * 10, y - 4 + r2 * 6);
    ctx.moveTo(x + 4 - r2 * 8, y + 6 - r1 * 6); ctx.lineTo(x + 14 - r2 * 8, y + 6 - r1 * 6);
    ctx.stroke();
    return;
  }
  const yy = y - LH;
  const pal = t === 'forest' ? [C.forest, A.shade(C.forest, -0.06), A.shade(C.forest, 0.05)] : C.field;
  const k = Math.floor(A.hash(v, 3) * 3);
  const c0 = pal[k] || pal[0];
  // caras laterales
  poly(ctx, [x - w, yy, x, yy + h, x, y + h, x - w, y], A.shade(C.fieldSide, 0.04));
  poly(ctx, [x, yy + h, x + w, yy, x + w, y, x, y + h], A.shade(C.fieldSide, -0.16));
  // tapa facetada
  poly(ctx, [x - w, yy, x, yy - h, x, yy + h], A.shade(c0, 0.07));
  poly(ctx, [x, yy - h, x + w, yy, x, yy + h], A.shade(c0, -0.04));
  if (t === 'field' && A.hash(v, 4) < 0.55) {
    // matas de pasto
    const g = A.shade(c0, -0.18);
    for (let i = 0; i < 3; i++) {
      const gx = x + (A.hash(v, 10 + i) - 0.5) * 50, gy = yy + (A.hash(v, 20 + i) - 0.5) * 22;
      poly(ctx, [gx - 3, gy, gx - 1, gy - 5, gx, gy, gx + 1.5, gy - 6, gx + 3, gy], g);
    }
  }
};

A.landSides = function (ctx, x, y, cl, right, left) {
  // lados contra el agua / borde (más profundos)
  const C = TS.CLIMATES[cl];
  const { TW, TH, LH } = A, w = TW / 2, h = TH / 2, D = 6;
  const yy = y - LH;
  if (left) poly(ctx, [x - w, yy, x, yy + h, x, y + h + D, x - w, y + D], A.shade(C.fieldSide, -0.02));
  if (right) poly(ctx, [x, yy + h, x + w, yy, x + w, y + D, x, y + h + D], A.shade(C.fieldSide, -0.22));
};

A.tree = function (ctx, x, y, s, cl, k) {
  const C = TS.CLIMATES[cl], st = C.treeStyle;
  const c1 = C.tree[k % 3], cl1 = A.shade(c1, 0.14), cd = A.shade(c1, -0.14);
  ellipse(ctx, x, y + 1, 8 * s, 3.5 * s, 'rgba(0,0,0,0.16)');
  if (st === 'pine') {
    poly(ctx, [x - 1.6 * s, y, x + 1.6 * s, y, x + 1.6 * s, y - 7 * s, x - 1.6 * s, y - 7 * s], C.trunk);
    for (let t = 0; t < 2; t++) {
      const by = y - 5 * s - t * 9 * s, hw = (12 - t * 3) * s, ah = 17 * s;
      poly(ctx, [x - hw, by, x, by - ah, x, by + 2 * s], cl1);
      poly(ctx, [x, by - ah, x + hw, by, x, by + 2 * s], cd);
    }
  } else if (st === 'round' || st === 'jungle') {
    const R = (st === 'jungle' ? 11 : 9.5) * s;
    poly(ctx, [x - 1.8 * s, y, x + 1.8 * s, y, x + 1.4 * s, y - 10 * s, x - 1.4 * s, y - 10 * s], C.trunk);
    const cy = y - 10 * s - R * 0.8;
    const pts = []; for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2 + 0.2; pts.push(x + Math.cos(an) * R, cy + Math.sin(an) * R * 0.92); }
    poly(ctx, pts, c1);
    poly(ctx, [x - R, cy, x - R * 0.2, cy - R * 0.95, x, cy, x - R * 0.3, cy + R * 0.85], cl1);
    poly(ctx, [x + R * 0.2, cy - R * 0.2, x + R * 0.95, cy + R * 0.2, x + R * 0.4, cy + R * 0.85], cd);
    if (st === 'jungle') { circ(ctx, x - R * 0.7, cy + R * 0.5, R * 0.55, A.shade(c1, 0.05)); circ(ctx, x + R * 0.8, cy + R * 0.45, R * 0.5, cd); }
  } else if (st === 'tall') {
    poly(ctx, [x - 1.4 * s, y, x + 1.4 * s, y, x + 1.4 * s, y - 6 * s, x - 1.4 * s, y - 6 * s], C.trunk);
    poly(ctx, [x - 6 * s, y - 10 * s, x, y - 32 * s, x, y - 4 * s], cl1);
    poly(ctx, [x, y - 32 * s, x + 6 * s, y - 10 * s, x, y - 4 * s], cd);
  } else if (st === 'palm') {
    ctx.strokeStyle = C.trunk; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 5 * s, y - 12 * s, x + 2 * s, y - 24 * s); ctx.stroke();
    const tx = x + 2 * s, ty = y - 24 * s;
    for (let a = 0; a < 6; a++) {
      const an = -Math.PI / 2 + (a - 2.5) * 0.62;
      const ex = tx + Math.cos(an) * 14 * s, ey = ty + Math.sin(an) * 9 * s + 6 * s;
      poly(ctx, [tx, ty, ex, ey, tx + Math.cos(an + 0.3) * 6 * s, ty + Math.sin(an + 0.3) * 5 * s], a % 2 ? cl1 : cd);
    }
    circ(ctx, tx, ty + 1, 2 * s, '#7a5a3a');
  }
};

A.forest = function (ctx, x, y, cl, v) {
  const yy = y - A.LH;
  const spots = [[-17, -3], [14, -6], [-3, 7], [19, 6], [0, -10]];
  const n = 3 + Math.floor(A.hash(v, 5) * 2);
  const list = spots.slice(0, n).sort((a, b) => a[1] - b[1]);
  list.forEach((p, i) => A.tree(ctx, x + p[0], yy + p[1], 0.85 + A.hash(v, 30 + i) * 0.3, cl, i + v));
};

A.mountain = function (ctx, x, y, cl, v) {
  const C = TS.CLIMATES[cl];
  const yy = y - A.LH;
  const flip = A.hash(v, 6) < 0.5 ? -1 : 1;
  // pico trasero
  const bx = x - 14 * flip, by = yy - 2;
  poly(ctx, [bx - 20, by + 2, bx + 2, by - 30, bx + 4, by + 8], A.shade(C.mountain[1], -0.02));
  poly(ctx, [bx + 2, by - 30, bx + 22, by + 2, bx + 4, by + 8], A.shade(C.mountain[2], 0));
  poly(ctx, [bx - 5, by - 18, bx + 2, by - 30, bx + 3, by - 16], C.snow);
  poly(ctx, [bx + 2, by - 30, bx + 9, by - 18, bx + 3, by - 16], A.shade(C.snow, -0.1));
  // pico principal
  const px = x + 4 * flip, py = yy - 44;
  poly(ctx, [x - 30, yy + 4, px, py, x + 2, yy + 16], C.mountain[1]);
  poly(ctx, [px, py, x + 32, yy + 4, x + 2, yy + 16], C.mountain[2]);
  poly(ctx, [x - 30, yy + 4, x - 8, yy - 8, x + 2, yy + 16], A.shade(C.mountain[0], 0.06));
  // nieve
  poly(ctx, [px - 9, py + 15, px, py, px + 1, py + 13], C.snow);
  poly(ctx, [px, py, px + 10, py + 14, px + 1, py + 13], A.shade(C.snow, -0.12));
  poly(ctx, [px - 9, py + 15, px - 4, py + 19, px + 1, py + 13], A.shade(C.snow, -0.04));
};

/* ---------- recursos ---------- */
A.resource = function (ctx, x, y, res, cl, v, t) {
  const land = TS.TERRAIN[t].land;
  const yy = land ? y - A.LH : y;
  if (res === 'fruit') {
    const bx = x + 12, by = yy + 2;
    ellipse(ctx, bx, by + 1, 10, 4, 'rgba(0,0,0,0.15)');
    circ(ctx, bx - 4, by - 5, 6.5, '#3f8f3a'); circ(ctx, bx + 4, by - 6, 6, '#327a2f'); circ(ctx, bx, by - 10, 5.5, '#4ea446');
    const fc = ['#e0413a', '#f08a24', '#b04fd0', '#e0413a', '#ff6f61', '#f5c02a'][cl];
    [[-6, -6], [2, -10], [5, -4], [-1, -3], [-3, -11]].forEach(p => circ(ctx, bx + p[0], by + p[1], 1.9, fc));
  } else if (res === 'crop') {
    const bx = x + 6, by = yy + 4;
    for (let r = 0; r < 4; r++) {
      const ox = bx - 14 + r * 7, oy = by - 6 + r * 3.5;
      for (let k = 0; k < 3; k++) {
        const sx = ox + k * 3, sy = oy - k * 1.5;
        ctx.strokeStyle = '#b08a2a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 8); ctx.stroke();
        ellipse(ctx, sx, sy - 9, 1.6, 3, '#f1cf55');
      }
    }
  } else if (res === 'animal') {
    const bx = x + 2, by = yy + 10;
    ellipse(ctx, bx, by + 1, 9, 3, 'rgba(0,0,0,0.18)');
    ctx.strokeStyle = '#5a3d26'; ctx.lineWidth = 1.6;
    ctx.beginPath(); [[-5, 0], [-2, 0], [3, 0], [6, 0]].forEach(p => { ctx.moveTo(bx + p[0], by - 6); ctx.lineTo(bx + p[0], by); }); ctx.stroke();
    poly(ctx, [bx - 8, by - 6, bx - 6, by - 11, bx + 6, by - 11, bx + 8, by - 6], '#a8703f');
    poly(ctx, [bx - 8, by - 6, bx + 8, by - 6, bx + 6, by - 5, bx - 6, by - 5], '#8a5a32');
    poly(ctx, [bx + 5, by - 11, bx + 8, by - 17, bx + 12, by - 15, bx + 9, by - 10], '#b57c48');
    ctx.strokeStyle = '#e9dcc4'; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(bx + 9, by - 17); ctx.lineTo(bx + 7, by - 22); ctx.moveTo(bx + 8, by - 19); ctx.lineTo(bx + 5, by - 20);
    ctx.moveTo(bx + 10, by - 17); ctx.lineTo(bx + 12, by - 22); ctx.moveTo(bx + 11, by - 20); ctx.lineTo(bx + 14, by - 20); ctx.stroke();
  } else if (res === 'ore') {
    const bx = x + 16, by = yy + 8;
    [[-5, 0, 9, '#7e6be0'], [2, 2, 12, '#5aa8f0'], [7, 1, 8, '#a68cf5']].forEach(c => {
      const sx = bx + c[0], sy = by + c[1], hh = c[2];
      poly(ctx, [sx - 3, sy, sx, sy - hh, sx, sy + 1], A.shade(c[3], 0.25));
      poly(ctx, [sx, sy - hh, sx + 3, sy, sx, sy + 1], A.shade(c[3], -0.1));
    });
  } else if (res === 'fish') {
    const ph = (v % 7) / 7;
    [[-10, -2], [9, 5]].forEach((p, k) => {
      const fx = x + p[0], fy = y + p[1];
      ellipse(ctx, fx, fy, 6, 2.6, A.rgba('#14506e', 0.55));
      poly(ctx, [fx + 5, fy, fx + 9, fy - 3 + k * 0.5 + ph, fx + 9, fy + 3], A.rgba('#14506e', 0.55));
    });
  } else if (res === 'whale') {
    const bx = x - 2, by = y + 2;
    poly(ctx, [bx - 14, by + 2, bx - 6, by - 7, bx + 8, by - 6, bx + 14, by + 2], '#3d5a73');
    poly(ctx, [bx - 14, by + 2, bx + 14, by + 2, bx + 8, by + 4, bx - 8, by + 4], '#2a4054');
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(bx - 2, by - 8); ctx.lineTo(bx - 4, by - 16); ctx.moveTo(bx - 2, by - 8); ctx.lineTo(bx + 1, by - 16); ctx.moveTo(bx - 2, by - 8); ctx.lineTo(bx - 7, by - 13); ctx.stroke();
  }
};

/* ---------- edificios ---------- */
A.building = function (ctx, x, y, b, t, cl, color, lvl) {
  const land = TS.TERRAIN[t].land;
  const yy = land ? y - A.LH : y;
  const C = TS.CLIMATES[cl];
  const wood = '#9b6a43', woodD = '#6f4a2c', stone = '#c9c2b5', stoneD = '#9c9486';
  switch (b) {
    case 'farm': {
      const w = 36, h = 18;
      poly(ctx, [x - w, yy, x, yy - h, x + w, yy, x, yy + h], '#a7793f');
      ctx.lineWidth = 3.4; ctx.lineCap = 'butt';
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6;
        const px = x - w + t * w, py = yy - t * h, qx = x + t * w, qy = yy + h - t * h;
        ctx.strokeStyle = k % 2 ? '#e6c45a' : '#9cc957';
        ctx.beginPath(); ctx.moveTo(px + (qx - px) * 0.08, py + (qy - py) * 0.08); ctx.lineTo(qx - (qx - px) * 0.08, qy - (qy - py) * 0.08); ctx.stroke();
      }
      break;
    }
    case 'mine': {
      const bx = x + 8, by = yy + 10;
      poly(ctx, [bx - 10, by, bx - 10, by - 12, bx - 4, by - 17, bx + 4, by - 17, bx + 10, by - 12, bx + 10, by], '#2b2420');
      ctx.strokeStyle = wood; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(bx - 11, by); ctx.lineTo(bx - 11, by - 13); ctx.lineTo(bx + 11, by - 13); ctx.lineTo(bx + 11, by); ctx.stroke();
      isoBox(ctx, bx + 16, by + 4, 5, 2.5, 4, '#7a7f87', '#5c6168', '#4a4e54');
      [[-2, 0, '#5aa8f0'], [2, -1, '#a68cf5']].forEach(c => circ(ctx, bx + 16 + c[0], by + c[1] - 4, 2.2, c[2]));
      break;
    }
    case 'lumber': {
      const bx = x - 4, by = yy + 6;
      isoBox(ctx, bx, by, 12, 6, 9, wood, A.shade(wood, 0.08), woodD);
      gableRoof(ctx, bx, by - 9, 13, 6.5, 8, '#7d4f2e');
      // troncos
      for (let k = 0; k < 3; k++) { ellipse(ctx, bx + 18 + k * 2, by + 6 - k * 3, 3, 2.4, '#c9955f'); ellipse(ctx, bx + 18 + k * 2, by + 6 - k * 3, 1.4, 1.1, '#8a5a32'); }
      break;
    }
    case 'port': {
      poly(ctx, [x - 22, y, x, y - 11, x + 22, y, x, y + 11], wood);
      poly(ctx, [x - 22, y, x, y + 11, x, y + 14, x - 22, y + 3], woodD);
      poly(ctx, [x, y + 11, x + 22, y, x + 22, y + 3, x, y + 14], A.shade(woodD, -0.15));
      ctx.strokeStyle = A.shade(wood, -0.2); ctx.lineWidth = 1;
      for (let k = 1; k < 6; k++) { const t = k / 6; ctx.beginPath(); ctx.moveTo(x - 22 + t * 22, y - t * 11); ctx.lineTo(x + t * 22, y + 11 - t * 11); ctx.stroke(); }
      [[-20, 1], [20, 1], [0, 12]].forEach(p => poly(ctx, [x + p[0] - 1.5, y + p[1], x + p[0] + 1.5, y + p[1], x + p[0] + 1.5, y + p[1] - 6, x + p[0] - 1.5, y + p[1] - 6], woodD));
      poly(ctx, [x - 2, y - 2, x + 0, y - 18, x + 10, y - 4], color);
      break;
    }
    case 'windmill': {
      const bx = x, by = yy + 4;
      poly(ctx, [bx - 9, by, bx - 6, by - 26, bx, by - 28, bx, by + 4], stone);
      poly(ctx, [bx, by + 4, bx, by - 28, bx + 6, by - 26, bx + 9, by], stoneD);
      pyramidRoof(ctx, bx, by - 26, 7, 3.5, 9, color);
      ctx.save(); ctx.translate(bx - 2, by - 22);
      for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); poly(ctx, [0, 0, 3, -2, 4, -18, -1, -18], k % 2 ? '#f3ead8' : '#d8ccb4'); }
      ctx.restore(); circ(ctx, bx - 2, by - 22, 2, woodD);
      lvlPips(ctx, x, yy + 18, lvl);
      break;
    }
    case 'forge': {
      const bx = x, by = yy + 6;
      isoBox(ctx, bx, by, 14, 7, 11, '#8a8f96', '#a1a6ad', '#6f747a');
      gableRoof(ctx, bx, by - 11, 15, 7.5, 7, '#5b4f4a');
      isoBox(ctx, bx + 8, by - 12, 3, 1.5, 12, '#8a6a5a', '#9b7b6a', '#6a4f42');
      poly(ctx, [bx - 9, by + 1, bx - 3, by + 4, bx - 3, by - 3, bx - 9, by - 6], '#ffb040');
      circ(ctx, bx + 9, by - 28, 3.5, 'rgba(200,200,200,0.6)'); circ(ctx, bx + 12, by - 33, 2.6, 'rgba(210,210,210,0.45)');
      lvlPips(ctx, x, yy + 18, lvl);
      break;
    }
    case 'sawmill': {
      const bx = x, by = yy + 6;
      isoBox(ctx, bx, by, 14, 7, 9, wood, A.shade(wood, 0.1), woodD);
      gableRoof(ctx, bx, by - 9, 15, 7.5, 8, '#6b3f22');
      ctx.save(); ctx.translate(bx + 12, by - 6);
      circ(ctx, 0, 0, 8, '#c9ced4'); circ(ctx, 0, 0, 3, '#7a7f87');
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; poly(ctx, [Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a + 0.25) * 10, Math.sin(a + 0.25) * 10, Math.cos(a + 0.4) * 7.5, Math.sin(a + 0.4) * 7.5], '#aab0b8'); }
      ctx.restore();
      lvlPips(ctx, x, yy + 18, lvl);
      break;
    }
    case 'market': {
      const tents = [[-12, -2, color], [10, -4, '#f2c14e'], [-1, 8, '#e45a4a']];
      tents.forEach(([ox, oy, c]) => {
        const bx = x + ox, by = yy + oy;
        poly(ctx, [bx - 8, by, bx - 8, by - 6, bx + 8, by - 6, bx + 8, by], '#f3ead8');
        poly(ctx, [bx - 10, by - 6, bx, by - 16, bx, by - 4], A.shade(c, 0.1));
        poly(ctx, [bx, by - 16, bx + 10, by - 6, bx, by - 4], A.shade(c, -0.15));
      });
      break;
    }
    case 'temple': case 'mtemple': case 'ftemple': case 'wtemple': {
      const L = Math.max(1, lvl || 1);
      const bx = x, by = (b === 'mtemple' ? yy - 4 : yy) + 6;
      if (b === 'wtemple') { poly(ctx, [x - 20, y, x, y - 10, x + 20, y, x, y + 10], '#e8e2d4'); poly(ctx, [x - 20, y, x, y + 10, x, y + 13, x - 20, y + 3], '#b9b2a2'); poly(ctx, [x, y + 10, x + 20, y, x + 20, y + 3, x, y + 13], '#9e978a'); }
      const tc = b === 'ftemple' ? '#8a6a44' : b === 'wtemple' ? '#f3efe6' : stone;
      let cy = by;
      for (let k = 0; k < Math.min(3, 1 + Math.ceil(L / 2)); k++) {
        const w = 15 - k * 4;
        isoBox(ctx, bx, cy, w, w / 2, 5, A.shade(tc, 0.08), A.shade(tc, 0), A.shade(tc, -0.22));
        cy -= 5;
      }
      if (b === 'mtemple' || b === 'ftemple') { gableRoof(ctx, bx, cy, 9, 4.5, 8, b === 'ftemple' ? '#3f8a3a' : color); }
      else if (b === 'wtemple') { ctx.beginPath(); ctx.arc(bx, cy, 6, Math.PI, 0); ctx.fillStyle = '#5cc7e0'; ctx.fill(); }
      else pyramidRoof(ctx, bx, cy, 6, 3, 8, color);
      lvlPips(ctx, x, yy + 20, L);
      break;
    }
    default:
      if (String(b).startsWith('m_')) A.monument(ctx, x, yy + 4, b, color);
  }
};
function lvlPips(ctx, x, y, n) {
  if (!n) return;
  for (let k = 0; k < n; k++) circ(ctx, x - (n - 1) * 3 + k * 6, y, 1.8, 'rgba(255,255,255,0.85)');
}

A.monument = function (ctx, x, y, m, color) {
  const gold = '#f2c14e', goldD = '#b8862a';
  isoBox(ctx, x, y, 14, 7, 5, '#e8e2d4', '#cfc8b8', '#a9a293');
  const shapes = {
    m_wisdom: () => { isoBox(ctx, x, y - 5, 6, 3, 26, '#d9d2c2', '#c4bdac', '#9c9584'); pyramidRoof(ctx, x, y - 31, 7, 3.5, 8, color); circ(ctx, x, y - 42, 3, gold); },
    m_eye: () => { isoBox(ctx, x, y - 5, 5, 2.5, 14, '#cfc8b8', '#bdb5a3', '#948c7b'); ellipse(ctx, x, y - 27, 10, 6, '#fff'); circ(ctx, x, y - 27, 4, '#3d7be0'); circ(ctx, x, y - 27, 1.8, '#111'); },
    m_power: () => { poly(ctx, [x - 10, y - 5, x - 10, y - 26, x - 6, y - 26, x - 6, y - 5], gold); poly(ctx, [x + 6, y - 5, x + 6, y - 26, x + 10, y - 26, x + 10, y - 5], goldD); poly(ctx, [x - 12, y - 26, x + 12, y - 26, x + 12, y - 31, x - 12, y - 31], gold); },
    m_tomb: () => { poly(ctx, [x - 12, y - 5, x, y - 34, x, y + 1], gold); poly(ctx, [x, y - 34, x + 12, y - 5, x, y + 1], goldD); },
    m_peace: () => { isoBox(ctx, x, y - 5, 9, 4.5, 6, '#f3efe6', '#ddd6c6', '#b8b1a1'); ctx.strokeStyle = '#7bc96f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 20, 6, 0, Math.PI * 2); ctx.stroke(); circ(ctx, x, y - 20, 2.5, '#fff'); },
    m_bazaar: () => { isoBox(ctx, x, y - 5, 10, 5, 12, '#e9c78a', '#d9b373', '#b38b4d'); ctx.beginPath(); ctx.arc(x, y - 17, 8, Math.PI, 0); ctx.fillStyle = color; ctx.fill(); circ(ctx, x, y - 27, 2, gold); },
    m_garden: () => { [[-6, -6], [6, -7], [0, -2]].forEach((p, k) => { A.tree(ctx, x + p[0], y + p[1], 0.7, 1, k); }); circ(ctx, x, y - 22, 3, gold); },
  };
  (shapes[m] || shapes.m_tomb)();
};

A.road = function (ctx, x, y, land, dirs) {
  const yy = land ? y - A.LH : y;
  ctx.strokeStyle = 'rgba(120,95,65,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  if (!dirs.length) { ctx.moveTo(x - 6, yy); ctx.lineTo(x + 6, yy); }
  dirs.forEach(([dx, dy]) => { ctx.moveTo(x, yy); ctx.lineTo(x + (dx - dy) * A.TW / 4, yy + (dx + dy) * A.TH / 4); });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(196,170,128,0.9)'; ctx.lineWidth = 2.4; ctx.stroke();
};

A.ruin = function (ctx, x, y, t) {
  const land = TS.TERRAIN[t].land;
  const yy = land ? y - A.LH : y;
  if (!land) { poly(ctx, [x - 14, yy + 2, x, yy - 5, x + 14, yy + 2, x, yy + 8], '#b8b2a4'); }
  const s = '#d4cdbd', sd = '#a29a88';
  [[-10, 0, 16], [6, -3, 22], [12, 5, 9]].forEach(([ox, oy, h]) => {
    const bx = x + ox, by = yy + oy;
    isoBox(ctx, bx, by, 3.5, 1.75, h, '#e2dccd', s, sd);
  });
  poly(ctx, [x - 14, yy - 16, x + 10, yy - 22, x + 10, yy - 19, x - 14, yy - 13], '#c8c0ad');
  circ(ctx, x - 2, yy + 6, 3, '#6aa84f'); circ(ctx, x + 2, yy + 7, 2.2, '#4f8f3c');
  // brillo místico
  ctx.fillStyle = 'rgba(255,240,170,0.9)';
  [[-4, -26], [9, -30], [2, -36]].forEach(p => { ctx.beginPath(); ctx.arc(x + p[0], yy + p[1], 1.4, 0, Math.PI * 2); ctx.fill(); });
};

/* ---------- ciudades ---------- */
A.city = function (ctx, x, y, c, color, tribeId) {
  const yy = y - A.LH;
  if (c.owner < 0) {
    // aldea neutral: chozas
    const huts = [[-10, -2], [10, -4], [0, 7]];
    huts.forEach(([ox, oy]) => {
      const bx = x + ox, by = yy + oy;
      ellipse(ctx, bx, by + 1, 9, 4, 'rgba(0,0,0,0.15)');
      poly(ctx, [bx - 7, by, bx - 7, by - 6, bx + 7, by - 6, bx + 7, by], '#d9c39a');
      poly(ctx, [bx - 7, by, bx, by + 3, bx, by - 3, bx - 7, by - 6], '#c8b088');
      poly(ctx, [bx - 9, by - 5, bx, by - 17, bx, by - 3], '#c99a4a');
      poly(ctx, [bx, by - 17, bx + 9, by - 5, bx, by - 3], '#a37a34');
    });
    // fogata
    circ(ctx, x + 1, yy - 4, 2.5, '#ff9a3c'); circ(ctx, x + 1, yy - 6, 1.5, '#ffd36b');
    return;
  }
  const L = Math.min(c.level, 8);
  if (c.wall) {
    const w = 38, h = 19, H = 6;
    const wc = '#bdb5a5', wl = '#d6cfc0', wd = '#958d7d';
    poly(ctx, [x - w, yy, x, yy - h, x, yy - h - H, x - w, yy - H], wl);
    poly(ctx, [x, yy - h, x + w, yy, x + w, yy - H, x, yy - h - H], wc);
  }
  const roofs = { valdor: color, ixtali: '#c8642f', norrak: '#5b4636', kethari: color, marenai: '#d9b26a', selvari: '#5a7d36' };
  const roof = roofs[tribeId] || color;
  const spots = [[0, -1], [-14, -4], [14, -6], [-4, 9], [16, 6], [-18, 6], [4, -13], [-8, -12]];
  const n = Math.min(spots.length, 1 + L);
  const list = spots.slice(0, n).map((p, k) => p.concat(k)).sort((a, b) => a[1] - b[1]);
  list.forEach(([ox, oy, k]) => {
    const bx = x + ox, by = yy + oy;
    const big = k === 0;
    const w = big ? 9 : 7, hh = big ? 11 + Math.min(L, 4) * 2 : 8;
    ellipse(ctx, bx, by + 2, w + 2, w / 2 + 1, 'rgba(0,0,0,0.13)');
    isoBox(ctx, bx, by, w, w / 2, hh, '#f3ead8', '#efe4cf', '#cdbfa5');
    if (tribeId === 'marenai' || tribeId === 'ixtali') pyramidRoof(ctx, bx, by - hh, w + 1.5, w / 2 + 1, 8, k % 3 === 1 ? color : roof);
    else gableRoof(ctx, bx, by - hh, w + 1, w / 2 + 0.5, 7, k % 3 === 1 ? color : roof);
    // ventana
    poly(ctx, [bx + w * 0.35, by - hh * 0.35, bx + w * 0.6, by - hh * 0.45, bx + w * 0.6, by - hh * 0.7, bx + w * 0.35, by - hh * 0.6], '#5a4a3a');
  });
  if (c.capital) {
    // torre con bandera
    const bx = x + 2, by = yy - 6;
    const th = 30;
    isoBox(ctx, bx, by, 5, 2.5, th, '#e9dfc9', '#efe4cf', '#c4b69b');
    pyramidRoof(ctx, bx, by - th, 6, 3, 9, color);
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, by - th - 9); ctx.lineTo(bx, by - th - 20); ctx.stroke();
    poly(ctx, [bx, by - th - 20, bx + 10, by - th - 17, bx, by - th - 14], color);
  }
  if (c.park) { A.tree(ctx, x - 22, yy + 2, 0.6, 5, 1); A.tree(ctx, x - 26, yy - 2, 0.55, 5, 2); }
  if (c.workshop) { circ(ctx, x + 22, yy - 2, 2.5, 'rgba(200,200,200,0.6)'); }
};

/* ---------- unidades ---------- */
const SKIN = ['#f1c9a5', '#d9a77a', '#f3d6bd', '#c98e62', '#a8714a', '#8d5a3b'];

function figure(ctx, x, y, s, T, color, opts) {
  const light = A.shade(color, 0.22), dark = A.shade(color, -0.22);
  const skin = opts.skin || SKIN[TS.TRIBES.findIndex(t => t.id === T)] || SKIN[0];
  const legs = !opts.noLegs;
  if (legs) {
    poly(ctx, [x - 4 * s, y, x - 1 * s, y, x - 1 * s, y - 7 * s, x - 4 * s, y - 7 * s], '#4a3a30');
    poly(ctx, [x + 1 * s, y, x + 4 * s, y, x + 4 * s, y - 7 * s, x + 1 * s, y - 7 * s], '#3a2c24');
  }
  const by = y - (legs ? 6 : 0) * s;
  const robe = opts.robe;
  const bh = (robe ? 19 : 13) * s;
  const bw = 7 * s, bt = 5 * s;
  const topY = by - bh + (robe ? 6 * s : 0);
  const bot = robe ? y : by;
  poly(ctx, [x - (robe ? bw + 2 * s : bw), bot, x, bot + 1 * s, x, topY, x - bt, topY], opts.body ? A.shade(opts.body, 0.15) : light);
  poly(ctx, [x, bot + 1 * s, x + (robe ? bw + 2 * s : bw), bot, x + bt, topY, x, topY], opts.body ? A.shade(opts.body, -0.15) : dark);
  if (!robe) poly(ctx, [x - bw, by - 3 * s, x + bw, by - 3 * s, x + bw, by - 1.5 * s, x - bw, by - 1.5 * s], A.shade(color, -0.45));
  // cabeza
  const hy = topY - 5 * s, hr = 5 * s;
  if (!opts.hood) {
    poly(ctx, [x - hr, hy, x - hr * 0.6, hy - hr, x, hy - hr * 1.1, x, hy + hr * 0.95, x - hr * 0.6, hy + hr * 0.8], A.shade(skin, 0.08));
    poly(ctx, [x, hy - hr * 1.1, x + hr * 0.6, hy - hr, x + hr, hy, x + hr * 0.6, hy + hr * 0.8, x, hy + hr * 0.95], A.shade(skin, -0.1));
    circ(ctx, x + 1.6 * s, hy - 0.5 * s, 0.9 * s, '#2a2220');
    circ(ctx, x + 3.8 * s, hy - 0.5 * s, 0.9 * s, '#2a2220');
  }
  return { hy, hr, topY, by };
}

function headgear(ctx, x, hy, hr, s, T, color, kind) {
  if (kind === 'hood') {
    poly(ctx, [x - hr * 1.2, hy + hr, x, hy - hr * 1.6, x + hr * 1.2, hy + hr], '#3b2f4a');
    poly(ctx, [x, hy - hr * 1.6, x + hr * 1.2, hy + hr, x, hy + hr * 0.6], '#2a2136');
    ellipse(ctx, x + 1.5 * s, hy + 0.5 * s, hr * 0.55, hr * 0.5, '#0f0b14');
    circ(ctx, x + 0.5 * s, hy, 0.8 * s, '#c4f0ff'); circ(ctx, x + 2.8 * s, hy, 0.8 * s, '#c4f0ff');
    return;
  }
  if (kind === 'helmet') {
    poly(ctx, [x - hr * 1.05, hy - hr * 0.1, x - hr * 0.7, hy - hr * 1.15, x, hy - hr * 1.35, x + hr * 0.7, hy - hr * 1.15, x + hr * 1.05, hy - hr * 0.1], '#aab2bc');
    poly(ctx, [x, hy - hr * 1.35, x + hr * 0.7, hy - hr * 1.15, x + hr * 1.05, hy - hr * 0.1, x, hy - hr * 0.3], '#7f8892');
    poly(ctx, [x - 0.6 * s, hy - hr * 1.35, x + 0.6 * s, hy - hr * 1.35, x + 0.6 * s, hy - hr * 2.1, x - 0.6 * s, hy - hr * 2.1], color);
    return;
  }
  switch (T) {
    case 'valdor':
      poly(ctx, [x - hr * 1.05, hy - hr * 0.3, x - hr * 0.6, hy - hr * 1.3, x + hr * 0.6, hy - hr * 1.3, x + hr * 1.05, hy - hr * 0.3], color);
      poly(ctx, [x - hr * 1.1, hy - hr * 0.1, x + hr * 1.1, hy - hr * 0.1, x + hr * 1.1, hy - hr * 0.55, x - hr * 1.1, hy - hr * 0.55], '#f3f0ea');
      circ(ctx, x, hy - hr * 1.45, 1.8 * s, '#f3f0ea');
      break;
    case 'ixtali':
      poly(ctx, [x - hr * 1.05, hy - hr * 0.35, x + hr * 1.05, hy - hr * 0.35, x + hr * 1.05, hy - hr * 0.75, x - hr * 1.05, hy - hr * 0.75], '#f2c14e');
      [['#e0413a', -2.5], ['#1fb5a8', 0], ['#3d7be0', 2.5]].forEach(([c, ox]) => poly(ctx, [x + ox * s - 1.2 * s, hy - hr * 0.7, x + ox * s, hy - hr * 2.4, x + ox * s + 1.2 * s, hy - hr * 0.7], c));
      break;
    case 'norrak':
      poly(ctx, [x - hr * 1.05, hy - hr * 0.2, x - hr * 0.7, hy - hr * 1.15, x, hy - hr * 1.3, x + hr * 0.7, hy - hr * 1.15, x + hr * 1.05, hy - hr * 0.2], '#9aa3ad');
      poly(ctx, [x - hr * 1.0, hy - hr * 0.6, x - hr * 1.9, hy - hr * 1.7, x - hr * 0.8, hy - hr * 1.0], '#efe6d2');
      poly(ctx, [x + hr * 1.0, hy - hr * 0.6, x + hr * 1.9, hy - hr * 1.7, x + hr * 0.8, hy - hr * 1.0], '#d9cfb8');
      break;
    case 'kethari':
      poly(ctx, [x - hr * 1.0, hy - hr * 0.4, x + hr * 0.2, hy - hr * 2.4, x + hr * 1.0, hy - hr * 0.4], color);
      poly(ctx, [x - hr * 1.15, hy - hr * 0.1, x + hr * 1.15, hy - hr * 0.1, x + hr * 1.15, hy - hr * 0.6, x - hr * 1.15, hy - hr * 0.6], '#8a6a4a');
      break;
    case 'marenai':
      poly(ctx, [x - hr * 1.05, hy - hr * 0.35, x + hr * 1.05, hy - hr * 0.35, x + hr * 1.05, hy - hr * 0.7, x - hr * 1.05, hy - hr * 0.7], color);
      circ(ctx, x - hr * 0.8, hy - hr * 0.8, 2.2 * s, '#ff7aa8'); circ(ctx, x - hr * 0.8, hy - hr * 0.8, 0.9 * s, '#ffe36b');
      break;
    case 'selvari':
      for (let k = 0; k < 5; k++) { const a = Math.PI + k / 4 * Math.PI; poly(ctx, [x, hy - hr * 0.3, x + Math.cos(a) * hr * 1.6, hy - hr * 0.3 + Math.sin(a) * hr * 1.4, x + Math.cos(a + 0.35) * hr * 1.1, hy - hr * 0.3 + Math.sin(a + 0.35) * hr * 1.0], k % 2 ? '#3f8a3a' : '#5aa84a'); }
      break;
  }
}

function horse(ctx, x, y, s, armor) {
  const c = '#9a6a42', cd = '#7a5232';
  ctx.strokeStyle = cd; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  ctx.beginPath(); [-8, -4, 5, 9].forEach(o => { ctx.moveTo(x + o * s, y - 6 * s); ctx.lineTo(x + o * s, y); }); ctx.stroke();
  poly(ctx, [x - 11 * s, y - 6 * s, x - 9 * s, y - 13 * s, x + 9 * s, y - 13 * s, x + 11 * s, y - 6 * s], c);
  poly(ctx, [x - 11 * s, y - 6 * s, x + 11 * s, y - 6 * s, x + 9 * s, y - 5 * s, x - 9 * s, y - 5 * s], cd);
  poly(ctx, [x + 8 * s, y - 12 * s, x + 12 * s, y - 21 * s, x + 17 * s, y - 19 * s, x + 12 * s, y - 10 * s], c);
  poly(ctx, [x + 9 * s, y - 14 * s, x + 11 * s, y - 21 * s, x + 12 * s, y - 20 * s], '#3a2a20');
  poly(ctx, [x - 11 * s, y - 12 * s, x - 15 * s, y - 6 * s, x - 12 * s, y - 6 * s], '#3a2a20');
  if (armor) poly(ctx, [x - 9 * s, y - 13 * s, x + 9 * s, y - 13 * s, x + 10 * s, y - 7 * s, x - 10 * s, y - 7 * s], armor);
}

A.unit = function (ctx, x, y, type, naval, T, color, face, scale) {
  const s = scale || 1;
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  x = 0; y = 0;
  if (naval) { boat(ctx, x, y, s, naval, color, T); ctx.restore(); return; }
  ellipse(ctx, x, y, 12 * s, 5 * s, 'rgba(0,0,0,0.22)');
  const wood = '#8a5a32', steel = '#d9dee4', steelD = '#9aa3ad';
  switch (type) {
    case 'warrior': {
      const f = figure(ctx, x, y, s, T, color, {});
      headgear(ctx, x, f.hy, f.hr, s, T, color);
      poly(ctx, [x + 7 * s, f.topY + 10 * s, x + 9 * s, f.topY + 10 * s, x + 12 * s, f.topY - 4 * s, x + 10 * s, f.topY - 5 * s], wood);
      ellipse(ctx, x - 7 * s, f.topY + 8 * s, 4 * s, 5 * s, A.shade(color, -0.35));
      circ(ctx, x - 7 * s, f.topY + 8 * s, 1.5 * s, '#f2c14e');
      break;
    }
    case 'archer': {
      const f = figure(ctx, x, y, s, T, color, {});
      headgear(ctx, x, f.hy, f.hr, s, T, color);
      ctx.strokeStyle = wood; ctx.lineWidth = 1.8 * s; ctx.beginPath(); ctx.arc(x + 9 * s, f.topY + 4 * s, 9 * s, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 0.6 * s; ctx.beginPath(); ctx.moveTo(x + 9 * s + Math.cos(-1.2) * 9 * s, f.topY + 4 * s + Math.sin(-1.2) * 9 * s); ctx.lineTo(x + 9 * s + Math.cos(1.2) * 9 * s, f.topY + 4 * s + Math.sin(1.2) * 9 * s); ctx.stroke();
      poly(ctx, [x - 7 * s, f.topY + 2 * s, x - 4 * s, f.topY + 1 * s, x - 3 * s, f.topY + 11 * s, x - 6 * s, f.topY + 12 * s], '#7a4a2a');
      break;
    }
    case 'defender': {
      const f = figure(ctx, x, y, s, T, color, {});
      headgear(ctx, x, f.hy, f.hr, s, T, color, 'helmet');
      poly(ctx, [x + 2 * s, f.topY + 1 * s, x + 12 * s, f.topY - 1 * s, x + 12 * s, f.topY + 13 * s, x + 7 * s, f.topY + 18 * s, x + 2 * s, f.topY + 15 * s], A.shade(color, -0.1));
      poly(ctx, [x + 7 * s, f.topY, x + 12 * s, f.topY - 1 * s, x + 12 * s, f.topY + 13 * s, x + 7 * s, f.topY + 18 * s], A.shade(color, -0.32));
      poly(ctx, [x + 6 * s, f.topY + 4 * s, x + 8 * s, f.topY + 3.6 * s, x + 8 * s, f.topY + 13 * s, x + 6 * s, f.topY + 13.4 * s], '#f2c14e');
      break;
    }
    case 'swordsman': {
      const f = figure(ctx, x, y, s, T, color, {});
      headgear(ctx, x, f.hy, f.hr, s, T, color, 'helmet');
      poly(ctx, [x + 8 * s, f.topY + 9 * s, x + 10 * s, f.topY + 9 * s, x + 11 * s, f.topY - 12 * s, x + 9 * s, f.topY - 14 * s, x + 7 * s, f.topY - 12 * s], steel);
      poly(ctx, [x + 5 * s, f.topY + 8 * s, x + 13 * s, f.topY + 8 * s, x + 13 * s, f.topY + 10 * s, x + 5 * s, f.topY + 10 * s], '#b8862a');
      circ(ctx, x - 7 * s, f.topY + 7 * s, 5.5 * s, A.shade(color, -0.3)); circ(ctx, x - 7 * s, f.topY + 7 * s, 2 * s, steelD);
      break;
    }
    case 'rider': case 'knight': {
      horse(ctx, x, y, s, type === 'knight' ? A.shade(color, -0.1) : null);
      const f = figure(ctx, x - 1 * s, y - 11 * s, s * 0.95, T, color, { noLegs: true });
      headgear(ctx, x - 1 * s, f.hy, f.hr, s * 0.95, T, color, type === 'knight' ? 'helmet' : null);
      if (type === 'knight') {
        poly(ctx, [x + 3 * s, f.topY + 6 * s, x + 26 * s, f.topY - 6 * s, x + 26 * s, f.topY - 4.5 * s, x + 3 * s, f.topY + 8 * s], steel);
        poly(ctx, [x + 4 * s, f.topY + 3 * s, x + 9 * s, f.topY + 2 * s, x + 9 * s, f.topY + 10 * s, x + 4 * s, f.topY + 11 * s], '#b8862a');
      } else {
        poly(ctx, [x + 5 * s, f.topY + 8 * s, x + 7 * s, f.topY + 8 * s, x + 16 * s, f.topY - 8 * s, x + 14 * s, f.topY - 9 * s], wood);
        poly(ctx, [x + 14 * s, f.topY - 9 * s, x + 18 * s, f.topY - 13 * s, x + 16 * s, f.topY - 7 * s], steel);
      }
      break;
    }
    case 'catapult': {
      const yy = y - 2 * s;
      isoBox(ctx, x, yy, 13 * s, 6 * s, 6 * s, '#a87a4a', '#946a3e', '#6f4a2c');
      circ(ctx, x - 9 * s, yy + 1 * s, 4 * s, '#5a3d26'); circ(ctx, x + 2 * s, yy + 5 * s, 4 * s, '#4a3220');
      circ(ctx, x - 9 * s, yy + 1 * s, 1.4 * s, '#b8862a'); circ(ctx, x + 2 * s, yy + 5 * s, 1.4 * s, '#b8862a');
      poly(ctx, [x - 2 * s, yy - 6 * s, x, yy - 7 * s, x + 12 * s, yy - 24 * s, x + 10 * s, yy - 25 * s], wood);
      ellipse(ctx, x + 12 * s, yy - 26 * s, 4.5 * s, 2.5 * s, '#6f4a2c'); circ(ctx, x + 12 * s, yy - 28 * s, 2.6 * s, '#8a8f96');
      poly(ctx, [x - 10 * s, yy - 6 * s, x - 10 * s, yy - 22 * s, x - 9 * s, yy - 22 * s, x - 9 * s, yy - 6 * s], '#5a3d26');
      poly(ctx, [x - 9 * s, yy - 22 * s, x - 1 * s, yy - 19 * s, x - 9 * s, yy - 16 * s], color);
      break;
    }
    case 'mindbender': {
      const f = figure(ctx, x, y, s, T, color, { robe: true, body: A.mix(color, '#ffffff', 0.55) });
      poly(ctx, [x - f.hr * 1.1, f.hy - f.hr * 0.2, x, f.hy - f.hr * 2.2, x + f.hr * 1.1, f.hy - f.hr * 0.2], A.shade(color, -0.1));
      poly(ctx, [x + 9 * s, y, x + 10.5 * s, y, x + 10.5 * s, f.topY - 10 * s, x + 9 * s, f.topY - 10 * s], wood);
      circ(ctx, x + 9.8 * s, f.topY - 12 * s, 4 * s, 'rgba(120,230,255,0.35)'); circ(ctx, x + 9.8 * s, f.topY - 12 * s, 2.4 * s, '#9af0ff');
      break;
    }
    case 'cloak': {
      const f = figure(ctx, x, y, s, T, color, { robe: true, hood: true, body: '#3b2f4a' });
      headgear(ctx, x, f.hy, f.hr, s, T, color, 'hood');
      poly(ctx, [x + 6 * s, f.topY + 10 * s, x + 8 * s, f.topY + 10 * s, x + 10 * s, f.topY + 2 * s, x + 9 * s, f.topY + 1 * s], steel);
      poly(ctx, [x - 7 * s, f.topY + 3 * s, x + 7 * s, f.topY + 3 * s, x + 7 * s, f.topY + 5 * s, x - 7 * s, f.topY + 5 * s], color);
      break;
    }
    case 'giant': {
      const f = figure(ctx, x, y, s * 1.75, T, color, { skin: '#b9b3a7' });
      headgear(ctx, x, f.hy, f.hr, s * 1.75, T, color);
      poly(ctx, [x + 12 * s, f.topY + 18 * s, x + 16 * s, f.topY + 18 * s, x + 22 * s, f.topY - 10 * s, x + 16 * s, f.topY - 12 * s], '#6f4a2c');
      circ(ctx, x + 19 * s, f.topY - 11 * s, 5 * s, '#5a3d26');
      break;
    }
    case 'explorer': {
      const f = figure(ctx, x, y, s, T, color, { body: '#c9a46a' });
      ellipse(ctx, x, f.hy - f.hr * 0.6, f.hr * 1.8, f.hr * 0.5, '#8a6a3a');
      poly(ctx, [x - f.hr * 0.8, f.hy - f.hr * 0.6, x - f.hr * 0.6, f.hy - f.hr * 1.6, x + f.hr * 0.6, f.hy - f.hr * 1.6, x + f.hr * 0.8, f.hy - f.hr * 0.6], '#a8844a');
      poly(ctx, [x - 10 * s, f.topY + 1 * s, x - 4 * s, f.topY, x - 4 * s, f.topY + 11 * s, x - 10 * s, f.topY + 12 * s], '#7a5a32');
      break;
    }
    default: figure(ctx, x, y, s, T, color, {});
  }
  ctx.restore();
};

function boat(ctx, x, y, s, kind, color, T) {
  const wood = '#9b6a43', woodD = '#6f4a2c';
  ellipse(ctx, x, y + 3 * s, 18 * s, 5 * s, 'rgba(10,40,70,0.25)');
  if (kind === 'battleship') {
    poly(ctx, [x - 20 * s, y - 6 * s, x + 24 * s, y - 6 * s, x + 18 * s, y + 4 * s, x - 16 * s, y + 4 * s], '#4f5964');
    poly(ctx, [x - 20 * s, y - 6 * s, x + 24 * s, y - 6 * s, x + 22 * s, y - 9 * s, x - 18 * s, y - 9 * s], '#6c7783');
    isoBox(ctx, x - 2 * s, y - 9 * s, 8 * s, 4 * s, 7 * s, A.shade(color, 0.1), color, A.shade(color, -0.25));
    [-12, 10].forEach(o => poly(ctx, [x + o * s, y - 10 * s, x + (o + 9) * s, y - 13 * s, x + (o + 9) * s, y - 11 * s, x + o * s, y - 8 * s], '#2c3238'));
    poly(ctx, [x - 3 * s, y - 16 * s, x - 1 * s, y - 16 * s, x - 1 * s, y - 34 * s, x - 3 * s, y - 34 * s], woodD);
    poly(ctx, [x - 1 * s, y - 34 * s, x + 11 * s, y - 31 * s, x - 1 * s, y - 28 * s], color);
    return;
  }
  const len = kind === 'boat' ? 15 : 19;
  poly(ctx, [x - len * s, y - 5 * s, x + (len + 4) * s, y - 5 * s, x + len * s * 0.8, y + 3 * s, x - len * s * 0.8, y + 3 * s], wood);
  poly(ctx, [x - len * s, y - 5 * s, x + (len + 4) * s, y - 5 * s, x + (len + 2) * s, y - 7 * s, x - (len - 1) * s, y - 7 * s], A.shade(wood, 0.15));
  poly(ctx, [x - len * s * 0.8, y + 3 * s, x + len * s * 0.8, y + 3 * s, x + len * s * 0.7, y + 4 * s, x - len * s * 0.7, y + 4 * s], woodD);
  if (kind === 'rammer') {
    poly(ctx, [x + (len + 3) * s, y - 6 * s, x + (len + 12) * s, y - 2 * s, x + (len + 1) * s, y + 1 * s], '#aab2bc');
    for (let k = -2; k <= 1; k++) circ(ctx, x + k * 7 * s, y - 6 * s, 3 * s, k % 2 ? color : A.shade(color, -0.25));
  }
  const mast = kind === 'boat' ? 22 : 30;
  poly(ctx, [x - 1 * s, y - 6 * s, x + 1 * s, y - 6 * s, x + 1 * s, y - mast * s, x - 1 * s, y - mast * s], woodD);
  const sw = kind === 'boat' ? 10 : 14;
  poly(ctx, [x + 1.5 * s, y - (mast - 2) * s, x + (sw + 2) * s, y - 10 * s, x + 1.5 * s, y - 9 * s], '#f6f1e6');
  poly(ctx, [x - 1.5 * s, y - (mast - 2) * s, x - (sw - 2) * s, y - 11 * s, x - 1.5 * s, y - 9 * s], color);
  if (kind === 'ship') {
    poly(ctx, [x - 11 * s, y - 6 * s, x - 9 * s, y - 6 * s, x - 9 * s, y - 22 * s, x - 11 * s, y - 22 * s], woodD);
    poly(ctx, [x - 9 * s, y - 21 * s, x - 1 * s, y - 10 * s, x - 9 * s, y - 9 * s], A.shade(color, 0.15));
  }
  // tripulante
  circ(ctx, x + 8 * s, y - 9 * s, 2.6 * s, '#f1c9a5');
  poly(ctx, [x + 5.5 * s, y - 10 * s, x + 10.5 * s, y - 10 * s, x + 8 * s, y - 14 * s], color);
  void T;
}

/* ---------- nubes (niebla) ---------- */
A.cloud = function (ctx, x, y, v) {
  const yy = y - 10;
  const blobs = [[-20, 2, 15], [0, -4, 19], [20, 1, 15], [-8, 8, 13], [10, 8, 14]];
  blobs.forEach(([ox, oy, r], k) => {
    const rr = r * (0.85 + A.hash(v, 40 + k) * 0.3);
    circ(ctx, x + ox, yy + oy + 3, rr, '#c9d6e3');
  });
  blobs.forEach(([ox, oy, r], k) => {
    const rr = r * (0.85 + A.hash(v, 40 + k) * 0.3);
    circ(ctx, x + ox, yy + oy, rr, '#f4f8fc');
  });
  circ(ctx, x - 4, yy - 9, 7, '#ffffff');
};

/* ---------- reliquias (iconos) ---------- */
A.relic = function (ctx, x, y, s, k) {
  const gold = '#f2c14e', goldD = '#b8862a';
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  switch (k) {
    case 'horn': poly(ctx, [-12, 6, 10, -10, 14, -6, -6, 10], '#e9dcc4'); poly(ctx, [10, -10, 16, -14, 18, -8, 14, -6], gold); poly(ctx, [-12, 6, -6, 10, -14, 12], goldD); break;
    case 'crown': poly(ctx, [-14, 8, -14, -6, -7, 0, 0, -12, 7, 0, 14, -6, 14, 8], gold); poly(ctx, [0, -12, 7, 0, 14, -6, 14, 8, 0, 8], goldD); circ(ctx, 0, 2, 3, '#e0413a'); break;
    case 'scroll': poly(ctx, [-12, -10, 12, -10, 12, 10, -12, 10], '#f3e6c4'); ellipse(ctx, -12, 0, 3, 10, '#d9c597'); ellipse(ctx, 12, 0, 3, 10, '#c9b585'); for (let i = -1; i <= 1; i++) poly(ctx, [-7, i * 5 - 1, 7, i * 5 - 1, 7, i * 5 + 0.5, -7, i * 5 + 0.5], '#8a6a3a'); break;
    case 'boots': poly(ctx, [-10, -12, -2, -12, -2, 6, 10, 6, 10, 12, -10, 12], '#8a5a32'); poly(ctx, [-2, -12, -2, 6, 10, 6, 10, 12, 0, 12, -10, 12, -10, 4], '#6f4a2c'); poly(ctx, [-14, -6, -10, -10, -10, -2], '#e9f2ff'); poly(ctx, [-16, 0, -11, -3, -11, 3], '#cfe0ff'); break;
    case 'idol': poly(ctx, [-8, 12, -10, -4, -6, -12, 6, -12, 10, -4, 8, 12], '#7a5a3a'); poly(ctx, [0, -12, 6, -12, 10, -4, 8, 12, 0, 12], '#5a3d26'); circ(ctx, -4, -4, 2, '#ff5a3a'); circ(ctx, 4, -4, 2, '#ff5a3a'); poly(ctx, [-5, 4, 5, 4, 0, 8], '#e9dcc4'); break;
    case 'shield': poly(ctx, [-12, -12, 12, -12, 12, 2, 0, 14, -12, 2], '#8a6a3a'); poly(ctx, [0, -12, 12, -12, 12, 2, 0, 14], '#6f4a2c'); circ(ctx, 0, -1, 5, '#5aa84a'); break;
    case 'seed': poly(ctx, [0, -14, 9, -2, 6, 10, 0, 14, -6, 10, -9, -2], gold); poly(ctx, [0, -14, 9, -2, 6, 10, 0, 14], goldD); poly(ctx, [0, -14, -4, -20, 3, -18], '#5aa84a'); break;
    case 'eye': ellipse(ctx, 0, 0, 14, 8, '#fff'); circ(ctx, 0, 0, 5.5, '#c98a2a'); circ(ctx, 0, 0, 2.5, '#111'); poly(ctx, [-14, 0, 0, -10, 14, 0, 0, -8], '#7a5a3a'); break;
    case 'drum': ellipse(ctx, 0, -6, 12, 5, '#e9dcc4'); poly(ctx, [-12, -6, 12, -6, 12, 8, -12, 8], '#a8302a'); ellipse(ctx, 0, 8, 12, 5, '#7a221e'); ellipse(ctx, 0, -6, 12, 5, '#f3ead8'); break;
    case 'compass': circ(ctx, 0, 0, 13, goldD); circ(ctx, 0, 0, 11, '#f3ead8'); poly(ctx, [0, -10, 3, 0, 0, 10, -3, 0], '#e0413a'); poly(ctx, [0, 10, 3, 0, -3, 0], '#3d5a73'); break;
    case 'chalice': poly(ctx, [-11, -12, 11, -12, 6, 0, 2, 2, 2, 8, 8, 12, -8, 12, -2, 8, -2, 2, -6, 0], gold); poly(ctx, [0, -12, 11, -12, 6, 0, 2, 2, 2, 8, 8, 12, 0, 12], goldD); ellipse(ctx, 0, -11, 9, 2, '#e0413a'); break;
    case 'anvil': poly(ctx, [-14, -6, 12, -6, 8, 0, 4, 0, 6, 10, -8, 10, -6, 0, -10, 0], '#6c7783'); poly(ctx, [-14, -6, 12, -6, 12, -9, -14, -9], '#8a95a1'); break;
  }
  ctx.restore();
};

})();
