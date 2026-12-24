// Textos, fechas y canciones. Cámbialos aquí y vuelve a compilar.

// ---------- Fechas (con el reloj del celular de quien abre la página) ----------
// Formato 'MM-DDTHH:MM'. El año se pone solo.
export const INICIO_CUENTA = '11-29T00:00';   // desde aquí el árbol de la cuenta regresiva empieza a crecer
export const ABRE_ARBOL    = '12-24T00:00';   // se desbloquea el árbol completo con su mensaje
export const ABRE_SANTA    = '12-25T00:00';   // medianoche de Nochebuena: llega Santa (ej. '12-24T22:00' para antes)
export const ABRE_ANIO     = '12-31T00:00';   // fin de año: ciudad con cuenta regresiva; a las 00:00 del 1 de enero, el gran fuego

// ---------- Antes del 24: cuenta regresiva ----------
export const CUENTA_MENSAJE = [
  'YA ME VISTE… ♥',
  'PERO LO BUENO SE ABRE EN',
];
export const CUENTA_ABAJO = 'NOS VEMOS EL 24 DE DICIEMBRE';

// ---------- 24 de diciembre: el árbol ----------
// Arriba, en grande (una línea por elemento).
export const MENSAJE = [
  'ROCÍO, ¡TE QUIERO MUCHO! ♥',
];

// Debajo del mensaje grande.
export const FIRMA = 'con cariño, juansbonora';

// Abajo, debajo de los regalos. El año se toma del reloj de quien abre la página
// (2026 este año, 2027 el próximo), así no hay que cambiarlo a mano.
export const SALUDO = `FELIZ NOCHEBUENA ${new Date().getFullYear()}`;

export const CANCION_ARBOL = './george_michael_careless_whisper.mp3';

// ---------- 25 de diciembre: Santa ----------
export const SANTA_MENSAJE = [
  '¡FELIZ NAVIDAD, ROCÍO! ♥',
];
export const CANCION_SANTA = './wham_last_christmas.mp3';   // Last Christmas desde el 0:20, 60 s

// Foto sorpresa: aparece solo si toca uno de los regalos de la escena de Santa.
// Pon la imagen en la carpeta public/ con este nombre.
export const FOTO = './nosotros.jpg';
export const FOTO_TEXTO = '♥';   // texto debajo de la foto ('' para ninguno)

// ---------- 31 de diciembre: Año Nuevo ----------
// {AÑO} se cambia solo por el año que empieza (2027 este fin de año).
export const ANIO_CUENTA     = 'FALTA POCO PARA EL {AÑO} ♥';      // antes de la medianoche
export const ANIO_CUENTA_SUB = 'nos vemos a la medianoche';
export const ANIO_MENSAJE    = '¡FELIZ {AÑO}, ROCÍO! ♥';           // después de la medianoche
export const ANIO_SUB        = 'que este año te traiga todo lo que sueñas';
// New York, New York (Frank Sinatra): pon el MP3 recortado en public/ con este nombre.
// Mientras no exista, la escena funciona igual, solo que sin música.
export const CANCION_ANIO = './sinatra_new_york.mp3';
