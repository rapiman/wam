// EL OSCILADOR DE UNA CAPA DE WIRWIR: las formas clásicas, la onda dibujada (por armónicos) y
// el sync. (2026-11-29, JP: «sí, ordena todo»: estaba repartido dentro de `nucleo.js`; acá queda
// junto y aparte, sin cambiar nada de cómo suena.)
//
// Solo cuentas, igual que el corazón: va como texto al hilo de audio con `mandarConFunciones`,
// así que tiene que bastarse solo (sin imports ni variables de afuera). El corazón lo recibe:
// `nucleoWirwir(osciladorWirwir, filtroZWirwir)`. Lo que el oscilador NO hace queda en el corazón: la altura
// de la nota, cuánto vale el sync en cada momento (su perilla, el vaivén y la envolvente de
// altura), el desafinado (dos fases, una por oreja) y todo lo que viene después (envolventes,
// filtro, modificadores, color).
//
// OSCILADORES (paso 5; JP: «formas clásicas y samplers»): una CAPA puede ser, en vez de un audio,
// un oscilador: `osc: { forma, ancho }` (forma 0 seno, 1 triángulo, 2 sierra, 3 cuadrada; `ancho`
// del pulso de la cuadrada, 5…95 %). Siempre sigue la altura de la nota; sierra y cuadrada sin
// el zumbido de lo que se dobla (polyBLEP). Suena mientras dure la envolvente; en una zona de golpe
// cae a cero en el «decaimiento» (si no, no se apagaría nunca).
//
// LA ONDA DIBUJADA (2026-11-29, JP: «¿se podrían dibujar las formas de onda?», «seleccionables a
// 16/32/64 armónicos»): la forma 4 del oscilador es un ciclo propio, guardado como armónicos:
// `osc: { forma: 4, n, arm: [cuánto suena cada uno, 0…1], fas: [su fase, en radianes] }`. El ciclo
// se arma sumando senos en una tabla de 2048 puntos y, para que en lo agudo no aparezcan las
// frecuencias dobladas, en varias versiones con cada vez menos armónicos (64, 32, 16, 8, 4, 2, 1):
// cada nota lee la que le cabe bajo la mitad de la frecuencia de muestreo.
//
// EL SYNC (2026-11-29, JP, por un sonido «sync» del Korg M1: «guau, sí, obvio»; lo mueven «las dos»,
// un vaivén y la envolvente de altura): el oscilador de una capa puede ir por dentro «Sync» veces
// más rápido (1 = apagado, hasta 16) y volver a partir cada vez que la nota completa un ciclo. La
// nota no cambia; al mover esa velocidad se pasea el brillo. Vale para todas las formas. El salto
// de cada reinicio se suaviza (polyBLEP) para que no aparezcan las frecuencias dobladas.
//
// LA FILA DE ONDAS (2026-11-29, JP, por el Massive: una perilla que recorre varias ondas): la onda
// dibujada puede ser una fila de dos a ocho, `osc: { forma: 4, n, arm, fas, fila: [{ n, arm, fas }…],
// cual }`. «Posición» (parámetro de la capa, `opo`) dice en qué lugar de la fila va el sonido, y
// entre dos ondas vecinas se pasa de a poco; la mueven también un vaivén (destino «Onda») y la
// envolvente de altura (`ope`). El corazón elige las dos tablas y la mezcla; acá se leen.

export function osciladorWirwir() {
  // --- la onda dibujada: de armónicos a tablas, y de un ciclo dibujado a armónicos
  const TABLA = 2048;
  const NIVELES = [64, 32, 16, 8, 4, 2, 1];
  const CUANTOS = [16, 32, 64];
  const SENO = new Float32Array(TABLA);
  for (let i = 0; i < TABLA; i++) SENO[i] = Math.sin((2 * Math.PI * i) / TABLA);
  // Lo que dice un `osc` dibujado, limpio: cuántos armónicos, cuánto suena cada uno y su fase.
  const armonicosDeOsc = (osc) => {
    const n = CUANTOS.includes(Math.round(Number(osc && osc.n))) ? Math.round(Number(osc.n)) : 32;
    const dado = osc && Array.isArray(osc.arm);
    const arm = new Float64Array(n);
    const fas = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      arm[k] = dado ? Math.max(0, Math.min(1, Number(osc.arm[k]) || 0)) : k === 0 ? 1 : 0;
      fas[k] = osc && Array.isArray(osc.fas) ? Number(osc.fas[k]) || 0 : 0;
    }
    return { n, arm, fas };
  };
  // Las tablas de un `osc` dibujado: [{ h, t }] de más a menos armónicos, todas con la misma escala
  // (el pico de la más completa queda en 1) y un punto de más al final para leer entre dos.
  const cacheTablas = new Map();
  const tablasDibujadas = (osc) => {
    const { n, arm, fas } = armonicosDeOsc(osc);
    const clave = `${n}|${arm.join(',')}|${fas.join(',')}`;
    const ya = cacheTablas.get(clave);
    if (ya) return ya;
    const suma = new Float64Array(TABLA);
    const fotos = [];
    for (let k = 0; k < n; k++) {
      if (arm[k] > 0) {
        const a = arm[k] * Math.cos(fas[k]);
        const b = arm[k] * Math.sin(fas[k]);
        for (let i = 0; i < TABLA; i++) {
          const j = ((k + 1) * i) & (TABLA - 1);
          suma[i] += a * SENO[j] + b * SENO[(j + TABLA / 4) & (TABLA - 1)];
        }
      }
      if (NIVELES.includes(k + 1)) fotos.push({ h: k + 1, t: Float32Array.from(suma) });
    }
    let pico = 0;
    for (let i = 0; i < TABLA; i++) pico = Math.max(pico, Math.abs(suma[i]));
    const escala = pico > 1e-6 ? 1 / pico : 0;
    const tablas = fotos.reverse().map(({ h, t }) => {
      const o = new Float32Array(TABLA + 1);
      for (let i = 0; i < TABLA; i++) o[i] = t[i] * escala;
      o[TABLA] = o[0];
      return { h, t: o };
    });
    if (cacheTablas.size >= 48) cacheTablas.delete(cacheTablas.keys().next().value);
    cacheTablas.set(clave, tablas);
    return tablas;
  };
  // LA FILA DE ONDAS (2026-11-29, JP: recorrer varias ondas con una perilla, como en el Massive): un
  // `osc` dibujado puede traer `fila: [{ n, arm, fas }…]`, de dos a ocho ondas. La que se está
  // editando (`cual`) es además la de siempre (`n`, `arm`, `fas` del propio `osc`), y esa manda
  // sobre lo que diga la fila en su lugar. Sin fila (o con una sola), la onda de siempre.
  const MAX_FILA = 8;
  const filaDeOsc = (osc) => {
    const f = osc && Array.isArray(osc.fila) ? osc.fila.slice(0, MAX_FILA) : [];
    if (f.length < 2) return [osc];
    const cual = Math.max(0, Math.min(f.length - 1, Math.round(Number(osc.cual) || 0)));
    return f.map((w, i) => (i === cual ? osc : w && typeof w === 'object' ? w : {}));
  };
  // Las tablas de cada onda de la fila, en orden.
  const tablasDeFila = (osc) => filaDeOsc(osc).map(tablasDibujadas);
  // La tabla que le cabe a una frecuencia (en ciclos por muestra): la de más armónicos que no pasen
  // de la mitad de la frecuencia de muestreo.
  const tablaPara = (tablas, f) => {
    const caben = 0.48 / Math.max(1e-6, f);
    for (const x of tablas) if (x.h <= caben) return x.t;
    return tablas[tablas.length - 1].t;
  };
  // Para la carátula: el ciclo de un `osc` dibujado en `puntos` puntos (pico 1)…
  const cicloDibujado = (osc, puntos = 256) => {
    const t = tablasDibujadas(osc)[0].t;
    const o = new Float32Array(puntos);
    for (let i = 0; i < puntos; i++) o[i] = t[Math.round((i * TABLA) / puntos) & (TABLA - 1)];
    return o;
  };
  // … y al revés: los `n` primeros armónicos de un ciclo dibujado (cuánto suena cada uno, con el
  // más fuerte en 1, y su fase), redondeados para que el estado no pese.
  const armonicosDeCiclo = (ciclo, n) => {
    const P = ciclo.length;
    const arm = [];
    const fas = [];
    let max = 0;
    for (let k = 1; k <= n; k++) {
      let a = 0;
      let b = 0;
      for (let i = 0; i < P; i++) {
        const w = (2 * Math.PI * k * i) / P;
        a += ciclo[i] * Math.sin(w);
        b += ciclo[i] * Math.cos(w);
      }
      // (un ciclo de P puntos no dice nada de los armónicos de P/2 para arriba)
      const m = k < P / 2 ? Math.hypot(a, b) : 0;
      arm.push(m);
      fas.push(m > 0 ? Math.atan2(b, a) : 0);
      max = Math.max(max, m);
    }
    return {
      arm: arm.map((m) => (max > 0 ? Math.round((m / max) * 1000) / 1000 : 0)).map((m) => (m < 0.004 ? 0 : m)),
      fas: fas.map((x) => Math.round(x * 1000) / 1000),
    };
  };

  // --- las formas, en una fase `t` (0…1) que avanza `dt` por muestra
  // `c`: lo que `prepararCapa` del corazón deja de la capa: { forma, ancho, tab, tab2, mz } (`tab`:
  // la tabla de la onda dibujada que le cabe a la nota, elegida con `tablaPara`; con una fila de
  // ondas, `tab2` es la de la onda que sigue y `mz`, de 0 a 1, cuánto hay de ella).
  // El escalón suavizado de polyBLEP: lo que se resta cerca de cada salto de la sierra y la
  // cuadrada para que no aparezcan las frecuencias dobladas.
  const blep = (t, dt) => {
    if (t < dt) {
      const x = t / dt;
      return x + x - x * x - 1;
    }
    if (t > 1 - dt) {
      const x = (t - 1) / dt;
      return x * x + x + x + 1;
    }
    return 0;
  };
  const onda = (c, t, dt) => {
    if (c.forma === 0) return Math.sin(2 * Math.PI * t);
    if (c.forma === 1) return 1 - 4 * Math.abs(t - 0.5);
    if (c.forma === 2) return 2 * t - 1 - blep(t, dt);
    if (c.forma === 4) {
      const x = t * TABLA;
      const i = x | 0;
      const a = c.tab[i] + (c.tab[i + 1] - c.tab[i]) * (x - i);
      if (!(c.mz > 0)) return a;
      const b = c.tab2[i] + (c.tab2[i + 1] - c.tab2[i]) * (x - i);
      return a + (b - a) * c.mz;
    }
    const w = c.ancho;
    let t2 = t + 1 - w;
    if (t2 >= 1) t2 -= 1;
    return (t < w ? 1 : -1) + blep(t, dt) - blep(t2, dt);
  };
  // La forma sin suavizar, en una fase: lo que vale justo antes y justo después de un reinicio.
  const cruda = (c, t) => {
    if (c.forma === 0) return Math.sin(2 * Math.PI * t);
    if (c.forma === 1) return 1 - 4 * Math.abs(t - 0.5);
    if (c.forma === 2) return 2 * t - 1;
    if (c.forma === 4) {
      const i = Math.round(t * TABLA) & (TABLA - 1);
      return c.mz > 0 ? c.tab[i] + (c.tab2[i] - c.tab[i]) * c.mz : c.tab[i];
    }
    return t < c.ancho ? 1 : -1;
  };
  // El oscilador de una capa en la fase `t` de la nota: tal cual o, con sync (`sy` > 1), yendo
  // `sy` veces más rápido por dentro y partiendo de nuevo en cada ciclo de la nota; el salto del
  // reinicio (`syJ`: de lo que valía a lo que vale al partir) va suavizado.
  const oscilar = (cap, t, dt) => {
    const c = cap.c;
    // el doblado de la fase (2026-11-30, del Massive): la primera mitad del ciclo se aprieta o se
    // suelta y la segunda al revés; `beE` es el exponente (1: nada)
    if (cap.beE !== 1 && cap.beE) t = t < 0.5 ? 0.5 * Math.pow(2 * t, cap.beE) : 1 - 0.5 * Math.pow(2 - 2 * t, cap.beE);
    // el formante (2026-11-30, del Massive): el ciclo se toca `foF` veces más rápido, con una ventana
    // suave, y el resto del ciclo queda en silencio; la nota no cambia y el brillo se corre
    if (cap.foF > 1) {
      const u = t * cap.foF;
      if (u >= 1) return 0;
      const dd = dt * cap.foF;
      const y = cap.sy > 1 ? onda(c, (u * cap.sy) % 1, dd * cap.sy) : onda(c, u, dd);
      return y * (0.5 - 0.5 * Math.cos(2 * Math.PI * u)) * Math.min(2, Math.sqrt(cap.foF));
    }
    if (!(cap.sy > 1)) return onda(c, t, dt);
    const x = t * cap.sy;
    return onda(c, x - Math.floor(x), dt * cap.sy) + 0.5 * cap.syJ * blep(t, dt);
  };

  return { TABLA, CUANTOS, MAX_FILA, armonicosDeOsc, tablasDibujadas, filaDeOsc, tablasDeFila, tablaPara, cicloDibujado, armonicosDeCiclo, blep, onda, cruda, oscilar };
}
