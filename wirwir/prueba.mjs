// PRUEBA DEL CORAZÓN DE WIRWIR (Node): las zonas, la altura, el loop y sus tres partes, el golpe
// de batería, las capas y la envolvente.   node wirwir/prueba.mjs
import { existsSync } from 'node:fs';
import { nucleoWirwir } from './nucleo.js';
import { osciladorWirwir } from './oscilador.js';
import { filtroZWirwir } from './filtroz.js';
import { efectosWirwir } from './efectos.js';
import { energias, golpes, parejos } from './tajadas.js';
import { estirarTramos, segundosDe } from './estirar.js';
import { FM, tono, porDefecto, anotador, pico, diferencia } from '../comun/probar.mjs';
import * as PRESETS from './presets.js';
import { FABRICA, estadoDeFabrica, empaquetar, desempaquetar, empaquetarOnda, desempaquetarOnda } from './presets.js';

const N = nucleoWirwir(osciladorWirwir, filtroZWirwir, efectosWirwir);
// Los parámetros por capa (2026-11-25): las pruebas de antes hablan de una envolvente y un filtro
// para todo; `PD` los pasa a las tres capas con sus nombres de ahora.
const DE_ANTES = { atq: ['vat'], dec: ['vdt'], sos: ['vbp', 'vsl'], sol: ['vrt'], vel: ['vvs'], ftipo: ['ft'], corte: ['fc'], reso: ['fr'], fenv: ['fi'], fatq: ['fat'], fdec: ['fdt'] };
function PD(o) {
  const r = {};
  for (const [k, x] of Object.entries(o)) {
    if (!DE_ANTES[k]) {
      r[k] = x;
      continue;
    }
    for (const c of [1, 2, 3]) for (const nuevo of DE_ANTES[k]) r[`c${c}${nuevo}`] = x;
    if (k === 'fdec') for (const c of [1, 2, 3]) r[`c${c}fbp`] = 0;
  }
  return porDefecto(N, r);
}
const a = anotador();
const P = PD({ atq: 0, vel: 0 });

// Correr Wirwir `seg` segundos, con una lista de [segundo, 'on'|'off', nota].
function correr(s, seg, eventos, p = P) {
  const L = new Float32Array(Math.round(seg * FM));
  const R = new Float32Array(L.length);
  const pend = [...eventos].sort((x, y) => x[0] - y[0]);
  for (let i = 0; i < L.length; i += 128) {
    const t = i / FM;
    while (pend.length && pend[0][0] <= t) {
      const [, que, n, vel] = pend.shift();
      if (que === 'on') s.notaOn(n, vel === undefined ? 127 : vel, p);
      else s.notaOff(n);
    }
    s.procesar(L, R, i, Math.min(L.length, i + 128), p);
  }
  return { L, R };
}
// La frecuencia de un tramo, contando cruces por cero hacia arriba.
function frecuencia(x, desde, hasta) {
  let cruces = 0;
  for (let i = Math.max(1, desde); i < hasta; i++) if (x[i - 1] < 0 && x[i] >= 0) cruces++;
  return (cruces * FM) / (hasta - desde);
}
const tramo = (seg0, seg1) => [Math.round(seg0 * FM), Math.round(seg1 * FM)];
const nuevo = (zonas, muestras) => {
  const s = N.crear(FM);
  for (const [m, c, fm] of muestras) s.ponerMuestra(m, c, fm);
  s.ponerInstrumento({ zonas });
  return s;
};

// Una muestra de 2 s de un La (440 Hz).
const la = [tono(0.5, 440, 2)];

// --- la altura sigue la nota desde la raíz
{
  const s = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]);
  const { L } = correr(s, 1, [[0, 'on', 81]]);
  a.ver('una octava más arriba de la raíz (Hz)', frecuencia(L, ...tramo(0.1, 0.9)), 880, 5);
}
{
  const s = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, 24000]]);
  const { L } = correr(s, 1, [[0, 'on', 69]]);
  a.ver('una muestra grabada a otra frecuencia suena a su altura (Hz)', frecuencia(L, ...tramo(0.1, 0.9)), 220, 3);
}

// --- las zonas: cada tramo del teclado con lo suyo; fuera de las zonas, nada
{
  const mi = [tono(0.5, 330, 2)];
  const s = nuevo(
    [
      { baja: 0, alta: 59, raiz: 69, capas: [{ m: 'la' }] },
      { baja: 60, alta: 72, raiz: 64, capas: [{ m: 'mi' }] },
    ],
    [['la', la, FM], ['mi', mi, FM]],
  );
  const { L } = correr(s, 0.5, [[0, 'on', 64]]);
  a.ver('la nota cae en su zona y suena su muestra (Hz)', frecuencia(L, ...tramo(0.1, 0.45)), 330, 4);
  const s2 = nuevo([{ baja: 60, alta: 72, raiz: 64, capas: [{ m: 'mi' }] }], [['mi', mi, FM]]);
  a.ver('una nota fuera de las zonas no suena', pico(correr(s2, 0.3, [[0, 'on', 90]]).L), 0, 0);
}

// --- el loop sostiene mientras la tecla está apretada; al soltar, el release y se termina
{
  const zona = { baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', ini: 0, lIni: 0.2, lFin: 0.4, fin: 0.6, loop: true }] };
  const s = nuevo([zona], [['la', la, FM]]);
  const { L } = correr(s, 3, [[0, 'on', 69], [2, 'off', 69]], PD({ atq: 0, vel: 0, sol: 50 }));
  a.menorQue('con loop, a los 1,5 s todavía suena (pico, al revés)', -pico(L.subarray(...tramo(1.4, 1.6))), -0.3);
  a.ver('después de soltar y del release, silencio', pico(L.subarray(...tramo(2.3, 3))), 0, 0);
  a.ver('la voz se libera', s.cuantasVoces(), 0, 0);
}
{
  const s = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', ini: 0, fin: 0.3 }] }], [['la', la, FM]]);
  const { L } = correr(s, 1, [[0, 'on', 69]]);
  a.menorQue('sin loop, la muestra se acaba en su fin aunque la tecla siga (pico)', pico(L.subarray(...tramo(0.32, 1))), 1e-6);
}

// --- las tres partes, con o sin la altura de la nota
{
  const zona = { baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', ini: 0, lIni: 0.5, lFin: 1, fin: 1.5, loop: true, alt: [false, true, true] }] };
  const s = nuevo([zona], [['la', la, FM]]);
  const { L } = correr(s, 1.2, [[0, 'on', 81]]);
  a.ver('la entrada sin la altura de la nota suena a la de la muestra (Hz)', frecuencia(L, ...tramo(0.05, 0.45)), 440, 5);
  a.ver('el loop con la altura de la nota (Hz)', frecuencia(L, ...tramo(0.6, 1.1)), 880, 8);
}

// --- al soltar, el release suena enseguida (no espera el final de la vuelta del loop) y sin clic
// (2026-12-30, JP: «real de la muestra, en el diseño lo pensamos para que se pudiera tener release
// desde la muestra»). La muestra: un La hasta 1 s (entrada y loop) y un La agudo después (release).
{
  const m = new Float32Array(Math.round(1.5 * FM));
  for (let i = 0; i < m.length; i++) m[i] = 0.5 * Math.sin((2 * Math.PI * (i < FM ? 440 : 880) * i) / FM);
  const zona = { baja: 0, alta: 127, raiz: 69, capas: [{ m: 'r', ini: 0, lIni: 0.2, lFin: 1, fin: 1.5, loop: true }] };
  const s = nuevo([zona], [['r', [m], FM]]);
  const { L } = correr(s, 1.2, [[0, 'on', 69], [0.5, 'off', 69]], PD({ atq: 0, vel: 0, sol: 3000 }));
  a.ver('soltada a mitad del loop, a los 40 ms ya suena el release (Hz)', frecuencia(L, ...tramo(0.54, 0.74)), 880, 10);
  let salto = 0;
  for (let i = Math.round(0.49 * FM); i < Math.round(0.6 * FM); i++) salto = Math.max(salto, Math.abs(L[i] - L[i - 1]));
  a.menorQue('el paso al release no hace clic (mayor salto; 880 Hz da 0,041)', salto, 0.06);
  const s2 = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'r', ini: 0, lIni: 0.2, lFin: 1, fin: 1, loop: true }] }], [['r', [m], FM]]);
  const { L: L2 } = correr(s2, 0.8, [[0, 'on', 69], [0.3, 'off', 69]], PD({ atq: 0, vel: 0, sol: 3000 }));
  a.ver('sin release (fin = lFin), al soltar sigue el loop como antes (Hz)', frecuencia(L2, ...tramo(0.35, 0.75)), 440, 5);
}

// --- el vaivén por nota (2026-12-30, JP: «que vaya matando el vibrato»): con «Entrada» entra de a
// poco desde que se toca y con «Al soltar» se apaga al soltar; en 0 las dos, como antes
{
  // cuánto sube y baja el volumen en un tramo: el mayor pico de 5 ms sobre el menor, en dB
  const vaiven = (x, s0, s1) => {
    const P = [];
    for (let i = Math.round(s0 * FM); i + 240 <= Math.round(s1 * FM); i += 240) P.push(pico(x.subarray(i, i + 240)));
    return 20 * Math.log10(Math.max(...P) / Math.max(1e-9, Math.min(...P)));
  };
  const zona = { baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', ini: 0, lIni: 0.2, lFin: 1.8, fin: 1.8, loop: true }] };
  const base = { atq: 0, vel: 0, sol: 3000, l1d: 1, l1p: 100, l1v: 10 };
  const s = nuevo([zona], [['la', la, FM]]);
  const { L } = correr(s, 1.2, [[0, 'on', 69], [0.5, 'off', 69]], PD({ ...base, l1s: 100 }));
  a.mayorQue('con «Al soltar», el vaivén de volumen se oye mientras la tecla está (dB)', vaiven(L, 0.2, 0.45), 6);
  // (la cola baja sola con el soltado: se compara con la misma nota sin vaivén)
  const s0 = nuevo([zona], [['la', la, FM]]);
  const { L: L0 } = correr(s0, 1.2, [[0, 'on', 69], [0.5, 'off', 69]], PD({ ...base, l1p: 0 }));
  a.menorQue('… y a los 150 ms de soltar ya no: la cola baja igual que sin vaivén (dB de diferencia)', Math.abs(vaiven(L, 0.65, 1.1) - vaiven(L0, 0.65, 1.1)), 0.2);
  const s2 = nuevo([zona], [['la', la, FM]]);
  const { L: L2 } = correr(s2, 1, [[0, 'on', 69]], PD({ ...base, l1e: 600 }));
  a.menorQue('con «Entrada» de 600 ms, al comienzo casi no se mueve (dB)', vaiven(L2, 0.01, 0.06), 1.5);
  a.mayorQue('… y a los 0,7 s sí (dB)', vaiven(L2, 0.7, 0.95), 6);
  const s3 = nuevo([zona], [['la', la, FM]]);
  const { L: L3 } = correr(s3, 1.2, [[0, 'on', 69], [0.5, 'off', 69]], PD(base));
  a.mayorQue('en 0 las dos, sigue después de soltar, como antes (dB)', vaiven(L3, 0.65, 1.1), 6);
  const s4 = nuevo([zona], [['la', la, FM]]);
  const { L: L4 } = correr(s4, 1.6, [[0, 'on', 69]], PD({ ...base, l1t: 1000 }));
  a.mayorQue('con «Se apaga en» 1 s, al comienzo se mueve (dB)', vaiven(L4, 0.05, 0.3), 6);
  a.menorQue('… y pasado el segundo, con la tecla apretada, ya no (dB)', vaiven(L4, 1.1, 1.5), 0.5);
  const s5 = nuevo([zona], [['la', la, FM]]);
  const { L: L5 } = correr(s5, 1.6, [[0, 'on', 69]], PD({ ...base, l1h: 800, l1t: 300 }));
  a.mayorQue('con «Dura» 0,8 s y «Se apaga en» 0,3 s, a los 0,6 s sigue entero (dB)', vaiven(L5, 0.5, 0.75), 20);
  a.menorQue('… y pasado 1,1 s ya no (dB)', vaiven(L5, 1.2, 1.5), 0.5);
}

// --- «Ligado» a una nota de otra zona: no vuelve a atacar (parte en el loop) y el paso no hace clic
// (2026-12-30, JP: «al tocar una flauta y cambiar de nota no se cruzan así»). La muestra: una entrada
// aguda (880 Hz, 0,2 s) y un loop en La (440 Hz).
{
  const m = new Float32Array(Math.round(1.5 * FM));
  for (let i = 0; i < m.length; i++) m[i] = 0.5 * Math.sin((2 * Math.PI * (i < 0.2 * FM ? 880 : 440) * i) / FM);
  const capa = { m: 'e', ini: 0, lIni: 0.3, lFin: 1.4, fin: 1.4, loop: true };
  const zonas = [{ baja: 0, alta: 70, raiz: 69, capas: [capa] }, { baja: 71, alta: 127, raiz: 71, capas: [capa] }];
  const s = nuevo(zonas, [['e', [m], FM]]);
  const { L } = correr(s, 1.4, [[0, 'on', 69], [0.8, 'on', 71], [0.9, 'off', 69]], PD({ atq: 0, vel: 0, mono: 2, liga: 1 }));
  a.ver('la primera nota ataca: su entrada suena (Hz)', frecuencia(L, ...tramo(0.03, 0.17)), 880, 15);
  a.ver('la ligada de otra zona no ataca: suena su loop (Hz)', frecuencia(L, ...tramo(0.86, 1.0)), 440, 10);
  let salto = 0;
  for (let i = Math.round(0.79 * FM); i < Math.round(0.9 * FM); i++) salto = Math.max(salto, Math.abs(L[i] - L[i - 1]));
  a.menorQue('el paso de una zona a otra no hace clic (mayor salto)', salto, 0.06);
  const s2 = nuevo(zonas, [['e', [m], FM]]);
  const { L: L2 } = correr(s2, 1.4, [[0, 'on', 69], [0.5, 'off', 69], [0.8, 'on', 71]], PD({ atq: 0, vel: 0, mono: 2, liga: 1 }));
  a.ver('separada, en cambio, sí ataca (Hz)', frecuencia(L2, ...tramo(0.83, 0.97)), 880, 15);
  const s3 = nuevo(zonas, [['e', [m], FM]]);
  const { L: L3 } = correr(s3, 1.4, [[0, 'on', 69], [0.8, 'on', 71], [0.9, 'off', 69]], PD({ atq: 0, vel: 0, mono: 2 }));
  a.ver('con «Vuelve a atacar» (el de siempre), la ligada de otra zona ataca (Hz)', frecuencia(L3, ...tramo(0.83, 0.97)), 880, 15);
  const s4 = nuevo(zonas, [['e', [m], FM]]);
  const { L: L4 } = correr(s4, 1.4, [[0, 'on', 69], [0.8, 'on', 71], [0.9, 'off', 69]], PD({ atq: 0, vel: 0, mono: 2, liga: 2 }));
  a.ver('con «Sigue la muestra», la de antes sube un tono (Hz)', frecuencia(L4, ...tramo(0.86, 1.2)), 440 * 2 ** (2 / 12), 10);
}

// --- batería: el golpe suena entero aunque se suelte la tecla, y la misma nota ahoga a la anterior
{
  const s = nuevo([{ baja: 36, alta: 36, raiz: 36, golpe: true, capas: [{ m: 'la', ini: 0, fin: 0.5 }] }], [['la', la, FM]]);
  const { L } = correr(s, 1, [[0, 'on', 36], [0.05, 'off', 36]]);
  a.menorQue('golpe: sigue sonando después de soltar (pico, al revés)', -pico(L.subarray(...tramo(0.3, 0.45))), -0.3);
  const s2 = nuevo([{ baja: 36, alta: 36, raiz: 36, golpe: true, capas: [{ m: 'la', ini: 0, fin: 1 }] }], [['la', la, FM]]);
  correr(s2, 0.5, [[0, 'on', 36], [0.2, 'on', 36]]);
  a.ver('golpe: la misma nota ahoga a la anterior (voces)', s2.cuantasVoces(), 1, 0);
}

// --- capas: hasta tres suenan juntas; ganancia y paneo por capa
{
  const s = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', pan: -1 }, { m: 'la', pan: 1, gan: -6 }, { m: 'la' }, { m: 'la' }] }], [['la', la, FM]]);
  const { L, R } = correr(s, 0.3, [[0, 'on', 69]]);
  const pL = pico(L.subarray(...tramo(0.1, 0.25)));
  const pR = pico(R.subarray(...tramo(0.1, 0.25)));
  a.ver('tres capas (la cuarta no): izquierda = 0,5·(1 + 0,707)', pL, 0.5 * (1 + Math.SQRT1_2), 0.01);
  a.ver('derecha = 0,5·(0,501 + 0,707)', pR, 0.5 * (0.501 + Math.SQRT1_2), 0.01);
}

// --- la envolvente: ataque, sostenido, sensibilidad a la intensidad
{
  const s = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]);
  const { L } = correr(s, 1, [[0, 'on', 69]], PD({ atq: 500, vel: 0 }));
  a.menorQue('a los 0,1 s del ataque de 0,5 s, todavía bajo (pico)', pico(L.subarray(...tramo(0.09, 0.11))), 0.12);
  const s2 = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]);
  const { L: L2 } = correr(s2, 1.5, [[0, 'on', 69]], PD({ atq: 0, dec: 100, sos: 50, vel: 0 }));
  // (al centro, cada oreja lleva 0,707 del sonido: el paneo de igual potencia)
  a.ver('sostenido 50 %: a la mitad (pico)', pico(L2.subarray(...tramo(1, 1.4))), 0.25 * Math.SQRT1_2, 0.01);
  const s3 = nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]);
  const { L: L3 } = correr(s3, 0.3, [[0, 'on', 69, 64]], PD({ atq: 0, vel: 100 }));
  a.ver('sensibilidad 100 %: intensidad 64 suena a la mitad (pico)', pico(L3.subarray(...tramo(0.1, 0.25))), ((0.5 * 64) / 127) * Math.SQRT1_2, 0.01);
}

// --- el loop no hace clic: el salto de muestra a muestra se queda chico
{
  const zona = { baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la', ini: 0, lIni: 0.2013, lFin: 0.4, fin: 1, loop: true }] };
  const s = nuevo([zona], [['la', la, FM]]);
  const { L } = correr(s, 1.5, [[0, 'on', 69]]);
  let salto = 0;
  for (let i = Math.round(0.2 * FM); i < Math.round(1.4 * FM); i++) salto = Math.max(salto, Math.abs(L[i] - L[i - 1]));
  a.menorQue('el mayor salto entre muestras en el loop (una sinusoide de 440 Hz da 0,029)', salto, 0.045);
}

// --- tajadas: cada tecla desde `baja` toca su pedazo, a la altura de la muestra
{
  // tres pedazos de 0,5 s con niveles distintos (0,1, 0,2 y 0,3)
  const m = new Float32Array(FM * 1.5);
  for (let i = 0; i < m.length; i++) m[i] = 0.1 * (1 + Math.floor(i / (FM * 0.5)));
  const zona = { baja: 48, alta: 50, raiz: 48, tajadas: true, capas: [{ m: 'p', cortes: [0, 0.5, 1] }] };
  const s = nuevo([zona], [['p', [m], FM]]);
  const { L } = correr(s, 0.8, [[0, 'on', 49], [0.05, 'off', 49]]);
  a.ver('la segunda tecla toca la segunda tajada (nivel)', L[Math.round(0.25 * FM)], 0.2 * Math.SQRT1_2, 0.001);
  a.menorQue('la tajada se termina en el corte siguiente (pico)', pico(L.subarray(...tramo(0.52, 0.8))), 1e-6);
  a.ver('sin altura: la tajada dura lo mismo en otra tecla (muestras con sonido)', [...correr(nuevo([zona], [['p', [m], FM]]), 0.8, [[0, 'on', 50]]).L].filter((x) => x !== 0).length, 0.5 * FM, 260);
  a.ver('una tecla sin tajada no suena', pico(correr(nuevo([zona], [['p', [m], FM]]), 0.3, [[0, 'on', 52]]).L), 0, 0);
  // los bordes fundidos: el comienzo no salta de golpe al nivel
  a.menorQue('el borde de la tajada parte fundido', Math.abs(L[1]), 0.02);
}

// --- detectar los golpes
{
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 - 1;
  // cinco golpes de ruido que se apagan; el cuarto cae encima de la cola del tercero
  const tiempos = [0.1, 0.45, 0.8, 0.95, 1.4];
  const x = new Float32Array(FM * 2);
  for (const t0 of tiempos) {
    const i0 = Math.round(t0 * FM);
    for (let i = 0; i < 0.4 * FM && i0 + i < x.length; i++) x[i0 + i] += 0.7 * azar() * Math.exp(-i / (0.05 * FM));
  }
  const en = energias([x], FM);
  const g = golpes(en, 50);
  a.ver('encuentra los cinco golpes', g.length, 5, 0);
  let peor = 0;
  tiempos.forEach((t0, k) => (peor = Math.max(peor, Math.abs((g[k] === undefined ? 99 : g[k]) - t0))));
  a.menorQue('cada uno a menos de 12 ms de donde está (s)', peor, 0.012);
  const suaves = new Float32Array(FM);
  for (let i = 0; i < suaves.length; i++) suaves[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / FM) * Math.min(1, i / (0.3 * FM));
  const gs = golpes(energias([suaves], FM), 50);
  a.ver('un sonido que entra despacio: un solo corte, donde empieza (cortes)', gs.length, 1, 0);
  a.menorQue('… y está al comienzo (s)', gs[0], 0.02);
  a.ver('el silencio no tiene golpes', golpes(energias([new Float32Array(FM)], FM), 100).length, 0, 0);
  a.ver('partes iguales: el cuarto de cuatro en 2 s (s)', parejos(2, 4)[3], 1.5, 1e-9);
}

// --- paso 3: filtro, sub, ruido, desafinado, distorsión y vaivenes
const unaZona = (capa = { m: 'la' }) => [{ baja: 0, alta: 127, raiz: 69, capas: [capa] }];
const pico2 = (x, s0, s1) => pico(x.subarray(...tramo(s0, s1)));
{
  const agudo = [tono(0.5, 5000, 2)];
  const sin = correr(nuevo(unaZona({ m: 'g' }), [['g', agudo, FM]]), 0.5, [[0, 'on', 69]]).L;
  const con = correr(nuevo(unaZona({ m: 'g' }), [['g', agudo, FM]]), 0.5, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, ftipo: 1, corte: 500, reso: 0 })).L;
  a.menorQue('pasa bajos en 500 Hz: un tono de 5 kHz baja más de 30 dB (razón)', pico2(con, 0.2, 0.45) / pico2(sin, 0.2, 0.45), 0.032);
  const alto = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, ftipo: 2, corte: 5000, reso: 0 })).L;
  a.menorQue('pasa altos en 5 kHz: el La casi no pasa (pico)', pico2(alto, 0.2, 0.45), 0.02);
  const env = correr(nuevo(unaZona({ m: 'g' }), [['g', agudo, FM]]), 1, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, ftipo: 1, corte: 300, reso: 0, fenv: 5, fatq: 0.5, fdec: 300 })).L;
  a.mayorQue('la envolvente del filtro lo abre al comienzo… (pico)', pico2(env, 0.01, 0.05), 0.08);
  a.menorQue('… y después se cierra (pico)', pico2(env, 0.6, 0.9), 0.02);
}
{
  const callada = [tono(0.0001, 440, 2)];
  const { L } = correr(nuevo(unaZona({ m: 'c' }), [['c', callada, FM]]), 0.6, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, sub: 100 }));
  a.ver('el sub, una octava abajo de la nota (Hz)', frecuencia(L, ...tramo(0.1, 0.5)), 220, 4);
  const { L: L2 } = correr(nuevo(unaZona({ m: 'c' }), [['c', callada, FM]]), 0.6, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, sub: 100, subOct: 1 }));
  a.ver('con −2, dos octavas abajo (Hz)', frecuencia(L2, ...tramo(0.1, 0.5)), 110, 4);
  const { L: L3 } = correr(nuevo(unaZona({ m: 'c' }), [['c', callada, FM]]), 0.3, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, ruido: 100 }));
  a.mayorQue('el ruido suena aunque el audio esté callado (pico)', pico2(L3, 0.1, 0.25), 0.1);
}
{
  const { L, R } = correr(nuevo(unaZona(), [['la', la, FM]]), 1, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, desaf: 100 }));
  a.ver('desafinado 100 ct: la izquierda medio semitono abajo (Hz)', frecuencia(L, ...tramo(0.1, 0.9)), 440 * Math.pow(2, -50 / 1200), 4);
  a.ver('… y la derecha medio semitono arriba (Hz)', frecuencia(R, ...tramo(0.1, 0.9)), 440 * Math.pow(2, 50 / 1200), 4);
}
{
  const { L } = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, dist: 24 }));
  a.ver('distorsión de 24 dB: el pico queda en 1/√g', pico2(L, 0.1, 0.45), 1 / Math.sqrt(dB24()), 0.01);
}
function dB24() {
  return Math.pow(10, 24 / 20);
}
{
  // un vaivén cuadrado de 2 Hz al volumen, al 100 %: un cuarto de segundo suena, el otro no
  const { L } = correr(nuevo(unaZona(), [['la', la, FM]]), 1.2, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, l1f: 2, l1v: 2, l1p: 100, l1d: 1 }));
  const tr = [pico2(L, 0.05, 0.2), pico2(L, 0.3, 0.45), pico2(L, 0.55, 0.7), pico2(L, 0.8, 0.95)];
  a.mayorQue('vaivén al volumen: la mitad arriba suena (pico)', Math.min(tr[0], tr[2]), 0.3);
  a.menorQue('… y la mitad abajo, callada (pico)', Math.max(tr[1], tr[3]), 1e-3);
  const { L: L2 } = correr(nuevo(unaZona(), [['la', la, FM]]), 1, [[0, 'on', 69]], PD({ atq: 0.5, vel: 0, l2f: 2, l2v: 1, l2p: 100, l2d: 0 }));
  a.ver('vaivén cuadrado a la altura, al 100 %: una octava arriba la primera mitad (Hz)', frecuencia(L2, ...tramo(0.05, 0.45)), 880, 8);
}

// --- envolventes de tramos por capa, como las del Korg M1
{
  const C1 = (o) => {
    const r = { vvs: 0 };
    Object.assign(r, o);
    const out = {};
    for (const [k, x] of Object.entries(r)) for (const c of [1, 2, 3]) out[`c${c}${k}`] = x;
    return porDefecto(N, out);
  };
  const nivelEn = (L, s) => pico(L.subarray(...tramo(s - 0.01, s + 0.01))) / (0.5 * Math.SQRT1_2);
  // ataque, quiebre en 30 %, pendiente subiendo al 80 %
  const { L } = correr(nuevo(unaZona(), [['la', la, FM]]), 1.6, [[0, 'on', 69]], C1({ vat: 0.5, val: 100, vdt: 100, vbp: 30, vst: 500, vsl: 80 }));
  a.ver('volumen: después del decaimiento, en el quiebre (30 %)', nivelEn(L, 0.11), 0.3, 0.04);
  a.ver('… y después de la pendiente, en el sostenido (80 %)', nivelEn(L, 1.2), 0.8, 0.04);
  // la intensidad alarga el ataque con «+»
  const ataque = (vel) => correr(nuevo(unaZona(), [['la', la, FM]]), 0.3, [[0, 'on', 69, vel]], C1({ vat: 100, vvt: 100, vvpA: 0 })).L;
  a.menorQue('intensidad «+»: un golpe fuerte ataca más lento (nivel a los 50 ms)', nivelEn(ataque(127), 0.05), 0.15);
  a.mayorQue('… y uno suave, más rápido', nivelEn(ataque(1), 0.05), 0.9);
  // la envolvente de altura: parte una octava arriba y baja a la nota
  const { L: P } = correr(nuevo(unaZona(), [['la', la, FM]]), 1, [[0, 'on', 69]], C1({ vat: 0.5, pi: 12, pl0: 100, pat: 0.5, pal: 100, pdt: 300 }));
  a.ver('altura: al comienzo, una octava arriba (Hz)', frecuencia(P, ...tramo(0.0, 0.02)), 880, 60);
  a.ver('… y después, en la nota (Hz)', frecuencia(P, ...tramo(0.5, 0.9)), 440, 5);
  // retardo de entrada de la capa
  const { L: R } = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], C1({ vat: 0.5, ret: 200 }));
  a.menorQue('retardo de 200 ms: callado al comienzo (pico)', pico(R.subarray(...tramo(0, 0.19))), 1e-6);
  a.mayorQue('… y después suena', pico(R.subarray(...tramo(0.25, 0.45))), 0.3);
  // cada capa con su filtro: la 2 filtrada, la 1 no
  const agudo = [tono(0.5, 5000, 2)];
  const dos = [{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'g' }, { m: 'g' }] }];
  const solo2 = (o) => correr(nuevo(dos, [['g', agudo, FM]]), 0.4, [[0, 'on', 69]], porDefecto(N, { c1vvs: 0, c2vvs: 0, c1niv: -40, ...o })).L;
  a.menorQue('capa 2 con pasa bajos en 500 Hz: el agudo casi no pasa', pico2(solo2({ c2ft: 1, c2fc: 500, c2fr: 0 }), 0.2, 0.35), 0.02);
  a.mayorQue('… y con el filtro en la capa 1, la 2 suena entera', pico2(solo2({ c1ft: 1, c1fc: 500, c1fr: 0 }), 0.2, 0.35), 0.3);
  // el soltado general alarga los soltados
  const s = nuevo(unaZona(), [['la', la, FM]]);
  const { L: G } = correr(s, 1.2, [[0, 'on', 69], [0.2, 'off', 69]], porDefecto(N, { c1vvs: 0, c1vrt: 50, grt: 50 }));
  a.mayorQue('soltado general +50: el soltado de 50 ms dura mucho más (pico a los 0,4 s)', pico2(G, 0.38, 0.42), 0.1);
}

// --- los modificadores de la capa
{
  const mod = (o) => {
    const out = { c1vvs: 0, c1vat: 0.5 };
    for (const [k, x] of Object.entries(o)) out[`c1${k}`] = x;
    return porDefecto(N, out);
  };
  const base = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], mod({})).L;
  const conRealce = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], mod({ mhm: 100, mhi: 80, mhz: 3 })).L;
  let dif = 0;
  for (let i = tramo(0.2, 0)[0]; i < tramo(0.45, 0)[0]; i++) dif = Math.max(dif, Math.abs(conRealce[i] - base[i]));
  a.mayorQue('realce de armónicos: cambia el sonido', dif, 0.05);
  const res = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], mod({ mrm: 100, mrf: 90 })).L;
  const cue = correr(nuevo(unaZona(), [['la', la, FM]]), 0.5, [[0, 'on', 69]], mod({ mcm: 100, mcy: 1 })).L;
  a.ver('resonador y cuerpo: suenan sin dispararse', [res, cue].every((x) => x.every((y) => Number.isFinite(y) && Math.abs(y) < 4)) && pico2(res, 0.2, 0.45) > 0.05 && pico2(cue, 0.2, 0.45) > 0.01 ? 1 : 0, 1, 0);
}

// --- paso 4: estirar por espectro, por tramos
{
  const x = tono(0.5, 440, 1);
  const { canales, bordes } = estirarTramos([x], [{ a: 0, b: FM, f: 2 }]);
  const y = canales[0];
  a.ver('al doble: dura el doble (s)', y.length / FM, 2, 0.001);
  a.ver('… sin cambiar la altura (Hz)', frecuencia(y, ...tramo(0.2, 1.8)), 440, 3);
  a.ver('… y con el mismo volumen (pico)', pico(y.subarray(...tramo(0.2, 1.8))), 0.5, 0.06);
  a.ver('el borde final cae al final (muestras)', bordes[1], 2 * FM, 1);
  const { canales: c2 } = estirarTramos([x], [{ a: 0, b: FM, f: 0.5 }]);
  a.ver('a la mitad: la mitad de largo (s)', c2[0].length / FM, 0.5, 0.001);
  a.ver('… sin cambiar la altura (Hz)', frecuencia(c2[0], ...tramo(0.1, 0.4)), 440, 4);
  // tres tramos con proporciones distintas, en una pasada
  const t3 = estirarTramos([x], [{ a: 0, b: FM * 0.2, f: 1 }, { a: FM * 0.2, b: FM * 0.6, f: 1.5 }, { a: FM * 0.6, b: FM, f: 0.5 }]);
  a.ver('por tramos: cada borde donde va (s)', t3.bordes[2] / FM, 0.2 + 0.6, 0.001);
  a.ver('por tramos: el largo total (s)', t3.canales[0].length / FM, 0.2 + 0.6 + 0.2, 0.001);
  let salto = 0;
  const z = t3.canales[0];
  for (let i = Math.round(0.1 * FM); i < Math.round(0.9 * FM); i++) salto = Math.max(salto, Math.abs(z[i] - z[i - 1]));
  a.menorQue('por tramos: sin costuras (el mayor salto; la sinusoide da 0,031)', salto, 0.05);
  a.ver('en tiempos: 2 tiempos a 120 bpm son 1 s', segundosDe({ u: 't', v: 2 }, 120), 1, 1e-9);
  a.ver('en milisegundos', segundosDe({ u: 'ms', v: 250 }, 90), 0.25, 1e-9);
}

// --- paso 5: capas que son osciladores
{
  const oz = (forma, golpe = false) => [{ baja: 0, alta: 127, raiz: 60, golpe, capas: [{ osc: { forma, ancho: 50 } }] }];
  const { L } = correr(nuevo(oz(0), []), 0.5, [[0, 'on', 57]], PD({ atq: 0.5, vel: 0 }));
  a.ver('un oscilador seno toca la nota (La 3 = 220 Hz)', frecuencia(L, ...tramo(0.1, 0.45)), 220, 3);
  a.ver('… con su volumen (0,5 al centro: 0,354)', pico2(L, 0.1, 0.45), 0.5 * Math.SQRT1_2, 0.01);
  const { L: S } = correr(nuevo(oz(2), []), 0.5, [[0, 'on', 81]], PD({ atq: 0.5, vel: 0 }));
  a.ver('la sierra, a la nota (Hz)', frecuencia(S, ...tramo(0.1, 0.45)), 880, 8);
  a.menorQue('… sin pasarse de 1 (pico)', pico2(S, 0.1, 0.45), 0.5);
  const s = nuevo(oz(3), []);
  const { L: Q } = correr(s, 1, [[0, 'on', 60], [0.4, 'off', 60]], PD({ atq: 0.5, vel: 0, sol: 50 }));
  a.menorQue('al soltar, el oscilador se apaga con el release (pico)', pico2(Q, 0.6, 1), 1e-6);
  a.ver('… y la voz se libera', s.cuantasVoces(), 0, 0);
  const g = nuevo(oz(0, true), []);
  correr(g, 1, [[0, 'on', 60]], PD({ atq: 0.5, vel: 0, dec: 200 }));
  a.ver('en un golpe, el oscilador cae a cero en el decaimiento y la voz se libera', g.cuantasVoces(), 0, 0);
}

// LOS PRESETS (2026-11-26): los de fábrica traen todos los parámetros, suenan, y un paquete va y
// vuelve igual.
{
  for (const P of FABRICA) {
    const e = estadoDeFabrica(P, N.PARAMS);
    a.ver(`preset «${P.nombre}»: trae todos los parámetros`, Object.keys(e.parameterValues).length, N.PARAMS.length, 0);
    const suyos = [1, 2, 3].flatMap((n) => Object.keys(P[`capa${n}`] || {}).map((k) => `c${n}${k}`)).concat(Object.keys(P.general || {}));
    a.ver('… y todos sus ajustes son parámetros de verdad', suyos.every((id) => id in e.parameterValues) ? 1 : 0, 1, 0);
    if (P.muestras) {
      // (2026-12-30) uno con audios: acá no se decodifican; cada capa nombra un audio del preset y
      // cada audio está en `muestras/`
      const ids = e.inst.zonas.flatMap((z) => z.capas.map((c) => c.m));
      a.ver('… cada capa usa un audio del preset', ids.every((m) => m in e.muestras) ? 1 : 0, 1, 0);
      a.ver('… y cada audio está en muestras/', Object.values(e.muestras).every((m) => existsSync(new URL(m.url, import.meta.url))) ? 1 : 0, 1, 0);
      continue;
    }
    const p = {};
    for (const [id, x] of Object.entries(e.parameterValues)) p[id] = x.value;
    const x = correr(nuevo(e.inst.zonas, []), 0.8, [[0, 'on', 57, 110]], p).L;
    a.ver('… suena y no se dispara', x.every((y) => Number.isFinite(y) && Math.abs(y) < 4) && pico(x.subarray(Math.round(0.1 * FM), Math.round(0.75 * FM))) > 0.05 ? 1 : 0, 1, 0);
  }
  const e = estadoDeFabrica(FABRICA[0], N.PARAMS);
  const d = desempaquetar(JSON.parse(JSON.stringify(empaquetar('mío', e))));
  a.ver('un preset en un archivo: va y vuelve igual', d && d.nombre === 'mío' && JSON.stringify(d.estado) === JSON.stringify(e) ? 1 : 0, 1, 0);
  a.ver('… y lo que no es un preset no se toma', desempaquetar({ formato: 'otro', estado: {} }) === null && desempaquetar(null) === null ? 1 : 0, 1, 0);
  // las ondas guardadas (2026-11-29): van y vuelven por un archivo o por la caja, limpias
  const o = desempaquetarOnda(JSON.parse(JSON.stringify(empaquetarOnda('mía', { forma: 4, n: 16, arm: [1, 0.5, 7, 'x'], fas: [0, 1.5] }))));
  a.ver('una onda empaquetada vuelve con su nombre y sus 16 armónicos', o && o.nombre === 'mía' && o.onda.n === 16 && o.onda.arm.length === 16 && o.onda.fas.length === 16 ? 1 : 0, 1, 0);
  a.ver('… con lo de afuera del rango y lo que no es número arreglado', o.onda.arm[0] === 1 && o.onda.arm[1] === 0.5 && o.onda.arm[2] === 1 && o.onda.arm[3] === 0 && o.onda.fas[1] === 1.5 ? 1 : 0, 1, 0);
  a.ver('… un preset no es una onda, ni una onda un preset', desempaquetarOnda(empaquetar('p', e)) === null && desempaquetar(empaquetarOnda('o', { n: 32, arm: [1] })) === null && desempaquetarOnda({ formato: 'pz-sampler-onda', onda: {} }) === null ? 1 : 0, 1, 0);
  // (2026-11-30) el plugin pasó a llamarse Wirwir: los archivos nuevos dicen `pz-wirwir-…` y los
  // de antes, `pz-sampler-…`, se siguen abriendo
  a.ver('los archivos nuevos llevan el nombre nuevo', empaquetar('p', e).formato === 'pz-wirwir-preset' && empaquetarOnda('o', { n: 16, arm: [1] }).formato === 'pz-wirwir-onda' ? 1 : 0, 1, 0);
  a.ver('… y los de unas horas como Wirwirün también', desempaquetar({ formato: 'pz-wirwirun-preset', estado: e }) !== null && desempaquetarOnda({ formato: 'pz-wirwirun-onda', onda: { n: 16, arm: [1] } }) !== null ? 1 : 0, 1, 0);
  a.ver('… y los de cuando se llamaba Sampler se siguen abriendo', desempaquetar({ formato: 'pz-sampler-preset', nombre: 'viejo', estado: e }) !== null && desempaquetarOnda({ formato: 'pz-sampler-onda', nombre: 'vieja', onda: { n: 16, arm: [1] } }) !== null ? 1 : 0, 1, 0);
  a.ver('ya no se guarda en el navegador', ['leerPropios', 'guardarPropio', 'borrarPropio'].some((k) => k in PRESETS) ? 1 : 0, 0, 0);
}

// 2026-11-29: el soplo (el modelo físico) salió de Wirwir y es un proyecto aparte, rapiman/Neyen.
// Lo que quedó guardado de entonces no rompe nada: una capa con `mod` no suena (y deja sonar a las
// otras), y los parámetros de soplo que traiga un estado viejo no están entre los del plugin.
{
  const p = porDefecto(N, { c1vvs: 0, c1smt: 1, c1sai: 60 });
  const sola = correr(nuevo([{ baja: 0, alta: 127, raiz: 60, capas: [{ mod: {} }] }], []), 0.3, [[0, 'on', 60]], p).L;
  a.ver('una capa de soplo guardada: no suena ni se cae', sola.every((y) => y === 0) ? 1 : 0, 1, 0);
  const con = correr(nuevo([{ baja: 0, alta: 127, raiz: 60, capas: [{ mod: {} }, { osc: { forma: 0, ancho: 50 } }] }], []), 0.3, [[0, 'on', 69]], p).L;
  a.ver('… y la capa de al lado sí suena (Hz)', frecuencia(con, ...tramo(0.1, 0.3)), 440, 4);
  a.ver('ningún parámetro de soplo entre los del plugin', N.PARAMS.some((q) => /^c[123]s/.test(q.id)) ? 0 : 1, 1, 0);
}

// 2026-11-29: LA ONDA DIBUJADA (forma 4): un ciclo propio guardado como armónicos (16, 32 o 64)
{
  const dib = (osc) => [{ baja: 0, alta: 127, raiz: 60, capas: [{ osc: { forma: 4, ancho: 50, ...osc } }] }];
  const p = porDefecto(N, { c1vvs: 0, c1vat: 0.5 });
  const toca = (osc, nota, seg = 0.4) => correr(nuevo(dib(osc), []), seg, [[0, 'on', nota]], p).L;
  // cuánto hay de una frecuencia en un tramo (como pico de un seno)
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  a.ver('onda dibujada sin armónicos dados: un seno en la nota (Hz)', frecuencia(toca({}, 69), ...tramo(0.1, 0.4)), 440, 3);
  a.ver('solo el 2.º armónico: suena la octava (Hz)', frecuencia(toca({ n: 16, arm: [0, 1] }, 69), ...tramo(0.1, 0.4)), 880, 5);
  const x3 = toca({ n: 16, arm: [1, 0, 0.5] }, 57);
  a.ver('la nota y su 3.er armónico a la mitad: la proporción', cuanto(x3, 660, 0.1, 0.4) / cuanto(x3, 220, 0.1, 0.4), 0.5, 0.03);
  // en lo agudo, los armónicos que no caben no suenan (ni doblados): con el 1.º y el 64.º, queda el 1.º
  const agudo = toca({ n: 64, arm: Array.from({ length: 64 }, (_, k) => (k === 0 || k === 63 ? 1 : 0)) }, 96);
  a.ver('en lo agudo, el armónico 64 no se dobla: queda la nota (Hz)', frecuencia(agudo, ...tramo(0.1, 0.4)), 2093, 12);
  // … y en lo grave sí suena
  const grave = toca({ n: 64, arm: Array.from({ length: 64 }, (_, k) => (k === 0 || k === 63 ? 1 : 0)) }, 36);
  a.mayorQue('en lo grave, el armónico 64 suena', cuanto(grave, 65.406 * 64, 0.1, 0.4) / cuanto(grave, 65.406, 0.1, 0.4), 0.8);
  a.ver('sin ningún armónico: silencio, sin caerse', toca({ n: 16, arm: [] }, 60).every((y) => y === 0) ? 1 : 0, 1, 0);
  a.ver('el pico no pasa de lo de las otras formas', pico(toca({ n: 32, arm: Array.from({ length: 32 }, (_, k) => 1 / (k + 1)) }, 48)) <= 0.36 ? 1 : 0, 1, 0);
  // del dibujo a los armónicos y de vuelta: una sierra dibujada da armónicos 1, 1/2, 1/3…
  const sierra = Float32Array.from({ length: 256 }, (_, i) => 1 - (2 * i) / 256);
  const A = N.armonicosDeCiclo(sierra, 16);
  a.ver('una sierra dibujada: el 2.º armónico a la mitad', A.arm[1], 0.5, 0.02);
  a.ver('… y el 4.º a un cuarto', A.arm[3], 0.25, 0.02);
  const vuelta = N.cicloDibujado({ forma: 4, n: 64, ...N.armonicosDeCiclo(sierra, 64) }, 256);
  let err = 0;
  for (let i = 16; i < 240; i++) err = Math.max(err, Math.abs(vuelta[i] - sierra[i] * (vuelta[64] / sierra[64])));
  a.menorQue('… y vuelve a ser la sierra (diferencia lejos del salto)', err, 0.08);
  a.ver('un número de armónicos que no existe: 32', N.armonicosDeOsc({ n: 128, arm: [1] }).n, 32, 0);
}

// 2026-11-29: EL SYNC del oscilador: va por dentro «Sync» veces más rápido y parte de nuevo en cada
// ciclo de la nota; lo mueven un vaivén (destino Sync) y la envolvente de altura
{
  const zs = (osc) => [{ baja: 0, alta: 127, raiz: 60, capas: [{ osc: { forma: 0, ancho: 50, ...osc } }] }];
  const toca = (osc, cambios, nota = 57, seg = 0.5) => correr(nuevo(zs(osc), []), seg, [[0, 'on', nota]], porDefecto(N, { c1vvs: 0, c1vat: 0.5, ...cambios })).L;
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const sin = toca({}, {});
  const uno = toca({}, { c1osy: 1 });
  a.ver('sync en 1: suena igual que sin sync', sin.every((y, i) => y === uno[i]) ? 1 : 0, 1, 0);
  a.ver('un seno con sync 2: la octava justa (Hz)', frecuencia(toca({}, { c1osy: 2 }), ...tramo(0.1, 0.5)), 440, 4);
  // con sync 2,5 la nota sigue siendo la nota: hay sonido en sus múltiplos y casi nada entre medio
  const x = toca({ forma: 2 }, { c1osy: 2.5 });
  const enNota = Math.max(cuanto(x, 220, 0.1, 0.5), cuanto(x, 440, 0.1, 0.5), cuanto(x, 660, 0.1, 0.5));
  a.mayorQue('sierra con sync 2,5: suena en los múltiplos de la nota', enNota, 0.05);
  a.menorQue('… y no entre medio (330 Hz contra lo de la nota)', cuanto(x, 330, 0.1, 0.5) / enNota, 0.03);
  a.ver('… sin dispararse', x.every((y) => Number.isFinite(y) && Math.abs(y) < 1.2) ? 1 : 0, 1, 0);
  // en lo agudo no se doblan frecuencias de más: poco sonido bajo la nota
  const ag = toca({ forma: 2 }, { c1osy: 3.3 }, 93, 0.4);
  a.menorQue('sierra aguda con sync: casi nada bajo la nota (700 Hz contra la nota, 1760 Hz)', cuanto(ag, 700, 0.1, 0.4) / cuanto(ag, 1760, 0.1, 0.4), 0.05);
  // el vaivén al sync pasea el brillo: con un seno, el bulto está en «Sync» veces la nota; de 1 a 9
  // veces, el 7.º armónico aparece y desaparece
  const pas = toca({}, { c1osy: 5, l1d: 5, l1p: 50, l1v: 5 }, 57, 0.8);
  const q7 = [0.2, 0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.34, 0.36, 0.38].map((t0) => cuanto(pas, 1540, t0, t0 + 0.02));
  a.mayorQue('vaivén al sync: el brillo se mueve (el 7.º armónico, lo más contra lo menos)', Math.max(...q7) / (Math.min(...q7) + 1e-6), 3);
  // la envolvente de altura también lo mueve (con intensidad de altura 0, la nota no cambia)
  const env = toca({}, { c1osy: 1, c1ose: 6, c1pi: 0, c1pl0: 100, c1pal: 100, c1pat: 1, c1pdt: 300 }, 57, 0.6);
  a.mayorQue('la envolvente de altura mueve el sync: al principio hay agudos (el 6.º armónico) y al final no', cuanto(env, 1320, 0.01, 0.06) / (cuanto(env, 1320, 0.45, 0.6) + 1e-6), 10);
  a.ver('… y la nota no cambia (Hz, al final)', frecuencia(env, ...tramo(0.45, 0.6)), 220, 4);
}

// 2026-11-29: LA FILA DE ONDAS: la onda dibujada puede ser una fila de dos a ocho; «Posición» dice
// en qué lugar va el sonido, y la mueven también un vaivén (destino Onda) y la envolvente de altura
{
  // tres ondas fáciles de reconocer: la nota sola, solo su 2.º armónico y solo el 3.º
  const fila = [{ n: 16, arm: [1] }, { n: 16, arm: [0, 1] }, { n: 16, arm: [0, 0, 1] }];
  const zs = (osc) => [{ baja: 0, alta: 127, raiz: 60, capas: [{ osc: { forma: 4, ancho: 50, ...osc } }] }];
  const toca = (osc, cambios, nota = 57, seg = 0.5) => correr(nuevo(zs(osc), []), seg, [[0, 'on', nota]], porDefecto(N, { c1vvs: 0, c1vat: 0.5, ...cambios })).L;
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const conFila = { n: 16, arm: [1], fila, cual: 0 };
  const una = toca({ n: 16, arm: [1] }, {});
  const quieta = toca(conFila, {});
  a.ver('fila de ondas con la posición en 0: suena igual que la primera onda sola', una.every((y, i) => y === quieta[i]) ? 1 : 0, 1, 0);
  a.ver('una fila de una sola onda no es fila: suena igual', toca({ n: 16, arm: [1], fila: [{ n: 16, arm: [0, 1] }], cual: 0 }, { c1opo: 100 }).every((y, i) => y === una[i]) ? 1 : 0, 1, 0);
  const fin = toca(conFila, { c1opo: 100 });
  a.mayorQue('posición en 100: la última onda (el 3.er armónico contra la nota)', cuanto(fin, 660, 0.1, 0.5) / (cuanto(fin, 220, 0.1, 0.5) + 1e-6), 50);
  const medio = toca(conFila, { c1opo: 50 });
  a.mayorQue('posición en 50 de tres ondas: la del medio (el 2.º armónico contra la nota)', cuanto(medio, 440, 0.1, 0.5) / (cuanto(medio, 220, 0.1, 0.5) + 1e-6), 50);
  const cuarto = toca(conFila, { c1opo: 25 });
  a.ver('posición en 25: mitad de la primera y mitad de la segunda', cuanto(cuarto, 440, 0.1, 0.5) / cuanto(cuarto, 220, 0.1, 0.5), 1, 0.05);
  a.menorQue('… y nada de la tercera', cuanto(cuarto, 660, 0.1, 0.5) / cuanto(cuarto, 220, 0.1, 0.5), 0.02);
  // la onda que se está editando (`cual`) es la del propio `osc`, y manda sobre lo que diga la fila
  const editada = toca({ n: 16, arm: [0, 0, 0, 1], fila, cual: 1 }, { c1opo: 50 });
  a.mayorQue('la onda que se edita manda sobre su lugar en la fila (el 4.º armónico contra el 2.º)', cuanto(editada, 880, 0.1, 0.5) / (cuanto(editada, 440, 0.1, 0.5) + 1e-6), 50);
  // el vaivén a la onda: con la posición en 50 y toda la profundidad, la nota sola va y viene
  const pas = toca(conFila, { c1opo: 50, l1d: 6, l1p: 100, l1v: 5 }, 57, 0.8);
  const q1 = [0.2, 0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.34, 0.36, 0.38].map((t0) => cuanto(pas, 220, t0, t0 + 0.02));
  a.mayorQue('vaivén a la onda: la primera onda aparece y desaparece', Math.max(...q1) / (Math.min(...q1) + 1e-6), 3);
  // la envolvente de altura también la mueve (con intensidad de altura 0, la nota no cambia)
  const env = toca(conFila, { c1ope: 100, c1pi: 0, c1pl0: 100, c1pal: 100, c1pat: 1, c1pdt: 300 }, 57, 0.6);
  a.mayorQue('la envolvente de altura mueve la posición: parte en la última onda…', cuanto(env, 660, 0.01, 0.05) / (cuanto(env, 220, 0.01, 0.05) + 1e-6), 3);
  a.mayorQue('… y termina en la primera', cuanto(env, 220, 0.45, 0.6) / (cuanto(env, 660, 0.45, 0.6) + 1e-6), 50);
  a.ver('… sin que cambie la nota (Hz, al final)', frecuencia(env, ...tramo(0.45, 0.6)), 220, 4);
  // con sync, y con más ondas de las que caben, no se cae ni se dispara
  const muchas = toca({ n: 16, arm: [1], cual: 0, fila: Array.from({ length: 12 }, (_, k) => ({ n: 16, arm: Array.from({ length: 16 }, (_, h) => (h === k ? 1 : 0)) })) }, { c1opo: 100, c1osy: 2.5, l1d: 6, l1p: 40, l1v: 7 });
  a.ver('doce ondas, sync y vaivén: suena, sin caerse ni dispararse', muchas.every((y) => Number.isFinite(y) && Math.abs(y) < 1.2) && pico(muchas) > 0.05 ? 1 : 0, 1, 0);
  a.mayorQue('… y de las doce valen ocho: en 100 suena la octava onda (el 8.º armónico de sync 1)', cuanto(toca({ n: 16, arm: [1], cual: 0, fila: Array.from({ length: 12 }, (_, k) => ({ n: 16, arm: Array.from({ length: 16 }, (_, h) => (h === k ? 1 : 0)) })) }, { c1opo: 100 }), 1760, 0.1, 0.5), 0.1);
}

// 2026-11-29: EL UNÍSONO de una capa de oscilador: varias voces, con su apertura de afinación y su
// apertura estéreo
{
  const zs = (osc) => [{ baja: 0, alta: 127, raiz: 60, capas: [{ osc: { forma: 0, ancho: 50, ...osc } }] }];
  const toca2 = (osc, cambios, nota = 57, seg = 0.6) => correr(nuevo(zs(osc), []), seg, [[0, 'on', nota]], porDefecto(N, { c1vvs: 0, c1vat: 0.5, ...cambios }));
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const sin = toca2({}, {});
  const uno = toca2({}, { c1uvo: 1, c1uaf: 80, c1uan: 100 });
  a.ver('unísono de una voz: suena igual que sin unísono', sin.L.every((y, i) => y === uno.L[i]) && sin.R.every((y, i) => y === uno.R[i]) ? 1 : 0, 1, 0);
  const juntas = toca2({}, { c1uvo: 4, c1uaf: 0, c1uan: 0 });
  a.ver('cuatro voces sin apertura: la misma nota (Hz)', frecuencia(juntas.L, ...tramo(0.1, 0.6)), 220, 3);
  a.ver('… y las dos orejas iguales', juntas.L.every((y, i) => Math.abs(y - juntas.R[i]) < 1e-6) ? 1 : 0, 1, 0);
  // dos voces a ±50 centésimas: suenan 213,7 Hz y 226,4 Hz, y casi nada en la nota justa
  const dos = toca2({}, { c1uvo: 2, c1uaf: 100, c1uan: 0 }, 57, 1);
  const bajo = cuanto(dos.L, 220 * Math.pow(2, -50 / 1200), 0.1, 1);
  const alto = cuanto(dos.L, 220 * Math.pow(2, 50 / 1200), 0.1, 1);
  a.ver('dos voces a ±50 ct: suenan las dos parejas', bajo / alto, 1, 0.1);
  a.menorQue('… y casi nada en la nota justa', cuanto(dos.L, 220, 0.1, 1) / bajo, 0.3);
  // con toda la apertura estéreo, la voz de abajo va a la izquierda y la de arriba a la derecha
  const ab = toca2({}, { c1uvo: 2, c1uaf: 100, c1uan: 100 }, 57, 1);
  const fb = 220 * Math.pow(2, -50 / 1200);
  const fa = 220 * Math.pow(2, 50 / 1200);
  a.mayorQue('apertura estéreo: la voz de abajo, a la izquierda', cuanto(ab.L, fb, 0.1, 1) / (cuanto(ab.R, fb, 0.1, 1) + 1e-6), 20);
  a.mayorQue('… y la de arriba, a la derecha', cuanto(ab.R, fa, 0.1, 1) / (cuanto(ab.L, fa, 0.1, 1) + 1e-6), 20);
  // ocho voces con sync, fila de ondas y vaivén: no se cae, no se dispara, y no suena más fuerte de la cuenta
  const fila = [{ n: 16, arm: [1] }, { n: 16, arm: Array.from({ length: 16 }, (_, k) => 1 / (k + 1)) }];
  const todo = toca2({ forma: 4, n: 16, arm: [1], fila, cual: 0 }, { c1uvo: 8, c1uaf: 60, c1uan: 100, c1osy: 2.5, c1opo: 50, l1d: 6, l1p: 40, l1v: 3 }, 57, 0.6);
  a.ver('ocho voces, sync y fila: suena sin caerse ni dispararse', [...todo.L, ...todo.R].every((y) => Number.isFinite(y) && Math.abs(y) < 1.2) && pico(todo.L) > 0.05 ? 1 : 0, 1, 0);
  const s7 = toca2({ forma: 2 }, { c1uvo: 7, c1uaf: 30, c1uan: 90 }, 48, 0.6);
  const s1 = toca2({ forma: 2 }, {}, 48, 0.6);
  a.menorQue('siete sierras: no más del doble de fuerte que una', pico(s7.L) / pico(s1.L), 2);
  // en una capa de audio el unísono no hace nada
  const conAudio = (cambios) => correr(nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]), 0.3, [[0, 'on', 69]], porDefecto(N, { c1vvs: 0, ...cambios })).L;
  const sinU = conAudio({});
  // (2026-11-30) en una capa de audio el unísono también suena: con una voz, igual; con tres, otra cosa en la misma nota
  const unaU = conAudio({ c1uvo: 1, c1uaf: 80 });
  a.ver('en una capa de audio, unísono de una voz: igual que sin unísono', sinU.every((y, i) => y === unaU[i]) ? 1 : 0, 1, 0);
  const conU = correr(nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]), 0.5, [[0, 'on', 69]], porDefecto(N, { c1vvs: 0, c1uvo: 3, c1uaf: 30, c1uan: 100 }));
  a.mayorQue('… con tres voces cambia', diferencia(conU.L, correr(nuevo([{ baja: 0, alta: 127, raiz: 69, capas: [{ m: 'la' }] }], [['la', la, FM]]), 0.5, [[0, 'on', 69]], porDefecto(N, { c1vvs: 0 })).L), 0.05);
  a.ver('… en la misma nota (Hz)', frecuencia(conU.L, ...tramo(0.1, 0.5)), 440, 4);
  a.mayorQue('… y abierto: las dos orejas distintas', diferencia(conU.L, conU.R), 0.05);
}

// 2026-11-30: LA MATRIZ DE MODULACIÓN: ocho rutas, cada una con fuente, destino, capa y cantidad
{
  const zs = (capas) => [{ baja: 0, alta: 127, raiz: 60, capas }];
  const seno = { osc: { forma: 0, ancho: 50 } };
  const P0 = (c) => porDefecto(N, { c1vvs: 0, c2vvs: 0, c1vat: 0.5, c2vat: 0.5, ...c });
  // un sonido nuevo; `antes` le hace algo (la rueda, el aftertouch) antes de tocar
  const tocaM = (capas, c, nota = 69, seg = 0.5, antes) => {
    const s = nuevo(zs(capas), []);
    if (antes) antes(s);
    return correr(s, seg, [[0, 'on', nota]], P0(c));
  };
  const render = (s, seg, p) => {
    const L = new Float32Array(Math.round(seg * FM));
    const R = new Float32Array(L.length);
    for (let i = 0; i < L.length; i += 128) s.procesar(L, R, i, Math.min(L.length, i + 128), p);
    return { L, R };
  };
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const igual = (a, b) => a.L.every((y, i) => y === b.L[i]) && a.R.every((y, i) => y === b.R[i]);
  const sin = tocaM([seno], {});
  a.ver('rutas sin cantidad o sin fuente: suena igual que sin matriz', igual(sin, tocaM([seno], { m1f: 7, m1d: 0, m1c: 0, m2f: 0, m2d: 0, m2c: 100 })) ? 1 : 0, 1, 0);
  a.ver('la tecla a la altura: el La 4 sube 1,8 semitonos (Hz)', frecuencia(tocaM([seno], { m1f: 7, m1d: 0, m1c: 100 }).L, ...tramo(0.1, 0.5)), 440 * Math.pow(2, 1.8 / 12), 3);
  a.ver('la rueda de pitch arriba: dos semitonos (Hz)', frecuencia(tocaM([seno], {}, 69, 0.5, (s) => s.doblar(1)).L, ...tramo(0.1, 0.5)), 440 * Math.pow(2, 2 / 12), 3);
  a.ver('… con el RPN 0 en 12, una octava abajo (Hz)', frecuencia(tocaM([seno], {}, 69, 0.5, (s) => { s.control(101, 0); s.control(100, 0); s.control(6, 12); s.doblar(-1); }).L, ...tramo(0.1, 0.5)), 220, 3);
  a.ver('el aftertouch del canal a la altura: una octava (Hz)', frecuencia(tocaM([seno], { m1f: 10, m1d: 0, m1c: 100 }, 69, 0.5, (s) => s.presion(127)).L, ...tramo(0.1, 0.5)), 880, 5);
  {
    const p = P0({ m1f: 10, m1d: 0, m1c: 100 });
    const s1 = nuevo(zs([seno]), []);
    s1.notaOn(69, 127, p);
    s1.presion(127, 70);
    const s2 = nuevo(zs([seno]), []);
    s2.notaOn(69, 127, p);
    s2.presion(127, 69);
    a.ver('el aftertouch de otra nota no la mueve (Hz)', frecuencia(render(s1, 0.5, p).L, ...tramo(0.1, 0.5)), 440, 3);
    a.ver('… y el de la misma nota sí (Hz)', frecuencia(render(s2, 0.5, p).L, ...tramo(0.1, 0.5)), 880, 5);
  }
  const ruedaVol = (x) => tocaM([seno], { m1f: 9, m1d: 1, m1c: -100 }, 69, 0.4, (s) => s.control(1, x)).L;
  a.menorQue('la rueda al volumen −100 %: arriba, silencio', pico(ruedaVol(127)), 0.002);
  a.mayorQue('… y abajo suena', pico(ruedaVol(0)), 0.1);
  // solo la capa elegida: la rueda sube una octava la capa 2
  const dos = (c, x) => tocaM([seno, seno], c, 57, 0.5, (s) => s.control(1, x)).L;
  const conCapa2 = dos({ m1f: 9, m1d: 0, m1c: 100, m1k: 2 }, 127);
  a.mayorQue('ruta a la capa 2: la capa 1 sigue en la nota', cuanto(conCapa2, 220, 0.1, 0.5), 0.05);
  a.mayorQue('… y la capa 2 sube una octava', cuanto(conCapa2, 440, 0.1, 0.5), 0.05);
  a.menorQue('… sin la rueda, nada en la octava', cuanto(dos({ m1f: 9, m1d: 0, m1c: 100, m1k: 2 }, 0), 440, 0.1, 0.5), 0.005);
  // un vaivén con profundidad 0 puede igual mover la matriz: la posición de la onda va y viene
  const fila = [{ n: 16, arm: [1] }, { n: 16, arm: [0, 1] }];
  const pas = tocaM([{ osc: { forma: 4, ancho: 50, n: 16, arm: [1], fila, cual: 0 } }], { c1opo: 50, l1p: 0, l1v: 5, m1f: 1, m1d: 6, m1c: 100 }, 57, 0.8).L;
  const q1 = [0.2, 0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.34, 0.36, 0.38].map((t0) => cuanto(pas, 220, t0, t0 + 0.02));
  a.mayorQue('el vaivén 1 (sin profundidad) a la posición de la onda: la primera onda aparece y desaparece', Math.max(...q1) / (Math.min(...q1) + 1e-6), 3);
  // el azar por nota: dos veces la misma nota, dos alturas distintas
  const az = correr(nuevo(zs([seno]), []), 0.8, [[0, 'on', 69], [0.3, 'off', 69], [0.4, 'on', 69]], P0({ c1vrt: 5, m1f: 8, m1d: 0, m1c: 100 })).L;
  a.mayorQue('el azar por nota a la altura: la misma nota suena distinta dos veces (Hz de diferencia)', Math.abs(frecuencia(az, ...tramo(0.05, 0.28)) - frecuencia(az, ...tramo(0.45, 0.78))), 5);
  // el ancho del pulso, por la rueda: con la cuadrada al 50 % no hay 2.º armónico; al 95 %, sí
  const pulso = (x) => tocaM([{ osc: { forma: 3, ancho: 50 } }], { m1f: 9, m1d: 8, m1c: 100 }, 57, 0.5, (s) => s.control(1, x)).L;
  const p0 = pulso(0);
  const p1 = pulso(127);
  a.menorQue('la rueda al ancho del pulso: abajo, casi nada del 2.º armónico', cuanto(p0, 440, 0.1, 0.5) / cuanto(p0, 220, 0.1, 0.5), 0.05);
  a.mayorQue('… y arriba, el 2.º armónico aparece', cuanto(p1, 440, 0.1, 0.5) / cuanto(p1, 220, 0.1, 0.5), 0.1);
  // el paneo por la tecla: lo más agudo, a la derecha
  const pan = tocaM([seno], { m1f: 7, m1d: 2, m1c: 100 }, 120, 0.3);
  a.menorQue('la tecla al paneo: la nota más aguda queda a la derecha', pico(pan.L) / pico(pan.R), 0.05);
  // el corte por la rueda: una sierra en un pasa bajos de 300 Hz se abre
  const corte = (x) => tocaM([{ osc: { forma: 2, ancho: 50 } }], { c1ft: 1, c1fc: 300, c1fr: 0, m1f: 9, m1d: 3, m1c: 100 }, 57, 0.5, (s) => s.control(1, x)).L;
  a.mayorQue('la rueda al corte: se abre el filtro (el 8.º armónico, arriba contra abajo)', cuanto(corte(127), 1760, 0.1, 0.5) / (cuanto(corte(0), 1760, 0.1, 0.5) + 1e-6), 5);
  // la velocidad del vaivén 1, por la rueda: con la rueda abajo, igual que sin ruta; arriba, ocho veces más rápido
  const vel = (c, x) => tocaM([seno], { l1d: 1, l1p: 100, l1v: 1, l1f: 0, ...c }, 57, 1.2, (s) => s.control(1, x)).L;
  const vueltas = (x) => {
    const win = 480;
    const rms = [];
    for (let i = Math.round(0.1 * FM); i + win < x.length; i += win) {
      let e = 0;
      for (let k = 0; k < win; k++) e += x[i + k] * x[i + k];
      rms.push(Math.sqrt(e / win));
    }
    const m = rms.reduce((s, y) => s + y, 0) / rms.length;
    let c = 0;
    for (let k = 1; k < rms.length; k++) if (rms[k - 1] < m !== rms[k] < m) c++;
    return c / 2;
  };
  const velSin = vel({}, 0);
  a.ver('la rueda abajo a la velocidad del vaivén: igual que sin ruta', vel({ m1f: 9, m1d: 9, m1c: 100 }, 0).every((y, i) => y === velSin[i]) ? 1 : 0, 1, 0);
  a.menorQue('… el vaivén a 1 Hz da una vuelta en un segundo', vueltas(vel({ m1f: 9, m1d: 9, m1c: 100 }, 0)), 2.5);
  a.mayorQue('… y con la rueda arriba, unas ocho', vueltas(vel({ m1f: 9, m1d: 9, m1c: 100 }, 127)), 6);
  // todo junto: ocho rutas a la vez, sin caerse
  const todas = {};
  for (let r = 1; r <= 8; r++) Object.assign(todas, { [`m${r}f`]: r + 2, [`m${r}d`]: r - 1, [`m${r}c`]: r % 2 ? 80 : -60 });
  const junto = tocaM([{ osc: { forma: 4, n: 16, arm: [1], fila, cual: 0 } }, { osc: { forma: 3, ancho: 30 } }], { ...todas, c1ft: 1, c1fc: 2000, c2uvo: 4, c1osy: 2 }, 60, 0.6, (s) => { s.control(1, 90); s.presion(70); });
  // las macros: una perilla que solo mueve lo que le dicen las rutas
  a.ver('la macro 1 a la altura: arriba, una octava (Hz)', frecuencia(tocaM([seno], { mac1: 100, m1f: 11, m1d: 0, m1c: 100 }).L, ...tramo(0.1, 0.5)), 880, 5);
  a.ver('… y en 0, igual que sin ruta', igual(sin, tocaM([seno], { mac1: 0, m1f: 11, m1d: 0, m1c: 100 })) ? 1 : 0, 1, 0);
  a.ver('… sola, sin ruta, no hace nada', igual(sin, tocaM([seno], { mac1: 100, mac4: 70 })) ? 1 : 0, 1, 0);
  const dosRutas = tocaM([seno], { mac2: 50, m1f: 12, m1d: 0, m1c: 100, m2f: 12, m2d: 1, m2c: -100 }).L;
  a.ver('una macro en dos rutas: sube la altura (Hz)…', frecuencia(dosRutas, ...tramo(0.1, 0.5)), 440 * Math.SQRT2, 4);
  a.ver('… y baja el volumen a la mitad', pico(dosRutas) / pico(sin.L), 0.5, 0.03);
  a.mayorQue('la macro 4 a la velocidad del vaivén 1: más vueltas', vueltas(vel({ mac4: 100, m1f: 14, m1d: 9, m1c: 100 }, 0)), 6);
  const pv = estadoDeFabrica(FABRICA.find((x) => x.nombre === 'Pulso vivo'), N.PARAMS);
  a.ver('el preset «Pulso vivo» trae el nombre de su macro', pv.inst.macros && pv.inst.macros[0] === 'Brillo' ? 1 : 0, 1, 0);
  a.ver('ocho rutas a la vez: suena sin caerse ni dispararse', [...junto.L, ...junto.R].every((y) => Number.isFinite(y) && Math.abs(y) < 1.5) && pico(junto.L) > 0.02 ? 1 : 0, 1, 0);
}

// 2026-11-30: EL FILTRO MORPH: siete secciones; «Morph» y «Transformación» pasan de un filtro a otro
// en el cubo elegido, y el «Corte» corre todo el dibujo (2000 Hz lo deja como está)
{
  const zs = (capas) => [{ baja: 0, alta: 127, raiz: 60, capas }];
  const sierra = { osc: { forma: 2, ancho: 50 } };
  const seno = { osc: { forma: 0, ancho: 50 } };
  const P0 = (c) => porDefecto(N, { c1vvs: 0, c1vat: 0.5, c1ft: 4, ...c });
  const tocaZ = (capas, c, nota = 45, seg = 0.5, antes) => {
    const s = nuevo(zs(capas), []);
    if (antes) antes(s);
    return correr(s, seg, [[0, 'on', nota]], P0(c)).L;
  };
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const CU = (nombre) => N.CUBOS.indexOf(nombre);
  a.ver('hay siete cubos', N.CUBOS.length, 7, 0);
  // las vocales: con una sierra de 110 Hz, la A tiene mucho en su 1.ª formante (730 Hz, el 7.º
  // armónico, 770 Hz) y la I en la 2.ª (2290 Hz, el 21.º, 2310 Hz)
  const A_ = tocaZ([sierra], { c1zcu: CU('Vocales'), c1zmo: 0, c1ztr: 0 });
  const I_ = tocaZ([sierra], { c1zcu: CU('Vocales'), c1zmo: 100, c1ztr: 100 });
  const rA = cuanto(A_, 770, 0.1, 0.5) / cuanto(A_, 2310, 0.1, 0.5);
  const rI = cuanto(I_, 770, 0.1, 0.5) / cuanto(I_, 2310, 0.1, 0.5);
  a.mayorQue('vocales: la A y la I reparten distinto lo agudo (770 Hz contra 2310 Hz, A contra I)', rA / rI, 4);
  // bajos a banda: con «Morph» en 0 pasa lo grave; en 100, lo grave se va
  const lp = tocaZ([sierra], { c1zcu: CU('Bajos a banda'), c1zmo: 0 });
  const bp = tocaZ([sierra], { c1zcu: CU('Bajos a banda'), c1zmo: 100 });
  a.mayorQue('bajos a banda: con «Morph» en 0, la nota (110 Hz) pasa entera', cuanto(lp, 110, 0.1, 0.5) / cuanto(sierraSola(), 110, 0.1, 0.5), 0.8);
  a.menorQue('… y en 100 se va (110 Hz contra el 6.º armónico, 660 Hz)', cuanto(bp, 110, 0.1, 0.5) / cuanto(bp, 660, 0.1, 0.5), 0.2);
  function sierraSola() {
    return correr(nuevo(zs([sierra]), []), 0.5, [[0, 'on', 45]], porDefecto(N, { c1vvs: 0, c1vat: 0.5 })).L;
  }
  // el peine: una muesca en 880 Hz; con el corte media octava arriba (2828 Hz), las muescas se corren
  const pe = (fc) => cuanto(tocaZ([seno], { c1zcu: CU('Peine'), c1zmo: 0, c1fc: fc }, 81), 880, 0.1, 0.5);
  const libre = cuanto(correr(nuevo(zs([seno]), []), 0.5, [[0, 'on', 81]], porDefecto(N, { c1vvs: 0, c1vat: 0.5 })).L, 880, 0.1, 0.5);
  a.menorQue('peine con el corte en 2000 Hz: el La 5 (880 Hz) cae en una muesca', pe(2000) / libre, 0.3);
  a.mayorQue('… con el corte media octava arriba, pasa (contra la muesca)', pe(2000 * Math.SQRT2) / pe(2000), 4);
  // la matriz mueve el morph: la rueda lleva la A a la U
  const conRueda = tocaZ([sierra], { c1zcu: CU('Vocales'), c1zmo: 0, m1f: 9, m1d: 11, m1c: 100 }, 45, 0.5, (s) => s.control(1, 127));
  const U_ = tocaZ([sierra], { c1zcu: CU('Vocales'), c1zmo: 100, c1ztr: 0 });
  a.ver('la rueda al morph del filtro: suena como con «Morph» en 100', cuanto(conRueda, 770, 0.1, 0.5) / cuanto(U_, 770, 0.1, 0.5), 1, 0.05);
  // ningún cubo se dispara: todos, en las cuatro esquinas, con resonancia alta, corte movido y notas
  // graves y agudas
  let malo = 0;
  let maxRel = 0;
  const ref = pico(sierraSola());
  for (let cu = 0; cu < N.CUBOS.length; cu++)
    for (const [mo, tr] of [[0, 0], [100, 0], [0, 100], [100, 100], [50, 50]]) {
      const x = correr(nuevo(zs([sierra]), []), 0.3, [[0, 'on', 33], [0, 'on', 69], [0, 'on', 100]], P0({ c1zcu: cu, c1zmo: mo, c1ztr: tr, c1fr: 80, c1fc: 3000, c1fi: 2, c1fat: 50 })).L;
      if (!x.every((y) => Number.isFinite(y))) malo++;
      maxRel = Math.max(maxRel, pico(x) / ref);
    }
  a.ver('todos los cubos, en todas las esquinas: sin caerse', malo, 0, 0);
  a.menorQue('… y ninguno más de cinco veces más fuerte que la sierra sola', maxRel, 5);
  // la respuesta, para dibujarla: el peine tiene su muesca en 880 Hz
  const rz = N.respuestaZ(CU('Peine'), 0, 0, 1, 1, FM, [880, 1245]);
  a.menorQue('la respuesta calculada: −10 dB o menos en la muesca', rz[0], -10);
}

// 2026-11-30: MÁS DEL MASSIVE: ruido con color, mono, ligado y portamento, pasos, anillo y FM entre
// capas, doblado de la fase
{
  const zs = (capas) => [{ baja: 0, alta: 127, raiz: 60, capas }];
  const seno = (mas = {}) => ({ osc: { forma: 0, ancho: 50 }, ...mas });
  const P0 = (c) => porDefecto(N, { c1vvs: 0, c2vvs: 0, c1vat: 0.5, c2vat: 0.5, ...c });
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  // el ruido rosa tiene más grave que agudo; el blanco, parejo
  const ruido = (color) => correr(nuevo(zs([seno({ gan: -60 })]), []), 0.6, [[0, 'on', 60]], P0({ ruido: 100, ruidoColor: color })).L;
  const banda = (x, f0, f1) => {
    let e = 0;
    for (let f = f0; f <= f1; f *= 1.1) e += cuanto(x, f, 0.1, 0.6) ** 2;
    return e;
  };
  const bl = ruido(0);
  const ro = ruido(1);
  const ca = ruido(2);
  const incl = (x) => banda(x, 100, 300) / banda(x, 5000, 15000);
  a.mayorQue('el ruido rosa tiene más grave que el blanco (grave contra agudo)', incl(ro) / incl(bl), 5);
  a.mayorQue('… y el café más todavía', incl(ca) / incl(ro), 3);
  a.ver('… sin dispararse', [...ro, ...ca].every((y) => Number.isFinite(y) && Math.abs(y) < 2) ? 1 : 0, 1, 0);
  // ligado: dos notas encimadas, una sola voz que se desliza a la nueva
  {
    const s = nuevo(zs([seno()]), []);
    const p = P0({ mono: 2, porta: 100 });
    const { L } = correr(s, 1, [[0, 'on', 57], [0.3, 'on', 69]], p);
    a.ver('ligado: dos notas encimadas son una sola voz', s.cuantasVoces(), 1, 0);
    const medio = frecuencia(L, ...tramo(0.31, 0.34));
    a.mayorQue('… que se desliza: en el camino, más que la nota de antes', medio, 230);
    a.menorQue('… y menos que la nueva', medio, 430);
    a.ver('… y llega a la nueva (Hz)', frecuencia(L, ...tramo(0.7, 1)), 440, 4);
  }
  // ligado: al soltar la nota nueva vuelve a la que sigue apretada
  {
    const s = nuevo(zs([seno()]), []);
    const { L } = correr(s, 1, [[0, 'on', 57], [0.3, 'on', 69], [0.6, 'off', 69]], P0({ mono: 2, porta: 0 }));
    a.ver('ligado: al soltar vuelve a la nota que sigue apretada (Hz)', frecuencia(L, ...tramo(0.7, 1)), 220, 3);
  }
  // mono: cada nota nueva vuelve a partir (la de antes se ahoga) y también se desliza
  {
    const s = nuevo(zs([seno()]), []);
    const { L } = correr(s, 1, [[0, 'on', 57], [0.3, 'on', 69]], P0({ mono: 1, porta: 50 }));
    a.ver('mono: al final, una sola voz', s.cuantasVoces(), 1, 0);
    a.ver('… en la nota nueva (Hz)', frecuencia(L, ...tramo(0.6, 1)), 440, 4);
  }
  {
    const s = nuevo(zs([seno()]), []);
    correr(s, 0.5, [[0, 'on', 57], [0.2, 'on', 69]], P0({}));
    a.ver('polifónico: siguen siendo dos voces', s.cuantasVoces(), 2, 0);
  }
  // los pasos: dos pasos (0 y 100 %) a la altura, en corcheas a 120: un cuarto de segundo cada uno
  {
    const p = P0({ pav: 1, pal: 2, pa1: 0, pa2: 100, m1f: 15, m1d: 0, m1c: 100 });
    const L = correr(nuevo(zs([seno()]), []), 1, [[0, 'on', 57]], p).L;
    a.ver('pasos a la altura: el primer paso, la nota (Hz)', frecuencia(L, ...tramo(0.02, 0.23)), 220, 6);
    a.ver('… el segundo, una octava arriba (Hz)', frecuencia(L, ...tramo(0.27, 0.48)), 440, 8);
    a.ver('… y vuelve (Hz)', frecuencia(L, ...tramo(0.52, 0.73)), 220, 6);
    const s = nuevo(zs([seno()]), []);
    s.tempo(240);
    const L2 = correr(s, 0.5, [[0, 'on', 57]], p).L;
    a.ver('… a 240 el segundo paso llega en un octavo de segundo (Hz)', frecuencia(L2, ...tramo(0.14, 0.24)), 440, 10);
  }
  // FM: la capa 1 (sin oírse) modula a la 2: aparecen bandas a los lados
  {
    const fm = (k) => correr(nuevo(zs([seno({ afinar: 12 }), seno()]), []), 0.5, [[0, 'on', 57]], P0({ c1niv: -40, c2xmo: 2, c2xmi: k })).L;
    const sinFm = fm(0);
    const conFm = fm(60);
    a.menorQue('sin FM: casi nada en 660 Hz (la nota más la moduladora)', cuanto(sinFm, 660, 0.1, 0.5), 0.01);
    a.mayorQue('con FM: aparece la banda de 660 Hz', cuanto(conFm, 660, 0.1, 0.5), 0.03);
    a.menorQue('… y la moduladora casi no se oye (440 Hz)', cuanto(sinFm, 440, 0.1, 0.5), 0.01);
  }
  // anillo: 220 Hz por 330 Hz da 110 y 550 Hz, y casi nada de 220
  {
    const an = correr(nuevo(zs([seno({ afinar: 7.02 }), seno()]), []), 0.5, [[0, 'on', 57]], P0({ c1niv: -40, c2xmo: 1, c2xmi: 100 })).L;
    a.mayorQue('anillo: aparece la suma (550 Hz)', cuanto(an, 550, 0.1, 0.5), 0.03);
    a.mayorQue('… y la resta (110 Hz)', cuanto(an, 110, 0.1, 0.5), 0.03);
    a.menorQue('… y casi nada de la nota sola', cuanto(an, 220, 0.1, 0.5) / cuanto(an, 550, 0.1, 0.5), 0.2);
  }
  // el doblado de la fase: un seno doblado gana armónicos
  {
    const db = (b) => correr(nuevo(zs([seno()]), []), 0.5, [[0, 'on', 57]], P0({ c1obe: b })).L;
    const d0 = db(0);
    const d1 = db(60);
    a.menorQue('sin doblar: un seno (casi nada del 3.er armónico)', cuanto(d0, 660, 0.1, 0.5) / cuanto(d0, 220, 0.1, 0.5), 0.01);
    a.mayorQue('doblado: aparecen armónicos', cuanto(d1, 660, 0.1, 0.5) / cuanto(d1, 220, 0.1, 0.5), 0.05);
  }
  // la matriz llega a la modulación entre capas y al doblado: con la rueda
  {
    const s = nuevo(zs([seno()]), []);
    s.control(1, 127);
    const L = correr(s, 0.5, [[0, 'on', 57]], P0({ m1f: 9, m1d: 14, m1c: 60 })).L;
    a.mayorQue('la rueda al doblado de la fase: aparecen armónicos', cuanto(L, 660, 0.1, 0.5) / cuanto(L, 220, 0.1, 0.5), 0.05);
  }
}

// 2026-11-30: DOS FILTROS POR CAPA (serie o paralelo) Y EL FORMANTE
{
  const zs = (capas) => [{ baja: 0, alta: 127, raiz: 60, capas }];
  const sierra = { osc: { forma: 2, ancho: 50 } };
  const seno = { osc: { forma: 0, ancho: 50 } };
  const P0 = (c) => porDefecto(N, { c1vvs: 0, c1vat: 0.5, ...c });
  const toca = (capas, c, nota = 45, seg = 0.5) => correr(nuevo(zs(capas), []), seg, [[0, 'on', nota]], P0(c));
  const cuanto = (x, hz, s0, s1) => {
    let re = 0, im = 0;
    const [i0, i1] = tramo(s0, s1);
    for (let i = i0; i < i1; i++) {
      const w = (2 * Math.PI * hz * i) / FM;
      re += x[i] * Math.cos(w);
      im += x[i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / (i1 - i0);
  };
  const igual = (a, b) => a.L.every((y, i) => y === b.L[i]) && a.R.every((y, i) => y === b.R[i]);
  const solo1 = toca([sierra], { c1ft: 1, c1fc: 1000, c1fr: 0 });
  a.ver('filtro 2 con mezcla en 0: igual que sin él', igual(solo1, toca([sierra], { c1ft: 1, c1fc: 1000, c1fr: 0, c1f2t: 2, c1f2c: 1000, c1f2b: 0 })) ? 1 : 0, 1, 0);
  // en serie, un pasa bajos y un pasa altos en 1000 Hz dejan una banda: lo grave se va
  const ser = toca([sierra], { c1ft: 1, c1fc: 1000, c1fr: 0, c1f2t: 2, c1f2c: 1000, c1f2r: 0 }).L;
  a.menorQue('en serie, pasa bajos y pasa altos: lo grave se va (110 Hz, contra el 1 solo)', cuanto(ser, 110, 0.1, 0.5) / cuanto(solo1.L, 110, 0.1, 0.5), 0.05);
  // en paralelo, un pasa bajos en 200 y un pasa altos en 5000 Hz, mitad y mitad: un hueco en el medio
  const par = toca([sierra], { c1ft: 1, c1fc: 200, c1fr: 0, c1f2t: 2, c1f2m: 1, c1f2c: 5000, c1f2r: 0, c1f2b: 50 }).L;
  const libre = toca([sierra], {}).L;
  const rel = (hz) => cuanto(par, hz, 0.1, 0.5) / cuanto(libre, hz, 0.1, 0.5);
  a.menorQue('en paralelo, pasa bajos y pasa altos: hueco en el medio (990 Hz contra 110 Hz)', rel(990) / rel(110), 0.3);
  a.menorQue('… y contra lo agudo (990 Hz contra 9900 Hz)', rel(990) / rel(9900), 0.3);
  // la matriz mueve el corte del filtro 2
  const conRueda = (x) => {
    const s = nuevo(zs([sierra]), []);
    s.control(1, x);
    return correr(s, 0.5, [[0, 'on', 45]], P0({ c1f2t: 1, c1f2c: 300, c1f2r: 0, m1f: 9, m1d: 15, m1c: 100 })).L;
  };
  a.mayorQue('la rueda al corte del filtro 2: se abre (el 16.º armónico)', cuanto(conRueda(127), 1760, 0.1, 0.5) / (cuanto(conRueda(0), 1760, 0.1, 0.5) + 1e-6), 5);
  // el formante: un seno con el formante en 2/3 (cuatro veces más rápido) gana el 4.º armónico y la nota no cambia
  const f0 = toca([seno], {}, 57).L;
  const f1 = toca([seno], { c1ofo: 66.67 }, 57).L;
  a.menorQue('sin formante: un seno (casi nada del 4.º armónico)', cuanto(f0, 880, 0.1, 0.5) / cuanto(f0, 220, 0.1, 0.5), 0.01);
  a.mayorQue('con el formante: aparece el 4.º armónico', cuanto(f1, 880, 0.1, 0.5) / cuanto(f1, 220, 0.1, 0.5), 0.3);
  a.ver('… y la nota no cambia (el ciclo sigue siendo de 220 Hz)', cuanto(f1, 220, 0.1, 0.5) > 0.02 && cuanto(f1, 110, 0.1, 0.5) < 0.01 ? 1 : 0, 1, 0);
  const ff = toca([{ osc: { forma: 4, n: 64, arm: Array.from({ length: 64 }, (_, k) => 1 / (k + 1)) } }], { c1ofo: 100, c1osy: 3 }, 96).L;
  a.ver('formante en 100 con una onda dibujada aguda y sync: sin dispararse', ff.every((y) => Number.isFinite(y) && Math.abs(y) < 1.5) ? 1 : 0, 1, 0);
  // la respuesta compleja del Morph da lo mismo que la de siempre
  const fr = [300, 880, 2500];
  const rz = N.respuestaZ(0, 0.3, 0.6, 1.2, 1, FM, fr);
  const cz = N.complejoZ(0, 0.3, 0.6, 1.2, 1, FM, fr).map(([r, m]) => 20 * Math.log10(Math.hypot(r, m) + 1e-12));
  a.menorQue('la respuesta compleja del Morph coincide con la de siempre (dB de diferencia)', Math.max(...rz.map((x, i) => Math.abs(x - cz[i]))), 0.01);
}

// 2026-11-30: EN VIVO: lo que suena (filtro y lugar en la fila), para la carátula
{
  const fila = [{ n: 16, arm: [1] }, { n: 16, arm: [0, 1] }, { n: 16, arm: [0, 0, 1] }];
  const s = nuevo([{ baja: 0, alta: 127, raiz: 60, capas: [{ osc: { forma: 4, n: 16, arm: [1], fila, cual: 0 } }] }], []);
  const p = porDefecto(N, { c1vvs: 0, c1ft: 1, c1fc: 1000, c1fi: 2, c1fat: 1, c1fal: 100, c1fdt: 300, c1opo: 50 });
  a.ver('sin nada sonando, en vivo no hay nada', s.vivo() === null ? 1 : 0, 1, 0);
  s.pedirVivo(true);
  s.notaOn(60, 100, p);
  const L = new Float32Array(4800);
  const R = new Float32Array(4800);
  for (let i = 0; i < 4800; i += 128) s.procesar(L, R, i, Math.min(4800, i + 128), p);
  const v = s.vivo();
  a.ver('en vivo: la capa 1 dice en qué lugar de la fila va (la mitad)', v && v[0] ? v[0].po : -9, 0.5, 0.01);
  a.mayorQue('… y su corte va abierto por la envolvente (Hz)', v && v[0] ? v[0].fc : 0, 1500);
  a.ver('… y las otras capas, nada', v && v[1] === null && v[2] === null ? 1 : 0, 1, 0);
}

// 2026-12-30: LOS DOS EFECTOS DEL FINAL (FX 1 y FX 2), como en el Korg M1
{
  const sierra = { osc: { forma: 3, ancho: 50 } };
  const z = [{ baja: 0, alta: 127, raiz: 60, capas: [sierra] }];
  // una nota corta y su cola
  const suena = (o, seg = 2, notas = [[0, 'on', 57], [0.3, 'off', 57]]) => correr(nuevo(z, []), seg, notas, porDefecto(N, { c1vat: 1, c1vrt: 20, ...o }));
  const nivel = (x, d, h) => Math.sqrt(x.subarray(Math.round(d * FM), Math.round(h * FM)).reduce((q, y) => q + y * y, 0) / Math.round((h - d) * FM));
  const T = Object.fromEntries(N.TIPOS_FX.map((x, i) => [x, i]));
  const seco = suena({});
  const sinFx = correr(nuevo(z, []), 2, [[0, 'on', 57], [0.3, 'off', 57]], porDefecto(N, { c1vat: 1, c1vrt: 20, fx1m: 90, fx2f: 80, fxr: 1 }));
  a.ver('FX: los dos apagados, el sonido es idéntico', seco.L.every((y, i) => y === sinFx.L[i] && seco.R[i] === sinFx.R[i]) ? 1 : 0, 1, 0);
  a.menorQue('FX: sin efectos, a los 0,6 s ya no suena', nivel(seco.L, 0.6, 1), 1e-6);
  for (const [i, nombre] of N.TIPOS_FX.entries()) {
    if (!i) continue;
    const extremo = suena({ fx1t: i, fx1l: 10, fx1r: 1000, fx1p: 100, fx1v: 15, fx1f: 95, fx1b: 20000, fx1m: 100, fx2t: i, fx2f: -95, fx2m: 100 }, 6);
    a.ver(`FX: ${nombre}, con todo al máximo y dos seguidos, no se dispara`, extremo.L.every((y) => Number.isFinite(y) && Math.abs(y) < 8) ? 1 : 0, 1, 0);
    const uno = suena({ fx1t: i });
    a.mayorQue(`FX: ${nombre} cambia el sonido`, diferencia(uno.L, seco.L), 1e-4);
  }
  const largo = suena({ fx1t: T['Salón'], fx1l: 4, fx1m: 50 }, 3);
  const corto = suena({ fx1t: T['Salón'], fx1l: 0.5, fx1m: 50 }, 3);
  a.mayorQue('FX: el Salón deja cola', nivel(largo.L, 1, 1.5), 1e-4);
  a.menorQue('FX: con menos Largo, la cola se apaga antes', nivel(corto.L, 1, 1.5) / nivel(largo.L, 1, 1.5), 0.05);
  const eco = suena({ fx1t: T.Eco, fx1r: 600, fx1f: 50, fx1b: 20000, fx1m: 50 }, 2);
  a.mayorQue('FX: el Eco repite a los 600 ms', nivel(eco.L, 0.65, 0.85), 0.01);
  a.menorQue('FX: … y entre la nota y la repetición, nada', nivel(eco.L, 0.45, 0.58), 1e-5);
  const cruz = suena({ fx1t: T['Eco cruzado'], fx1r: 400, fx1m: 50 }, 2);
  a.mayorQue('FX: en el Eco cruzado la primera repetición va a la izquierda', nivel(cruz.L, 0.42, 0.68) / (nivel(cruz.R, 0.42, 0.68) + 1e-9), 100);
  a.mayorQue('FX: … y la segunda a la derecha', nivel(cruz.R, 0.82, 1.08) / (nivel(cruz.L, 0.82, 1.08) + 1e-9), 100);
  const cho = suena({ fx1t: T.Chorus }, 1, [[0, 'on', 57]]);
  a.mayorQue('FX: el Chorus separa las orejas', diferencia(cho.L, cho.R), 0.01);
  // serie y paralelo: en serie, el eco también se repite con reverberación; en paralelo, sale seco
  const dos = { fx1t: T.Eco, fx1r: 900, fx1f: 0, fx1m: 50, fx2t: T.Cuarto, fx2l: 0.3, fx2m: 50 };
  const serie = suena({ ...dos, fxr: 0 }, 2);
  const paral = suena({ ...dos, fxr: 1 }, 2);
  a.mayorQue('FX: en serie, la repetición pasa por el Cuarto', nivel(serie.L, 1.25, 1.35), 1e-4);
  a.menorQue('FX: en paralelo, no', nivel(paral.L, 1.25, 1.35), 1e-5);
  // callar todo se lleva también las colas
  const s = nuevo(z, []);
  const p = porDefecto(N, { fx1t: T['Salón'], fx1l: 10, fx1m: 80 });
  const L = new Float32Array(FM);
  const R = new Float32Array(FM);
  s.notaOn(57, 100, p);
  for (let i = 0; i < FM; i += 128) {
    if (i === 128 * 100) s.callar();
    s.procesar(L, R, i, Math.min(FM, i + 128), p);
  }
  a.menorQue('FX: al callar todo, se callan también las colas', nivel(L, 0.45, 0.9), 1e-6);
}

a.cerrar();
