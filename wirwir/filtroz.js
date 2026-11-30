// EL FILTRO MORPH DE WIRWIR (2026-11-30, JP: «dale con el filtro»; a la manera de los filtros
// Z-plane del E-mu UltraProteus, que JP tuvo: «tenía unos filtros muy ricos»).
//
// Cómo es: siete secciones de segundo orden en fila (catorce polos, como los del UltraProteus). Cada
// sección es un pico o una muesca (ecualizador paramétrico), un pasa bajos o un pasa altos, con su
// frecuencia, su ganancia y su Q. Un CUBO trae cuatro de esos filtros en las esquinas de un cuadrado:
// «Morph» va de izquierda a derecha y «Transformación» de abajo hacia arriba, y entre esquinas cada
// sección se mezcla (frecuencia y Q en escala logarítmica, ganancia en dB). El «Corte» de la capa
// corre todas las frecuencias juntas (2000 Hz deja el cubo tal como está dibujado), y la
// «Resonancia» aprieta o suelta las Q de los picos y las muescas (10 % las deja como están). El tipo de cada sección es
// el mismo en las cuatro esquinas.
//
// Los cubos son propios (no los de E-mu): los valores de las vocales salen de las formantes de una
// voz de hombre; los demás se armaron a mano.
//
// Solo cuentas: va como texto al hilo de audio con `mandarConFunciones`, así que se basta solo. El
// corazón lo recibe como tercer argumento: `nucleoWirwir(osciladorWirwir, filtroZWirwir)`.

export function filtroZWirwir() {
  const SECC = 7;
  const PK = 0;
  const LP = 1;
  const HP = 2;
  const veces = (base, razones, g, q) => razones.map((r, i) => [base * r, Array.isArray(g) ? g[i] : g, q]);
  const OCT = [1, 2, 4, 8, 16, 32, 64];

  // Cada cubo: su nombre (castellano, se traduce al mostrarlo), el tipo de cada sección, cuánto se
  // baja todo a la salida (dB, para que no suene mucho más fuerte que sin filtro) y sus cuatro
  // esquinas: [morph 0 · transf. 0, morph 1 · transf. 0, morph 0 · transf. 1, morph 1 · transf. 1].
  const CUBOS = [
    {
      // A → U con «Morph»; E → I con «Transformación»
      nombre: 'Vocales',
      t: [HP, PK, PK, PK, PK, PK, LP],
      gan: -9,
      e: [
        [[90, 0, 0.7], [730, 12, 6], [1090, 10, 8], [2440, 8, 10], [3300, 4, 10], [4500, 2, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [300, 12, 5], [870, 9, 8], [2240, 5, 10], [3300, 2, 10], [4500, 0.5, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [530, 12, 6], [1840, 10, 9], [2480, 8, 10], [3300, 4, 10], [4500, 2, 8], [5500, 0, 0.7]],
        [[90, 0, 0.7], [270, 12, 5], [2290, 10, 10], [3010, 9, 10], [3600, 5, 10], [4500, 2, 8], [5500, 0, 0.7]],
      ],
    },
    {
      // un pasa bajos que con «Morph» se vuelve pasa banda (el ejemplo del manual del UltraProteus);
      // «Transformación» le agrega un pico resonante en el corte
      nombre: 'Bajos a banda',
      t: [HP, HP, LP, LP, PK, PK, PK],
      gan: -1,
      e: [
        [[20, 0, 0.7], [20, 0, 0.7], [700, 0, 0.7], [700, 0, 0.7], [700, 0.5, 1], [2000, 0.5, 1], [5000, 0.5, 1]],
        [[700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0.5, 1], [2000, 0.5, 1], [5000, 0.5, 1]],
        [[20, 0, 0.7], [20, 0, 0.7], [700, 0, 0.7], [700, 0, 0.7], [700, 12, 8], [2000, 0.5, 1], [5000, 0.5, 1]],
        [[700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 0, 1], [700, 12, 8], [2000, 0.5, 1], [5000, 0.5, 1]],
      ],
    },
    {
      // muescas en octavas que con «Morph» se vuelven picos; «Transformación» las corre media octava
      nombre: 'Peine',
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -4,
      e: [veces(110, OCT, -18, 6), veces(110, OCT, 9, 6), veces(110 * Math.SQRT2, OCT, -18, 6), veces(110 * Math.SQRT2, OCT, 9, 6)],
    },
    {
      // siete muescas juntas que con «Morph» se abren en octavas (como un phaser); con
      // «Transformación» se vuelven picos
      nombre: 'Fase',
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -2,
      e: [
        veces(400, [1, 1.075, 1.15, 1.225, 1.3, 1.375, 1.45], -15, 4),
        veces(150, OCT.map((x) => Math.min(x, 60)), -15, 3),
        // (juntos, los siete picos se suman: por eso aquí son chicos)
        veces(400, [1, 1.075, 1.15, 1.225, 1.3, 1.375, 1.45], 2.5, 4),
        veces(150, OCT.map((x) => Math.min(x, 60)), 8, 3),
      ],
    },
    {
      // el cuerpo de un instrumento de madera, de chico a grande con «Morph»; de oscuro a brillante
      // con «Transformación»
      nombre: 'Madera',
      t: [PK, PK, PK, PK, PK, PK, LP],
      gan: -5,
      e: [
        [[280, 8, 5], [460, 6, 6], [820, 7, 7], [1400, 5, 8], [2500, 4, 8], [3600, 3, 8], [4000, 0, 0.7]],
        [[110, 9, 5], [220, 7, 6], [350, 7, 6], [580, 6, 7], [900, 5, 8], [1600, 4, 8], [4000, 0, 0.7]],
        [[280, 8, 5], [460, 6, 6], [820, 7, 7], [1400, 5, 8], [2500, 4, 8], [3600, 3, 8], [12000, 0, 0.7]],
        [[110, 9, 5], [220, 7, 6], [350, 7, 6], [580, 6, 7], [900, 5, 8], [1600, 4, 8], [12000, 0, 0.7]],
      ],
    },
    {
      // picos que no son armónicos (como los de una campana), de agudo a grave con «Morph»; con
      // «Transformación» dejan de apagarse y suenan (Q de 4 a 30)
      nombre: 'Metal',
      t: [PK, PK, PK, PK, PK, PK, PK],
      gan: -8,
      e: [
        veces(400, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 4),
        veces(160, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 4),
        veces(400, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 30),
        veces(160, [1, 2.76, 5.4, 8.93, 13.34, 18.64, 24.8], [10, 9, 8, 7, 6, 5, 4], 30),
      ],
    },
    {
      // de una banda ancha a la de un teléfono con «Morph»; «Transformación» le agrega lo áspero
      nombre: 'Teléfono',
      t: [HP, HP, LP, LP, PK, PK, PK],
      gan: -4,
      e: [
        [[60, 0, 0.7], [60, 0, 0.7], [12000, 0, 0.7], [12000, 0, 0.7], [1500, 0.5, 1], [2500, 0.5, 4], [800, 0.5, 2]],
        [[450, 0, 0.8], [450, 0, 0.8], [3200, 0, 0.8], [3200, 0, 0.8], [1500, 6, 1.2], [2500, 0.5, 4], [800, 0.5, 2]],
        [[60, 0, 0.7], [60, 0, 0.7], [12000, 0, 0.7], [12000, 0, 0.7], [1500, 0.5, 1], [2500, 10, 4], [800, -6, 2]],
        [[450, 0, 0.8], [450, 0, 0.8], [3200, 0, 0.8], [3200, 0, 0.8], [1500, 6, 1.2], [2500, 10, 4], [800, -6, 2]],
      ],
    },
  ];
  const NOMBRES = CUBOS.map((c) => c.nombre);
  // las esquinas en la escala en que se mezclan: log de la frecuencia, dB, log de la Q
  const ESQ = CUBOS.map((c) => c.e.map((esq) => esq.map(([f, g, q]) => [Math.log(f), g, Math.log(q)])));
  const REF = 2000; // el «Corte» que deja el cubo como está dibujado

  // El estado de una capa: los coeficientes de las siete secciones (b0 b1 b2 a1 a2), su memoria
  // (dos por sección y por oreja) y lo último que se calculó, para no recalcular lo mismo.
  const nuevo = () => ({ c: new Float64Array(SECC * 5), s: new Float64Array(SECC * 4), pasa: new Uint8Array(SECC), g: 1, oL: 0, oR: 0, cu: -1, mo: NaN, tr: NaN, sh: NaN, qm: NaN });

  // Los coeficientes para un cubo `cu`, un morph `mo` y una transformación `tr` (de 0 a 1), las
  // frecuencias corridas por `sh` y las Q multiplicadas por `qm`, a la frecuencia de muestreo `fm`.
  function coefs(z, cu, mo, tr, sh, qm, fm) {
    cu = Math.max(0, Math.min(CUBOS.length - 1, cu | 0));
    if (z.cu === cu && z.mo === mo && z.tr === tr && z.sh === sh && z.qm === qm) return;
    if (z.cu !== cu) z.s.fill(0);
    z.cu = cu;
    z.mo = mo;
    z.tr = tr;
    z.sh = sh;
    z.qm = qm;
    const C = CUBOS[cu];
    const [E0, E1, E2, E3] = ESQ[cu];
    const w0 = (1 - mo) * (1 - tr);
    const w1 = mo * (1 - tr);
    const w2 = (1 - mo) * tr;
    const w3 = mo * tr;
    for (let i = 0; i < SECC; i++) {
      const lf = w0 * E0[i][0] + w1 * E1[i][0] + w2 * E2[i][0] + w3 * E3[i][0];
      const g = w0 * E0[i][1] + w1 * E1[i][1] + w2 * E2[i][1] + w3 * E3[i][1];
      const lq = w0 * E0[i][2] + w1 * E1[i][2] + w2 * E2[i][2] + w3 * E3[i][2];
      const tipo = C.t[i];
      const k = i * 5;
      // un pico de casi 0 dB no hace nada: se salta
      if (tipo === PK && Math.abs(g) < 0.05) {
        z.pasa[i] = 1;
        continue;
      }
      z.pasa[i] = 0;
      const f = Math.max(20, Math.min(0.45 * fm, Math.exp(lf) * sh));
      // (la resonancia aprieta solo los picos y las muescas: en los pasa bajos y pasa altos, que
      // van de a varios en la misma frecuencia, se multiplicaría y se dispararía)
      const q = Math.max(0.3, Math.min(40, Math.exp(lq) * (tipo === PK ? qm : 1)));
      const w = (2 * Math.PI * f) / fm;
      const cs = Math.cos(w);
      const al = Math.sin(w) / (2 * q);
      let b0, b1, b2, a0, a1, a2;
      if (tipo === PK) {
        const A = Math.pow(10, g / 40);
        b0 = 1 + al * A;
        b1 = -2 * cs;
        b2 = 1 - al * A;
        a0 = 1 + al / A;
        a1 = -2 * cs;
        a2 = 1 - al / A;
      } else if (tipo === LP) {
        b0 = (1 - cs) / 2;
        b1 = 1 - cs;
        b2 = b0;
        a0 = 1 + al;
        a1 = -2 * cs;
        a2 = 1 - al;
      } else {
        b0 = (1 + cs) / 2;
        b1 = -(1 + cs);
        b2 = b0;
        a0 = 1 + al;
        a1 = -2 * cs;
        a2 = 1 - al;
      }
      z.c[k] = b0 / a0;
      z.c[k + 1] = b1 / a0;
      z.c[k + 2] = b2 / a0;
      z.c[k + 3] = a1 / a0;
      z.c[k + 4] = a2 / a0;
    }
    z.g = Math.pow(10, C.gan / 20);
  }

  // Pasar una muestra de cada oreja por las siete secciones, las dos juntas (se leen los coeficientes
  // una sola vez); queda en `z.oL` y `z.oR`.
  function pasar2(z, xL, xR) {
    const c = z.c;
    const s = z.s;
    const D = 2 * SECC;
    for (let i = 0; i < SECC; i++) {
      if (z.pasa[i]) continue;
      const k = i * 5;
      const b0 = c[k];
      const b1 = c[k + 1];
      const b2 = c[k + 2];
      const a1 = c[k + 3];
      const a2 = c[k + 4];
      const m = i * 2;
      const yL = b0 * xL + s[m];
      s[m] = b1 * xL - a1 * yL + s[m + 1];
      s[m + 1] = b2 * xL - a2 * yL;
      xL = yL;
      const n = D + m;
      const yR = b0 * xR + s[n];
      s[n] = b1 * xR - a1 * yR + s[n + 1];
      s[n + 1] = b2 * xR - a2 * yR;
      xR = yR;
    }
    z.oL = xL * z.g;
    z.oR = xR * z.g;
  }

  // Pasar una muestra `x` de la oreja `o` (0 o 1) por las siete secciones.
  function pasar(z, x, o) {
    const c = z.c;
    const s = z.s;
    for (let i = 0; i < SECC; i++) {
      if (z.pasa[i]) continue;
      const k = i * 5;
      const m = o * 2 * SECC + i * 2;
      const y = c[k] * x + s[m];
      s[m] = c[k + 1] * x - c[k + 3] * y + s[m + 1];
      s[m + 1] = c[k + 2] * x - c[k + 4] * y;
      x = y;
    }
    return x * z.g;
  }

  // Para dibujarlo algún día: cuánto deja pasar (en dB) en cada frecuencia de `frecs`.
  function respuesta(cu, mo, tr, sh, qm, fm, frecs) {
    const z = nuevo();
    coefs(z, cu, mo, tr, sh, qm, fm);
    return frecs.map((f) => {
      const w = (2 * Math.PI * f) / fm;
      let mag = 1;
      for (let i = 0; i < SECC; i++) {
        if (z.pasa[i]) continue;
        const [b0, b1, b2, a1, a2] = z.c.slice(i * 5, i * 5 + 5);
        const nr = b0 + b1 * Math.cos(w) + b2 * Math.cos(2 * w);
        const ni = -(b1 * Math.sin(w) + b2 * Math.sin(2 * w));
        const dr = 1 + a1 * Math.cos(w) + a2 * Math.cos(2 * w);
        const di = -(a1 * Math.sin(w) + a2 * Math.sin(2 * w));
        mag *= Math.hypot(nr, ni) / Math.hypot(dr, di);
      }
      return 20 * Math.log10(mag * z.g + 1e-12);
    });
  }

  // Lo mismo, como número complejo ([parte real, imaginaria]) en cada frecuencia: para sumar el
  // filtro 2 en paralelo en el dibujo.
  function complejo(cu, mo, tr, sh, qm, fm, frecs) {
    const z = nuevo();
    coefs(z, cu, mo, tr, sh, qm, fm);
    return frecs.map((f) => {
      const w = (2 * Math.PI * f) / fm;
      const c1 = Math.cos(w);
      const s1 = Math.sin(w);
      const c2 = Math.cos(2 * w);
      const s2 = Math.sin(2 * w);
      let re = z.g;
      let im = 0;
      for (let i = 0; i < SECC; i++) {
        if (z.pasa[i]) continue;
        const k = i * 5;
        const nr = z.c[k] + z.c[k + 1] * c1 + z.c[k + 2] * c2;
        const ni = -(z.c[k + 1] * s1 + z.c[k + 2] * s2);
        const dr = 1 + z.c[k + 3] * c1 + z.c[k + 4] * c2;
        const di = -(z.c[k + 3] * s1 + z.c[k + 4] * s2);
        const den = dr * dr + di * di;
        const hr = (nr * dr + ni * di) / den;
        const hi = (ni * dr - nr * di) / den;
        const r2 = re * hr - im * hi;
        im = re * hi + im * hr;
        re = r2;
      }
      return [re, im];
    });
  }

  return { NOMBRES, SECC, REF, nuevo, coefs, pasar, pasar2, respuesta, complejo };
}
