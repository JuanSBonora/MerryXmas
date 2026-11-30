// Escena "Santa's Midnight Flight": port a canvas del proyecto en Python (santa_cells.py).
// Cada celda de 6x8 px tiene un color y un carácter; los caracteres se pintan con una
// "plantilla" (atlas) de letras y luego se suma un resplandor suave (bloom).
//
// La escena original mide 144x138 celdas. Para llenar cualquier pantalla, la cuadrícula
// crece: el cielo se extiende hacia arriba (con estrellas) y el bosque y las montañas
// continúan a los lados (en espejo). La luna, Santa y la cabaña quedan como en el original.
import { BG_ROWS, BG_COLS, FL_ROWS, FL_COLS, BG_B64, FL_B64 } from './santa_map.js';
import { rng } from './geometry.js';

const BASE_COLS = 144, BASE_ROWS = 138, CW = 6, CH = 8, TAU = Math.PI * 2;
export const SANTA_W = BASE_COLS * CW, SANTA_H = BASE_ROWS * CH, SANTA_LOOP = 18;
export const SANTA_CW = CW, SANTA_CH = CH;
const LOOP = SANTA_LOOP, LAND_ROWS = BG_ROWS - 48;   // filas del paisaje (cabaña, pinos, montañas)
const SYMBOLS = '.:+*o08@%#';
const smooth = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const BULB = [[255, 67, 53], [255, 200, 51], [61, 235, 168], [101, 172, 255], [255, 105, 197]];
// reflejo periódico dentro de [a, b]: a, a+1 … b, b-1 … a, a+1 … (sin cortes)
const reflect = (v, a, b) => { const p = 2 * (b - a), m = (((v - a) % p) + p) % p; return m <= b - a ? a + m : a + p - m; };

export function createSanta(FONT){
  const orig = b64(BG_B64), flight = b64(FL_B64);

  // foquitos de los pinos, en coordenadas del original (filas del paisaje 0..49)
  const R0 = rng(175), ru = (a, b) => a + R0() * (b - a), ri = (a, b) => a + ((R0() * (b - a)) | 0);
  const baseBulbs = [];
  for (const [cx, top, bottom, width, count] of [[14, 51, 84, 12, 22], [34, 65, 85, 8, 14], [70, 72, 85, 5, 8], [82, 69, 85, 6, 9], [94, 70, 84, 5, 7]]) {
    for (let i = 0; i < count; i++) {
      const v = ru(0.23, 0.9), by = (top + v * (bottom - top)) | 0, bx = Math.trunc(cx + ru(-1, 1) * width * v * 0.78);
      baseBulbs.push([bx, by - 48, ri(0, 5), ru(0, TAU)]);
    }
  }

  // --- distribución en la cuadrícula actual
  let C = 0, R = 0, N = 0, offX = 0, offY = 0, landY = 0;
  let bg, noise, ids, rgb, glyph, visible, popStars, bulbs, flakes, hits = [];
  const LX = cx => cx + offX;                 // columna del original -> cuadrícula
  const LY = cy => cy - 88 + landY;           // fila del paisaje (escena compuesta) -> cuadrícula
  const SY = cy => cy + offY;                 // fila del cielo -> cuadrícula
  const moonX = () => 119 + offX, moonY = () => 18 + offY;

  function layout(cols, rows, topRows = 0){
    cols = Math.max(BASE_COLS, cols | 0); rows = Math.max(BASE_ROWS, rows | 0);
    if (cols === C && rows === R) return;
    C = cols; R = rows; N = C * R;
    offX = Math.floor((C - BASE_COLS) / 2);
    landY = R - LAND_ROWS;
    // el cielo original (luna) baja lo justo para no quedar bajo el mensaje
    const spare = landY - 88;
    offY = Math.max(0, Math.min(spare, Math.round(topRows + (spare - topRows) * 0.35)));
    bg = new Float32Array(N * 3);
    const at = (r, c) => (r * BG_COLS + c) * 3;
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      const ox = x - offX;
      let s = -1;
      if (y >= landY) {                                   // paisaje
        const col = ox >= 2 && ox <= 141 ? ox : ox < 2 ? reflect(ox, 2, 95) : reflect(95 - (ox - 141), 2, 95);
        s = at(48 + y - landY, col);
      } else {                                            // cielo
        const oy = y - offY;
        if (ox >= 2 && ox <= 141 && oy >= 2 && oy <= 47) {
          if (!(oy >= 43 && ox >= 116 && ox <= 136)) s = at(oy, ox);   // sin la punta del humo viejo
        } else s = at(reflect(oy, 2, 45), reflect(ox, 2, 100));        // estrellas, sin la luna
      }
      if (s >= 0) { const o = (y * C + x) * 3; bg[o] = orig[s]; bg[o + 1] = orig[s + 1]; bg[o + 2] = orig[s + 2]; }
    }
    const Rn = rng(174);
    noise = new Float32Array(N); ids = new Uint8Array(N);
    for (let i = 0; i < N; i++) noise[i] = Rn();
    for (let i = 0; i < N; i++) ids[i] = (Rn() * 10) | 0;
    rgb = new Float32Array(N * 3); glyph = new Uint8Array(N); visible = new Uint8Array(N);
    // estrellas que se abren en crucecitas (misma densidad que el original, fuera de la luna)
    popStars = [];
    const nStars = Math.round(62 * (C * (landY - 2)) / (144 * 86));
    for (let i = 0; i < nStars; i++) {
      let px, py, tries = 0;
      do { px = 3 + ((Rn() * (C - 6)) | 0); py = 3 + ((Rn() * (landY - 5)) | 0); }
      while (((px - moonX()) / 17) ** 2 + ((py - moonY()) / 14) ** 2 <= 1 && ++tries < 50);
      popStars.push([px, py, Rn() * TAU, 1 + ((Rn() * 3) | 0)]);
    }
    // copos de nieve: misma fórmula del original, calculada una sola vez (x, fila base)
    flakes = [[1, 0.997], [2, 0.9978], [3, 0.9985]].map(([cycles, thr]) => {
      const list = [];
      for (let row = 0; row < R; row++) for (let x = 0; x < C; x++) {
        const v = Math.sin(x * 127.1 + row * 311.7 + cycles * 39) * 43758.5453;
        if (v - Math.floor(v) > thr) list.push(x, row);
      }
      return list;
    });
    // foquitos: los del original y sus copias en el bosque reflejado a los lados
    bulbs = [];
    for (let x = 0; x < C; x++) {
      const ox = x - offX;
      const inBase = ox >= 2 && ox <= 141;
      const src = inBase ? ox : ox < 2 ? reflect(ox, 2, 95) : reflect(95 - (ox - 141), 2, 95);
      for (const [bx, by, k, off] of baseBulbs) if (bx === src) bulbs.push([x, landY + by, k, off + (inBase ? 0 : x * 0.37)]);
    }
  }

  // --- lienzos: escena a escala SC, y versiones reducidas para el resplandor
  let SC = 0, LC = 0, LR = 0, out, octx, img, buf, atlas, half, hctx, g4, g4ctx, g14, g14ctx;
  const mk = (a, b) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(a)); c.height = Math.max(1, Math.round(b)); return c; };
  function setScale(sc){
    if (sc === SC && LC === C && LR === R) return;
    const cw = CW * sc, ch = CH * sc, w = C * cw, h = R * ch;
    out = mk(w, h); octx = out.getContext('2d');
    img = octx.createImageData(w, h); buf = new Uint32Array(img.data.buffer);
    half = mk(w / 2, h / 2); hctx = half.getContext('2d');
    g4 = mk(w / 4, h / 4); g4ctx = g4.getContext('2d');
    g14 = mk(w / 14, h / 14); g14ctx = g14.getContext('2d');
    LC = C; LR = R;
    const rebuild = sc !== SC;
    SC = sc;
    if (!rebuild) { atlasOffsets(); return; }
    // atlas de letras: intensidad 0..1 de cada pixel de cada símbolo
    const cell = mk(cw, ch), cctx = cell.getContext('2d', { willReadFrequently: true });
    cctx.font = `bold ${9 * sc}px ${FONT}`; cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
    atlas = [...SYMBOLS].map(s => {
      cctx.fillStyle = '#000'; cctx.fillRect(0, 0, cw, ch);
      cctx.fillStyle = '#fff'; cctx.fillText(s, cw / 2, ch / 2 + 0.5 * sc);
      const d = cctx.getImageData(0, 0, cw, ch).data, m = new Float32Array(cw * ch);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4] / 255;
      return m;
    });
    atlasOffsets();
  }
  // para cada símbolo, solo los pixeles con tinta: posición dentro de la imagen y su intensidad
  let glyphPix;
  function atlasOffsets(){
    const cw = CW * SC, ch = CH * SC, w = C * cw;
    glyphPix = atlas.map(m => {
      const off = [], a = [];
      for (let y = 0, q = 0; y < ch; y++) for (let x = 0; x < cw; x++, q++) if (m[q] > 0.02) { off.push(y * w + x); a.push(m[q]); }
      return { off: Int32Array.from(off), a: Float32Array.from(a) };
    });
  }

  const put = (i, r, g, b) => { rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b; };
  const maxc = (i, r, g, b) => {
    const o = i * 3;
    if (r > rgb[o]) rgb[o] = r; if (g > rgb[o + 1]) rgb[o + 1] = g; if (b > rgb[o + 2]) rgb[o + 2] = b;
  };
  const inb = (x, y) => x >= 0 && x < C && y >= 0 && y < R;

  function compute(t){
    t = ((t % LOOP) + LOOP) % LOOP;
    const phase = TAU * t / LOOP;
    const cabinK = 0.34 + 0.04 * Math.sin(phase * 5) + 0.02 * Math.sin(phase * 8);
    const skyEnd = landY + 1, treeStart = landY + 6;
    const cab = [LX(97), LX(132), LY(110), LY(130)];
    // color base, brillo de cielo, hielo en los pinos y destellos
    for (let i = 0; i < N; i++) {
      const r = (i / C) | 0, c = i - r * C, o = i * 3;
      let Rr = bg[o], G = bg[o + 1], B = bg[o + 2];
      if (r < 2 || c < 2 || c >= C - 2) Rr = G = B = 0;
      const br = Math.max(Rr, G, B), vis = br > 23;
      visible[i] = vis ? 1 : 0;
      if (!vis) { Rr = G = B = 0; glyph[i] = 0; }
      else {
        Rr = Math.min(255, Rr * 2.8); G = Math.min(255, G * 2.8); B = Math.min(255, B * 2.8);
        const id = ids[i];
        glyph[i] = (Math.min(9, Math.floor(br / 38)) + id % 3) % 10;
        let k = 1;
        if (r < skyEnd) k *= 0.80 + 0.35 * Math.sin(phase * (1 + id % 3) + id) ** 2;
        if (r > treeStart && G > Rr * 0.85) k *= 0.84 + 0.32 * Math.sin(phase * 3 + id) ** 6;
        if (noise[i] > 0.70) k *= 0.85 + 1.15 * Math.sin(phase * (2 + id % 3) + id) ** 8;
        Rr *= k; G *= k; B *= k;
        if (c > cab[0] && c < cab[1] && r > cab[2] && r < cab[3] && Rr > B * 1.45) { Rr *= cabinK; G *= cabinK; B *= cabinK; }
      }
      rgb[o] = Rr; rgb[o + 1] = G; rgb[o + 2] = B;
    }
    // dos ventanas con marco oscuro y vidrios cálidos
    for (const left0 of [105, 114]) {
      const flick = 0.90 + 0.10 * Math.sin(phase * 5 + left0);
      const left = LX(left0), y0 = LY(118);
      for (let y = y0; y <= y0 + 8; y++) for (let x = left; x <= left + 6; x++) {
        const i = y * C + x;
        if (x === left || x === left + 6 || y === y0 || y === y0 + 8 || x === left + 3 || y === y0 + 4) { put(i, 55, 26, 12); glyph[i] = 6; }
        else { put(i, 255 * flick, 185 * flick, 53 * flick); glyph[i] = 6 + ids[i] % 3; }
      }
    }
    // estrellas que florecen y desaparecen
    for (const [px, py, off, rate] of popStars) {
      const env = (0.5 + 0.5 * Math.sin(phase * rate + off)) ** 10;
      if (env > 0.025) {
        const i = py * C + px;
        maxc(i, 245 * env, 247 * env, 255 * env); glyph[i] = 3;
        if (env > 0.15) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const j = (py + dy) * C + px + dx;
          maxc(j, 132 * env * 0.55, 190 * env * 0.55, 255 * env * 0.55); glyph[j] = 0;
        }
      }
    }
    // foquitos de colores con halo
    for (const [bx, by, k, off] of bulbs) {
      const pulse = 0.16 + 0.84 * smooth((Math.sin(phase * 3 + off) + 0.55) / 1.1);
      const [cr, cg, cb] = BULB[k];
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
        if (inb(bx + dx, by + dy)) maxc((by + dy) * C + bx + dx, cr * pulse * 0.18, cg * pulse * 0.18, cb * pulse * 0.18);
      if (inb(bx, by)) { const i = by * C + bx; maxc(i, cr * pulse, cg * pulse, cb * pulse); glyph[i] = 7 + k % 3; }
    }
    // nieve en tres velocidades (copos precalculados; solo se desplazan hacia abajo)
    for (let k = 0; k < 3; k++) {
      const shift = Math.trunc(t / LOOP * R * (k + 1)), list = flakes[k];
      for (let f = 0; f < list.length; f += 2) {
        const x = list[f], y = (list[f + 1] + shift) % R, i = y * C + x;
        if (visible[i]) continue;
        put(i, 150, 191, 227); glyph[i] = ids[i] % 4;
      }
    }
    // humo de la chimenea
    for (let y = LY(83); y <= LY(105); y++) for (let x = LX(116); x <= LX(136); x++) {
      const o = (y * C + x) * 3;
      if (rgb[o + 2] > rgb[o] * 1.1) rgb[o] = rgb[o + 1] = rgb[o + 2] = 0;
    }
    for (let i = 0; i < 40; i++) {
      const age = (3 * t / LOOP + i / 40) % 1;
      const sx = LX(Math.trunc(121 + age * 9 + 2.4 * Math.sin(phase * 3 + i * 0.9))), sy = LY(Math.trunc(106 - age * 24));
      if (inb(sx, sy)) { const s = Math.sin(Math.PI * age), j = sy * C + sx; put(j, 145 * s, 203 * s, 255 * s); glyph[j] = 2 + i % 6; }
    }
    // primero los renos, luego Santa y el trineo, de lado a lado de la pantalla
    const span = C + 111;
    let travel, sx, alpha;
    if (t >= 17.55) { travel = 0; sx = -45; alpha = smooth((t - 17.55) / 0.45); }
    else { travel = Math.min(1, Math.max(0, t / 17.1)); sx = Math.round(-45 + span * travel); alpha = 1; }
    const sy = SY(14 - Math.trunc(3 * Math.sin(Math.PI * travel)));
    // la luna se ilumina cuando Santa pasa frente a ella
    const mx = moonX(), my = moonY();
    const crossing = Math.exp(-(((sx + 65 - mx) / 7) ** 2));
    for (let y = my - 19; y <= my + 19; y++) for (let x = mx - 19; x <= mx + 19; x++) {
      if (!inb(x, y)) continue;
      const i = y * C + x;
      if (visible[i] && ((x - mx) / 13) ** 2 + ((y - my) / 10) ** 2 < 1) {
        const k = (0.91 + 0.09 * Math.sin(phase * 3 + ids[i]) ** 6) * (1 + 0.12 * crossing);
        put(i, 255 * k, 199 * k, 93 * k);
      }
      if ((x - mx) ** 2 + (y - my) ** 2 < 361 && noise[i] > 0.996) { maxc(i, 255 * crossing, 190 * crossing, 90 * crossing); glyph[i] = 3; }
    }
    // estela de chispas detrás del trineo
    for (let i = 0; i < 115; i++) {
      const dist = (i * 37 % 113) / 113;
      const px = Math.trunc(sx - dist * 52 - 1), py = Math.trunc(sy + 21 + dist * 10 + 3 * Math.sin(i * 7 + phase * 2));
      if (inb(px, py)) {
        const s = alpha * (1 - dist) ** 1.3 * (0.35 + 0.65 * Math.sin(phase * 3 + i * 2.7) ** 2), j = py * C + px;
        maxc(j, 255 * s, 177 * s, 67 * s); glyph[j] = 3 + i % 4;
      }
    }
    // Santa y los renos (las patas se mueven un poquito)
    for (let row = 0; row < FL_ROWS; row++) for (let col = 0; col < FL_COLS; col++) {
      const o = (row * FL_COLS + col) * 3, fr = flight[o], fg = flight[o + 1], fb = flight[o + 2];
      const m = Math.max(fr, fg, fb);
      if (m < 25) continue;
      const xx = sx + col; let yy = sy + row;
      if (col > 25 && row < 11) yy += Math.round(Math.sin(phase * 4 + col * 0.12) * 0.55);
      if (col > 25 && row > 14) yy += Math.round(Math.sin(phase * 7 + col * 0.3) * 0.55);
      if (inb(xx, yy)) {
        const j = yy * C + xx, k = 2.8 * alpha;
        put(j, Math.min(255, fr * k), Math.min(255, fg * k), Math.min(255, fb * k));
        glyph[j] = (ids[j] + Math.trunc(m / 45)) % 10;
      }
    }
    // regalitos que caen del trineo (se pueden tocar mientras caen)
    hits = [];
    [5, 8, 11, 14].forEach((born, num) => {
      const age = t - born;
      if (age < 0 || age >= 3.5) return;
      const release = -45 + span * (born / 17.1);
      const gx = Math.round(release + 12 + age * 1.8), gy = Math.round(SY(36) + age * 6 + age * age * 6);
      const f = smooth((3.5 - age) / 0.65);
      drawGift(gx, gy, f, num % 2 === 0 ? [255, 63, 69] : [40, 213, 166], false);
      if (f > 0.3) hits.push([gx, gy + 1]);
    });
    // un regalo que ya cayó y espera en la nieve, brillando un poquito para que den ganas de tocarlo
    const rx = LX(56), ry = landY + 43;
    const glow = 0.82 + 0.18 * Math.sin(phase * 6) ** 2;
    drawGift(rx, ry, glow, [255, 63, 69], true, phase);
    hits.push([rx, ry + 1]);
  }

  // caja con borde, listón en cruz y moño de dos lazos
  function drawGift(gx, gy, f, body, sparkle, phase = 0){
    for (let dx = -3; dx <= 3; dx++) for (let dy = -1; dy <= 4; dy++) {
      const xx = gx + dx, yy = gy + dy;
      if (!inb(xx, yy)) continue;
      const ribbon = dx === 0 || dy === 1, outline = Math.abs(dx) === 3 || dy === -1 || dy === 4;
      const box = ribbon ? [255, 230, 136] : outline ? [138, 24, 32] : body;
      const j = yy * C + xx; put(j, box[0] * f, box[1] * f, box[2] * f); glyph[j] = ribbon ? 8 : 6;
    }
    for (const [dx, dy] of [[-2, -3], [-1, -4], [0, -3], [1, -4], [2, -3], [-1, -2], [0, -2], [1, -2]]) {
      const xx = gx + dx, yy = gy + dy;
      if (inb(xx, yy)) { const j = yy * C + xx; put(j, 255 * f, 220 * f, 102 * f); glyph[j] = 8; }
    }
    if (sparkle) {
      // destellos que giran alrededor del moño
      for (let s = 0; s < 3; s++) {
        const a = phase * 2 + s * TAU / 3, xx = gx + Math.round(Math.cos(a) * 5), yy = gy - 2 + Math.round(Math.sin(a) * 3);
        if (inb(xx, yy)) { const j = yy * C + xx; maxc(j, 255, 240, 190); glyph[j] = 3; }
      }
    }
  }

  // pinta cada celda: plantilla del carácter x color de la celda
  function paint(){
    const cw = CW * SC, ch = CH * SC, w = C * cw;
    buf.fill(0xff000000);
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const r = Math.min(255, rgb[o]), g = Math.min(255, rgb[o + 1]), b = Math.min(255, rgb[o + 2]);
      if (r < 1 && g < 1 && b < 1) continue;
      const gp = glyphPix[glyph[i]], off = gp.off, al = gp.a;
      const row = (i / C) | 0, col = i - row * C;
      const p0 = row * ch * w + col * cw;
      for (let q = 0; q < off.length; q++) {
        const a = al[q];
        buf[p0 + off[q]] = 0xff000000 | ((b * a) << 16) | ((g * a) << 8) | (r * a);
      }
    }
    octx.putImageData(img, 0, 0);
    // resplandor: se reduce (borroso) y luego se vuelve a sumar ampliado
    hctx.imageSmoothingQuality = g4ctx.imageSmoothingQuality = g14ctx.imageSmoothingQuality = 'high';
    hctx.drawImage(out, 0, 0, half.width, half.height);
    g4ctx.drawImage(half, 0, 0, g4.width, g4.height);
    g14ctx.drawImage(g4, 0, 0, g14.width, g14.height);
  }

  return {
    layout,
    // centros de los regalos tocables, en celdas de la cuadrícula: [[col, fila], ...]
    gifts: () => hits,
    // sc = 1 (normal) o 2 (pantallas grandes / alta densidad)
    render(t, sc = 1){ if (!C) layout(BASE_COLS, BASE_ROWS); setScale(sc); compute(t); paint(); },
    draw(ctx, dx, dy, dw, dh){
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(out, dx, dy, dw, dh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 145 / 255; ctx.drawImage(g4, dx, dy, dw, dh);
      ctx.globalAlpha = 110 / 255; ctx.drawImage(g14, dx, dy, dw, dh);
      ctx.restore();
    },
  };
}
