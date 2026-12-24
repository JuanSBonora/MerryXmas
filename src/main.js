import './style.css';
import { TAU, rng, P, LCOL, RAMP, GREENS, GOLD, TRUNK, SNOW, TRUNK_CH, SNOW_CH } from './geometry.js';
import { MENSAJE, FIRMA, SALUDO, CUENTA_MENSAJE, CUENTA_ABAJO, SANTA_MENSAJE, CANCION_ARBOL, CANCION_SANTA, FOTO, FOTO_TEXTO,
         ANIO_CUENTA, ANIO_CUENTA_SUB, ANIO_MENSAJE, ANIO_SUB, CANCION_ANIO } from './config.js';
import { MODO, FORZADO, FECHAS, ANIO_NUEVO, avance, modoPorFecha } from './fechas.js';
import { createAnio, ANIO_BREAK } from './anio.js';
import { createSanta, SANTA_W, SANTA_H, SANTA_LOOP, SANTA_CW, SANTA_CH } from './santa.js';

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
// qué se ve: cuenta regresiva (árbol a medio crecer), el árbol completo, o Santa
const countdown = MODO === 'cuenta';
let scene = MODO === 'santa' || MODO === 'anio' ? MODO : 'arbol';
let waiting = !countdown;   // hasta que se toca "Toca para empezar", nada avanza (la cuenta regresiva no lleva música)
let heartHit = null;  // dónde está el ♥ del mensaje en este cuadro (para tocarlo y lanzar fuegos)
// en la cuenta regresiva el árbol crece hasta donde va según los días que faltan (sin regalos ni mensaje)
const tTarget = 1.2 + 4.6 * avance();
let santa = null, santaAt = -1, santaLast = 0;
// margen inferior: los botones viven en un menú plegable, así la escena usa toda la pantalla
const PAD = 10;
// chispa en espiral (misma espiral que la guirnalda de geometry.js)
const SPARK_UP = 3.2, GARL_Y0 = 0.18, GARL_DY = 0.75, GARL_TURNS = 5.5;
let willowFired = false, willowPending = false;
const willow = [], drips = [];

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
  if (scene === 'santa') { santaFrame(dt); tail(dt, 0, 0); return; }
  if (scene === 'anio') { anioFrame(dt); tail(dt, 0, 0); return; }
  const tg = countdown ? Math.min(t, tTarget) : t;   // tiempo de crecimiento
  const a = angle + dragA, ca = Math.cos(a), sa = Math.sin(a);
  const pitch = 0.14, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const availH = H - PAD;
  const S = Math.min(availH * 0.6, W * 1.25);
  const baseY = availH * 0.9;
  const cx = W / 2, cy = baseY - 0.5 * S * cp;
  const D = 3.2;

  const grow = ease(clamp(tg / 2.8, 0, 1));
  // una chispa dorada sube en espiral arrastrando la guirnalda; los foquitos y las esferas
  // se encienden cuando pasa a su altura, y al llegar a la punta se prende la estrella
  const garl = clamp((tg - 2.2) / SPARK_UP, 0, 1);
  const sparkY = GARL_Y0 + GARL_DY * garl;              // altura de la chispa (mundo)
  const giftA = clamp((tg - 6.0) / 1.4, 0, 1);
  if (garl >= 1 && !willowFired) { willowFired = true; willowPending = true; }   // ¡medianoche! fuego dorado
  if (tg < 2) willowFired = false;
  const textA = countdown ? 0 : clamp((tg - 7.2) / 1.6, 0, 1);

  heartHit = null;
  zb.fill(1e9); ty.fill(-1); cnt.fill(0);
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const tp = p.type;
    if (tp === 0 && p.gy > grow * 1.0 + 0.01) continue;
    if (tp === 2 && p.u > garl) continue;
    if (tp === 3 && (!lightsOn || garl <= 0 || p.gy > sparkY)) continue;
    if (tp === 4 && grow <= 0) continue;
    if (tp === 6 && (garl <= 0 || p.gy > sparkY + 0.015)) continue;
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
  // el gran fuego dorado va detrás del árbol, como en una ventana de Nochebuena
  if (willow.length) drawWillow(paused ? 0 : dt);

  const buckets = GREENS.map(() => []);
  const gold = GOLD.map(() => []);
  const trunk = TRUNK.map(() => []);
  const snow = SNOW.map(() => []);
  const lights = LCOL.map(() => []);
  const hot = [];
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
      // recién encendido por la chispa: destello blanco un instante
      if (garl < 1 && sparkY - p.gy < 0.05) { lit++; hot.push(x, y, '@'); continue; }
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
  ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = fs * 2.4; flush(hot, '#fffbe8');
  ctx.restore();

  // la chispa: cabeza brillante y estela sobre la espiral de la guirnalda
  if (garl > 0 && garl < 1) {
    const proj = u => {
      const yb = GARL_Y0 + GARL_DY * u, phi = TAU * GARL_TURNS * u, rr = (1 - yb) * 0.40 + 0.027;
      const px = Math.cos(phi) * rr, pz = Math.sin(phi) * rr;
      const x = px*ca - pz*sa, z = px*sa + pz*ca, yc = yb - 0.5;
      const y2 = yc*cp - z*sp, z2 = yc*sp + z*cp, s = D / (D + z2);
      return [cx + x*s*S, cy - y2*s*S, z2];
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const big = Math.max(15, Math.round(fs * 2.6));
    // halo de luz alrededor de la cabeza, para que se note aunque las letras sean chiquitas
    {
      const [hx, hy, hz] = proj(garl), hr = Math.max(22, fs * 4.5);
      const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
      const ha = hz > 0.05 ? 0.18 : 0.42;
      gr.addColorStop(0, `rgba(255,225,150,${ha})`); gr.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
    }
    for (let k = 14; k >= 0; k--) {
      const [x, y, z2] = proj(Math.max(0, garl - k * 0.0045));
      const behind = z2 > 0.05 ? 0.35 : 1;           // detrás del árbol se ve más tenue
      const f = 1 - k / 15;
      ctx.globalAlpha = behind * (k === 0 ? 1 : 0.15 + 0.6 * f * f);
      ctx.font = `bold ${k === 0 ? big : Math.max(8, Math.round(fs * (0.8 + 0.6 * f)))}px ${FONT}`;
      ctx.fillStyle = k === 0 ? '#ffffff' : k < 4 ? '#fff0b0' : '#ffc94a';
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = k === 0 ? big * 1.8 : fs;
      ctx.fillText(k === 0 ? '*' : k < 5 ? '+' : '.', x + (k ? (Math.random() - 0.5) * fs * 0.4 : 0), y);
    }
    // chispitas que se desprenden y caen
    if (!paused && Math.random() < 0.6) {
      const [x, y] = proj(garl);
      drips.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20, life: 0.7 + Math.random() * 0.5, max: 1.2 });
    }
    ctx.restore();
  }
  if (drips.length) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.font = `bold ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i];
      if (!paused) { d.life -= dt; d.vy += 120 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      if (d.life <= 0) { drips.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, d.life / d.max * 1.6);
      ctx.fillStyle = d.life > 0.6 ? '#fff0b0' : '#ffb347';
      ctx.fillText(d.life > 0.5 ? '+' : '.', d.x, d.y);
    }
    ctx.restore();
  }

  // estrella en la punta: se prende cuando la chispa llega
  if (grow > 0.97 && garl >= 1) {
    const yc = 1.06 - 0.5, y2 = yc*cp, z2 = yc*sp, s = D/(D+z2);
    const c = Math.round(cx / cw), r = Math.round((cy - y2*s*S) / chh);
    const pulse = 0.6 + 0.4*Math.sin(t*3);
    const frames = [
      ['   ###   ', ' *##@##* ', '  #@@@#  ', '  #@#@#  ', '   *#*   '],
      ['   #*#   ', ' *#@@@#* ', '  ##@##  ', '  #@#@#  ', '   *#*   ']
    ];
    const fr = frames[Math.floor(t*2.5) % 2];
    // al prenderse da un "golpe": nace más grande y se asienta en medio segundo
    const starAge = tg - (2.2 + SPARK_UP);
    const k2 = 1.7 * (1 + 0.7 * Math.exp(-Math.max(0, starAge) * 5)), sfs = fs * k2, scw = cw * k2, sch = chh * k2;
    const sx = c * cw + cw / 2 - 4.5 * scw, sy = r * chh - 3.6 * sch;
    if (willowPending) { willowPending = false; launchWillow(c * cw + cw / 2, sy + 2 * sch); }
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
  if (countdown) drawCountdown(cx, baseY, S);
  if (textA > 0) {
    ctx.save();
    ctx.textBaseline = 'top';

    // abajo: MERRY CHRISTMAS 2026 (como antes)
    const merry = spaced(SALUDO);
    const rB = Math.min(rows - 1, Math.round((baseY + S*0.075) / chh));
    drawLine(merry, Math.max(11, fs * 1.4), rB * chh, Math.ceil(merry.length * textA), 0, cx);

    // arriba: mensaje para Rocío, más grande
    const loveA = clamp((t - 8.4) / 2.2, 0, 1);
    if (loveA > 0) drawTopMessage(MENSAJE, loveA, clamp((t - 8.4 - 2.4) / 1.2, 0, 1), cx);
    ctx.restore();
  }

  tail(dt, letters, lit);
}

// lo que se dibuja encima en cualquier escena: nieve, fuegos, volumen, HUD y el siguiente cuadro
function tail(dt, letters, lit){
  const availH = H - PAD;
  // nieve cayendo (la escena de Santa ya trae su propia nieve)
  if (snowOn && scene === 'arbol') {
    ctx.font = `bold ${fs}px ${FONT}`; ctx.textBaseline = 'top';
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

  // la cuenta regresiva llegó a cero con la página abierta: se recarga para mostrar la sorpresa
  if (!FORZADO && modoPorFecha() !== MODO) { location.reload(); return; }

  hud(0, letters, lit);
  requestAnimationFrame(frame);
}

// --- textos
const TC = ['#ff4d5e', '#ffd34d', '#4fe07f'];
// latido "pum-pum": dos golpes seguidos y una pausa, cada 1.1 s
function heartBeat(){
  const hp = (t % 1.1) / 1.1;
  const thump = (c, w) => Math.exp(-(((hp - c) / w) ** 2));
  return Math.min(1, thump(0.08, 0.05) + 0.7 * thump(0.28, 0.06));
}
// dibuja una línea centrada en cx, letra por letra, con tamaño y fila propios
function drawLine(msg, size, yPx, shown, n0, cx){
  const beat = heartBeat();
  const heart = `rgb(255,${50 + Math.round(70*beat)},${80 + Math.round(50*beat)})`;
  ctx.font = `bold ${size}px ${FONT}`;
  const adv = ctx.measureText('M').width;
  const x0 = cx - (msg.length * adv) / 2;
  let n = n0;
  for (let q = 0; q < shown; q++) {
    if (msg[q] === ' ') continue;
    const col = TC[(n + Math.floor(t * 2)) % 3]; n++;
    ctx.shadowBlur = size * 0.6;
    if (msg[q] === '♥') {
      // el corazón crece en cada golpe y vuelve a su tamaño, centrado en su lugar
      const hs = size * (1 + 0.5 * beat);
      ctx.save();
      ctx.font = `bold ${hs}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = heart; ctx.shadowColor = heart; ctx.shadowBlur = size * (0.6 + 1.4 * beat);
      ctx.fillText('♥', x0 + q*adv + adv/2, yPx + size/2);
      // zona tocable generosa (mínimo 24 px de radio para dedos en celular)
      heartHit = { x: x0 + q*adv + adv/2, y: yPx + size/2, r: Math.max(24, size * 1.1) };
      ctx.restore();
      continue;
    }
    ctx.fillStyle = col; ctx.shadowColor = col;
    ctx.fillText(msg[q], x0 + q*adv, yPx);
  }
  return n;
}
// tamaño del mensaje de arriba: lo más grande que quepa a lo ancho
function topSize(lines){
  ctx.font = `bold 10px ${FONT}`;
  const perPx = ctx.measureText('M').width / 10;
  return Math.max(8, Math.min(28, (W * 0.92) / (Math.max(...lines.map(l => l.length)) * perPx)));
}
// mensaje grande de arriba + firma; devuelve dónde termina (y en px)
function drawTopMessage(lines, shownA, signA, cx, sign = FIRMA){
  const top = lines.map(spaced);
  const big = topSize(top);
  const total = top.reduce((n, l) => n + l.length, 0);
  let budget = Math.ceil(total * shownA), y = 22, n = 0;
  ctx.save(); ctx.textBaseline = 'top';
  top.forEach(msg => {
    const shown = Math.min(msg.length, budget); budget -= shown;
    n = drawLine(msg, big, y, shown, n, cx);
    y += big * 1.6;
  });
  const ss = Math.max(11, Math.round(big * 0.6));
  if (signA > 0) {
    ctx.font = `${ss}px ${FONT}`;
    ctx.globalAlpha = signA;
    ctx.fillStyle = '#ffe6a3'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = ss * 0.5;
    ctx.fillText(sign, cx - ctx.measureText(sign).width / 2, y + ss * 0.1);
  }
  ctx.restore();
  return y + ss * 1.6;
}

// cuenta regresiva: mensaje arriba, días/horas/minutos/segundos y la cita abajo
function drawCountdown(cx, baseY, S){
  const A = clamp(t / 2, 0, 1);
  const y = drawTopMessage(CUENTA_MENSAJE, A, 0, cx) - 6;
  const ms = Math.max(0, FECHAS.arbol - Date.now());
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  const p2 = v => String(v).padStart(2, '0');
  const txt = `${d} ${d === 1 ? 'DÍA' : 'DÍAS'}  ${p2(h)}:${p2(m)}:${p2(s)}`;
  const size = Math.round(topSize(CUENTA_MENSAJE.map(spaced)) * 1.35);
  ctx.save();
  ctx.globalAlpha = clamp((t - 1.5) / 1, 0, 1);
  ctx.font = `bold ${size}px ${FONT}`; ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffdc66'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = size * 0.7;
  ctx.fillText(txt, cx - ctx.measureText(txt).width / 2, y);
  ctx.restore();
  // abajo, donde el 24 dirá MERRY CHRISTMAS
  const low = spaced(CUENTA_ABAJO);
  const rB = Math.min(rows - 1, Math.round((baseY + S*0.075) / chh));
  ctx.save(); ctx.textBaseline = 'top';
  drawLine(low, Math.max(11, Math.min(fs * 1.4, (W * 0.92) / (low.length * 0.6))), rB * chh, Math.ceil(low.length * clamp((t - 2.5) / 2, 0, 1)), 0, cx);
  ctx.restore();
}

// --- escena de Santa: mensaje arriba y la animación debajo, centrada
let giftHits = [];
function santaFrame(dt){
  if (!santa) santa = createSanta(FONT);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  // alto real de la barra de botones (en celular se acomoda en varias líneas)
  const cx = W / 2, availH = H - PAD;
  heartHit = null;
  // reserva el alto del mensaje aunque todavía no aparezca, para que la escena no brinque
  const big = topSize(SANTA_MENSAJE.map(spaced));
  const topH = 22 + SANTA_MENSAJE.length * big * 1.6 + Math.max(11, big * 0.6) * 1.6 + 6;
  // tamaño de celda: que la escena original quepa completa debajo del mensaje;
  // luego la cuadrícula crece hasta cubrir toda la pantalla (más cielo arriba, más bosque a los lados)
  const k = Math.min(W / SANTA_W, (availH - topH) / SANTA_H);
  const cwp = SANTA_CW * k, chp = SANTA_CH * k;
  const cols = Math.ceil(W / cwp), rws = Math.ceil(availH / chp);
  santa.layout(cols, rws, Math.ceil(topH / chp));
  const dw = cols * cwp, dh = rws * chp;
  const dx = (W - dw) / 2, dy = availH - dh;
  // la escena se calcula a 30 cuadros por segundo, como el original
  const ts = t % SANTA_LOOP;
  if (santaAt < 0 || (!paused && Math.abs(t - santaLast) >= 1 / 30) || (t < santaLast)) {
    const sc = cwp * dpr > SANTA_CW * 1.3 ? 2 : 1;
    santa.render(ts, sc); santaLast = t; santaAt = ts;
  }
  santa.draw(ctx, dx, dy, dw, dh);
  // dónde están los regalos tocables, en pixeles (zona generosa para dedos)
  giftHits = santa.gifts().map(([c, r]) => ({ x: dx + (c + 0.5) * cwp, y: dy + (r + 0.5) * chp, r: Math.max(30, 6 * cwp) }));
  if (!waiting) drawTopMessage(SANTA_MENSAJE, clamp((t - 0.8) / 2, 0, 1), clamp((t - 3) / 1.2, 0, 1), cx);
}

// --- escena de Año Nuevo: cuenta regresiva a la medianoche y luego el gran espectáculo
let anio = null, anioT = 0, anioShow = false, anioBoomed = false;
const withYear = s => s.replace('{AÑO}', ANIO_NUEVO);
function resetAnio(){ anioT = 0; anioShow = false; anioBoomed = false; if (anio) anio.reset(); }
function anioFrame(dt){
  if (!anio) anio = createAnio(FONT, cv);
  const cx = W / 2, availH = H - PAD;
  heartHit = null;
  const msg = withYear(anioShow ? ANIO_MENSAJE : ANIO_CUENTA);
  const big = topSize([spaced(msg)]);
  anio.layout(W, H, availH, fs, cw, chh, dpr, 22 + big * 1.6 + Math.max(11, big * 0.6) * 1.6 + 8);
  const ms = FECHAS.nuevo - Date.now();
  const run = !paused && !waiting;
  // el cohete sale 2.2 s antes de las 12 para que estalle justo a la medianoche;
  // si abre la página ya pasada la medianoche, el espectáculo empieza desde el cohete
  if (!anioShow && !waiting && ms <= ANIO_BREAK * 1000) {
    anioShow = true;
    anioT = ms > 0 ? ANIO_BREAK - ms / 1000 : 0;
  }
  if (run && anioShow) anioT += dt;
  const boom = anio.draw(ctx, paused ? 0 : dt, t, anioShow ? anioT : -1, !anioShow || anioT % 22 > 15);
  // con el primer estallido la canción vuelve a empezar, para que arranque junto con el fuego
  if (boom && !anioBoomed) { anioBoomed = true; if (!audio.paused) restartAudio(); }
  if (waiting) return;
  const { cy, R, horizonY } = anio.geo();
  if (!anioShow) {
    drawTopMessage([msg], clamp(t / 2, 0, 1), clamp((t - 2) / 1.2, 0, 1), cx, ANIO_CUENTA_SUB);
  } else {
    drawTopMessage([msg], clamp((anioT - ANIO_BREAK - 0.6) / 2, 0, 1), clamp((anioT - ANIO_BREAK - 2.8) / 1.2, 0, 1), cx);
    // abajo, sobre el agua: el deseo para el año que empieza, letra por letra
    const sub = ANIO_SUB, n = Math.ceil(sub.length * clamp((anioT - ANIO_BREAK - 3.5) / 2.5, 0, 1));
    if (n > 0) {
      const ssz = Math.max(11, Math.min(fs * 2, (W * 0.9) / (sub.length * 0.6)));
      ctx.save();
      ctx.font = `italic ${ssz}px ${FONT}`; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe6a3'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = ssz * 0.8;
      const wTot = ctx.measureText(sub).width;
      ctx.fillText(sub.slice(0, n), cx - wTot / 2, horizonY + (availH - horizonY) * 0.5);
      ctx.restore();
    }
  }
  // reloj hasta la medianoche; los últimos 10 segundos, números gigantes que laten
  if (ms > 0) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ms <= 10000) {
      const n = Math.ceil(ms / 1000), f = (ms % 1000) / 1000;
      const sz = R * 0.9 * (0.85 + 0.35 * f);
      ctx.font = `bold ${sz}px ${FONT}`;
      ctx.globalAlpha = 0.35 + 0.65 * f;
      ctx.fillStyle = TC[n % 3]; ctx.shadowColor = TC[n % 3]; ctx.shadowBlur = sz * 0.25;
      ctx.fillText(String(n), cx, cy);
    } else {
      const h = Math.floor(ms / 36e5), m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
      const p2 = v => String(v).padStart(2, '0');
      const sz = Math.round(big * 1.7);
      ctx.globalAlpha = clamp((t - 1.5) / 1, 0, 1);
      ctx.font = `bold ${sz}px ${FONT}`;
      ctx.fillStyle = '#ffdc66'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = sz * 0.7;
      ctx.fillText(`${p2(h)}:${p2(m)}:${p2(s)}`, cx, cy);
    }
    ctx.restore();
  }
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
  const availH = H - PAD;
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
  const S = (H - PAD) * (0.26 + Math.random() * 0.1);   // qué tan grande se abre la explosión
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

// gran fuego dorado tipo sauce: se abre detrás de la estrella y sus chispas caen como ramas largas
function launchWillow(x, y){
  const S0 = (H - PAD) * 0.36;
  flashes.push({ x, y, life: 0.6, max: 0.6, rad: S0 * 1.1 });
  const n = Math.round(Math.min(340, Math.max(180, W * H / 2200)));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = S0 * (0.45 + 0.55 * Math.sqrt(Math.random())) * 1.6;
    const life = 3.4 + Math.random() * 1.6;
    willow.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.85 - S0 * 0.25, life, max: life, trail: [], tick: 0,
      hot: Math.random() < 0.15 });   // algunas chispas más claras, casi blancas
  }
}
function drawWillow(dt){
  const g = (H - PAD) * 0.13;
  const size = Math.max(9, Math.round(fs * 1.35));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = willow.length - 1; i >= 0; i--) {
    const s = willow[i];
    s.life -= dt;
    if (s.life <= 0) { willow.splice(i, 1); continue; }
    if (dt > 0) {
      const drag = Math.pow(0.18, dt);              // se frenan rápido y luego caen despacio
      s.vx *= drag; s.vy = s.vy * drag + g * dt;
      if (++s.tick % 2 === 0) { s.trail.push(s.x, s.y); if (s.trail.length > 44) s.trail.splice(0, 2); }
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    const k = s.life / s.max;
    const a = Math.min(1, k * 1.8) * (k < 0.3 && Math.random() < 0.4 ? 0.3 : 1);   // chisporrotea al final
    // rama: del dorado oscuro (lo más viejo) al dorado claro (cerca de la cabeza)
    const L = s.trail.length;
    for (let j = 0; j < L; j += 2) {
      const f = (j + 2) / (L + 2);
      ctx.globalAlpha = a * f * 0.55;
      ctx.fillStyle = f > 0.75 ? '#ffd966' : f > 0.4 ? '#e8a530' : '#a8650f';
      ctx.fillText(f > 0.7 ? '|' : f > 0.35 ? ':' : '.', s.trail[j], s.trail[j + 1]);
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = k > 0.85 ? '#ffffff' : s.hot ? '#fff3c4' : '#ffcf5a';
    ctx.fillText(k > 0.6 ? '*' : '+', s.x, s.y);
  }
  ctx.restore();
}

function drawFireworks(dt){
  const g = (H - PAD) * 0.28;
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
bReplay.onclick = () => { t = 0; paused = false; resetAnio(); restartAudio(); sync(); };

// --- música: se intenta reproducir al cargar; si el navegador lo bloquea, se pide un toque
const audio = new Audio();
audio.preload = 'auto';                 // empieza a descargar desde que abre la página, no hasta el toque
audio.loop = true;
audio.volume = 0.85;
audio.setAttribute('playsinline', '');
const songFor = sc => sc === 'santa' ? CANCION_SANTA : sc === 'anio' ? CANCION_ANIO : CANCION_ARBOL;
if (!countdown) { audio.src = songFor(scene); audio.load(); }   // la cuenta regresiva va sin música
const bMusic = document.getElementById('bMusic');
const startScreen = document.getElementById('startScreen'), bStart = document.getElementById('bStart');
function playAudio(){
  if (audio.muted || countdown) return;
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

// del 25 en adelante se puede ir y venir entre las escenas ya abiertas, cada una con su canción
const bScene = document.getElementById('bScene');
const SCENES = MODO === 'anio' ? ['anio', 'arbol', 'santa'] : MODO === 'santa' ? ['santa', 'arbol'] : [scene];
const SCENE_NAME = { arbol: 'Ver el árbol', santa: 'Ver a Santa', anio: 'Ver Año Nuevo' };
const nextScene = () => SCENES[(SCENES.indexOf(scene) + 1) % SCENES.length];
function syncScene(){
  bScene.hidden = SCENES.length < 2;
  bScene.textContent = SCENE_NAME[nextScene()];
  bLights.hidden = bSnow.hidden = scene !== 'arbol';
  bMusic.hidden = countdown;
  document.querySelector('.bar .hint').hidden = scene !== 'arbol';
  document.title = countdown ? 'Cuenta regresiva ♥' : scene === 'santa' ? '¡Feliz Navidad! ♥' : scene === 'anio' ? '¡Feliz Año Nuevo! ♥' : 'Árbol ASCII';
}
bScene.onclick = () => {
  scene = nextScene();
  t = 0; paused = false; santaAt = -1; resetAnio();
  audio.src = songFor(scene); playAudio();
  syncScene(); sync();
};
document.getElementById('bFire').onclick = () => launchFireworks();

// menú ☰: abre y cierra el panel de opciones; se cierra al elegir algo, al tocar la escena o con Esc
const bMenu = document.getElementById('bMenu'), menu = document.getElementById('menu');
function setMenu(open){
  menu.classList.toggle('open', open);
  bMenu.setAttribute('aria-expanded', open);
  bMenu.textContent = open ? '✕' : '☰';
  bMenu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
}
bMenu.onclick = e => { e.stopPropagation(); setMenu(!menu.classList.contains('open')); };
menu.addEventListener('click', e => { if (e.target.tagName === 'BUTTON') setTimeout(() => setMenu(false), 120); });
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
cv.addEventListener('pointerdown', () => setMenu(false));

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
const onGift = e => scene === 'santa' && giftHits.some(g => Math.hypot(e.clientX - g.x, e.clientY - g.y) <= g.r);

// foto sorpresa: solo aparece si toca un regalo en la escena de Santa
const photo = document.getElementById('photo'), photoImg = document.getElementById('photoImg');
const pcv = document.getElementById('photoAscii'), pctx = pcv.getContext('2d');
document.getElementById('photoCap').textContent = FOTO_TEXTO;
let photoReady = false, photoCells = null, photoT = 0, photoLast = 0, photoAnim = 0, showReal = false;
photoImg.onload = () => { photoReady = true; if (!photo.hidden) layoutPhoto(); };
// la foto se convierte en celdas: un carácter según lo claro del pixel, pintado con su color
const PH_RAMP = ' .,:;=+*o#%@';
function layoutPhoto(){
  const ar = photoImg.naturalWidth / photoImg.naturalHeight;
  let w = Math.min(innerWidth * 0.86, 520), h = w / ar;
  const maxH = innerHeight * 0.7;
  if (h > maxH) { h = maxH; w = h * ar; }
  const d = Math.min(devicePixelRatio || 1, 2);
  pcv.width = Math.round(w * d); pcv.height = Math.round(h * d);
  pcv.style.width = `${Math.round(w)}px`; pcv.style.height = `${Math.round(h)}px`;
  photoImg.style.width = pcv.style.width; photoImg.style.height = pcv.style.height;
  // tamaño de letra: ~70 columnas, mínimo 6 px en celular
  const f = Math.max(6, Math.min(10, w / 70));
  pctx.setTransform(d, 0, 0, d, 0, 0);
  pctx.font = `bold ${f}px ${FONT}`;
  const cw = pctx.measureText('M').width, ch = f * 1.05;
  const cols = Math.floor(w / cw), rows = Math.floor(h / ch);
  const s = document.createElement('canvas'); s.width = cols; s.height = rows;
  const sctx = s.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(photoImg, 0, 0, cols, rows);
  const px = sctx.getImageData(0, 0, cols, rows).data;
  const r2 = rng(11);
  const n = cols * rows, lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
  // brillo y contraste automáticos: estira del 3% más oscuro al 98% más claro
  const sorted = Float32Array.from(lum).sort();
  const lo = sorted[Math.floor(n * 0.03)], hi = Math.max(lo + 0.05, sorted[Math.floor(n * 0.98)]);
  photoCells = { cols, rows, cw, ch, f, w, h, ox: (w - cols * cw) / 2, oy: (h - rows * ch) / 2, list: [] };
  for (let i = 0; i < n; i++) {
    const L = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo)));
    const ci = Math.min(PH_RAMP.length - 1, Math.round(Math.pow(L, 0.75) * (PH_RAMP.length - 1)));
    // el color también se aclara con el mismo ajuste (sin perder el tono)
    const k = Math.min(3, (0.35 + 0.65 * Math.pow(L, 0.75)) / Math.max(0.04, lum[i])) * 1.1;
    const r = Math.min(255, px[i * 4] * k) | 0, g = Math.min(255, px[i * 4 + 1] * k) | 0, b = Math.min(255, px[i * 4 + 2] * k) | 0;
    photoCells.list.push({ x: i % cols, y: (i / cols) | 0, c: PH_RAMP[Math.max(1, ci)],
      col: `rgb(${r},${g},${b})`, bg: `rgba(${r},${g},${b},${(0.08 + 0.22 * L).toFixed(2)})`,
      at: ((i % cols) / cols) * 0.35 + r2() * 0.9, ph: r2() * TAU });
  }
}
// dibuja la foto en ASCII: las letras van apareciendo y luego titilan muy suave
function drawPhoto(now){
  if (photo.hidden) { photoAnim = 0; return; }
  const dt = Math.min(0.05, (now - photoLast) / 1000); photoLast = now; photoT += dt;
  // ya completa: se queda fija (no hace falta redibujar miles de letras en cada cuadro)
  const settled = photoT / 1.6 > 1.35;
  if (photoCells && !showReal && !(settled && photoCells.done)) {
    const { cw, ch, f, w, h, ox, oy, list } = photoCells;
    if (settled) photoCells.done = true;
    pctx.fillStyle = '#04070a'; pctx.fillRect(0, 0, w, h);
    pctx.font = `bold ${f}px ${FONT}`; pctx.textBaseline = 'top';
    const p = photoT / 1.6;   // en 1.6 s aparece completa
    // fondo tenue del color de cada celda: así la imagen se reconoce aunque las letras sean chiquitas
    for (const q of list) {
      if (q.at > p) continue;
      pctx.fillStyle = q.bg;
      pctx.fillRect(ox + q.x * cw, oy + q.y * ch, cw + 0.5, ch + 0.5);
    }
    for (const q of list) {
      if (q.at > p) continue;
      const fresh = p - q.at < 0.08;   // recién aparecida: brilla en dorado un instante
      pctx.globalAlpha = settled ? 1 : 0.88 + 0.12 * Math.sin(photoT * 2 + q.ph);
      pctx.fillStyle = fresh ? '#ffe9a8' : q.col;
      pctx.fillText(q.c, ox + q.x * cw, oy + q.y * ch);
    }
    pctx.globalAlpha = 1;
  }
  photoAnim = requestAnimationFrame(drawPhoto);
}
function setReal(v){ showReal = v; pcv.hidden = v; photoImg.hidden = !v; if (photoCells) photoCells.done = false; }
function showPhoto(){
  if (!photoImg.getAttribute('src')) photoImg.src = FOTO;
  setReal(false);
  photo.hidden = false;
  if (photoReady) layoutPhoto();
  photoT = 0; photoLast = performance.now();
  if (!photoAnim) photoAnim = requestAnimationFrame(drawPhoto);
  requestAnimationFrame(() => photo.classList.add('open'));
  clearTimeout(photoHideTimer);
  photoOpenedAt = performance.now();
}
let photoOpenedAt = 0, photoHideTimer = 0;
function hidePhoto(){ photo.classList.remove('open'); photoHideTimer = setTimeout(() => { photo.hidden = true; }, 250); }
// tocar la foto cambia entre ASCII y la foto real; tocar afuera (o la ✕) la cierra
photo.addEventListener('click', e => {
  // el mismo toque que abrió la foto suelta un "click" justo después: ese no cuenta
  if (performance.now() - photoOpenedAt < 600) return;
  if (e.target === pcv || e.target === photoImg) { setReal(!showReal); return; }
  hidePhoto();
});
addEventListener('resize', () => { if (!photo.hidden && photoReady) layoutPhoto(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !photo.hidden) hidePhoto(); });
// precarga la foto unos segundos después de empezar, para que aparezca al instante
if (MODO === 'santa' || MODO === 'anio') setTimeout(() => { if (!photoImg.getAttribute('src')) photoImg.src = FOTO; }, 4000);

cv.addEventListener('pointerdown', e => {
  if (!waiting && onGift(e)) { e.preventDefault(); showPhoto(); return; }   // tocar un regalo muestra la foto
  if (!waiting && onHeart(e)) { launchFireworks(); return; }   // tocar el ♥ lanza fuegos artificiales
  dragX = e.clientX; cv.setPointerCapture(e.pointerId); cv.classList.add('drag');
});
cv.addEventListener('pointermove', e => {
  if (dragX === null) { cv.classList.toggle('heart', !waiting && !!(onHeart(e) || onGift(e))); return; }   // manita sobre el corazón o un regalo
  dragA += (e.clientX - dragX) * 0.01; dragX = e.clientX;
});
const end = () => { dragX = null; cv.classList.remove('drag'); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
addEventListener('resize', resize);

const start = () => { resize(); sync(); syncScene(); if (!countdown) showStart(); last = performance.now(); requestAnimationFrame(frame); };
if (document.fonts && document.fonts.load) {
  Promise.race([document.fonts.load(`14px "JetBrains Mono"`), new Promise(r => setTimeout(r, 1200))]).then(start, start);
} else start();
