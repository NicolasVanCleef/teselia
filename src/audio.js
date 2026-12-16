/* TESELIA — efectos de sonido sintetizados */
'use strict';
(function () {
const TS = window.TS;
const S = TS.Sound = { on: true, ctx: null };
S.unlock = function () {
  if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
  try { S.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { S.ctx = null; }
};
function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) {
  const c = S.ctx; if (!c || !S.on) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, delay = 0, freq = 900) {
  const c = S.ctx; if (!c || !S.on) return;
  const t = c.currentTime + delay;
  const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(c.destination); src.start(t);
}
S.play = function (k) {
  if (!S.ctx || !S.on) return;
  switch (k) {
    case 'tap': tone(660, 0.06, 'triangle', 0.06); break;
    case 'select': tone(520, 0.07, 'triangle', 0.07); tone(780, 0.07, 'triangle', 0.05, 0.04); break;
    case 'move': noise(0.12, 0.06, 0, 1400); tone(300, 0.1, 'sine', 0.04, 0, 120); break;
    case 'attack': noise(0.18, 0.22, 0, 700); tone(160, 0.15, 'square', 0.05, 0, -80); break;
    case 'arrow': noise(0.12, 0.08, 0, 3000); break;
    case 'hit': noise(0.1, 0.18, 0, 500); break;
    case 'die': tone(240, 0.3, 'sawtooth', 0.05, 0, -180); break;
    case 'build': noise(0.08, 0.12, 0, 600); noise(0.08, 0.12, 0.1, 600); tone(400, 0.08, 'triangle', 0.05, 0.18); break;
    case 'train': tone(440, 0.08, 'triangle', 0.08); tone(660, 0.12, 'triangle', 0.08, 0.07); break;
    case 'coin': tone(988, 0.08, 'square', 0.04); tone(1318, 0.14, 'square', 0.04, 0.07); break;
    case 'tech': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, i * 0.07)); break;
    case 'level': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, i * 0.06)); break;
    case 'capture': [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'square', 0.05, i * 0.1)); tone(1046, 0.5, 'square', 0.05, 0.3); break;
    case 'relic': [659, 831, 988, 1318].forEach((f, i) => tone(f, 0.4, 'sine', 0.07, i * 0.09)); break;
    case 'heal': tone(600, 0.2, 'sine', 0.06, 0, 300); break;
    case 'turn': tone(330, 0.14, 'triangle', 0.07); tone(494, 0.2, 'triangle', 0.07, 0.1); break;
    case 'error': tone(200, 0.12, 'square', 0.05); break;
    case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.12)); break;
    case 'lose': [440, 392, 349, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, i * 0.18)); break;
  }
};
})();
