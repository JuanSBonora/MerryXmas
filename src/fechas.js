// Decide qué se muestra según la fecha:
//   'cuenta' (antes del 24), 'arbol' (el 24), 'santa' (del 25 al 30) o 'anio' (del 31 en adelante).
// Para probar sin esperar: agrega ?ver=cuenta, ?ver=arbol, ?ver=santa o ?ver=anio a la dirección.
// Con ?ver=anio&falta=15 se simula que faltan 15 segundos para la medianoche.
import { INICIO_CUENTA, ABRE_ARBOL, ABRE_SANTA, ABRE_ANIO } from './config.js';

const now = new Date();
// de enero a octubre se considera la Navidad que ya pasó (así en enero sigue el Año Nuevo)
const year = now.getMonth() < 10 ? now.getFullYear() - 1 : now.getFullYear();
const at = s => {
  const [, mo, d, h, mi] = s.match(/(\d+)-(\d+)T(\d+):(\d+)/).map(Number);
  return new Date(year, mo - 1, d, h, mi).getTime();
};

const params = new URLSearchParams(location.search);
const forced = params.get('ver');
export const FORZADO = ['cuenta', 'arbol', 'santa', 'anio'].includes(forced) ? forced : null;

export const FECHAS = {
  inicio: at(INICIO_CUENTA), arbol: at(ABRE_ARBOL), santa: at(ABRE_SANTA), anio: at(ABRE_ANIO),
  nuevo: new Date(year + 1, 0, 1, 0, 0).getTime(),   // medianoche del 1 de enero
};
export const ANIO_NUEVO = year + 1;
// pruebas: con ?ver=anio se ve directo el espectáculo, salvo que ?falta=N pida una cuenta de N segundos
if (FORZADO === 'anio') {
  const falta = Number(params.get('falta'));
  FECHAS.nuevo = Date.now() + (falta > 0 ? falta * 1000 : -1000);
}

export function modoPorFecha(t = Date.now()){
  return t >= FECHAS.anio ? 'anio' : t >= FECHAS.santa ? 'santa' : t >= FECHAS.arbol ? 'arbol' : 'cuenta';
}
export const MODO = FORZADO || modoPorFecha();

// avance de la cuenta regresiva (0 el primer día, 1 al llegar el 24)
export function avance(t = Date.now()){
  const p = (t - FECHAS.inicio) / (FECHAS.arbol - FECHAS.inicio);
  return p < 0 ? 0 : p > 1 ? 1 : p;
}
