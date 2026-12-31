// LOS PRESETS DE WIRWIR (2026-11-26, JP: «presets que se puedan grabar»; un preset es el
// instrumento entero, como un programa del Korg M1: sus zonas, sus capas —los osciladores— y todos
// los parámetros). Un preset es el mismo estado que guarda la caja (`getState`): los parámetros,
// el instrumento y la dirección de cada audio. Un audio abierto desde un archivo del computador no
// tiene dirección: no queda en el preset.
//
// Dónde quedan (2026-11-29, JP: «el preset de en este navegador no va, debería funcionar igual en la
// pizarrita o un archivo»):
// - de fábrica: los de abajo (hechos con osciladores; desde el 2026-12-30 también con audios que van
//   junto al plugin, en `muestras/`);
// - en un archivo .json que se baja y se sube (para guardarlo aparte o pasarlo);
// - en la caja de ritmos, si el anfitrión lo ofrece (2026-11-27, JP eligió la caja): `nodo.pz.presets()`
//   → [{ nombre, datos }], `nodo.pz.guardarPreset({ nombre, datos })` y `nodo.pz.borrarPreset(nombre)`.
//   Los ve cualquiera que abra esa caja. Fuera de Pizarrita no están: queda solo el archivo.
// (Hasta el 2026-11-29 también se guardaban en el navegador, con localStorage; salió.)
//
// LAS ONDAS (2026-11-29): una onda dibujada del oscilador se guarda igual que un preset —en la caja
// o en un archivo—, con su propio formato. En la caja van en la misma lista del anfitrión, con el
// nombre precedido de `onda:` para que no se pisen con un preset del mismo nombre.
//
// Sin dependencias del navegador al importarlo (las pruebas lo cargan en Node).

export const FORMATO = 'pz-wirwir-preset';
// (hasta el 2026-11-30 el plugin se llamó «Sampler» y, unas horas, «Wirwirün»: esos archivos se
// siguen abriendo)
const FORMATOS_ANTES = ['pz-sampler-preset', 'pz-wirwirun-preset'];
export const FORMATO_ONDA = 'pz-wirwir-onda';
const FORMATOS_ONDA_ANTES = ['pz-sampler-onda', 'pz-wirwirun-onda'];
export const EN_CAJA_ONDA = 'onda:';

// Los de fábrica (2026-11-29, JP: «deberíamos tener preset»): hechos solo con osciladores, para que
// suenen sin ningún audio. El nombre (castellano, se traduce al mostrarlo), el instrumento y los
// parámetros que cambian de cada capa (`capa1`, `capa2`, `capa3`) y de todo el instrumento
// (`general`); los demás quedan como vienen. (Los de soplo —trutruka, ñolkiñ, pifilka— se fueron con
// el soplo a rapiman/Neyen.)
const TODO = (capas) => ({ zonas: [{ baja: 0, alta: 127, raiz: 60, capas }] });
const osc = (forma, mas = {}) => ({ osc: { forma, ancho: 50 }, ...mas });
const SENO = 0;
const ARM = (f, n = 32) => Array.from({ length: n }, (_, k) => Math.round(f(k + 1) * 1000) / 1000);
const SIERRA = 2;
const CUADRADA = 3;
// Un preset de fábrica con audios (2026-12-30): `muestras` dice, por cada id, el archivo que va en
// la carpeta `muestras/` junto al plugin; `estadoDeFabrica` lo deja como dirección relativa
// (`muestras/…`) y el nodo la resuelve contra el lugar de donde se cargó el plugin.
// El piano de 12 bits: una muestra cada tercera menor de La0 (21) a Do8 (108), cada una en su nota
// y la de cada lado; los archivos se llaman como la nota (`ds` = Re#, `fs` = Fa#).
const SALAMANDER = (carpeta) => {
  const NOMBRE = { 0: 'c', 3: 'ds', 6: 'fs', 9: 'a' };
  const zonas = [];
  const muestras = {};
  for (let m = 21; m <= 108; m += 3) {
    const n = `${NOMBRE[m % 12]}${Math.floor(m / 12) - 1}`;
    muestras[`${carpeta}-${n}`] = `${carpeta}/${n}.flac`;
    zonas.push({ baja: m === 21 ? 0 : m - 1, alta: m === 108 ? 127 : m + 1, raiz: m, capas: [{ m: `${carpeta}-${n}`, ini: 0, loop: false }] });
  }
  return { inst: { zonas }, muestras };
};
// el de 12 bits y (2026-12-30, JP: «¿y el piano entero también lo creaste?») el de calidad completa,
// estéreo, 48 kHz y 16 bits
const PIANO12 = SALAMANDER('piano12');
const PIANO = SALAMANDER('piano');
// Las percusiones de VCSL (Versilian Community Sample Library, CC0; ver `muestras/vcsl/LEEME.md`),
// 2026-12-30: un audio por nota, en `muestras/<carpeta>/`; `notas` = [nota, archivo, cents medidos]
// (la capa los corrige) y `bajar` = cuántos semitonos suena bajo lo grabado (JP: el xilófono y el
// glockenspiel «muy agudos, bájale la octava»). Cada zona llega hasta la mitad del camino a la vecina.
const VCSL = (carpeta, notas, bajar = 0) => {
  const zonas = [];
  const muestras = {};
  notas.forEach(([m0, archivo, cents, lIni, lFin, fin], k) => {
    const m = m0 + bajar;
    const id = `${carpeta}-${archivo}`;
    muestras[id] = `${carpeta}/${archivo}.flac`;
    const ant = k > 0 ? notas[k - 1][0] + bajar : null;
    const sig = k + 1 < notas.length ? notas[k + 1][0] + bajar : null;
    zonas.push({
      baja: ant === null ? 0 : Math.floor((ant + m) / 2) + 1,
      alta: sig === null ? 127 : Math.floor((m + sig) / 2),
      raiz: m,
      capas: [{ m: id, ini: 0, loop: false, afinar: Math.abs(cents) > 3 ? -cents / 100 : 0, ...(lIni === undefined ? {} : { lIni, lFin, fin, loop: true }) }],
    });
  });
  return { inst: { zonas }, muestras };
};
const MARIMBA = VCSL('marimba', [[29, 'f1', 22], [36, 'c2', 15], [43, 'g2', 5], [47, 'b2', -4], [53, 'f3', -5], [60, 'c4', 3], [67, 'g4', -1], [71, 'b4', 2], [77, 'f5', -3], [84, 'c6', 1]]);
const VIBRAFONO = VCSL('vibrafono', [[41, 'f2', -8], [45, 'a2', 34], [48, 'c3', -14], [52, 'e3', -2], [55, 'g3', -3], [59, 'b3', 0], [62, 'd4', -1], [65, 'f4', 0], [69, 'a4', -1], [72, 'c5', -1], [76, 'e5', 1]]);
const XILOFONO = VCSL('xilofono', [[67, 'g4', -6], [72, 'c5', 12], [79, 'g5', 14], [84, 'c6', 14], [91, 'g6', 16], [96, 'c7', 16], [103, 'g7', 20], [108, 'c8', 16]], 12);
const GLOCKENSPIEL = VCSL('glockenspiel', [[79, 'g5', 8], [84, 'c6', 12], [91, 'g6', 12], [96, 'c7', 16], [103, 'g7', 16], [108, 'c8', 24]], 24);
// (2026-12-30) más de VCSL: el clavecín flamenco (el registro de 8 pies hasta el Sol#4 y, arriba, el
// de 4 pies una octava más arriba), el arpa de concierto (mf) y la kalimba de Tanzania —una mbira; JP: «ponle mbira»— (su afinación,
// que no es temperada, la corrige la capa; JP: «la kalimba suena sucia»: VCSL la nombra una octava
// abajo de lo que suena, y la altura se medía mal; ahora se mide por su frecuencia más fuerte; y JP:
// «es un sonido sucio, la primera nota lo tiene»: fuera las muestras con más zumbido —donde lo que no es
// armónico pasa de −11 dB, medido en 30–300 ms—)
const CLAVECIN = VCSL('clavecin', [[18, 'fs0', 2], [20, 'gs0', 3], [22, 'as0', 0], [24, 'c1', -8], [26, 'd1', -1], [28, 'e1', 1], [30, 'fs1', 4], [32, 'gs1', 2], [34, 'as1', 4], [36, 'c2', 4], [38, 'd2', 7], [40, 'e2', 5], [42, 'fs2', 5], [44, 'gs2', 1], [46, 'as2', 1], [48, 'c3', 2], [50, 'd3', 6], [52, 'e3', 8], [54, 'fs3', 5], [56, 'gs3', 5], [58, 'as3', 3], [60, 'c4', 3], [62, 'd4', 5], [64, 'e4', 5], [66, 'fs4', 8], [68, 'gs4', 9], [70, 'as4', 6], [72, 'c5', -1], [74, 'd5', 8], [76, 'e5', 16], [78, 'fs5', 6], [80, 'gs5', 4], [82, 'as5', 5], [84, 'c6', 7], [86, 'd6', 8], [88, 'e6', 3], [90, 'fs6', -4], [92, 'gs6', 6], [94, 'as6', 6], [96, 'c7', -4]]);
const ARPA = VCSL('arpa', [[35, 'b1', -12], [38, 'd2', -10], [41, 'f2', -6], [45, 'a2', 2], [48, 'c3', 0], [52, 'e3', 0], [55, 'g3', -1], [59, 'b3', -3], [62, 'd4', -8], [65, 'f4', -3], [69, 'a4', -13], [72, 'c5', -7], [76, 'e5', -12], [79, 'g5', -8], [83, 'b5', -5], [86, 'd6', -5], [89, 'f6', -5], [93, 'a6', -17], [95, 'b6', -10]]);
// (2026-12-30, JP: órgano primero; el release, «real de la muestra») el órgano de tubos de VCSL
// (Simon Dalzell, Ivy Audio), manual fuerte, una nota cada tercera menor. Cada muestra trae su loop
// (lIni…lFin, unos 8 s, con el empalme fundido en el archivo) y su release: la cola real de la sala
// al soltar (lFin…fin, 1 a 1,8 s). Afinación medida: a menos de 4 cents de la igual, sin corregir.
const ORGANO = VCSL('organo', [
  [24,'c1',0,1.978,10.3139,12.0939],
  [27,'ds1',0,1.992,10.0962,11.7962],
  [30,'fs1',0,1.9709,10.2647,12.0047],
  [33,'a1',0,1.9541,10.2006,11.7306],
  [36,'c2',0,2.0349,10.0616,11.7516],
  [39,'ds2',0,1.963,10.0777,11.7377],
  [42,'fs2',0,1.9579,10.1682,11.7482],
  [45,'a2',0,1.9645,10.0107,11.6307],
  [48,'c3',0,2.0479,10.0795,11.7095],
  [51,'ds3',0,2.0299,10.0237,11.6137],
  [54,'fs3',0,1.9529,10.1062,11.4962],
  [57,'a3',0,2.0457,10.2696,11.7396],
  [60,'c4',0,1.9515,10.2443,11.6343],
  [63,'ds4',0,1.9776,10.126,11.616],
  [66,'fs4',0,1.951,9.996,11.496],
  [69,'a4',0,2.0491,10.2727,11.6227],
  [72,'c5',0,1.9508,10.0627,11.5027],
  [75,'ds5',0,2.0497,9.9804,11.3204],
  [78,'fs5',0,1.9794,10.1617,11.3817],
  [81,'a5',0,1.9504,10.3219,11.3519],
  [84,'c6',0,1.9501,10.1041,11.2641]
]);
// (2026-12-30, JP: «dale todo», «la sin vibrato y calcula el LFO») los vientos de VSCO 2 CE (CC0),
// con el mismo armado que VCSL. La flauta traversa: las tomas sin vibrato (VSCO las nombra una octava
// bajo lo que suena; se midió), una cada tercera mayor, con su loop y la cola real. El vibrato lo pone
// el preset con los vaivenes, medido en las tomas con vibrato de VSCO (mediana de 13): 5,15 Hz, ±7,6
// cents de altura (vaivén 1, profundidad √(7,6/1200) = 8 %) y ±2 dB de volumen (vaivén 2, 37 %).
// Ligado con 40 ms de portamento, como todos los vientos (JP: una nota a la vez; el órgano no), y entre
// muestras «Funde» (JP: «al tocar una flauta y cambiar de nota no se cruzan así»).
// Por nota (JP: «que vaya matando el vibrato»): entra en 300 ms, se apaga en 150 ms al soltar y, en
// una nota larga, se va apagando en 5 s (JP: «un vibrato que no sea infinito»; los tiempos, a ojo).
const FLAUTA = VCSL('flauta', [
  [60, 'c4', 0, 1.4882, 9.7037, 9.9337],
  [64, 'e4', 0, 1.4501, 10.1322, 10.7222],
  [69, 'a4', 0, 1.5494, 9.032, 10.152],
  [72, 'c5', 0, 1.5274, 9.1701, 10.0401],
  [76, 'e5', 0, 1.5369, 8.8908, 9.5508],
  [81, 'a5', 0, 1.5469, 12.3992, 12.8492],
  [84, 'c6', 0, 1.45, 8.5089, 9.1789],
  [88, 'e6', 0, 1.4509, 6.9049, 7.3349],
  [93, 'a6', 0, 1.4503, 10.0256, 10.5656],
  [96, 'c7', 0, 1.5496, 5.1464, 5.7264]
]);
// El clarinete: las tomas largas (susLong, capa v2), una nota cada tercera mayor de Re3 a Re6 (VSCO
// las nombra una octava abajo; se midió). Sin vibrato, como se toca: medido, ±1 cent y ±0,6 dB.
// (El Fa#5 de VSCO queda fuera: no suena donde dice.)
const CLARINETE = VCSL('clarinete', [
  [50, 'd3', 0, 1.5435, 7.534, 9.454],
  [53, 'f3', 0, 1.5427, 8.6975, 9.8675],
  [58, 'as3', 0, 1.4518, 9.7801, 10.6701],
  [62, 'd4', 0, 1.5427, 9.7132, 10.2532],
  [65, 'f4', 0, 1.548, 10.3257, 11.3657],
  [70, 'as4', 0, 1.549, 9.2946, 9.8346],
  [74, 'd5', 0, 1.5485, 9.5679, 11.2179],
  [77, 'f5', 0, 1.5188, 10.5693, 11.8993],
  [82, 'as5', 0, 1.5499, 9.2443, 10.2143],
  [86, 'd6', 0, 1.4699, 9.2084, 9.5784]
]);
// El oboe: tomas sin vibrato (Sus, capa v3), una nota cada tercera mayor de Sib3 a Fa6 (nombradas una
// octava abajo). Vibrato medido en las 18 tomas con vibrato (mediana): 4,7 Hz, ±5,2 cents (vaivén 1,
// √(5,2/1200) = 7 %) y ±2 dB de volumen (vaivén 2, 37 %); por nota, como la flauta.
const OBOE = VCSL('oboe', [
  [58, 'as3', 0, 1.5383, 12.3767, 13.4567],
  [62, 'd4', 0, 1.5499, 11.9572, 12.5672],
  [65, 'f4', 0, 1.4518, 8.9847, 9.6947],
  [70, 'as4', 0, 1.5485, 7.7436, 10.1436],
  [74, 'd5', 0, 1.5492, 8.9778, 9.6178],
  [77, 'f5', 0, 1.5336, 7.6864, 8.2164],
  [82, 'as5', 0, 1.451, 8.08, 8.76],
  [86, 'd6', 0, 1.5409, 8.6987, 9.3187],
  [89, 'f6', 0, 1.5498, 9.13, 9.76]
]);
// El trombón tenor (VSCO 2 CE): sus, capa v2, de Sib1 (pedal) a Fa4. Vibrato medido en sus 12 tomas con vibrato:
// 4,75 Hz, ±9,7 cents (9 %), ±1,7 dB (32 %).
const TROMBON = VCSL('trombon', [
  [34, 'as1', 0, 1.4976, 3.0765, 4.1265],
  [37, 'cs2', 0, 1.5462, 3.6675, 4.2575],
  [39, 'ds2', 0, 1.5426, 5.2071, 6.2571],
  [41, 'f2', 0, 1.541, 6.6502, 7.8802],
  [46, 'as2', 0, 1.5449, 8.976, 9.336],
  [50, 'd3', 0, 1.5483, 8.8015, 9.1515],
  [53, 'f3', 0, 1.4934, 8.5031, 9.2631],
  [60, 'c4', 0, 1.5488, 8.0159, 8.4359],
  [63, 'ds4', 0, 1.4598, 11.8384, 13.0284],
  [65, 'f4', 0, 1.5469, 10.0974, 11.0974]
]);
// El saxo tenor (VCSL, CC0): las tomas sin vibrato (Non-Vibrato, vl2), una cada tercera mayor de Sib2 a
// Mi6 (VCSL lo nombra una octava abajo; se midió). Vibrato medido en sus 19 tomas con vibrato: 4,9 Hz,
// ±10,9 cents (10 %), ±1,4 dB (27 %).
const SAXO = VCSL('saxo', [
  [46, 'as2', 0, 1.4646, 7.36, 7.91],
  [48, 'c3', 0, 1.4724, 7.6025, 8.1725],
  [52, 'e3', 0, 1.54, 8.2193, 8.8593],
  [56, 'gs3', 0, 1.4521, 6.1007, 6.6707],
  [60, 'c4', 0, 1.5474, 6.73, 7.35],
  [64, 'e4', 0, 1.5464, 6.9, 7.41],
  [68, 'gs4', 0, 1.5194, 6.4515, 7.0115],
  [72, 'c5', 0, 1.5485, 7.8178, 8.5078],
  [76, 'e5', 0, 1.5498, 8.0483, 8.5583],
  [80, 'gs5', 0, 1.4832, 5.1633, 5.6033],
  [84, 'c6', 0, 1.5216, 6.3537, 6.7537],
  [88, 'e6', 0, 1.4953, 5.0563, 5.6263]
]);
// La flauta dulce contralto barroca (VCSL, CC0): Sustain, de Fa4 a Mi6 (nombrada una octava abajo). Vibrato
// medido en sus 12 tomas con vibrato: 5,15 Hz, ±6,6 cents (7 %), ±2,4 dB (42 %).
const DULCE = VCSL('dulce', [
  [65, 'f4', 0, 1.451, 16.6263, 16.8863],
  [68, 'gs4', 0, 1.452, 12.5442, 12.8142],
  [70, 'as4', 0, 1.4946, 15.2937, 15.6137],
  [72, 'c5', 0, 1.4725, 7.8094, 8.1294],
  [74, 'd5', 0, 1.5375, 8.8431, 9.1131],
  [76, 'e5', 0, 1.5486, 11.7083, 12.0183],
  [78, 'fs5', 0, 1.5494, 15.8602, 16.2202],
  [80, 'gs5', 0, 1.4546, 12.073, 12.413],
  [82, 'as5', 0, 1.4936, 11.5173, 11.8473],
  [84, 'c6', 0, 1.488, 12.8587, 13.1587],
  [86, 'd6', 0, 1.5488, 11.846, 12.186],
  [88, 'e6', 0, 1.55, 12.0751, 12.4751]
]);
// La tuba (VSCO 2 CE): sus, capa v2 (el Re4, v1), de Sib1 a Re4. Sin vibrato.
const TUBA = VCSL('tuba', [
  [34, 'as1', 0, 1.4648, 6.63, 7.32],
  [39, 'ds2', 0, 1.455, 5.4662, 6.1162],
  [41, 'f2', 0, 1.4596, 3.4257, 6.3057],
  [46, 'as2', 0, 1.5458, 6.8047, 7.6147],
  [50, 'd3', 0, 1.5461, 10.9502, 11.7602],
  [53, 'f3', 0, 1.5443, 10.61, 11.27],
  [58, 'as3', 0, 1.5476, 8.6719, 9.4419],
  [62, 'd4', 0, 1.5154, 8.59, 9.21]
]);
// El píccolo (VSCO 2 CE): Sus, cinco notas de Sol5 a Sol7 (una cada cuarta o quinta). VSCO no trae tomas con
// vibrato del píccolo: lleva el de la flauta traversa (5,15 Hz, 8 %, 37 %).
const PICCOLO = VCSL('piccolo', [
  [79, 'g5', 0, 1.5339, 6.4788, 7.3388],
  [84, 'c6', 0, 1.5077, 7.471, 8.341],
  [91, 'g6', 0, 1.5178, 7.5448, 8.4048],
  [96, 'c7', 0, 1.4948, 11.5539, 12.4739],
  [103, 'g7', 0, 1.4718, 7.1315, 8.0215]
]);
// El saxello, un soprano curvo (VCSL, CC0): Non-Vibrato, vl2, de Sib3 a Mi6. Vibrato medido en sus 8 tomas con
// vibrato: 5,25 Hz, ±13,9 cents (11 %), ±0,9 dB (19 %).
const SAXELLO = VCSL('saxello', [
  [58, 'as3', 0, 1.4562, 4.41, 4.86],
  [62, 'd4', 0, 1.4738, 4.16, 4.88],
  [66, 'fs4', 0, 1.5476, 5.5, 6],
  [70, 'as4', 0, 1.4526, 4.19, 4.62],
  [74, 'd5', 0, 1.4508, 4.1891, 4.7591],
  [78, 'fs5', 0, 1.5493, 3.98, 4.41],
  [82, 'as5', 0, 1.5309, 4.8, 5.36],
  [88, 'e6', 0, 1.5499, 4.8739, 5.6039]
]);
// La ocarina (VCSL, CC0): Sustains/Sus, de La4 a Do#6 (nombrada una octava abajo; el La5 queda fuera: su
// loop no empalma). La altura se le mueve a lo largo de la toma: el loop se busca en todo el sostenido.
// Vibrato medido en sus 10 tomas con vibrato: 4,75 Hz, ±13,9 cents (11 %), ±2 dB (38 %).
const OCARINA = VCSL('ocarina', [
  [69, 'a4', 0, 2.2308, 5.92, 6.53],
  [71, 'b4', 0, 1.4887, 5.14, 5.73],
  [73, 'cs5', 0, 1.5086, 5.87, 6.53],
  [74, 'd5', 0, 1.6458, 5.54, 6.31],
  [76, 'e5', 0, 1.5488, 5.6183, 6.4683],
  [78, 'fs5', 0, 1.459, 5.8196, 6.5196],
  [80, 'gs5', 0, 4.6227, 6.0363, 6.8863],
  [82, 'as5', 0, 4.8431, 6.03, 6.88],
  [84, 'c6', 0, 4.4908, 5.61, 6.26],
  [85, 'cs6', 0, 4.1389, 4.8293, 5.7193]
]);
// La ocarina pequeña (VCSL, CC0): Sustain, de La#5 a Si6 (sin el Mi6: no empalma). Lleva el vibrato de la
// ocarina (no trae tomas con vibrato).
const OCACHICA = VCSL('ocachica', [
  [82, 'as5', 0, 1.5498, 10.9481, 11.0481],
  [84, 'c6', 0, 8.6307, 10.3997, 10.5097],
  [86, 'd6', 0, 1.5417, 12.5466, 12.6166],
  [91, 'g6', 0, 1.4501, 18.5744, 18.6444],
  [93, 'a6', 0, 11.2459, 17.2178, 17.2778],
  [95, 'b6', 0, 13.4896, 17.8779, 17.9379]
]);
// La flauta dulce soprano barroca (VCSL, CC0): Sustain, de Do5 a Do7. No trae tomas con vibrato: lleva el
// de la contralto.
const SOPRANO = VCSL('soprano', [
  [72, 'c5', 0, 1.4508, 10.0322, 10.3322],
  [76, 'e5', 0, 1.5491, 13.1481, 13.5181],
  [80, 'gs5', 0, 1.5495, 8.6294, 8.9494],
  [84, 'c6', 0, 1.489, 10.1828, 10.5528],
  [88, 'e6', 0, 3.4054, 13.9708, 14.2808],
  [91, 'g6', 0, 1.4733, 12.0652, 12.8352],
  [94, 'as6', 0, 9.1745, 10.396, 10.706],
  [96, 'c7', 0, 5.8035, 9.7978, 10.2578]
]);
// La flauta dulce tenor barroca (VCSL, CC0): Sustain, de Do4 a Do6. Vibrato medido en sus 14 tomas:
// 5,6 Hz, ±7,9 cents (8 %), ±2,6 dB (45 %).
const TENOR = VCSL('tenor', [
  [60, 'c4', 0, 1.5468, 7.0884, 7.3984],
  [64, 'e4', 0, 1.5489, 8.8078, 9.1378],
  [68, 'gs4', 0, 1.5492, 7.4351, 7.6451],
  [72, 'c5', 0, 1.5388, 7.6648, 7.8548],
  [76, 'e5', 0, 1.4505, 7.7311, 8.1511],
  [80, 'gs5', 0, 1.4613, 7.6554, 8.0554],
  [84, 'c6', 0, 1.5499, 6.0628, 6.4328]
]);
// La flauta dulce bajo barroca (VCSL, CC0): Sustain, de Fa#3 a Re5. Vibrato medido en sus 14 tomas:
// 5,45 Hz, ±15,1 cents (11 %), ±2,6 dB (45 %).
const BAJO = VCSL('bajo', [
  [54, 'fs3', 0, 1.5292, 4.0083, 4.3183],
  [58, 'as3', 0, 1.4512, 5.3881, 5.6581],
  [62, 'd4', 0, 1.4718, 7.7025, 8.1025],
  [66, 'fs4', 0, 1.4522, 6.8277, 7.4077],
  [70, 'as4', 0, 1.4504, 6.309, 6.739],
  [74, 'd5', 0, 1.5472, 5.2541, 5.5541]
]);
// (2026-12-30) el piano vertical «Upright Nr1» de VSCO 2 CE (CC0), mf, un Do y un Sol por octava; más
// opaco que el Salamander.
const VERTICAL = VCSL('vertical', [[24, 'c1', -6], [31, 'g1', -11], [36, 'c2', -6], [43, 'g2', 3], [48, 'c3', 5], [55, 'g3', 6], [60, 'c4', 1], [67, 'g4', 9], [72, 'c5', -2], [79, 'g5', 2], [84, 'c6', 4], [91, 'g6', 2], [96, 'c7', 12], [103, 'g7', -6]]);
// (2026-12-31) las campanas de mano (hand chimes) de VCSL (CC0): 13 de sus 19 notas, de Do3 a La#5 (tres
// sonaban sucias y tres no se dejaron medir). El balafón, las campanas tubulares y el glockenspiel
// tubular de VCSL se midieron y no entraron: afinación tradicional o alturas que no se dejan medir.
const CHIMES = VCSL('chimes', [[48, 'c3', 30], [50, 'd3', 19], [56, 'gs3', -5], [58, 'as3', 2], [60, 'c4', 0], [62, 'd4', 5], [64, 'e4', 4], [66, 'fs4', 6], [68, 'gs4', 2], [69, 'a4', 12], [76, 'e5', 8], [78, 'fs5', 30], [82, 'as5', 26]]);
const MBIRA = VCSL('mbira', [[58, 'as3', 54], [61, 'cs4', -43], [63, 'ds4', 42], [65, 'f4', 54], [67, 'g4', 11], [75, 'ds5', 10], [77, 'f5', 50], [83, 'b5', -44], [90, 'fs6', -24], [92, 'gs6', 8]]);
// Los punteados de VCSL y VSCO 2 CE (2026-12-31; JP: «dale haz nomás y los vamos revisando»). El dan
// tranh, la arpa folk, el strumstick y la viola suenan una octava sobre su nombre (medido: la nota se
// repite a medio período); el violín, donde dice. Fuera las tomas con ruido (más de −11 dB fuera de los
// armónicos) y las que no dan su altura.
const DANTRANH = VCSL('dantranh', [[37, 'cs2', 23], [42, 'fs2', 9], [44, 'gs2', 15], [49, 'cs3', 44], [51, 'ds3', 7], [54, 'fs3', -11], [56, 'gs3', -3], [59, 'b3', 10], [61, 'cs4', -2], [63, 'ds4', 10], [66, 'fs4', 8], [68, 'gs4', 11], [71, 'b4', 4]], 12);
const ARPAFOLK = VCSL('arpafolk', [[24, 'c1', 10], [26, 'd1', 4], [28, 'e1', 13], [30, 'fs1', -1], [32, 'gs1', 1], [34, 'as1', 2], [36, 'c2', 1], [38, 'd2', 1], [40, 'e2', 4], [42, 'fs2', 2], [44, 'gs2', 2], [46, 'as2', 2], [48, 'c3', 2], [50, 'd3', 2], [52, 'e3', 5], [54, 'fs3', 4], [56, 'gs3', 10], [58, 'as3', 13], [60, 'c4', 2], [62, 'd4', 12], [64, 'e4', -6], [66, 'fs4', -1], [68, 'gs4', 5], [72, 'c5', -32], [74, 'd5', 16], [76, 'e5', 10], [78, 'fs5', 0]], 12);
const STRUMSTICK = VCSL('strumstick', [[42, 'fs2', 2], [43, 'g2', 2], [45, 'a2', 7], [47, 'b2', 0], [49, 'cs3', 6], [50, 'd3', 9], [52, 'e3', 0], [54, 'fs3', -1], [55, 'g3', 5], [57, 'a3', 3], [59, 'b3', 6], [61, 'cs4', 4], [62, 'd4', 5], [64, 'e4', 3], [66, 'fs4', 3], [69, 'a4', 0]], 12);
const VIOLINPIZZ = VCSL('violinpizz', [[55, 'g3', -12], [57, 'a3', 3], [60, 'c4', -23], [64, 'e4', -11], [67, 'g4', -17], [69, 'a4', -6], [76, 'e5', 6], [79, 'g5', -2], [81, 'a5', -20], [88, 'e6', 14], [93, 'a6', -2]]);
const VIOLAPIZZ = VCSL('violapizz', [[36, 'c2', 5], [40, 'e2', 4], [47, 'b2', -23], [50, 'd3', 19], [60, 'c4', -4], [64, 'e4', -9], [67, 'g4', -9]], 12);
// Las copas de vidrio frotadas de VCSL (Slow, 2026-12-31), una octava sobre su nombre; loop y cola con
// `sostenido.mjs`. El salterio con arco y el didgeridoo se probaron y salieron (JP: «dejas las copas nomás»).
const COPAS = VCSL('copas', [[75, 'ds5', 25, 1.5489, 25.2385, 25.2685], [78, 'fs5', -12, 1.5495, 15.6263, 15.6563], [82, 'as5', 56, 1.4983, 17.47, 17.5], [86, 'd6', 7, 1.5165, 11.3, 11.42]]);
// LOS SYNTH90 (2026-12-30; JP: «quiero que repliquemos algunos sampler del korg, pero hacerlo en nuestro
// esquema», «pongámosle un prefijo SYNTH90_»): sonidos de los sintetizadores de esos años, hechos solo con
// osciladores y ajustados a lo medido en las grabaciones de JP; ningún audio ajeno. Ver `DISENO.md`.
// SYNTH90_ es el nombre de las ondas (en «Partir de»), no de los presets que las usan.
// La onda «digital 1»: un solo ciclo para todo el teclado; mandan el 3.º, el 4.º y el 10.º armónicos.
export const DIGITAL1 = [
  0.055, 0.17, 1, 0.686, 0.113, 0.016, 0.104, 0.137, 0.044, 0.345, 0.161, 0.049, 0.049, 0.03, 0.088, 0.073,
  0.192, 0.061, 0.024, 0.054, 0.016, 0.057, 0.075, 0.117, 0.037, 0.01, 0.047, 0.026, 0.03, 0.071, 0.069, 0.029,
  0.022, 0.034, 0.029, 0.011, 0.06, 0.04, 0.026, 0.029, 0.021, 0.029, 0.005, 0.048, 0.026, 0.019, 0.032, 0.008,
  0.024, 0.016, 0.033, 0.024, 0.012, 0.03, 0, 0.017, 0.021, 0.02, 0.023, 0.012, 0.024, 0.012, 0.008, 0.021,
];
// El saxo (2026-12-31): las once ondas de la multimuestra, medidas tecla por tecla en la grabación de JP. `baja`: la
// tecla desde donde va cada una; `capa`: la que lleva su ataque; `gan`: para que queden parejas.
export const SAXO90 = [
  {
    baja: 24, capa: 3, gan: 0.7,
    arm: [
      0.379, 0.346, 0.286, 0.487, 0.877, 1, 0.601, 0.385, 0.136, 0.081, 0.143, 0.25, 0.202, 0.224, 0.188, 0.222,
      0.176, 0.144, 0.122, 0.071, 0.09, 0.138, 0.172, 0.175, 0.149, 0.173, 0.133, 0.138, 0.114, 0.089, 0.023, 0.005,
      0.056, 0.082, 0.057, 0.1, 0.093, 0.049, 0.046, 0.05, 0.018, 0.037, 0.043, 0.024, 0.016, 0.028, 0.012, 0.009,
      0.01, 0.015, 0.022, 0.024, 0.027, 0.028, 0.026, 0.025, 0.02, 0.019, 0.017, 0.021, 0.014, 0.008, 0.015, 0.006,
    ],
  },
  {
    baja: 46, capa: 2, gan: -0.1,
    arm: [
      0.224, 0.241, 0.201, 0.4, 1, 0.412, 0.178, 0.11, 0.139, 0.227, 0.171, 0.185, 0.143, 0.119, 0.112, 0.118,
      0.058, 0.068, 0.11, 0.124, 0.141, 0.129, 0.133, 0.151, 0.117, 0.105, 0.058, 0.027, 0.006, 0.006, 0.029, 0.025,
      0.013, 0.036, 0.014, 0.028, 0.028, 0.016, 0.024, 0.009, 0.009, 0.006, 0.006, 0.007, 0.008, 0.006, 0.005, 0,
      0, 0, 0.011, 0.008, 0.006, 0.007, 0.008, 0.007, 0.01, 0.004, 0.005, 0.008, 0.013, 0.012, 0.008, 0.007,
    ],
  },
  {
    baja: 49, capa: 2, gan: 0.4,
    arm: [
      0.387, 0.355, 0.813, 1, 0.207, 0.555, 0.14, 0.259, 0.327, 0.384, 0.199, 0.216, 0.176, 0.194, 0.126, 0.217,
      0.292, 0.239, 0.262, 0.241, 0.217, 0.111, 0.038, 0.087, 0.049, 0.155, 0.122, 0.111, 0.08, 0.077, 0.1, 0.081,
      0.098, 0.043, 0.042, 0.014, 0.007, 0.018, 0.029, 0.034, 0.029, 0.026, 0.012, 0.006, 0.007, 0, 0.008, 0.028,
      0.016, 0.024, 0.019, 0.01, 0.007, 0.01, 0.011, 0.012, 0.015, 0.013, 0.01, 0.011, 0.006, 0.005, 0, 0.009,
    ],
  },
  {
    baja: 52, capa: 2, gan: 1.3,
    arm: [
      0.802, 0.701, 0.351, 1, 0.577, 0.568, 0.863, 0.642, 0.657, 0.509, 0.523, 0.508, 0.535, 0.784, 0.778, 0.734,
      0.762, 0.339, 0.012, 0.326, 0.248, 0.459, 0.243, 0.213, 0.074, 0.102, 0.038, 0.162, 0.027, 0.087, 0.06, 0.038,
      0.025, 0.02, 0, 0.024, 0.02, 0.052, 0.035, 0.044, 0.05, 0.062, 0.04, 0.018, 0.013, 0.024, 0.021, 0.017,
      0.018, 0.016, 0.015, 0.014, 0.011, 0.01, 0.015, 0.017, 0.016, 0.012, 0.007, 0, 0.006, 0.008, 0.012, 0.008,
    ],
  },
  {
    baja: 55, capa: 2, gan: -0.8,
    arm: [
      0.883, 0.362, 0.729, 0.202, 0.086, 1, 0.373, 0.46, 0.358, 0.261, 0.537, 0.443, 0.571, 0.467, 0.135, 0.195,
      0.267, 0.357, 0.149, 0.084, 0.041, 0.083, 0.099, 0.107, 0.086, 0.07, 0.047, 0.055, 0.056, 0.064, 0.052, 0.027,
      0.041, 0.047, 0.053, 0.036, 0.033, 0.034, 0.028, 0.032, 0.025, 0.024, 0.022, 0.019, 0.016, 0.021, 0.008, 0.009,
      0.005, 0, 0, 0, 0, 0, 0.005, 0.006, 0.007, 0.008, 0.004, 0.005, 0.007, 0.007, 0.007, 0.007,
    ],
  },
  {
    baja: 59, capa: 2, gan: -1.4,
    arm: [
      0.538, 1, 0.259, 0.369, 0.299, 0.146, 0.174, 0.303, 0.22, 0.235, 0.163, 0.137, 0.141, 0.097, 0.02, 0.038,
      0.038, 0.072, 0.04, 0.015, 0.018, 0.019, 0.025, 0.025, 0.033, 0.007, 0.013, 0.007, 0.006, 0.009, 0.009, 0.006,
      0.006, 0.011, 0.009, 0.006, 0.004, 0.005, 0.005, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  {
    baja: 63, capa: 1, gan: 1,
    arm: [
      0.427, 1, 0.244, 0.462, 0.237, 0.15, 0.258, 0.346, 0.401, 0.207, 0.077, 0.098, 0.094, 0.096, 0.14, 0.121,
      0.067, 0.045, 0.054, 0.045, 0.016, 0.022, 0.025, 0.012, 0.008, 0.01, 0.01, 0.009, 0.011, 0.014, 0.011, 0.01,
      0.01, 0.011, 0.006, 0.005, 0.009, 0.004, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  {
    baja: 66, capa: 2, gan: 0,
    arm: [
      0.644, 1, 0.239, 0.501, 0.556, 0.411, 0.727, 0.752, 0.317, 0.105, 0.156, 0.031, 0.021, 0.022, 0.012, 0.038,
      0.008, 0.009, 0.01, 0, 0.004, 0, 0, 0, 0.005, 0.005, 0.005, 0, 0.007, 0.007, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  {
    baja: 69, capa: 1, gan: -0.4,
    arm: [
      0.267, 0.243, 1, 0.456, 0.199, 0.527, 0.435, 0.243, 0.359, 0.209, 0.085, 0.088, 0.016, 0.017, 0.022, 0.029,
      0.01, 0.005, 0.009, 0.014, 0, 0.01, 0.012, 0.005, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  {
    baja: 70, capa: 1, gan: -0.4,
    arm: [
      1, 0.211, 0.55, 0.689, 0.607, 0.672, 0.256, 0.226, 0.145, 0.109, 0.016, 0.043, 0.045, 0.023, 0.026, 0.015,
      0.014, 0.006, 0.004, 0.009, 0.009, 0.007, 0, 0.005, 0, 0.005, 0.007, 0, 0.005, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  {
    baja: 75, capa: 1, gan: -0.4,
    arm: [
      0.79, 0.287, 0.707, 1, 0.645, 0.32, 0.199, 0.109, 0.031, 0.006, 0.03, 0.013, 0.006, 0.01, 0.013, 0.015,
      0.037, 0.013, 0, 0, 0.005, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
];
const dib64 = (arm, mas = {}) => ({ osc: { forma: 4, ancho: 50, n: 64, arm }, ...mas });
// los mismos armónicos, corridos `vuelta` ciclos (la fase de cada uno): dónde parte el roce entre dos capas
const corrida = (arm, vuelta, mas = {}) => ({
  osc: { forma: 4, ancho: 50, n: 64, arm, fas: arm.map((_, k) => Math.round(((-2 * Math.PI * (k + 1) * vuelta) % (2 * Math.PI)) * 1000) / 1000) },
  ...mas,
});
// «Habladora»: el filtro que se cierra (los dos pasa bajos en serie, 24 dB/oct) y el volumen que cae
const HABLA = { ft: 1, fc: 373, fr: 0, fi: 5.75, fat: 1, fal: 100, fdt: 636, fbp: 99, fst: 4335, fsl: 0, fkc: 98, f2t: 1, f2m: 0, f2c: 373, f2r: 0, f2i: 5.75, vat: 1, vdt: 1250, vbp: 28, vst: 2510, vsl: 0, vrt: 20, vvs: 40 };
const SAXO90_CAPA = { pl0: -100, pal: 0, vrt: 40, vvs: 40 };
const ANCHO90 = { ft: 1, fc: 1650, fr: 5, f2t: 1, f2m: 0, f2c: 9000, f2r: 5, vat: 1, vrt: 1900, vvs: 40 };
export const FABRICA = [
  {
    nombre: 'Bajo de sierra',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 180, fr: 25, fi: 3.5, fat: 2, fal: 100, fdt: 180, fbp: 20, fst: 400, fsl: 0, vat: 2, vdt: 300, vbp: 80, vst: 800, vsl: 60, vrt: 120 },
    general: { sub: 40 },
  },
  {
    nombre: 'Cuerdas',
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 12, gan: -8 })]),
    capa1: { vat: 350, vrt: 600, ft: 1, fc: 2200, fr: 5 },
    capa2: { vat: 450, vrt: 600, ft: 1, fc: 3000, fr: 5 },
    general: { desaf: 18, l1v: 5, l1p: 6, l1d: 0 },
  },
  {
    nombre: 'Órgano',
    inst: TODO([osc(SENO), osc(SENO, { afinar: 12, gan: -6 }), osc(SENO, { afinar: 19, gan: -10 })]),
    capa1: { vat: 5, vrt: 60, vvs: 0 },
    capa2: { vat: 5, vrt: 60, vvs: 0 },
    capa3: { vat: 5, vrt: 60, vvs: 0 },
    general: { l1v: 6, l1p: 15, l1d: 1 },
  },
  {
    nombre: 'Campana',
    inst: TODO([osc(SENO)]),
    capa1: { vat: 1, vdt: 600, vbp: 40, vst: 2500, vsl: 0, vrt: 1200, mhm: 60, mhi: 55, mhz: 3.5 },
  },
  {
    nombre: 'Punteo',
    inst: TODO([{ osc: { forma: CUADRADA, ancho: 30 } }]),
    capa1: { ft: 1, fc: 400, fr: 30, fi: 4, fat: 1, fal: 100, fdt: 120, fbp: 0, fsl: 0, vat: 1, vdt: 250, vbp: 30, vst: 600, vsl: 0, vrt: 150, mrm: 25, mrf: 60 },
  },
  {
    // (2026-11-29) la onda dibujada: un bulto en el 5.º armónico
    nombre: 'Saxo',
    inst: TODO([{ osc: { forma: 4, ancho: 50, n: 32, arm: [0.3, 0.25, 0.1, 0.4, 1, 0.3, 0.1, 0.1, 0.1, 0.2, 0.1, 0.1, 0.08, 0.08, 0.06, 0.06] } }]),
    capa1: { vat: 40, vrt: 120, ft: 1, fc: 2500, fr: 15 },
    general: { l1v: 5, l1p: 5, l1d: 0 },
  },
  {
    // (2026-11-29) el sync: una sierra que va por dentro entre 1 y 9 veces más rápido, paseada por el vaivén 1
    nombre: 'Barrido sync',
    inst: TODO([osc(SIERRA)]),
    capa1: { osy: 5, vat: 2, vdt: 300, vbp: 50, vst: 700, vsl: 25, vrt: 200 },
    general: { l1v: 7, l1p: 50, l1d: 5 },
  },
  {
    // (2026-11-29) la fila de ondas: de un seno a una guata, una sierra y una cuadrada, paseada
    // despacio por el vaivén 1 (destino Onda)
    nombre: 'Paseo de ondas',
    inst: TODO([
      {
        osc: {
          forma: 4,
          ancho: 50,
          n: 32,
          arm: [1],
          cual: 0,
          fila: [{ n: 32, arm: [1] }, { n: 32, arm: [1, 0.35, 0.08] }, { n: 32, arm: ARM((k) => 1 / k) }, { n: 32, arm: ARM((k) => (k % 2 ? 1 / k : 0)) }],
        },
      },
    ]),
    capa1: { opo: 50, vat: 20, vrt: 300 },
    general: { l1v: 0.3, l1p: 50, l1d: 6 },
  },
  {
    // (2026-11-29) el unísono: siete sierras apenas desafinadas y abiertas a los dos lados
    nombre: 'Sierra ancha',
    inst: TODO([osc(SIERRA)]),
    capa1: { uvo: 7, uaf: 30, uan: 90, vat: 15, vrt: 400, ft: 1, fc: 4500, fr: 10 },
  },
  {
    // (2026-11-30) la matriz: el vaivén 2 mueve el ancho del pulso, la intensidad abre el filtro y la
    // rueda lo abre más
    // (y la macro 1, «Brillo», abre el corte y baja la resonancia a la vez)
    nombre: 'Pulso vivo',
    inst: { ...TODO([osc(CUADRADA)]), macros: ['Brillo'] },
    capa1: { vat: 5, vrt: 250, ft: 1, fc: 900, fr: 20 },
    general: { l2v: 0.6, l2p: 0, m1f: 2, m1d: 8, m1c: 70, m2f: 6, m2d: 3, m2c: 40, m3f: 9, m3d: 3, m3c: 60, m4f: 11, m4d: 3, m4c: 60, m5f: 11, m5d: 4, m5c: -30 },
  },
  {
    // (2026-11-30) el filtro Morph: una sierra que pasa de una vocal a otra con el vaivén 1
    nombre: 'Sierra que habla',
    inst: { ...TODO([osc(SIERRA)]), macros: ['Vocal'] },
    capa1: { ft: 4, zcu: 0, zmo: 50, ztr: 20, vat: 20, vrt: 300 },
    general: { l1v: 0.5, l1p: 0, m1f: 1, m1d: 11, m1c: 50, m2f: 11, m2d: 12, m2c: 80 },
  },
  {
    // (2026-11-30) de los samples del M1 medidos el 29: un órgano de ciclo fijo (50, 63 y 100 % en los
    // tres primeros armónicos, 9 % el 4.º, 8 % el 8.º)
    nombre: 'Órgano clásico',
    inst: TODO([{ osc: { forma: 4, ancho: 50, n: 16, arm: [0.5, 0.63, 1, 0.09, 0, 0, 0, 0.08] } }]),
    capa1: { vat: 4, vrt: 80, vvs: 0 },
    general: { l1v: 6, l1p: 10, l1d: 1 },
  },
  {
    // el piano medido: un ataque brillante que se apaga en 20 ms sobre un ciclo fijo (100, 63, 20,
    // 32, 4, 14 y 6 %)
    nombre: 'Piano digital',
    inst: TODO([
      { osc: { forma: 4, ancho: 50, n: 16, arm: [1, 0.63, 0.2, 0.32, 0.04, 0.14, 0.06] } },
      { osc: { forma: 4, ancho: 50, n: 16, arm: [1, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35] }, gan: -4 },
    ]),
    capa1: { vat: 1, vdt: 400, vbp: 60, vst: 4000, vsl: 0, vrt: 400 },
    capa2: { vat: 0.5, vdt: 20, vbp: 20, vst: 80, vsl: 0, vrt: 40 },
  },
  {
    // los pasos: una sierra con el corte movido por dieciséis pasos en semicorcheas
    nombre: 'Pasos de filtro',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 400, fr: 45, vat: 2, vrt: 200 },
    general: { pav: 2, pal: 16, pas: 15, m1f: 15, m1d: 3, m1c: 60, pa1: 100, pa2: 20, pa3: 60, pa4: 0, pa5: 80, pa6: 30, pa7: 100, pa8: 10, pa9: 70, pa10: 20, pa11: 90, pa12: 0, pa13: 60, pa14: 40, pa15: 100, pa16: 20 },
  },
  {
    // FM entre capas: la capa 1 (un seno 3,5 veces más agudo, con el nivel abajo: no se oye) modula a
    // la 2; su envolvente corta da el golpe de campana
    nombre: 'Campana FM',
    inst: TODO([osc(SENO, { afinar: 21.69 }), osc(SENO)]),
    capa1: { niv: -40, vat: 0.5, vdt: 1500, vbp: 0, vsl: 0, vrt: 1500 },
    capa2: { xmo: 2, xmi: 60, vat: 0.5, vdt: 3000, vbp: 20, vst: 4000, vsl: 0, vrt: 2000 },
  },
  {
    // el anillo: una cuadrada por un seno que no es armónico
    nombre: 'Anillo metálico',
    inst: TODO([osc(SENO, { afinar: 7.4 }), osc(CUADRADA)]),
    capa1: { niv: -40 },
    capa2: { xmo: 1, xmi: 100, ft: 1, fc: 5000, vat: 1, vdt: 800, vbp: 30, vst: 2000, vsl: 20, vrt: 600 },
  },
  {
    // ligado con portamento: tocando sin soltar, la nota se desliza
    nombre: 'Solista ligado',
    inst: TODO([osc(SIERRA), osc(CUADRADA, { afinar: -12, gan: -6 })]),
    capa1: { ft: 1, fc: 2500, fr: 25, vat: 5, vrt: 150 },
    capa2: { vat: 5, vrt: 150 },
    general: { mono: 2, porta: 120, l1v: 5, l1p: 8, l1d: 0 },
  },
  {
    // mono con portamento corto y un poco de ruido rosa
    nombre: 'Bajo deslizado',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 1, fc: 300, fr: 30, fi: 3, fat: 1, fal: 100, fdt: 200, fbp: 10, fsl: 0, vat: 1, vrt: 80 },
    general: { mono: 1, porta: 60, sub: 30, ruido: 8, ruidoColor: 1 },
  },
  {
    // (2026-11-30) dos filtros en serie: un pasa bajos que abre la envolvente y un pasa altos fijo
    nombre: 'Doble filtro',
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.12 })]),
    capa1: { ft: 1, fc: 700, fr: 45, fi: 2.5, fat: 5, fal: 100, fdt: 400, fbp: 20, fsl: 0, f2t: 2, f2c: 250, f2r: 20, vat: 2, vrt: 250 },
    capa2: { ft: 1, fc: 700, fr: 45, fi: 2.5, fat: 5, fal: 100, fdt: 400, fbp: 20, fsl: 0, f2t: 2, f2c: 250, f2r: 20, vat: 2, vrt: 250 },
  },
  {
    // dos pasa banda en paralelo, como dos formantes de voz
    nombre: 'Dos bandas',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 3, fc: 600, fr: 60, f2t: 3, f2m: 1, f2c: 1800, f2r: 60, f2b: 50, vat: 30, vrt: 300 },
    general: { l1v: 0.4, l1p: 0, m1f: 1, m1d: 15, m1c: 20 },
  },
  {
    // el formante: un seno cuyo brillo barre el vaivén 1, con tres voces de unísono
    nombre: 'Formante que barre',
    inst: TODO([osc(SENO)]),
    capa1: { ofo: 40, uvo: 3, uaf: 15, uan: 60, vat: 20, vrt: 400 },
    general: { l1v: 0.25, l1p: 0, m1f: 1, m1d: 16, m1c: 40 },
  },
  {
    nombre: 'Solista cuadrado',
    inst: TODO([osc(CUADRADA)]),
    capa1: { vat: 8, vrt: 150, ft: 1, fc: 3000, fr: 20 },
    general: { l1v: 5.5, l1p: 12, l1d: 0, dist: 6 },
  },  // --- (2026-12-01, JP: «hay que hacer más preset») ---
  {
    // pad: cinco sierras al unísono por el cubo Vocales; el vaivén 1 pasea la vocal y la macro la abre
    nombre: 'Coro de vocales',
    inst: { ...TODO([osc(SIERRA)]), macros: ['Vocal'] },
    capa1: { uvo: 5, uaf: 18, uan: 80, ft: 4, zcu: 0, zmo: 30, ztr: 40, vat: 400, vrt: 900 },
    general: { l1v: 0.15, l1p: 0, m1f: 1, m1d: 11, m1c: 40, m2f: 11, m2d: 12, m2c: 60 },
  },
  {
    // bajo: la envolvente del filtro abre el cubo de pasa bajos a pasa banda en cada nota
    nombre: 'Bajo a banda',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 4, zcu: 1, zmo: 0, ztr: 30, fat: 1, fal: 100, fdt: 250, fbp: 0, fsl: 0, vat: 1, vrt: 120 },
    general: { mono: 1, sub: 25, m1f: 4, m1d: 11, m1c: 80 },
  },
  {
    // el cubo Peine: el vaivén 2 corre las muescas media octava, como un flanger lento
    nombre: 'Peine que gira',
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.07 })]),
    capa1: { ft: 4, zcu: 2, zmo: 60, ztr: 0, vat: 150, vrt: 600 },
    capa2: { ft: 4, zcu: 2, zmo: 60, ztr: 0, vat: 150, vrt: 600 },
    general: { vol: -3, l2v: 0.2, l2p: 0, m1f: 2, m1d: 12, m1c: 50 },
  },
  {
    // el cubo Fase: siete muescas que se abren y se cierran despacio sobre un pulso al unísono
    nombre: 'Fase lenta',
    inst: TODO([osc(CUADRADA)]),
    capa1: { uvo: 3, uaf: 12, uan: 70, ft: 4, zcu: 3, zmo: 50, ztr: 0, vat: 200, vrt: 800 },
    general: { l1v: 0.12, l1p: 0, m1f: 1, m1d: 11, m1c: 50 },
  },
  {
    // marimba: un triángulo corto por el cubo Madera y el cuerpo de madera de los modificadores
    nombre: 'Marimba de madera',
    inst: TODO([osc(1)]),
    capa1: { ft: 4, zcu: 4, zmo: 30, ztr: 40, mcm: 60, mcy: 0, mct: 1, vat: 0.5, vdt: 500, vbp: 0, vst: 500, vsl: 0, vrt: 400 },
  },
  {
    // campana: un seno por el cubo Metal con las resonancias encendidas y el resonador
    nombre: 'Campana de metal',
    inst: TODO([osc(SENO), osc(SENO, { afinar: 19.02, gan: -8 })]),
    capa1: { ft: 4, zcu: 5, zmo: 40, ztr: 70, mrm: 30, mrf: 60, mrz: 1, vat: 0.5, vdt: 2500, vbp: 0, vst: 3000, vsl: 0, vrt: 2500 },
    capa2: { vat: 0.5, vdt: 800, vbp: 0, vst: 1000, vsl: 0, vrt: 800 },
  },
  {
    // una radio vieja: el cubo Teléfono, un poco de distorsión y ruido café
    nombre: 'Radio vieja',
    inst: TODO([osc(SIERRA)]),
    capa1: { ft: 4, zcu: 6, zmo: 100, ztr: 60, vat: 5, vrt: 200 },
    general: { dist: 10, dmez: 60, ruido: 12, ruidoColor: 2 },
  },
  {
    // cuerdas: dos capas de sierras al unísono, ataque lento y un vibrato apenas
    nombre: 'Cuerdas anchas',
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: -12, gan: -6 })]),
    capa1: { uvo: 6, uaf: 25, uan: 90, ft: 1, fc: 3500, fr: 10, vat: 350, vrt: 900 },
    capa2: { uvo: 4, uaf: 20, uan: 60, ft: 1, fc: 2000, fr: 10, vat: 450, vrt: 900 },
    general: { vol: -5, l1v: 5.2, l1p: 6, l1d: 0 },
  },
  {
    // metales: el filtro se abre rápido, la altura entra desde un poco abajo y los armónicos le dan brillo
    nombre: 'Metales',
    inst: TODO([osc(SIERRA), osc(SIERRA, { afinar: 0.1 })]),
    capa1: { ft: 1, fc: 600, fr: 15, fi: 3, fat: 40, fal: 100, fdt: 300, fbp: 60, fsl: 60, pi: 1, pl0: -100, pat: 0.5, pdt: 60, mhm: 25, mhi: 20, mhz: 2, vat: 30, vrt: 200 },
    capa2: { ft: 1, fc: 600, fr: 15, fi: 3, fat: 40, fal: 100, fdt: 300, fbp: 60, fsl: 60, vat: 30, vrt: 200 },
  },
  {
    // los pasos a la altura: un arpegio menor (0, 3, 7 y 12 semitonos) en semicorcheas
    nombre: 'Arpegio de pasos',
    inst: TODO([osc(CUADRADA)]),
    capa1: { ft: 1, fc: 2500, fr: 20, vat: 2, vrt: 150 },
    general: { pav: 2, pal: 8, pas: 0, m1f: 15, m1d: 0, m1c: 100, pa1: 0, pa2: 25, pa3: 58.33, pa4: 100, pa5: 58.33, pa6: 25, pa7: 0, pa8: 25 },
  },
  {
    // solo ruido rosa por un pasa banda que el vaivén 1 mueve despacio (el oscilador, callado en la
    // zona: el ruido no pasa por ese volumen)
    nombre: 'Viento',
    inst: TODO([osc(SENO, { gan: -40 })]),
    capa1: { ft: 3, fc: 900, fr: 55, vat: 600, vrt: 1500 },
    general: { ruido: 90, ruidoColor: 1, l1v: 0.15, l1p: 70, l1d: 2 },
  },
  {
    // el sync movido por el vaivén 1 y la rueda, en un solista ligado
    nombre: 'Sync que canta',
    inst: TODO([osc(SIERRA)]),
    capa1: { osy: 2, ft: 1, fc: 4000, fr: 15, vat: 3, vrt: 200 },
    general: { mono: 2, porta: 80, l1v: 0.8, l1p: 0, m1f: 1, m1d: 5, m1c: 30, m2f: 9, m2d: 5, m2c: 60 },
  },
  {
    // un pad que respira: el vaivén 1 sube y baja el volumen, y la fila de ondas va de un seno a una sierra
    nombre: 'Pad que respira',
    inst: TODO([
      { osc: { forma: 4, ancho: 50, n: 32, arm: [1], cual: 0, fila: [{ n: 32, arm: [1] }, { n: 32, arm: ARM((k) => 1 / k) }] } },
      osc(SENO, { afinar: 12, gan: -10 }),
    ]),
    capa1: { opo: 30, uvo: 3, uaf: 15, uan: 70, vat: 600, vrt: 1200 },
    capa2: { vat: 800, vrt: 1200 },
    general: { vol: -3, l1v: 0.2, l1p: 35, l1d: 1, l2v: 0.07, l2p: 0, m1f: 2, m1d: 6, m1c: 50 },
  },
  {
    // bajo cuadrado con el sub una octava abajo y el filtro que se cierra
    nombre: 'Bajo con sub',
    inst: TODO([osc(CUADRADA)]),
    capa1: { ft: 1, fc: 250, fr: 25, fi: 2.5, fat: 1, fal: 100, fdt: 180, fbp: 0, fsl: 0, vat: 1, vrt: 100 },
    general: { mono: 1, sub: 60, subOct: 0, subForma: 0 },
  },
  {
    // un golpe de caja: triángulo muy corto, ruido blanco y el cuerpo de caja
    nombre: 'Golpe de caja',
    inst: TODO([osc(1, { afinar: -12 })]),
    capa1: { mcm: 70, mcy: 2, mct: 1.2, pi: 12, pl0: 100, pat: 0.5, pdt: 40, vat: 0.5, vdt: 180, vbp: 0, vst: 180, vsl: 0, vrt: 150 },
    general: { ruido: 35 },
  },
  // (2026-12-30, JP: «ponele Piano 12bit»): el primero con audios, el Salamander Grand Piano
  // en 12 bits (ver `muestras/piano12/LEEME.md`).
  {
    nombre: 'Piano 12bit',
    ...PIANO12,
    capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 350 },
    general: { vol: -1.5 },
  },
  { nombre: 'Piano', ...PIANO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 350 }, general: { vol: -3.5 } },
  // (2026-12-30, JP: «crea los preset, se escuchan bien») las percusiones de VCSL, en calidad completa.
  // El volumen (JP: «normalizar el volumen o bajarlo para que queden todas iguales»): medido con la
  // misma frase en cada uno, todos quedan en el mismo RMS y ninguno pasa de −1 dBFS
  { nombre: 'Marimba', ...MARIMBA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 300 }, general: { vol: -4.5 } },
  { nombre: 'Vibráfono', ...VIBRAFONO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 600 }, general: { vol: -12 } },
  { nombre: 'Xilófono', ...XILOFONO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 250 }, general: { vol: -1 } },
  { nombre: 'Glockenspiel', ...GLOCKENSPIEL, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 500 }, general: { vol: -2.5 } },
  { nombre: 'Clavecín', ...CLAVECIN, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 150 }, general: { vol: -2 } },
  { nombre: 'Arpa', ...ARPA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 800 }, general: { vol: -1.5 } },
  { nombre: 'Órgano de tubos', ...ORGANO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 4000 }, general: { vol: -3.5 } },
  { nombre: 'Flauta traversa', ...FLAUTA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -2.5, l1f: 0, l1v: 5.15, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.15, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Clarinete', ...CLARINETE, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -1.5 } },
  { nombre: 'Oboe', ...OBOE, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -2, l1f: 0, l1v: 4.7, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 4.7, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Trombón', ...TROMBON, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: 1, l1f: 0, l1v: 4.75, l1p: 9, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 4.75, l2p: 32, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Saxo tenor', ...SAXO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: 0, l1f: 0, l1v: 4.9, l1p: 10, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 4.9, l2p: 27, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Flauta dulce contralto', ...DULCE, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -4.5, l1f: 0, l1v: 5.15, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.15, l2p: 42, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Tuba', ...TUBA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -2.5 } },
  { nombre: 'Píccolo', ...PICCOLO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -3.5, l1f: 0, l1v: 5.15, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.15, l2p: 37, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Saxello', ...SAXELLO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -5, l1f: 0, l1v: 5.25, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.25, l2p: 19, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Ocarina', ...OCARINA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -5, l1f: 0, l1v: 4.75, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 4.75, l2p: 38, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Ocarina pequeña', ...OCACHICA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -6.5, l1f: 0, l1v: 4.75, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 4.75, l2p: 38, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Flauta dulce soprano', ...SOPRANO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: 2.5, l1f: 0, l1v: 5.15, l1p: 7, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.15, l2p: 42, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Flauta dulce tenor', ...TENOR, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, ligaT: 10, vol: -2.5, l1f: 0, l1v: 5.6, l1p: 8, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.6, l2p: 45, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Flauta dulce bajo', ...BAJO, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1000 }, general: { mono: 2, porta: 40, liga: 1, vol: -4.5, l1f: 0, l1v: 5.45, l1p: 11, l1d: 0, l1e: 300, l1s: 150, l1t: 5000, l2f: 0, l2v: 5.45, l2p: 45, l2d: 1, l2e: 300, l2s: 150, l2t: 5000 } },
  { nombre: 'Piano vertical', ...VERTICAL, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 350 }, general: { vol: -3.5 } },
  { nombre: 'Campanas de mano', ...CHIMES, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1200 }, general: { vol: -7.5 } },
  { nombre: 'Mbira', ...MBIRA, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 400 }, general: { vol: -2 } },
  { nombre: 'Dan tranh', ...DANTRANH, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 600 }, general: { vol: -2.5 } },
  { nombre: 'Arpa folk', ...ARPAFOLK, capa1: { niv: 10, vat: 0, vdt: 20000, vsl: 100, vrt: 800 }, general: { vol: 0 } },
  { nombre: 'Strumstick', ...STRUMSTICK, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 500 }, general: { vol: -3 } },
  { nombre: 'Violín pizzicato', ...VIOLINPIZZ, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 200 }, general: { vol: 4.5 } },
  { nombre: 'Viola pizzicato', ...VIOLAPIZZ, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 200 }, general: { vol: -4 } },
  { nombre: 'Copas de vidrio', ...COPAS, capa1: { vat: 0, vdt: 20000, vsl: 100, vrt: 1500 }, general: { vol: -7 } },
  // (2026-12-30, JP: «si es eléctrico, ¿no se puede simular desde la onda?») el piano FM del TX81Z,
  // hecho con osciladores, medido contra las muestras del TX81Z de VCSL (JP eligió este y no las
  // muestras; «le faltan agudos»: más FM y la capa 3 lleva también el 3.º, 7.º, 9.º y 11.º; medido en la
  // frase, el brillo queda cerca del de las muestras salvo sobre 8 kHz; se probó la onda de 32
  // armónicos y más pegada, y JP se quedó con esta: «es más FM y sin esos agudos chillones») (capa 1: seno a la octava que
  // modula sin oírse; capa 2: el seno que suena, con su FM —salen los armónicos impares—; capa 3: una
  // onda dibujada con el 2.º, 3.º y 7.º armónicos y el brillo del 13.º y el 15.º, que se apaga antes)
  {
    nombre: 'Piano FM',
    inst: TODO([osc(SENO, { afinar: 12 }), osc(SENO), { osc: { forma: 4, ancho: 50, n: 16, arm: [0, 1, 0.5, 0, 0, 0, 0.3, 0, 0.08, 0, 0.06, 0, 0.18, 0, 0.14, 0] } }]),
    capa1: { niv: -40, vat: 0.5, vdt: 1200, vbp: 45, vst: 2500, vsl: 0, vrt: 300 },
    capa2: { xmo: 2, xmi: 34, vat: 0.5, vdt: 1000, vbp: 55, vst: 5000, vsl: 0, vrt: 300 },
    capa3: { vat: 0.5, vdt: 450, vbp: 48, vst: 3000, vsl: 0, vrt: 200 },
    general: { vol: -12 },
  },
  {
    // dos capas de «digital 1» a 9,7 centésimas: cada armónico entra y sale a su velocidad, y parece que habla
    nombre: 'Habladora',
    inst: TODO([dib64(DIGITAL1, { afinar: -12 }), corrida(DIGITAL1, 0.165, { afinar: -12 })]),
    capa1: { ...HABLA },
    capa2: { ...HABLA, afi: -0.1 },
    // (chorus y salón, como lo lleva el M1; JP, 2026-12-31: «dale suena bien»)
    general: { vol: -3, fx1t: 5, fx1r: 10, fx1p: 60, fx1v: 0.3, fx1m: 40, fx2t: 1, fx2l: 2.4, fx2r: 20, fx2b: 6000, fx2m: 25 },
  },
  {
    // un oscilador por nota, con once ondas repartidas en el teclado; el ataque parte desafinado abajo y
    // sube, distinto según la onda (por eso van en tres capas): 12, 48 u 80 centésimas
    nombre: 'Saxo digital',
    inst: {
      zonas: SAXO90.map((x, i) => ({
        baja: i ? x.baja : 0,
        alta: SAXO90[i + 1] ? SAXO90[i + 1].baja - 1 : 127,
        raiz: x.baja,
        capas: [...Array.from({ length: x.capa - 1 }, () => ({ m: null })), dib64(x.arm, { gan: x.gan })],
      })),
    },
    capa1: { ...SAXO90_CAPA, pi: 0.12, pat: 60, vat: 12 },
    capa2: { ...SAXO90_CAPA, pi: 0.48, pat: 78, vat: 12 },
    capa3: { ...SAXO90_CAPA, pi: 0.8, pat: 170, vat: 30 },
    general: { l1v: 4.9, l1p: 4, l1d: 0, vol: -5 },
  },
  {
    // una sierra con el corte quieto y un chorus estéreo lento (unas 2,6 centésimas arriba en una oreja y
    // abajo en la otra, como se midió)
    nombre: 'Mono ancho',
    inst: TODO([osc(SIERRA)]),
    capa1: { ...ANCHO90 },
    general: { mono: 1, vol: -4, fx1t: 5, fx1r: 10, fx1p: 30, fx1v: 0.14, fx1m: 50 },
  },
];

// El estado (como el de `getState`) de un preset de fábrica: todos los parámetros como vienen,
// con los suyos encima.
export function estadoDeFabrica(P, params) {
  const parameterValues = {};
  for (const p of params) parameterValues[p.id] = { id: p.id, value: p.defecto, normalized: false };
  for (const n of [1, 2, 3])
    for (const [k, x] of Object.entries(P[`capa${n}`] || {})) {
      const id = `c${n}${k}`;
      if (parameterValues[id]) parameterValues[id].value = x;
    }
  // (los parámetros de todo el instrumento, como los vaivenes: sin prefijo de capa)
  for (const [k, x] of Object.entries(P.general || {})) if (parameterValues[k]) parameterValues[k].value = x;
  const muestras = {};
  for (const [m, archivo] of Object.entries(P.muestras || {})) muestras[m] = { url: `muestras/${archivo}`, nombre: archivo.split('/').pop() };
  return { parameterValues, inst: JSON.parse(JSON.stringify(P.inst)), muestras };
}

// El paquete que va en un archivo o en la caja.
export const empaquetar = (nombre, estado) => ({ formato: FORMATO, version: 1, nombre, estado });
// Lo contrario: el estado de un paquete, o null si no es un preset de Wirwir.
export function desempaquetar(d) {
  if (!d || typeof d !== 'object' || (d.formato !== FORMATO && !FORMATOS_ANTES.includes(d.formato)) || !d.estado || typeof d.estado !== 'object') return null;
  return { nombre: typeof d.nombre === 'string' ? d.nombre : '', estado: d.estado };
}
// Los audios que no quedan (abiertos desde el computador): cuántos.
export const sinDireccion = (nodo) => Object.values(nodo.muestras || {}).filter((x) => !x.url).length;

// Una onda dibujada: cuántos armónicos (16, 32 o 64), cuánto suena cada uno y su fase.
const limpiarOnda = (o) => {
  if (!o || typeof o !== 'object' || !Array.isArray(o.arm)) return null;
  const n = [16, 32, 64].includes(Number(o.n)) ? Number(o.n) : 32;
  const num = (l, k) => (Array.isArray(l) && Number.isFinite(Number(l[k])) ? Number(l[k]) : 0);
  return {
    n,
    arm: Array.from({ length: n }, (_, k) => Math.min(1, Math.max(0, num(o.arm, k)))),
    fas: Array.from({ length: n }, (_, k) => num(o.fas, k)),
  };
};
export const empaquetarOnda = (nombre, osc) => ({ formato: FORMATO_ONDA, version: 1, nombre, onda: limpiarOnda(osc) });
// Lo contrario: la onda de un paquete, o null si no es una onda de Wirwir.
export function desempaquetarOnda(d) {
  if (!d || typeof d !== 'object' || (d.formato !== FORMATO_ONDA && !FORMATOS_ONDA_ANTES.includes(d.formato))) return null;
  const onda = limpiarOnda(d.onda);
  return onda ? { nombre: typeof d.nombre === 'string' ? d.nombre : '', onda } : null;
}
