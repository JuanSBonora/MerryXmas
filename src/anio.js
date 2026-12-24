// Escena de Año Nuevo: ciudad de noche junto al agua y un gran espectáculo de fuegos artificiales,
// todo hecho con caracteres, igual que el árbol.
//   cohete con mecha  →  destello en cruz  →  flor dorada con bolitas de colores
//   →  esfera de mini explosiones  →  lluvia de sauce dorado que cae despacio,
// y el agua refleja todo lo que pasa arriba.
import { TAU, rng } from './geometry.js';

export const ANIO_BREAK = 2.2;     // segundos que tarda el cohete en subir hasta estallar
const PERIOD = 22;                 // el espectáculo se repite cada 22 s

const SAT_COL = ['#ff4d6d', '#3ddc84', '#4da3ff', '#b06bff', '#3ff0ff', '#ff6ad5', '#ffa23f', '#ff4d6d', '#4da3ff'];
const FUSE = "|!:.+'";

export function createAnio(FONT, canvas){
  let W = 0, H = 0, availH = 0, fs = 8, cw = 5, chh = 9, dpr = 1, topH = 80, key = '';
  let horizonY = 0, cityH = 0, cityTop = 0, cx = 0, cy = 0, R = 100, size = 10;
  let city = null, lights = [], stars = [], towers = [];
  const gold = [], sats = [], dots = [], crackle = [];
  let prevS = -1, popAt = 0;

  function layout(w, h, ah, f, c, ch, d, top){
    const k = [w, h, ah, f, c, ch, d, Math.round(top)].join();
    if (k === key) return;
    key = k; W = w; H = h; availH = ah; fs = f; cw = c; chh = ch; dpr = d; topH = top;
    horizonY = Math.round(availH * 0.72);
    cityH = Math.round(Math.min(availH * 0.16, 150));
    cityTop = horizonY - cityH;
    cx = W / 2;
    R = Math.max(60, Math.min(W * 0.44, (cityTop - topH) * 0.5));
    cy = topH + (cityTop - topH) * 0.46;
    size = Math.max(9, Math.round(fs * 1.35));
    buildSky(); buildCity();
  }

  function buildSky(){
    const r = rng(31);
    stars = [];
    const n = Math.round(W * horizonY / 2600);
    for (let i = 0; i < n; i++) {
      const v = r();
      stars.push({ x: r() * W, y: r() * (cityTop - 4), ch: v < .6 ? '.' : v < .9 ? '+' : '*', ph: r() * TAU, sp: 0.5 + r() * 2, b: 0.25 + r() * 0.5 });
    }
  }

  // la ciudad (edificios, puente y cables) se dibuja una sola vez en un lienzo aparte;
  // las ventanas y luces se dibujan en cada cuadro para que titilen
  function buildCity(){
    const r = rng(77);
    city = document.createElement('canvas');
    city.width = Math.max(1, Math.round(W * dpr)); city.height = Math.max(1, Math.round(cityH * dpr));
    const g = city.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = `${fs}px ${FONT}`; g.textBaseline = 'top';
    lights = []; towers = [];
    const cols = Math.ceil(W / cw), rws = Math.floor(cityH / chh);
    const deckR = rws - 2;                       // fila del puente
    // edificios
    let c = 0;
    while (c < cols) {
      const bw = 3 + Math.floor(r() * 7);
      if (r() < 0.12) { c += 1 + Math.floor(r() * 3); continue; }
      const tall = r() < 0.18;
      const bh = Math.max(2, Math.round((tall ? 0.55 + r() * 0.45 : 0.15 + Math.pow(r(), 1.5) * 0.5) * (rws - 1)));
      const top = rws - bh;
      for (let y = top; y < rws; y++) {
        for (let x = c; x < Math.min(cols, c + bw); x++) {
          const edge = x === c || x === c + bw - 1 || y === top;
          g.fillStyle = edge ? '#3a4d75' : '#1f2b47';
          g.fillText(edge ? (y === top ? '_' : '|') : ':', x * cw, y * chh);
          if (!edge && (x - c) % 2 === 1 && y % 2 === 0 && r() < 0.6) {
            const v = r();
            lights.push({ x: x * cw, y: cityTop + y * chh, ch: v < .5 ? '.' : ':', col: v < .7 ? '#ffd88a' : v < .9 ? '#fff2c8' : '#9fd2ff',
              ph: r() * TAU, sp: 0.2 + r() * 0.8, b: 0.45 + r() * 0.5 });
          }
        }
      }
      if (tall && r() < 0.7) lights.push({ x: (c + (bw >> 1)) * cw, y: cityTop + (top - 1) * chh, ch: '*', col: '#ff3b3b', ph: r() * TAU, sp: 2.5, b: 1, blink: true });
      c += bw;
    }
    // puente atirantado: tablero, dos torres y cables en abanico
    for (let x = 0; x < cols; x++) {
      g.fillStyle = '#4a6fa8';
      g.fillText('=', x * cw, deckR * chh);
      if (x % 3 === 0) lights.push({ x: x * cw, y: cityTop + (deckR - 1) * chh + chh * 0.45, ch: '.', col: '#ffe7a8', ph: x * 0.7, sp: 1.2, b: 0.9 });
    }
    const towerH = Math.min(deckR, Math.max(4, Math.round(rws * 0.75)));
    [0.17, 0.83].forEach(fx => {
      const tc = Math.round(cols * fx), topR = deckR - towerH;
      for (let y = topR; y < rws; y++) { g.fillStyle = '#7d9fd6'; g.fillText('H', tc * cw, y * chh); }
      towers.push({ x: tc * cw, y: cityTop + (topR - 1) * chh });
      lights.push({ x: tc * cw, y: cityTop + (topR - 1) * chh, ch: '*', col: '#ff3b3b', ph: fx * 9, sp: 3, b: 1, blink: true });
      const span = Math.max(8, Math.round(cols * 0.13));
      g.fillStyle = '#5577aa';
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 1; k <= 6; k++) {
          const x0 = tc * cw + cw / 2, y0 = topR * chh + chh * 0.5;
          const x1 = (tc + s * Math.round(span * k / 6)) * cw + cw / 2, y1 = deckR * chh;
          const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (cw * 0.9)));
          for (let i = 1; i < steps; i++) {
            const u = i / steps;
            g.fillText(s > 0 ? '\\' : '/', x0 + (x1 - x0) * u - cw / 2, y0 + (y1 - y0) * u - chh / 2);
          }
        }
      }
    });
    // la orilla: una franja de luces chiquitas, como en la ciudad del video
    for (let x = 0; x < cols; x++) {
      if (r() < 0.55) {
        const v = r();
        lights.push({ x: x * cw, y: cityTop + (rws - 1) * chh, ch: v < .7 ? '.' : ':', col: v < .6 ? '#ffcf7a' : v < .85 ? '#fff0c4' : '#ffb26b', ph: r() * TAU, sp: 0.5 + r() * 2, b: 0.5 + r() * 0.5 });
      }
    }
  }

  // --- piezas del espectáculo
  function chrysanthemum(){
    const n = Math.round(Math.min(300, Math.max(170, W * H / 2600)));
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, ph = Math.random() * TAU, m = Math.sqrt(1 - u * u);   // dirección en una esfera
      const sp = R * 2.5 * (0.88 + Math.random() * 0.12);
      const life = 9 + Math.random() * 3;
      gold.push({ x: cx, y: cy, vx: Math.cos(ph) * m * sp, vy: Math.sin(ph) * m * sp, age: 0, life, trail: [], acc: 0, hot: Math.random() < 0.18 });
    }
    // bolitas de colores que estallan dentro de la flor, un instante después
    for (let i = 0; i < SAT_COL.length; i++) {
      const a = (i / SAT_COL.length) * TAU + Math.random() * 0.5, d = R * (0.12 + Math.random() * 0.4);
      sats.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, at: 0.25 + Math.random() * 0.9, col: SAT_COL[i], r: R * (0.16 + Math.random() * 0.08), done: false, n: 26 });
    }
  }
  function shell(x, y, col, r, n){
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.2, sp = r * 4 * (0.8 + Math.random() * 0.25);
      const life = 1.1 + Math.random() * 0.5;
      dots.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life, col, px: x, py: y });
    }
  }

  // un paso de tiempo del espectáculo (s = segundos dentro de la vuelta actual)
  function step(dt, s){
    let boom = false;
    if (s !== null) {
      if (prevS >= 0 && s < prevS) prevS = -1;             // empezó otra vuelta
      if (prevS < ANIO_BREAK && s >= ANIO_BREAK) { chrysanthemum(); boom = true; }
      prevS = s;
    }
    const age = s === null ? 99 : s - ANIO_BREAK;
    for (const st of sats) if (!st.done && age >= st.at) { st.done = true; shell(st.x, st.y, st.col, st.r, st.n); }
    for (let i = sats.length - 1; i >= 0; i--) if (sats[i].done) sats.splice(i, 1);
    // chispas doradas: salen disparadas, se frenan y luego caen como ramas de sauce
    const g0 = R * 0.055;
    for (let i = gold.length - 1; i >= 0; i--) {
      const p = gold[i];
      p.age += dt;
      if (p.age >= p.life) { gold.splice(i, 1); continue; }
      const k = 0.6 + 2.2 * Math.exp(-p.age * 0.7), drag = Math.exp(-k * dt);
      p.vx *= drag; p.vy = p.vy * drag + g0 * Math.min(1, Math.max(0, p.age - 1.2) / 2.5) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.acc += dt;
      const every = p.age < 3 ? 0.045 : 0.13;              // al caer, la rama se alarga
      if (p.acc >= every) { p.acc = 0; p.trail.push(p.x, p.y); if (p.trail.length > 52) p.trail.splice(0, 2); }
    }
    for (let i = dots.length - 1; i >= 0; i--) {
      const p = dots[i];
      p.age += dt;
      if (p.age >= p.life) { dots.splice(i, 1); continue; }
      const drag = Math.exp(-4 * dt);
      p.px = p.x; p.py = p.y;
      p.vx *= drag; p.vy = p.vy * drag + R * 0.12 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    // la esfera se llena de mini explosiones mientras se abre
    if (age > 1.2 && age < 6.5 && gold.length && dt > 0) {
      const n = Math.round(5 * dt * 60 * Math.min(1, (6.5 - age) / 2));
      for (let i = 0; i < n; i++) {
        const p = gold[(Math.random() * gold.length) | 0];
        crackle.push({ x: p.x + (Math.random() - 0.5) * cw * 3, y: p.y + (Math.random() - 0.5) * chh * 3, life: 0.28, max: 0.28 });
      }
    }
    for (let i = crackle.length - 1; i >= 0; i--) if ((crackle[i].life -= dt) <= 0) crackle.splice(i, 1);
    return boom;
  }

  const glow = (g, x, y, r, rgb, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  const dirCh = (dx, dy) => {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay > ax * 2) return '|';
    if (ax > ay * 2) return '-';
    return (dx > 0) === (dy > 0) ? '\\' : '/';
  };

  // dibuja todo lo que va detrás del texto. s < 0: todavía no empieza (cuenta regresiva)
  function draw(g, dt, time, s, pops){
    let boom = false;
    // cielo y agua de fondo
    const sky = g.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#010208'); sky.addColorStop(1, '#0b1528');
    g.fillStyle = sky; g.fillRect(0, 0, W, horizonY);
    g.fillStyle = '#02050b'; g.fillRect(0, horizonY, W, H - horizonY);

    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${fs}px ${FONT}`;
    for (const st of stars) {
      g.fillStyle = `rgba(214,226,240,${(st.b * (0.55 + 0.45 * Math.sin(time * st.sp + st.ph))).toFixed(3)})`;
      g.fillText(st.ch, st.x, st.y);
    }

    // fuegos chiquitos a lo lejos mientras se espera (o entre una vuelta y otra)
    if (pops && dt > 0 && time > popAt) {
      popAt = time + 2.5 + Math.random() * 3;
      shell(W * (0.12 + Math.random() * 0.76), cityTop - (cityTop - topH) * (0.15 + Math.random() * 0.45),
        SAT_COL[(Math.random() * SAT_COL.length) | 0], R * (0.07 + Math.random() * 0.05), 18);
    }

    const sl = s < 0 ? -1 : s % PERIOD;
    if (sl >= 0 || gold.length || dots.length || crackle.length) boom = step(dt, sl < 0 ? null : sl);

    g.globalCompositeOperation = 'lighter';
    g.font = `bold ${size}px ${FONT}`;

    // 1) el cohete sube dejando una mecha de chispas
    if (sl >= 0 && sl < ANIO_BREAK) {
      const pos = q => { const e = 1 - (1 - q) * (1 - q); return [cx + Math.sin(q * 9) * 2, horizonY - 4 + (cy - horizonY + 4) * e]; };
      const p = sl / ANIO_BREAK;
      for (let k = 16; k >= 1; k--) {
        const q = Math.max(0, p - k * 0.011), [x, y] = pos(q);
        g.globalAlpha = (1 - k / 17) * (0.6 + 0.4 * Math.random());
        g.fillStyle = k < 4 ? '#fff1c4' : k < 9 ? '#ffc65a' : '#c8761c';
        g.fillText(FUSE[(k + Math.floor(time * 20)) % FUSE.length], x + (Math.random() - 0.5) * 2, y);
      }
      const [hx, hy] = pos(p);
      glow(g, hx, hy, Math.max(18, size * 2.5), '255,214,140', 0.35 + 0.3 * p);
      g.globalAlpha = 1; g.fillStyle = '#ffffff';
      g.fillText('*', hx, hy);
    }

    // 2) destello en forma de estrella al estallar
    const age = sl - ANIO_BREAK;
    if (sl >= 0 && age >= 0 && age < 1.4) {
      const f = Math.exp(-age * 3.2);
      glow(g, cx, cy, R * (0.35 + 0.5 * f), '255,236,190', 0.75 * f);
      const L = R * (0.25 + 0.45 * (1 - f));
      g.fillStyle = '#fff6dc';
      for (let d = cw; d < L; d += cw * 0.9) {
        g.globalAlpha = f * (1 - d / L);
        g.fillText('-', cx + d, cy); g.fillText('-', cx - d, cy);
      }
      for (let d = chh * 0.8; d < L * 0.85; d += chh * 0.8) {
        g.globalAlpha = f * (1 - d / (L * 0.85));
        g.fillText('|', cx, cy + d); g.fillText('|', cx, cy - d);
      }
      for (let d = cw; d < L * 0.35; d += cw) {
        g.globalAlpha = f * 0.6 * (1 - d / (L * 0.35));
        g.fillText('\\', cx + d, cy + d); g.fillText('\\', cx - d, cy - d);
        g.fillText('/', cx + d, cy - d); g.fillText('/', cx - d, cy + d);
      }
      g.globalAlpha = f; g.fillStyle = '#ffffff'; g.fillText('*', cx, cy);
    }

    // 3) flor y sauce dorados
    for (const p of gold) {
      const kf = p.age / p.life;
      const a = Math.min(1, (1 - kf) * 4) * (p.age > 6 && Math.random() < 0.25 ? 0.35 : 1);
      const L = p.trail.length;
      let px = p.x, py = p.y;
      for (let j = L - 2, n = 0; j >= 0; j -= 2, n++) {
        const x = p.trail[j], y = p.trail[j + 1];
        if (n % 2 === 0) {
          const f = 1 - j / L;                               // 0 cerca de la cabeza, 1 en la punta vieja
          g.globalAlpha = a * (1 - f) * 0.7;
          g.fillStyle = f < 0.25 ? '#ffe08a' : f < 0.6 ? '#e8a530' : '#9a5a12';
          g.fillText(dirCh(px - x, py - y), x, y);
        }
        px = x; py = y;
      }
      g.globalAlpha = a;
      g.fillStyle = p.age < 0.6 ? '#ffffff' : p.hot ? '#fff3c4' : '#ffcf5a';
      g.fillText(p.age < 2.5 ? '*' : (Math.random() < 0.5 ? '*' : '+'), p.x, p.y);
    }
    // 4) bolitas de colores y fuegos lejanos
    for (const p of dots) {
      const kf = p.age / p.life, a = Math.min(1, (1 - kf) * 2.5);
      g.globalAlpha = a * 0.6; g.fillStyle = p.col;
      g.fillText('.', (p.x + p.px) / 2 - (p.x - p.px) * 2, (p.y + p.py) / 2 - (p.y - p.py) * 2);
      g.globalAlpha = a; g.fillStyle = kf < 0.15 ? '#ffffff' : p.col;
      g.fillText(kf < 0.5 ? 'o' : '*', p.x, p.y);
    }
    // 5) mini explosiones
    g.fillStyle = '#fff8e0';
    for (const c of crackle) {
      const f = c.life / c.max;
      g.globalAlpha = f;
      g.fillText(f > 0.5 ? '+' : '*', c.x, c.y);
      if (f > 0.6) { g.globalAlpha = f * 0.5; g.fillText('.', c.x - cw, c.y); g.fillText('.', c.x + cw, c.y); }
    }
    g.restore();

    // la ciudad y sus luces
    if (city) g.drawImage(city, 0, cityTop, W, cityH);
    g.save();
    g.font = `bold ${fs}px ${FONT}`; g.textBaseline = 'top';
    for (const l of lights) {
      const v = l.blink ? (Math.sin(time * l.sp + l.ph) > 0.2 ? 1 : 0.15) : 0.6 + 0.4 * Math.sin(time * l.sp + l.ph);
      g.globalAlpha = l.b * v; g.fillStyle = l.col;
      g.fillText(l.ch, l.x, l.y);
    }
    g.restore();

    // el agua: copia lo de arriba volteado, en tiras que ondulan
    const waterH = availH - horizonY;
    g.save();
    const stripH = 2;
    for (let d = 0; d < waterH; d += stripH) {
      const sy = horizonY - d - stripH;
      if (sy < 0) break;
      const off = Math.sin(d * 0.14 + time * 2.2) * (1.5 + d * 0.035) + Math.sin(d * 0.05 - time * 1.3) * 1.5;
      g.globalAlpha = 0.5 * (1 - d / waterH * 0.75);
      g.drawImage(canvas, 0, Math.round(sy * dpr), canvas.width, Math.round(stripH * dpr), off, horizonY + d, W, stripH);
    }
    g.restore();
    // olitas de caracteres sobre el agua
    g.save();
    g.font = `${fs}px ${FONT}`; g.textBaseline = 'top';
    const r0 = Math.ceil(horizonY / chh), r1 = Math.ceil(availH / chh), cols = Math.ceil(W / cw);
    for (let r = r0; r < r1; r++) {
      const dep = (r * chh - horizonY) / waterH;
      g.fillStyle = `rgba(70,110,160,${(0.18 + 0.3 * dep).toFixed(2)})`;
      for (let c = 0; c < cols; c++) {
        const v = Math.sin(c * 0.33 + r * 1.7 + time * 1.4) * Math.sin(c * 0.09 - time * 0.6 + r * 0.8);
        if (v > 0.72) g.fillText(v > 0.86 ? '~' : '-', c * cw, r * chh);
      }
    }
    // el fondo del agua se oscurece hacia abajo
    const wg = g.createLinearGradient(0, horizonY, 0, H);
    wg.addColorStop(0, 'rgba(2,5,11,0)'); wg.addColorStop(1, 'rgba(2,5,11,0.65)');
    g.fillStyle = wg; g.fillRect(0, horizonY, W, H - horizonY);
    g.restore();
    return boom;
  }

  function reset(){ gold.length = sats.length = dots.length = crackle.length = 0; prevS = -1; }

  return { layout, draw, reset, geo: () => ({ cx, cy, R, horizonY, cityTop }) };
}
