import './style.css';
import { TAU, rng, P, LCOL, RAMP, GREENS, GOLD, TRUNK, SNOW, TRUNK_CH, SNOW_CH } from './geometry.js';
import { MENSAJE, FIRMA, SALUDO } from './config.js';

// 'HOLA MUNDO' -> 'H O L A   M U N D O'
const spaced = s => [...s].join(' ');

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';

// --- estado
let W, H, dpr, fs, cw, chh, cols, rows, N;
let zb, ty, lum, pidb, cnt;
let bgStars = [], flakes = [];
let t = reduce ? 10 : 0, angle = 0.4, dragA = 0, last = performance.now();
let paused = false, lightsOn = true, snowOn = !reduce, fps = 60;
const spin = reduce ? 0.12 : 0.42;
let waiting = true;   // hasta que se toca "Toca para empezar", el árbol no crece
let heartHit = null;  // dónde está el ♥ del mensaje en este cuadro (para tocarlo y lanzar fuegos)

function resize(){
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
  fs = Math.max(5, Math.min(10, Math.round(Math.min(W/165, H/100))));   // celdas chicas = más definición
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.font = `${fs}px ${FONT}`;
  cw = ctx.measureText('M').width || fs*0.6;
  chh = Math.round(fs * 1.12);
  cols = Math.ceil(W / cw); rows = Math.ceil(H / chh);
  N = cols * rows;
  zb = new Float32Array(N); ty = new Int8Array(N); lum = new Float32Array(N);
  pidb = new Int32Array(N); cnt = new Uint8Array(N);
  // estrellas de fondo
  const r2 = rng(7);
  bgStars = [];
  const n = Math.round(N * 0.009);
  for (let i = 0; i < n; i++) {
    const v = r2();
    bgStars.push({c:(r2()*cols)|0, r:(r2()*rows)|0, ch: v < .5 ? '.' : v < .85 ? '+' : '*', ph:r2()*TAU, sp:0.5+r2()*2});
  }
  flakes = [];
  // nieve en capas: z cerca de 0 = copos lejanos (chicos, tenues, lentos); cerca de 1 = cercanos
  const nf = Math.round(W*H/3200);
  for (let i = 0; i < nf; i++) {
    const z = r2();
    const ch = z > 0.8 ? (r2() < .5 ? '*' : '+') : z > 0.45 ? (r2() < .6 ? "'" : '.') : '.';
    flakes.push({x:r2()*W, y:r2()*H, z, v:10 + z*42 + r2()*8, d:r2()*TAU, sw:4 + z*10, ch,
                 col:`rgba(232,240,248,${(0.3 + z*0.6).toFixed(2)})`});
  }
  flakes.sort((a, b) => a.z - b.z);     // los lejanos se dibujan primero
}

const ease = x => 1 - Math.pow(1 - x, 3);
const clamp = (x,a,b) => x < a ? a : x > b ? b : x;

function frame(now){
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fps += ((dt > 0 ? 1/dt : 60) - fps) * 0.05;
  if (!paused) { if (!waiting) t += dt; angle += spin * dt; }
  const a = angle + dragA, ca = Math.cos(a), sa = Math.sin(a);
  const pitch = 0.14, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const availH = H - 46;
  const S = Math.min(availH * 0.6, W * 1.25);
  const baseY = availH * 0.9;
  const cx = W / 2, cy = baseY - 0.5 * S * cp;
  const D = 3.2;

  const grow = ease(clamp(t / 2.8, 0, 1));
  const garl = clamp((t - 2.2) / 2.2, 0, 1);
  const baubA = clamp((t - 3.8) / 1.4, 0, 1);
  const lightA = clamp((t - 4.8) / 1.4, 0, 1);
  const giftA = clamp((t - 6.0) / 1.4, 0, 1);
  const textA = clamp((t - 7.2) / 1.6, 0, 1);

  heartHit = null;
  zb.fill(1e9); ty.fill(-1); cnt.fill(0);
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const tp = p.type;
    if (tp === 0 && p.gy > grow * 1.0 + 0.01) continue;
    if (tp === 2 && p.u > garl) continue;
    if (tp === 3 && (!lightsOn || lightA <= p.k)) continue;
    if (tp === 4 && grow <= 0) continue;
    if (tp === 6 && baubA <= p.k) continue;
    if (tp === 7 && giftA <= p.k * 0.8) continue;
    const x = p.x*ca - p.z*sa, z = p.x*sa + p.z*ca;
    const yc = p.y - 0.5;
    const y2 = yc*cp - z*sp, z2 = yc*sp + z*cp;
    const s = D / (D + z2);
    const c = ((cx + x*s*S) / cw) | 0;
    const r = ((cy - y2*s*S) / chh) | 0;
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const idx = r*cols + c;
    if (cnt[idx] < 255) cnt[idx]++;
    const bias = tp === 3 ? 0.03 : tp === 6 ? 0.02 : tp === 2 ? 0.012 : 0;
    const zz = z2 - bias;
    if (zz < zb[idx]) {
      zb[idx] = zz; ty[idx] = tp; pidb[idx] = i;
      // iluminación: normal hacia afuera rotada, luz arriba-izquierda-frente
      const nx = p.cph*ca - p.sph*sa, nz = p.sph*ca + p.cph*sa;   // = cos/sin(phi + a)
      const d = -0.5*nx - 0.72*nz + 0.3;
      lum[idx] = clamp(0.22 + 0.72*Math.max(0, d)*(0.35 + 0.65*p.rel) + 0.18*(p.gy) + (p.up || 0) - z2*0.25, 0, 1);
    }
  }

  // --- dibujo
  ctx.fillStyle = '#04070a';
  ctx.fillRect(0, 0, W, H);
  ctx.font = `bold ${fs}px ${FONT}`;   // letras gruesas: más color en cada celda
  ctx.textBaseline = 'top';

  // estrellas de fondo (solo en celdas vacías)
  for (const st of bgStars) {
    const idx = st.r*cols + st.c;
    if (ty[idx] >= 0) continue;
    const b = 0.35 + 0.65 * (0.5 + 0.5*Math.sin(t*st.sp + st.ph));
    ctx.fillStyle = `rgba(214,226,240,${(b*0.55).toFixed(3)})`;
    ctx.fillText(st.ch, st.c*cw, st.r*chh);
  }

  const buckets = GREENS.map(() => []);
  const gold = GOLD.map(() => []);
  const trunk = TRUNK.map(() => []);
  const snow = SNOW.map(() => []);
  const lights = LCOL.map(() => []);
  const byColor = new Map();
  const pushC = (col, x, y, c) => { let a = byColor.get(col); if (!a) byColor.set(col, a = []); a.push(x, y, c); };
  const tick = Math.floor(t * 5);
  let letters = 0, lit = 0;

  for (let idx = 0; idx < N; idx++) {
    const tp = ty[idx];
    if (tp < 0) continue;
    const p = P[pidb[idx]];
    const L = lum[idx];
    const x = (idx % cols) * cw, y = ((idx / cols) | 0) * chh;
    letters++;
    if (tp === 0) {
      // destello: el carácter cambia ligeramente con el tiempo
      const j = ((p.k * 97.31 + tick * 0.618) % 1) - 0.5;
      let ci = Math.round(L * (RAMP.length - 1) + j * 3 + (cnt[idx] > 3 ? 1 : 0));
      ci = clamp(ci, 0, RAMP.length - 1);
      const bi = clamp(Math.round(L * 19 + j * 2), 0, 19);
      buckets[bi].push(x, y, RAMP[ci]);
    } else if (tp === 2) {
      const sparkle = ((p.k * 53.7 + tick * 0.37) % 1) > 0.93;
      const bi = sparkle ? 3 : clamp(Math.round(L * 2.4), 0, 2);
      gold[bi].push(x, y, sparkle ? '*' : (pidb[idx] & 1 ? '~' : '-'));
    } else if (tp === 3) {
      const on = Math.sin(t * p.sp + p.ph) > -0.25;
      if (on) { lit++; lights[p.col].push(x, y, L > 0.45 ? '@' : 'o'); }
      else buckets[2].push(x, y, '.');
    } else if (tp === 6) {
      const si = L > 0.62 ? 2 : L > 0.3 ? 1 : 0;
      const chs = L > 0.75 ? '@' : L > 0.5 ? '0' : L > 0.3 ? '%' : 'o';
      pushC(p.pal[si], x, y, chs);
    } else if (tp === 7) {
      const si = L > 0.6 ? 2 : L > 0.28 ? 1 : 0;
      const set = p.rib ? '#@=+' : '#%X+';
      const j = ((p.k * 31.7 + pidb[idx] * 0.13) % 1);
      pushC(p.pal[si], x, y, set[(j * 4) | 0]);
    } else if (tp === 4) {
      trunk[clamp(Math.round(L * 2.4), 0, 2)].push(x, y, TRUNK_CH[(p.k * 4) | 0]);
    } else {
      snow[clamp(Math.round(L * 2.6 * p.k), 0, 2)].push(x, y, SNOW_CH[(p.k * 4) | 0]);
    }
  }

  const flush = (arr, color) => {
    if (!arr.length) return;
    ctx.fillStyle = color;
    for (let i = 0; i < arr.length; i += 3) ctx.fillText(arr[i+2], arr[i], arr[i+1]);
  };
  snow.forEach((arr, i) => flush(arr, SNOW[i]));
  trunk.forEach((arr, i) => flush(arr, TRUNK[i]));
  buckets.forEach((arr, i) => flush(arr, GREENS[i]));
  gold.forEach((arr, i) => flush(arr, GOLD[i]));
  byColor.forEach((arr, col) => flush(arr, col));
  ctx.save();
  ctx.font = `bold ${fs}px ${FONT}`;
  lights.forEach((arr, i) => { ctx.shadowColor = LCOL[i]; ctx.shadowBlur = fs * 1.3; flush(arr, LCOL[i]); });
  ctx.restore();

  // estrella en la punta
  if (grow > 0.97) {
    const yc = 1.06 - 0.5, y2 = yc*cp, z2 = yc*sp, s = D/(D+z2);
    const c = Math.round(cx / cw), r = Math.round((cy - y2*s*S) / chh);
    const pulse = 0.6 + 0.4*Math.sin(t*3);
    const frames = [
      ['   ###   ', ' *##@##* ', '  #@@@#  ', '  #@#@#  ', '   *#*   '],
      ['   #*#   ', ' *#@@@#* ', '  ##@##  ', '  #@#@#  ', '   *#*   ']
    ];
    const fr = frames[Math.floor(t*2.5) % 2];
    const k2 = 1.7, sfs = fs * k2, scw = cw * k2, sch = chh * k2;   // estrella a mayor escala
    const sx = c * cw + cw / 2 - 4.5 * scw, sy = r * chh - 3.6 * sch;
    ctx.save();
    ctx.font = `bold ${sfs}px ${FONT}`;
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = sfs * (1 + pulse);
    fr.forEach((line, k) => {
      for (let q = 0; q < line.length; q++) {
        const chq = line[q];
        if (chq === ' ') continue;
        ctx.fillStyle = chq === '@' ? '#fff6d0' : chq === '*' ? `rgba(255,${200 + Math.round(40*pulse)},110,1)` : '#ffcf4d';
        ctx.fillText(chq, sx + q*scw, sy + k*sch); letters++;
      }
    });
    ctx.restore();
  }

  // texto de felicitación
  if (textA > 0) {
    const TC = ['#ff4d5e', '#ffd34d', '#4fe07f'];
    // latido "pum-pum": dos golpes seguidos y una pausa, cada 1.1 s
    const hp = (t % 1.1) / 1.1;
    const thump = (c, w) => Math.exp(-(((hp - c) / w) ** 2));
    const beat = Math.min(1, thump(0.08, 0.05) + 0.7 * thump(0.28, 0.06));
    const heart = `rgb(255,${50 + Math.round(70*beat)},${80 + Math.round(50*beat)})`;
    // dibuja una línea centrada, letra por letra, con tamaño y fila propios
    const drawLine = (msg, size, yPx, shown, n0) => {
      ctx.font = `bold ${size}px ${FONT}`;
      const adv = ctx.measureText('M').width;
      const x0 = cx - (msg.length * adv) / 2;
      let n = n0;
      for (let q = 0; q < shown; q++) {
        if (msg[q] === ' ') continue;
        let col = TC[(n + Math.floor(t * 2)) % 3]; n++;
        ctx.shadowBlur = size * 0.6;
        if (msg[q] === '♥') {
          // el corazón crece en cada golpe y vuelve a su tamaño, centrado en su lugar
          const hs = size * (1 + 0.5 * beat);
          ctx.save();
          ctx.font = `bold ${hs}px ${FONT}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = heart; ctx.shadowColor = heart; ctx.shadowBlur = size * (0.6 + 1.4 * beat);
          ctx.fillText('♥', x0 + q*adv + adv/2, yPx + size/2); letters++;
          // zona tocable generosa (mínimo 24 px de radio para dedos en celular)
          heartHit = { x: x0 + q*adv + adv/2, y: yPx + size/2, r: Math.max(24, size * 1.1) };
          ctx.restore();
          continue;
        }
        ctx.fillStyle = col; ctx.shadowColor = col;
        ctx.fillText(msg[q], x0 + q*adv, yPx); letters++;
      }
      return n;
    };
    ctx.save();
    ctx.textBaseline = 'top';

    // abajo: MERRY CHRISTMAS 2026 (como antes)
    const merry = spaced(SALUDO);
    const rB = Math.min(rows - 1, Math.round((baseY + S*0.075) / chh));
    drawLine(merry, Math.max(11, fs * 1.4), rB * chh, Math.ceil(merry.length * textA), 0);

    // arriba: mensaje para Rocío, más grande
    const loveA = clamp((t - 8.4) / 2.2, 0, 1);
    if (loveA > 0) {
      const top = MENSAJE.map(spaced);
      ctx.font = `bold 10px ${FONT}`;
      const perPx = ctx.measureText('M').width / 10;            // ancho por px de fuente
      const big = Math.max(11, Math.min(28, (W * 0.92) / (Math.max(...top.map(l => l.length)) * perPx)));
      const total = top.reduce((n, l) => n + l.length, 0);
      let budget = Math.ceil(total * loveA);
      let y = 22;
      let n = 0;
      top.forEach((msg, li) => {
        const shown = Math.min(msg.length, budget); budget -= shown;
        n = drawLine(msg, big, y, shown, n);
        y += big * 1.6;
      });
      // firma
      const signA = clamp((t - 8.4 - 2.4) / 1.2, 0, 1);
      if (signA > 0) {
        const sig = FIRMA;
        const ss = Math.max(11, Math.round(big * 0.6));
        ctx.font = `${ss}px ${FONT}`;
        ctx.globalAlpha = signA;
        ctx.fillStyle = '#ffe6a3'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = ss * 0.5;
        const wSig = ctx.measureText(sig).width;
        ctx.fillText(sig, cx - wSig / 2, y + ss * 0.1);
        ctx.globalAlpha = 1;
        letters += sig.length - 2;
      }
    }
    ctx.restore();
  }

  // nieve cayendo
  if (snowOn) {
    for (const f of flakes) {
      if (!paused) {
        f.y += f.v * dt; f.d += dt;
        f.x += Math.sin(f.d) * f.sw * dt;
        if (f.y > availH) { f.y = -10; f.x = Math.random() * W; }
        if (f.x < 0) f.x += W; else if (f.x > W) f.x -= W;
      }
      const c = (f.x / cw) | 0, r = (f.y / chh) | 0;
      ctx.fillStyle = f.col;
      ctx.fillText(f.ch, c*cw, r*chh);
    }
  }

  // fuegos artificiales
  if (rockets.length || sparks.length || flashes.length) drawFireworks(paused ? 0 : dt);

  // la canción está recortada a 60 s: entra suave (1.5 s) y se desvanece al final (3 s) antes de repetirse
  // (si el navegador aún no sabe la duración, se deja el volumen normal para que nunca quede en silencio)
  if (!audio.paused) {
    const d = audio.duration, ct = audio.currentTime;
    audio.volume = (isFinite(d) && d > 10) ? 0.85 * clamp(Math.min(ct / 1.5, (d - ct) / 3), 0.05, 1) : 0.85;
  }

  hud(a, letters, lit);
  requestAnimationFrame(frame);
}

// --- fuegos artificiales: cohetes que suben y estallan en chispas de caracteres
// cada paleta: [color principal, color "caliente" más claro]
const FW_PAL = [
  ['#ff3b4e', '#ff9aa5'], ['#ffd23f', '#fff1a6'], ['#3fa2ff', '#a8d6ff'], ['#ff5ad1', '#ffb3ec'],
  ['#4dff8a', '#b6ffd0'], ['#ff9a2e', '#ffd2a0'], ['#b06bff', '#dcc2ff'], ['#3ff0ff', '#b8fbff'],
];
// tipos de explosión: peonía (esfera llena), anillo, doble anillo, sauce dorado y arcoíris
const KINDS = ['peonia', 'anillo', 'doble', 'sauce', 'arcoiris'];
const rockets = [], sparks = [], flashes = [];
const pick = arr => arr[(Math.random() * arr.length) | 0];

function launchFireworks(n = 7){
  if (rockets.length > 28) return;                      // evita amontonar demasiados si se presiona muchas veces
  const availH = H - 46;
  for (let i = 0; i < n; i++) {
    rockets.push({ x: W * (0.1 + 0.8 * Math.random()), y: availH, ty: availH * (0.1 + 0.32 * Math.random()),
      v: availH * (1 + 0.4 * Math.random()), delay: i * 0.3 + Math.random() * 0.15,
      pal: pick(FW_PAL), pal2: pick(FW_PAL), kind: pick(KINDS), trail: [] });
  }
}

function addSpark(r, ang, sp, life, col, hot, opts = {}){
  sparks.push({ x: r.x, y: r.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life, max: life, col, hot,
    trail: [], drag: opts.drag ?? 0.38, grav: opts.grav ?? 1, flicker: opts.flicker ?? Math.random() < 0.35 });
}

function burst(r){
  const S = (H - 46) * (0.26 + Math.random() * 0.1);   // qué tan grande se abre la explosión
  const rnd = () => Math.random() * TAU, fill = () => 0.3 + 0.7 * Math.sqrt(Math.random());
  flashes.push({ x: r.x, y: r.y, life: 0.25, max: 0.25, rad: S * 0.55 });
  if (r.kind === 'anillo') {
    for (let i = 0; i < 90; i++) addSpark(r, i / 90 * TAU, S * 0.95, 1.6 + Math.random() * 0.4, r.pal[0], r.pal[1]);
  } else if (r.kind === 'doble') {
    for (let i = 0; i < 80; i++) addSpark(r, i / 80 * TAU, S, 1.8, r.pal[0], r.pal[1]);
    for (let i = 0; i < 50; i++) addSpark(r, i / 50 * TAU + 0.05, S * 0.5, 1.6, r.pal2[0], r.pal2[1]);
  } else if (r.kind === 'sauce') {                        // chispas doradas lentas que caen como ramas
    for (let i = 0; i < 110; i++) addSpark(r, rnd(), S * fill(), 2.6 + Math.random(), '#ffc94a', '#fff3c4',
      { drag: 0.55, grav: 1.3, flicker: true });
  } else if (r.kind === 'arcoiris') {
    for (let i = 0; i < 140; i++) { const p = pick(FW_PAL); addSpark(r, rnd(), S * fill(), 1.6 + Math.random() * 0.8, p[0], p[1]); }
  } else {                                                // peonía con centro de otro color
    for (let i = 0; i < 120; i++) addSpark(r, rnd(), S * fill(), 1.5 + Math.random() * 0.9, r.pal[0], r.pal[1]);
    for (let i = 0; i < 35; i++) addSpark(r, rnd(), S * 0.3 * Math.random(), 1.2, r.pal2[0], r.pal2[1]);
  }
}

function drawFireworks(dt){
  const g = (H - 46) * 0.28;
  const big = Math.max(12, Math.round(fs * 1.8));       // chispas más grandes que las letras del árbol
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';             // los colores se suman y brillan como luz
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  // destello blanco en el momento de la explosión
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.life -= dt;
    if (f.life <= 0) { flashes.splice(i, 1); continue; }
    const k = f.life / f.max;
    const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.rad);
    gr.addColorStop(0, `rgba(255,250,235,${(0.35 * k).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.rad, 0, TAU); ctx.fill();
  }

  // cohetes subiendo con estela
  ctx.font = `bold ${big}px ${FONT}`;
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    if (r.delay > 0) { r.delay -= dt; continue; }
    r.y -= r.v * dt;
    r.trail.push(r.x + (Math.random() - 0.5) * 3, r.y);
    if (r.trail.length > 20) r.trail.splice(0, 2);
    ctx.fillStyle = '#ffb35c';
    for (let j = 0; j < r.trail.length; j += 2) {
      ctx.globalAlpha = (j + 2) / r.trail.length * 0.6;
      ctx.fillText(j % 4 ? "'" : '.', r.trail[j], r.trail[j + 1]);
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff3c4';
    ctx.fillText('^', r.x, r.y);
    if (r.y <= r.ty) { burst(r); rockets.splice(i, 1); }
  }

  // chispas: blancas al nacer, luego color claro, luego su color, y se apagan con chisporroteo
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    if (s.life <= 0) { sparks.splice(i, 1); continue; }
    const drag = Math.pow(s.drag, dt);
    s.vx *= drag; s.vy = s.vy * drag + g * s.grav * dt;
    s.trail.push(s.x, s.y);
    if (s.trail.length > 8) s.trail.splice(0, 2);       // 4 posiciones anteriores = estela
    s.x += s.vx * dt; s.y += s.vy * dt;
    const k = s.life / s.max;
    let a = Math.min(1, k * 1.5);
    if (s.flicker && k < 0.5 && Math.random() < 0.5) a *= 0.2;
    ctx.fillStyle = s.col;
    for (let j = 0; j < s.trail.length; j += 2) {
      ctx.globalAlpha = a * (j + 2) / (s.trail.length + 2) * 0.45;
      ctx.fillText('.', s.trail[j], s.trail[j + 1]);
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = k > 0.8 ? '#ffffff' : k > 0.5 ? s.hot : s.col;
    ctx.fillText(k > 0.6 ? '*' : k > 0.3 ? '+' : '.', s.x, s.y);
  }
  ctx.restore();
}

// --- HUD
const elT = document.getElementById('timer'), elF = document.getElementById('fps');
let hudAt = 0;
function hud(a, letters, lit){
  const now = performance.now();
  if (now - hudAt < 120) return; hudAt = now;
  elT.textContent = `● t ${t.toFixed(2).padStart(5,'0')}s`;
  elF.innerHTML = `<span class="dot">●</span> ${paused ? 'en pausa' : 'en marcha'} ${Math.round(fps)} fps`;
}

// --- controles
const bPause = document.getElementById('bPause'), bLights = document.getElementById('bLights'),
      bSnow = document.getElementById('bSnow'), bReplay = document.getElementById('bReplay');
const sync = () => {
  bPause.textContent = paused ? 'Reanudar' : 'Pausa';
  bLights.setAttribute('aria-pressed', lightsOn); bSnow.setAttribute('aria-pressed', snowOn);
};
bPause.onclick = () => { paused = !paused; sync(); };
bLights.onclick = () => { lightsOn = !lightsOn; sync(); };
bSnow.onclick = () => { snowOn = !snowOn; sync(); };
bReplay.onclick = () => { t = 0; paused = false; restartAudio(); sync(); };

// --- música: se intenta reproducir al cargar; si el navegador lo bloquea, se pide un toque
const audio = new Audio();
audio.preload = 'auto';                 // empieza a descargar desde que abre la página, no hasta el toque
audio.loop = true;
audio.volume = 0.85;
audio.setAttribute('playsinline', '');
audio.src = './george_michael_careless_whisper.mp3';
audio.load();
const bMusic = document.getElementById('bMusic');
const startScreen = document.getElementById('startScreen'), bStart = document.getElementById('bStart');
function playAudio(){
  if (audio.muted) return;
  const p = audio.play();               // se llama directo dentro del toque: así lo permiten iPhone y Android
  if (p && p.catch) p.catch(() => {});
}
function restartAudio(){
  try { audio.currentTime = 0; } catch (e) { /* aún no cargó: ya está al inicio */ }
  playAudio();
}
// inicio: "Toca para empezar" al centro; con el primer toque o tecla desaparece,
// arranca la música y el árbol empieza a crecer desde cero.
// Se escucha click/touchend (no pointerdown): Safari en iPhone solo deja sonar audio con esos.
const BEGIN_EVENTS = ['click', 'touchend', 'keydown'];
function begin(){
  if (!waiting) return;
  playAudio();                          // primero el audio, antes que cualquier otra cosa
  waiting = false;
  startScreen.hidden = true;
  BEGIN_EVENTS.forEach(ev => removeEventListener(ev, begin));
  t = 0;
}
function showStart(){
  startScreen.hidden = false;
  BEGIN_EVENTS.forEach(ev => addEventListener(ev, begin));
}
bStart.onclick = begin;
document.getElementById('bFire').onclick = () => launchFireworks();
bMusic.onclick = () => {
  audio.muted = !audio.muted;
  if (audio.paused) playAudio();
  bMusic.setAttribute('aria-pressed', !audio.muted);
};
addEventListener('keydown', e => {
  if (waiting) return;   // la primera tecla solo sirve para empezar
  if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); bPause.click(); }
  else if (k === 'l') bLights.click();
  else if (k === 'n') bSnow.click();
  else if (k === 'r') bReplay.click();
  else if (k === 'm') bMusic.click();
  else if (k === 'f') launchFireworks();
});
let dragX = null;
const onHeart = e => heartHit && Math.hypot(e.clientX - heartHit.x, e.clientY - heartHit.y) <= heartHit.r;
cv.addEventListener('pointerdown', e => {
  if (!waiting && onHeart(e)) { launchFireworks(); return; }   // tocar el ♥ lanza fuegos artificiales
  dragX = e.clientX; cv.setPointerCapture(e.pointerId); cv.classList.add('drag');
});
cv.addEventListener('pointermove', e => {
  if (dragX === null) { cv.classList.toggle('heart', !!onHeart(e)); return; }   // manita sobre el corazón
  dragA += (e.clientX - dragX) * 0.01; dragX = e.clientX;
});
const end = () => { dragX = null; cv.classList.remove('drag'); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
addEventListener('resize', resize);

const start = () => { resize(); sync(); showStart(); last = performance.now(); requestAnimationFrame(frame); };
if (document.fonts && document.fonts.load) {
  Promise.race([document.fonts.load(`14px "JetBrains Mono"`), new Promise(r => setTimeout(r, 1200))]).then(start, start);
} else start();
