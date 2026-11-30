// LOS PRESETS DE WIRWIR (2026-11-26, JP: «presets que se puedan grabar»; un preset es el
// instrumento entero, como un programa del Korg M1: sus zonas, sus capas —los osciladores— y todos
// los parámetros). Un preset es el mismo estado que guarda la caja (`getState`): los parámetros,
// el instrumento y la dirección de cada audio. Un audio abierto desde un archivo del computador no
// tiene dirección: no queda en el preset.
//
// Dónde quedan (2026-11-29, JP: «el preset de en este navegador no va, debería funcionar igual en la
// pizarrita o un archivo»):
// - de fábrica: los de abajo (hechos con osciladores);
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
    nombre: 'Solista cuadrado',
    inst: TODO([osc(CUADRADA)]),
    capa1: { vat: 8, vrt: 150, ft: 1, fc: 3000, fr: 20 },
    general: { l1v: 5.5, l1p: 12, l1d: 0, dist: 6 },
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
  return { parameterValues, inst: JSON.parse(JSON.stringify(P.inst)), muestras: {} };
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
