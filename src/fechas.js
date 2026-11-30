// Decide qué se muestra según la fecha: 'cuenta' (antes del 24), 'arbol' (el 24) o 'santa' (del 25 en adelante).
// Para probar sin esperar: agrega ?ver=cuenta, ?ver=arbol o ?ver=santa a la dirección.
import { INICIO_CUENTA, ABRE_ARBOL, ABRE_SANTA } from './config.js';

const now = new Date();
// de enero a octubre se considera la Navidad que ya pasó (así en enero sigue Santa)
const year = now.getMonth() < 10 ? now.getFullYear() - 1 : now.getFullYear();
const at = s => {
  const [, mo, d, h, mi] = s.match(/(\d+)-(\d+)T(\d+):(\d+)/).map(Number);
  return new Date(year, mo - 1, d, h, mi).getTime();
};

export const FECHAS = { inicio: at(INICIO_CUENTA), arbol: at(ABRE_ARBOL), santa: at(ABRE_SANTA) };

const forced = new URLSearchParams(location.search).get('ver');
export const FORZADO = ['cuenta', 'arbol', 'santa'].includes(forced) ? forced : null;

export function modoPorFecha(t = Date.now()){
  return t >= FECHAS.santa ? 'santa' : t >= FECHAS.arbol ? 'arbol' : 'cuenta';
}
export const MODO = FORZADO || modoPorFecha();

// avance de la cuenta regresiva (0 el primer día, 1 al llegar el 24)
export function avance(t = Date.now()){
  const p = (t - FECHAS.inicio) / (FECHAS.arbol - FECHAS.inicio);
  return p < 0 ? 0 : p > 1 ? 1 : p;
}
