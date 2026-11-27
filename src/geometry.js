// Geometría del árbol: nube de puntos 3D (follaje, tronco, nieve, guirnalda, luces, esferas y regalos).
export const TAU = Math.PI * 2;

// --- generador pseudoaleatorio con semilla (mismo árbol en cada carga)
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R = rng(20261225);

// --- geometría del árbol (coordenadas mundo: y=0 suelo, y=1 punta)
const TIERS = 7, Y0 = 0.08;
const rmax = y => {
  const t = (((y - Y0) / (1 - Y0)) * TIERS) % 1;           // posición dentro del piso
  return Math.max(0.012, (1 - y) * 0.43 * (0.56 + 0.44 * (1 - t)));
};
const env = y => (1 - y) * 0.40 + 0.015;                   // envolvente suave para la guirnalda

// tipos: 0 follaje, 2 guirnalda, 3 luz, 4 tronco, 5 suelo
const P = [];
// follaje
for (let i = 0; i < 21000; i++) {
  const y = 1 - Math.sqrt(R()) * (1 - Y0);
  const Rm = rmax(y);
  const rel = Math.pow(R(), 0.33);
  const rr = Rm * rel, phi = R() * TAU;
  P.push({x:Math.cos(phi)*rr, y:y - 0.05*rel*rel*(Rm/0.43), z:Math.sin(phi)*rr, phi, rel, k:R(), type:0, gy:y});
}
// tronco
for (let i = 0; i < 2000; i++) {
  const phi = R()*TAU, rr = 0.055*Math.sqrt(R()), y = -0.02 + R()*(Y0 + 0.04);
  P.push({x:Math.cos(phi)*rr, y, z:Math.sin(phi)*rr, phi, rel:rr/0.055, k:R(), type:4, gy:y});
}
// nieve en el suelo
for (let i = 0; i < 4200; i++) {
  const phi = R()*TAU, rr = 0.07 + 0.62*Math.sqrt(R());
  P.push({x:Math.cos(phi)*rr, y:-0.03, z:Math.sin(phi)*rr, phi, rel:rr, k:R(), type:5, gy:0});
}
// guirnalda: espiral con caída entre puntos de amarre
const TURNS = 5.5;
for (let i = 0; i < 6000; i++) {
  const u = i / 5999;
  const yb = Y0 + 0.1 + (0.93 - Y0 - 0.1) * u;
  const phi = TAU * TURNS * u;
  const swag = 0.035 * Math.pow(Math.abs(Math.sin(phi * 2.5)), 2.5) * (1.1 - yb);
  const y = yb - swag, rr = env(yb) + 0.012;
  P.push({x:Math.cos(phi)*rr, y, z:Math.sin(phi)*rr, phi, rel:1, k:R(), type:2, gy:yb, u});
}
// luces
const LCOL = ['#ff4052', '#ffd84a', '#4aa8ff', '#fff3cc', '#ff6ad5', '#5cf590'];
const NL = 170;
for (let i = 0; i < NL; i++) {
  const y = Y0 + 0.04 + Math.pow(R(), 0.8) * 0.82;
  const phi = R()*TAU, rr = rmax(y) * 1.02 + 0.01;
  const col = R() < 0.6 ? (R() < 0.6 ? 1 : 3) : (R()*LCOL.length)|0;   // mayoría cálidas
  P.push({x:Math.cos(phi)*rr, y, z:Math.sin(phi)*rr, phi, rel:1, k:R(), type:3, gy:y,
          col, ph:R()*TAU, sp:1.2 + R()*2.4});
}

// paletas sombreadas (oscuro, medio, brillo)
const PAL = {
  red:   ['#a8121f', '#e2283a', '#ff6b78'],
  gold:  ['#b8860b', '#efbd22', '#ffe06a'],
  silver:['#8c99a4', '#cfd9e0', '#f4f8fb'],
  green: ['#0e8a3a', '#22c55e', '#6fe89a'],
};

// esferas: mayoría rojas, algunas doradas y plateadas
function fibSphere(n){
  const out = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y*y), th = ga * i;
    out.push([Math.cos(th)*r, y, Math.sin(th)*r]);
  }
  return out;
}
const SPH = fibSphere(340);
for (let k = 0; k < 34; k++) {
  const u = (k + R()) / 34;
  const y = Y0 + 0.06 + u * 0.72;
  const ang = k * 2.39996 + R() * 0.4;
  const rad = 0.022 + R() * 0.012;
  const ccx = Math.cos(ang) * (rmax(y) * 0.98), ccz = Math.sin(ang) * (rmax(y) * 0.98);
  const v = R(), pal = v < 0.62 ? PAL.red : v < 0.84 ? PAL.gold : PAL.silver;
  const kk = R();
  for (const [nx, ny, nz] of SPH) {
    P.push({x:ccx + nx*rad, y:y - 0.02 + ny*rad, z:ccz + nz*rad, phi:Math.atan2(nz, nx),
            rel:Math.hypot(nx, nz), up:ny*0.3, k:kk, type:6, gy:y, pal});
  }
}

// regalos: cajas con listón cruzado y moño
const GIFTS = [
  {ang:0.5, r:0.50, w:0.17, h:0.13, d:0.15, rot:0.4, body:PAL.red,    rib:PAL.gold},
  {ang:1.7, r:0.52, w:0.13, h:0.17, d:0.13, rot:1.0, body:PAL.gold,   rib:PAL.red},
  {ang:2.9, r:0.49, w:0.15, h:0.11, d:0.16, rot:0.1, body:PAL.green,  rib:PAL.red},
  {ang:4.1, r:0.53, w:0.14, h:0.14, d:0.12, rot:0.8, body:PAL.silver, rib:PAL.red},
  {ang:5.3, r:0.50, w:0.18, h:0.10, d:0.14, rot:0.3, body:PAL.red,    rib:PAL.silver},
];
for (const g of GIFTS) {
  const gx = Math.cos(g.ang) * g.r, gz = Math.sin(g.ang) * g.r;
  const cr = Math.cos(g.rot), sr = Math.sin(g.rot);
  const kk = R(), base = -0.03;
  const add = (lx, ly, lz, phi, up, rib) => {
    P.push({x:gx + lx*cr - lz*sr, y:base + ly, z:gz + lx*sr + lz*cr, phi: phi + g.rot,
            rel: up ? 0.2 : 1, up: up ? 0.45 : 0, k:kk, type:7, gy:0.3, pal: rib ? g.rib : g.body, rib});
  };
  const hw = g.w/2, hd = g.d/2, bw = 0.12;
  const areas = [g.w*g.d, g.h*g.d, g.h*g.d, g.h*g.w, g.h*g.w];
  const tot = areas.reduce((s, v) => s + v, 0);
  const n = 1600;
  for (let i = 0; i < n; i++) {
    let f = R() * tot, face = 0;
    while (f > areas[face]) { f -= areas[face]; face++; }
    const a1 = R() - 0.5, a2 = R() - 0.5;
    if (face === 0) { const lx = a1*g.w, lz = a2*g.d; add(lx, g.h, lz, 0, true, Math.abs(lx) < g.w*bw || Math.abs(lz) < g.d*bw); }
    else if (face <= 2) { const s = face === 1 ? 1 : -1, lz = a1*g.d; add(s*hw, (a2+0.5)*g.h, lz, s > 0 ? 0 : Math.PI, false, Math.abs(lz) < g.d*bw); }
    else { const s = face === 3 ? 1 : -1, lx = a1*g.w; add(lx, (a2+0.5)*g.h, s*hd, s > 0 ? Math.PI/2 : -Math.PI/2, false, Math.abs(lx) < g.w*bw); }
  }
  // moño: dos lazos sobre la tapa
  for (let i = 0; i < 170; i++) {
    const th = R() * TAU, side = R() < 0.5 ? 1 : -1, lr = 0.022;
    add(side*(lr + Math.cos(th)*lr), g.h + 0.012 + Math.abs(Math.sin(th))*lr*1.3, 0, side > 0 ? 0 : Math.PI, true, true);
  }
}

// --- rampas de caracteres y colores
const RAMP = '.,-~:^*vxV%&#W';
const GREENS = Array.from({length:20}, (_, i) => {
  const t = i / 19;
  return `hsl(${122 + t*14} ${76 + t*12}% ${19 + t*41}%)`;
});
const GOLD = ['#c99a1a', '#efc03a', '#ffdc66', '#fff3c0'];
const TRUNK = ['#7a4520', '#a85e2a', '#d98a4a'];
const SNOW = ['#33475a', '#5a7488', '#9fb8c8'];
const TRUNK_CH = '#H|#';
const SNOW_CH = '-._-';

// precálculo: seno y coseno de la normal de cada punto
for (const p of P) { p.cph = Math.cos(p.phi); p.sph = Math.sin(p.phi); }

export { rng, P, LCOL, PAL, RAMP, GREENS, GOLD, TRUNK, SNOW, TRUNK_CH, SNOW_CH };
